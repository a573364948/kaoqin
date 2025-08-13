import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { preprocessRouteSubject } from '@/lib/route-preprocessing';
import { findBestRouteMatch } from '@/lib/route-matching';
import { calculateDutyWorkHours } from '@/lib/work-hours-calculation';

export async function GET(request: NextRequest) {
  try {
    const db = getDb();
    
    console.log('开始直接测试...');
    
    // 1. 清空数据库
    db.prepare('DELETE FROM duty_records').run();
    const afterClear = db.prepare('SELECT COUNT(*) as count FROM duty_records').get() as { count: number };
    console.log(`清空后记录数: ${afterClear.count}`);
    
    // 2. 获取少量考勤记录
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
      LIMIT 5
    `;
    
    const attendanceRecords = db.prepare(attendanceQuery).all();
    console.log(`获取到 ${attendanceRecords.length} 条考勤记录`);
    
    // 3. 应用预处理
    const preprocessingResults = [];
    attendanceRecords.forEach((record: any) => {
      const originalRoute = record.route_subject;
      const processedRoute = preprocessRouteSubject(originalRoute);
      const changed = originalRoute !== processedRoute;
      
      record.route_subject = processedRoute;
      record.original_route_subject = originalRoute;
      
      preprocessingResults.push({
        original: originalRoute,
        processed: processedRoute,
        changed
      });
      
      if (changed) {
        console.log(`预处理: "${originalRoute}" -> "${processedRoute}"`);
      }
    });
    
    // 4. 跳过车底交路数据，简化测试
    
    // 5. 准备插入语句
    const insertStmt = db.prepare(`
      INSERT INTO duty_records (
        employee_id, attendance_date, route_subject, matched_route,
        route_relation_type, base_work_hours, extra_work_hours,
        total_work_hours, route_ratio, calculation_details,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    // 6. 处理每条记录
    let insertedCount = 0;
    let errorCount = 0;
    const errors = [];
    
    for (const record of attendanceRecords) {
      try {
        // 简化：使用固定的工时计算
        const calculationDetails = {
          originalRouteSubject: record.original_route_subject,
          preprocessed: record.original_route_subject !== record.route_subject,
          calculationMethod: '直接测试'
        };
        
        const result = insertStmt.run(
          record.employee_id,
          record.attendance_date,
          record.route_subject,
          record.route_subject, // 匹配交路
          'exact', // 关系类型
          10.0, // 基础工时
          0.0, // 额外工时
          10.0, // 总工时
          1.0, // 交路比例
          JSON.stringify(calculationDetails),
          new Date().toISOString(),
          new Date().toISOString()
        );
        
        console.log(`插入记录 ${record.employee_id}:`, result);
        insertedCount++;
        
      } catch (error) {
        console.error(`插入失败:`, record, error);
        errorCount++;
        errors.push({
          record,
          error: error instanceof Error ? error.message : error
        });
      }
    }
    
    // 7. 检查最终结果
    const finalCount = db.prepare('SELECT COUNT(*) as count FROM duty_records').get() as { count: number };
    console.log(`最终数据库记录数: ${finalCount.count}`);
    
    // 8. 获取插入的记录
    const insertedRecords = db.prepare(`
      SELECT 
        dr.*,
        e.name as employee_name
      FROM duty_records dr
      LEFT JOIN employees e ON dr.employee_id = e.id
      LIMIT 5
    `).all();
    
    return NextResponse.json({
      success: true,
      message: '直接测试完成',
      results: {
        attendanceRecords: attendanceRecords.length,
        insertedCount,
        errorCount,
        finalCount: finalCount.count,
        dataConsistency: finalCount.count === insertedCount
      },
      preprocessingResults: preprocessingResults.filter(r => r.changed),
      insertedRecords,
      errors: errors.slice(0, 3),
      validation: {
        preprocessingWorking: preprocessingResults.some(r => r.changed),
        insertWorking: finalCount.count > 0,
        dataIntegrity: finalCount.count === insertedCount
      }
    });
    
  } catch (error) {
    console.error('❌ 直接测试失败:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '未知错误'
    }, { status: 500 });
  }
}
