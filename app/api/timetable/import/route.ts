import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import * as XLSX from 'xlsx';

// 处理时刻表文件导入
export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return NextResponse.json(
        { success: false, error: 'No file provided' },
        { status: 400 }
      );
    }

    // 检查文件类型
    const allowedTypes = [
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    ];
    
    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json(
        { success: false, error: 'Invalid file type. Please upload an Excel file.' },
        { status: 400 }
      );
    }

    const db = await getDb();

    // 禁用外键约束
    await db.exec('PRAGMA foreign_keys = OFF;');

    // 创建导入批次记录
    const batchResult = await db.run(`
      INSERT INTO timetable_import_batches (file_name, file_size, status)
      VALUES (?, ?, 'processing')
    `, [file.name, file.size]);
    
    const batchId = batchResult.lastID;

    try {
      // 读取Excel文件
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'buffer' });
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      const data = XLSX.utils.sheet_to_json(worksheet);

      let successCount = 0;
      let errorCount = 0;
      const errors: string[] = [];

      // 开始事务
      await db.exec('BEGIN TRANSACTION');

      try {
        // 首先处理所有列车基本信息
        let currentTrainId: number | null = null;

        for (let i = 0; i < data.length; i++) {
          const row = data[i] as any;

          try {
            // 检查是否是列车基本信息行（有车次信息且有始发站、终到站）
            if (row['车次'] && row['始发站'] && row['终到站']) {
              // 处理列车基本信息
              currentTrainId = await processTrainRecord(db, row);
              successCount++;
            } else if (row['站名'] && currentTrainId) {
              // 处理站点信息（关联到当前列车记录）
              await processStationRecord(db, row, currentTrainId);
              // 站点信息不计入成功计数，因为它们是列车信息的一部分
            }
            // 跳过其他类型的行（如只有车次但没有完整信息的行）
          } catch (error) {
            errorCount++;
            const errorMsg = error instanceof Error ? error.message : 'Unknown error';
            errors.push(`Row ${i + 1}: ${errorMsg}`);
            console.error(`Error processing row ${i + 1}:`, error);
          }
        }

        // 提交事务
        await db.exec('COMMIT');

        // 更新导入批次状态
        await db.run(`
          UPDATE timetable_import_batches 
          SET total_records = ?, success_records = ?, error_records = ?, 
              status = ?, error_details = ?, updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `, [
          data.length,
          successCount,
          errorCount,
          errorCount > 0 ? 'partial_success' : 'success',
          errors.length > 0 ? JSON.stringify(errors) : null,
          batchId
        ]);

        return NextResponse.json({
          success: true,
          batchId,
          totalRecords: data.length,
          successRecords: successCount,
          errorRecords: errorCount,
          errors: errors.slice(0, 10) // 只返回前10个错误
        });

      } catch (error) {
        // 回滚事务
        await db.exec('ROLLBACK');
        throw error;
      }

    } catch (error) {
      // 更新导入批次状态为失败
      await db.run(`
        UPDATE timetable_import_batches 
        SET status = 'failed', error_details = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `, [error instanceof Error ? error.message : 'Unknown error', batchId]);

      throw error;
    }

  } catch (error) {
    console.error('Error importing timetable:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json(
      { success: false, error: 'Failed to import timetable', details: errorMessage },
      { status: 500 }
    );
  }
}

// 处理列车基本信息记录
async function processTrainRecord(db: any, row: any): Promise<number> {
  // 格式化时间（从1242.0格式转换为1242字符串）
  const formatTime = (timeValue: any) => {
    if (!timeValue) return null;
    const time = parseFloat(timeValue.toString());
    return Math.floor(time).toString();
  };

  // 格式化日期
  const formatDate = (dateValue: any) => {
    if (!dateValue) return null;
    if (dateValue instanceof Date) {
      return dateValue.toISOString().split('T')[0];
    }
    return dateValue.toString();
  };

  // 判断是否为跨夜车
  const isOvernightTrain = (departureTime: string, arrivalTime: string) => {
    if (!departureTime || !arrivalTime) return false;

    const parseTime = (timeStr: string) => {
      const time = parseFloat(timeStr);
      return Math.floor(time / 100) * 60 + (time % 100);
    };

    try {
      const depMinutes = parseTime(departureTime);
      const arrMinutes = parseTime(arrivalTime);
      return arrMinutes < depMinutes;
    } catch {
      return false;
    }
  };

  const departureTime = formatTime(row['始发时间']);
  const arrivalTime = formatTime(row['终到时间']);

  const trainData = {
    train_number: row['车次'],
    start_date: formatDate(row['担当开始日期']),
    end_date: formatDate(row['担当结束日期']),
    squad_names: row['担当车队'],
    origin_station: row['始发站'],
    destination_station: row['终到站'],
    departure_time: departureTime,
    arrival_time: arrivalTime,
    train_type_code: row['车型'],
    car_count: row['编组数'] ? parseInt(row['编组数'].toString()) : null,
    power_supply: row['供电'],
    toilet_type: row['集便'],
    train_category: row['动/普'],
    speed_level: row['速度等级'],
    operation_pattern: row['开行规律'],
    suspension_status: row['停运'],
    crew_count: row['班组定员'] ? parseInt(row['班组定员'].toString()) : null,
    distance_km: row['里程(公里)'] ? parseFloat(row['里程(公里)'].toString()) : null,
    duration_minutes: row['时间(分钟)'] ? parseFloat(row['时间(分钟)'].toString()) : null,
    route_description: row['径由线路'],
    rolling_stock_route: row['车底交路'],
    depot_out: row['出库地点'],
    depot_in: row['入库地点'],
    is_overnight_train: isOvernightTrain(departureTime, arrivalTime)
  };

  // 检查必填字段
  if (!trainData.train_number || !trainData.origin_station || !trainData.destination_station) {
    throw new Error('Missing required fields: train_number, origin_station, or destination_station');
  }

  // 检查是否已存在相同的列车记录
  const existing = await db.get(`
    SELECT id FROM trains 
    WHERE train_number = ? AND start_date = ? AND end_date = ?
  `, [trainData.train_number, trainData.start_date, trainData.end_date]);

  if (existing) {
    // 更新现有记录
    await db.run(`
      UPDATE trains SET
        squad_names = ?, origin_station = ?, destination_station = ?,
        departure_time = ?, arrival_time = ?, train_type_code = ?,
        car_count = ?, power_supply = ?, toilet_type = ?, train_category = ?,
        speed_level = ?, operation_pattern = ?, suspension_status = ?,
        crew_count = ?, distance_km = ?, duration_minutes = ?,
        route_description = ?, rolling_stock_route = ?, depot_out = ?, depot_in = ?,
        is_overnight_train = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `, [
      trainData.squad_names, trainData.origin_station, trainData.destination_station,
      trainData.departure_time, trainData.arrival_time, trainData.train_type_code,
      trainData.car_count, trainData.power_supply, trainData.toilet_type, trainData.train_category,
      trainData.speed_level, trainData.operation_pattern, trainData.suspension_status,
      trainData.crew_count, trainData.distance_km, trainData.duration_minutes,
      trainData.route_description, trainData.rolling_stock_route, trainData.depot_out, trainData.depot_in,
      trainData.is_overnight_train ? 1 : 0, existing.id
    ]);
    return existing.id;
  } else {
    // 插入新记录
    const result = await db.run(`
      INSERT INTO trains (
        train_number, start_date, end_date, squad_names, origin_station, destination_station,
        departure_time, arrival_time, train_type_code, car_count, power_supply, toilet_type,
        train_category, speed_level, operation_pattern, suspension_status, crew_count,
        distance_km, duration_minutes, route_description, rolling_stock_route, depot_out, depot_in,
        is_overnight_train
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      trainData.train_number, trainData.start_date, trainData.end_date, trainData.squad_names,
      trainData.origin_station, trainData.destination_station, trainData.departure_time, trainData.arrival_time,
      trainData.train_type_code, trainData.car_count, trainData.power_supply, trainData.toilet_type,
      trainData.train_category, trainData.speed_level, trainData.operation_pattern, trainData.suspension_status,
      trainData.crew_count, trainData.distance_km, trainData.duration_minutes, trainData.route_description,
      trainData.rolling_stock_route, trainData.depot_out, trainData.depot_in, trainData.is_overnight_train ? 1 : 0
    ]);
    return result.lastID as number;
  }
}

// 处理站点信息记录
async function processStationRecord(db: any, row: any, trainId: number) {
  const stationName = row['站名'];

  if (!stationName) {
    return; // 跳过无效的站点记录
  }

  // 格式化时间
  const formatTime = (timeValue: any) => {
    if (!timeValue) return null;
    const time = parseFloat(timeValue.toString());
    return Math.floor(time).toString();
  };

  // 插入站点信息
  await db.run(`
    INSERT INTO train_stations (
      train_id, station_sequence, station_name, train_number_at_station,
      arrival_time, departure_time, running_days, distance_km, is_overnight_station
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, [
    trainId,
    row['站序'] ? parseInt(row['站序'].toString()) : 0,
    stationName,
    row['站车次'] || '',
    formatTime(row['到站时刻']),
    formatTime(row['发车时刻']),
    row['运行天数'] ? parseInt(row['运行天数'].toString()) : 0,
    row['距离(公里)'] ? parseFloat(row['距离(公里)'].toString()) : 0,
    row['是否过夜站'] === '是' ? 1 : 0
  ]);
}
