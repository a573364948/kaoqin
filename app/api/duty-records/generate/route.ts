import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { findBestRouteMatch, batchMatchRoutes } from '@/lib/route-matching';
import { calculateDutyWorkHours, calculateRouteWorkHours, TrainInfo } from '@/lib/work-hours-calculation';
import { preprocessRouteSubject, analyzePreprocessingEffect } from '@/lib/route-preprocessing';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { startDate, endDate, forceRegenerate = false } = body;
    
    if (!startDate || !endDate) {
      return NextResponse.json({
        success: false,
        error: '请提供开始日期和结束日期'
      }, { status: 400 });
    }
    
    const db = getDb();
    
    console.log(`开始生成值乘记录: ${startDate} 到 ${endDate}`);
    
    // 1. 获取考勤数据（去重：同一员工、同一天、同一交路只保留一条）
    const attendanceQuery = `
      SELECT 
        employee_id,
        attendance_date,
        attendance_subject as route_subject,
        MIN(id) as first_record_id
      FROM attendance_records 
      WHERE attendance_date BETWEEN ? AND ?
        AND attendance_subject IS NOT NULL 
        AND attendance_subject != ''
      GROUP BY employee_id, attendance_date, attendance_subject
      ORDER BY attendance_date, employee_id
    `;
    
    const attendanceRecords = db.prepare(attendanceQuery).all(startDate, endDate);
    console.log(`找到 ${attendanceRecords.length} 条去重后的考勤记录`);

    if (attendanceRecords.length === 0) {
      return NextResponse.json({
        success: true,
        message: '指定时间范围内没有找到考勤记录',
        data: { processedCount: 0, createdCount: 0, updatedCount: 0, skippedCount: 0 }
      });
    }

    // 预处理值乘交路数据，去除连续重复车次
    const originalRouteSubjects = attendanceRecords.map((r: any) => r.route_subject);
    const preprocessingAnalysis = analyzePreprocessingEffect(originalRouteSubjects);

    console.log(`值乘交路预处理分析:`, {
      totalRoutes: preprocessingAnalysis.totalRoutes,
      modifiedRoutes: preprocessingAnalysis.modifiedRoutes,
      modificationRate: `${preprocessingAnalysis.modificationRate.toFixed(1)}%`,
      examples: preprocessingAnalysis.examples.slice(0, 5) // 只显示前5个示例
    });

    // 应用预处理，更新考勤记录中的交路数据
    let preprocessedCount = 0;
    attendanceRecords.forEach((record: any) => {
      const originalRoute = record.route_subject;
      const processedRoute = preprocessRouteSubject(originalRoute);
      if (originalRoute !== processedRoute) {
        preprocessedCount++;
        console.log(`预处理: "${originalRoute}" -> "${processedRoute}"`);
      }
      record.route_subject = processedRoute;
      record.original_route_subject = originalRoute; // 保留原始数据用于追踪
    });

    console.log(`预处理完成: ${preprocessedCount}/${attendanceRecords.length} 条记录被修改`);
    
    // 2. 获取所有车底交路
    const routesQuery = `
      SELECT DISTINCT rolling_stock_route
      FROM trains 
      WHERE rolling_stock_route IS NOT NULL 
        AND rolling_stock_route != ''
    `;
    
    const routes = db.prepare(routesQuery).all().map((row: any) => row.rolling_stock_route);
    console.log(`找到 ${routes.length} 个车底交路`);
    
    // 3. 获取车次信息用于工时计算
    const trainsQuery = `
      SELECT
        train_number,
        departure_time,
        arrival_time,
        duration_minutes,
        rolling_stock_route
      FROM trains
      WHERE rolling_stock_route IS NOT NULL
      ORDER BY rolling_stock_route
    `;
    
    const allTrains = db.prepare(trainsQuery).all().map((train: any) => ({
      trainNumber: train.train_number,
      departureTime: train.departure_time || '',
      arrivalTime: train.arrival_time || '',
      durationMinutes: train.duration_minutes || 0,
      rollingStockRoute: train.rolling_stock_route
    }));
    
    // 4. 构建车底交路工时缓存
    const routeWorkHoursCache = new Map();
    const uniqueRoutes = [...new Set(routes)];
    
    for (const route of uniqueRoutes) {
      const routeTrainsRaw = allTrains.filter(t => t.rollingStockRoute === route);
      if (routeTrainsRaw.length > 0) {
        // 按照车底交路字符串中的车次顺序排列
        const routeTrainNumbers = route.split('/');
        const routeTrains = routeTrainNumbers.map(trainNumber => {
          const train = routeTrainsRaw.find(t => t.trainNumber === trainNumber);
          return train;
        }).filter(Boolean);

        if (routeTrains.length > 0) {
          // 假设运行天数为1天（可以根据实际情况调整）
          const workHours = calculateRouteWorkHours(route, routeTrains, 1);
          routeWorkHoursCache.set(route, workHours);
        }
      }
    }
    
    console.log(`计算了 ${routeWorkHoursCache.size} 个交路的工时`);
    
    // 5. 批量匹配交路
    const dutyRoutes = [...new Set(attendanceRecords.map((r: any) => r.route_subject))];
    const matchResults = batchMatchRoutes(dutyRoutes, routes);
    
    console.log(`完成 ${dutyRoutes.length} 个值乘交路的匹配`);
    
    // 6. 处理每条考勤记录
    let processedCount = 0;
    let createdCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;
    
    const insertStmt = db.prepare(`
      INSERT OR IGNORE INTO duty_records (
        employee_id, attendance_date, route_subject, matched_route,
        route_relation_type, base_work_hours, extra_work_hours,
        total_work_hours, route_ratio, calculation_details,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
        CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP)
    `);
    
    const checkExistingStmt = db.prepare(`
      SELECT id FROM duty_records 
      WHERE employee_id = ? AND attendance_date = ? AND route_subject = ?
    `);
    
    // 处理每条记录
    for (const record of attendanceRecords) {
        try {
          processedCount++;

        // 每处理1000条记录检查一次数据库状态
        if (processedCount % 1000 === 0) {
          const currentCount = db.prepare('SELECT COUNT(*) as count FROM duty_records').get() as { count: number };
          console.log(`处理进度: ${processedCount}/${attendanceRecords.length}, 数据库记录数: ${currentCount.count}, 创建: ${createdCount}, 跳过: ${skippedCount}`);
        }
        
        // 检查是否已存在（如果不强制重新生成）
        if (!forceRegenerate) {
          const existing = checkExistingStmt.get(
            record.employee_id, 
            record.attendance_date, 
            record.route_subject
          );
          
          if (existing) {
            skippedCount++;
            continue;
          }
        }
        
        // 获取匹配结果
        const matchResult = matchResults.get(record.route_subject);
        if (!matchResult) {
          console.warn(`无法匹配交路: ${record.route_subject}`);
          continue;
        }
        
        // 获取基础交路工时
        const baseWorkHours = matchResult.matchedRoute 
          ? routeWorkHoursCache.get(matchResult.matchedRoute)
          : null;
        
        // 计算值乘工时
        const dutyWorkHours = calculateDutyWorkHours(
          record.route_subject,
          matchResult,
          baseWorkHours,
          allTrains
        );

        // 在计算详情中添加预处理信息
        if (dutyWorkHours.calculationDetails) {
          dutyWorkHours.calculationDetails.originalRouteSubject = record.original_route_subject;
          dutyWorkHours.calculationDetails.preprocessed = record.original_route_subject !== record.route_subject;
        }
        
        // 检查记录是否已存在
        const wasExisting = checkExistingStmt.get(
          record.employee_id,
          record.attendance_date,
          record.route_subject
        );

        // 插入记录（如果已存在则忽略）
        const insertResult = insertStmt.run(
          record.employee_id,
          record.attendance_date,
          record.route_subject,
          dutyWorkHours.matchedRoute,
          dutyWorkHours.relationType,
          dutyWorkHours.baseWorkHours,
          dutyWorkHours.extraWorkHours,
          dutyWorkHours.totalWorkHours,
          dutyWorkHours.routeRatio,
          JSON.stringify(dutyWorkHours.calculationDetails)
        );

        // 根据插入结果统计
        if (insertResult.changes > 0) {
          createdCount++;
          if (createdCount <= 5) {
            console.log(`成功插入记录 ${createdCount}:`, {
              employee_id: record.employee_id,
              route_subject: record.route_subject,
              insertResult
            });
          }
        } else {
          skippedCount++; // 记录已存在，被忽略
          if (skippedCount <= 5) {
            console.log(`跳过重复记录 ${skippedCount}:`, {
              employee_id: record.employee_id,
              route_subject: record.route_subject
            });
          }
        }
        
      } catch (error) {
        console.error(`处理记录失败:`, {
          employee_id: record.employee_id,
          attendance_date: record.attendance_date,
          route_subject: record.route_subject,
          original_route_subject: record.original_route_subject,
          error: error instanceof Error ? error.message : error,
          stack: error instanceof Error ? error.stack : undefined
        });
        skippedCount++;
      }
    }
    
    // 验证数据库中的实际记录数
    const finalRecordCount = db.prepare('SELECT COUNT(*) as count FROM duty_records').get() as { count: number };

    console.log(`值乘记录生成完成: 处理${processedCount}条，创建${createdCount}条，更新${updatedCount}条，跳过${skippedCount}条`);
    console.log(`数据库中实际记录数: ${finalRecordCount.count}`);

    // 如果数据不一致，记录详细信息
    if (finalRecordCount.count !== createdCount) {
      console.error(`❌ 数据不一致警告: 统计显示创建${createdCount}条，但数据库中只有${finalRecordCount.count}条`);
      console.error(`处理统计: 处理${processedCount}, 创建${createdCount}, 跳过${skippedCount}`);
    }

    return NextResponse.json({
      success: true,
      message: '值乘记录生成完成',
      data: {
        processedCount,
        createdCount,
        updatedCount,
        skippedCount,
        totalAttendanceRecords: attendanceRecords.length,
        uniqueDutyRoutes: dutyRoutes.length,
        availableRoutes: routes.length,
        routeWorkHoursCacheSize: routeWorkHoursCache.size,
        actualRecordCount: finalRecordCount.count, // 添加实际记录数
        dataConsistency: finalRecordCount.count === createdCount, // 数据一致性检查
        preprocessing: {
          totalRoutes: preprocessingAnalysis.totalRoutes,
          modifiedRoutes: preprocessingAnalysis.modifiedRoutes,
          modificationRate: `${preprocessingAnalysis.modificationRate.toFixed(1)}%`,
          examples: preprocessingAnalysis.examples.slice(0, 3)
        }
      }
    });
    
  } catch (error) {
    console.error('生成值乘记录失败:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '生成值乘记录失败'
    }, { status: 500 });
  }
}
