import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { preprocessRouteSubject } from '@/lib/route-preprocessing';
import { findBestRouteMatch } from '@/lib/route-matching';
import { calculateDutyWorkHours, TrainInfo } from '@/lib/work-hours-calculation';

export async function GET(request: NextRequest) {
  try {
    const db = getDb();
    
    console.log('开始调试生成过程...');
    
    // 1. 清空数据库
    db.prepare('DELETE FROM duty_records').run();
    
    // 2. 获取少量考勤记录进行调试
    const attendanceQuery = `
      SELECT 
        ar.id,
        ar.employee_id,
        ar.attendance_date,
        ar.attendance_subject as route_subject
      FROM attendance_records ar
      WHERE ar.attendance_subject IS NOT NULL 
        AND ar.attendance_subject != ''
        AND ar.attendance_date BETWEEN '2025-07-01' AND '2025-07-01'
      LIMIT 3
    `;
    
    const attendanceRecords = db.prepare(attendanceQuery).all();
    console.log(`获取到 ${attendanceRecords.length} 条考勤记录进行调试`);
    
    // 3. 应用预处理
    attendanceRecords.forEach((record: any) => {
      const originalRoute = record.route_subject;
      const processedRoute = preprocessRouteSubject(originalRoute);
      record.route_subject = processedRoute;
      record.original_route_subject = originalRoute;
      
      console.log(`预处理: "${originalRoute}" -> "${processedRoute}"`);
    });
    
    // 4. 获取车底交路数据
    const routesQuery = `
      SELECT DISTINCT rolling_stock_route
      FROM trains 
      WHERE rolling_stock_route IS NOT NULL 
        AND rolling_stock_route != ''
    `;
    
    const routes = db.prepare(routesQuery).all().map((row: any) => row.rolling_stock_route);
    console.log(`找到 ${routes.length} 个车底交路`);
    
    // 5. 获取车次信息
    const trainsQuery = `
      SELECT
        train_number,
        departure_time,
        arrival_time,
        origin_station,
        destination_station,
        rolling_stock_route,
        duration_minutes
      FROM trains
      WHERE rolling_stock_route IS NOT NULL
    `;

    const allTrains = db.prepare(trainsQuery).all().map((train: any) => ({
      trainNumber: train.train_number,
      departureTime: train.departure_time,
      arrivalTime: train.arrival_time,
      departureStation: train.origin_station,
      arrivalStation: train.destination_station,
      rollingStockRoute: train.rolling_stock_route,
      durationMinutes: train.duration_minutes
    }));
    
    console.log(`找到 ${allTrains.length} 个车次信息`);
    
    // 6. 准备插入语句
    const insertStmt = db.prepare(`
      INSERT OR IGNORE INTO duty_records (
        employee_id, attendance_date, route_subject, matched_route,
        route_relation_type, base_work_hours, extra_work_hours,
        total_work_hours, route_ratio, calculation_details,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    const checkExistingStmt = db.prepare(`
      SELECT id FROM duty_records 
      WHERE employee_id = ? AND attendance_date = ? AND route_subject = ?
    `);
    
    // 7. 处理每条记录
    const results = [];
    let insertedCount = 0;
    let skippedCount = 0;
    let errorCount = 0;
    
    for (const record of attendanceRecords) {
      try {
        console.log(`\n处理记录: 员工${record.employee_id}, 日期${record.attendance_date}, 交路${record.route_subject}`);
        
        // 检查是否已存在
        const existing = checkExistingStmt.get(
          record.employee_id,
          record.attendance_date,
          record.route_subject
        );
        
        if (existing) {
          console.log('记录已存在，跳过');
          skippedCount++;
          continue;
        }
        
        // 匹配交路
        const matchResult = findBestRouteMatch(record.route_subject, routes);
        console.log('匹配结果:', matchResult);
        
        // 计算工时
        const dutyWorkHours = calculateDutyWorkHours(
          record.route_subject,
          matchResult,
          10.0, // 基础工时
          allTrains
        );
        
        console.log('工时计算结果:', dutyWorkHours);
        
        // 添加预处理信息
        if (dutyWorkHours.calculationDetails) {
          dutyWorkHours.calculationDetails.originalRouteSubject = record.original_route_subject;
          dutyWorkHours.calculationDetails.preprocessed = record.original_route_subject !== record.route_subject;
        }
        
        // 插入记录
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
          JSON.stringify(dutyWorkHours.calculationDetails),
          new Date().toISOString(),
          new Date().toISOString()
        );
        
        console.log('插入结果:', insertResult);
        
        if (insertResult.changes > 0) {
          insertedCount++;
          console.log('插入成功');
        } else {
          skippedCount++;
          console.log('插入被忽略（可能重复）');
        }
        
        results.push({
          employee_id: record.employee_id,
          route_subject: record.route_subject,
          original_route: record.original_route_subject,
          matched_route: dutyWorkHours.matchedRoute,
          relation_type: dutyWorkHours.relationType,
          total_work_hours: dutyWorkHours.totalWorkHours,
          insert_result: insertResult
        });
        
      } catch (error) {
        console.error('处理记录失败:', error);
        errorCount++;
        results.push({
          employee_id: record.employee_id,
          route_subject: record.route_subject,
          error: error instanceof Error ? error.message : error
        });
      }
    }
    
    // 8. 验证最终结果
    const finalCount = db.prepare('SELECT COUNT(*) as count FROM duty_records').get() as { count: number };
    console.log(`最终数据库记录数: ${finalCount.count}`);
    
    return NextResponse.json({
      success: true,
      message: '调试生成过程完成',
      summary: {
        attendanceRecords: attendanceRecords.length,
        insertedCount,
        skippedCount,
        errorCount,
        finalCount: finalCount.count,
        dataConsistency: finalCount.count === insertedCount
      },
      results,
      debug: {
        routesAvailable: routes.length,
        trainsAvailable: allTrains.length,
        processingWorking: results.length > 0,
        insertWorking: finalCount.count > 0
      }
    });
    
  } catch (error) {
    console.error('❌ 调试生成过程失败:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '未知错误'
    }, { status: 500 });
  }
}
