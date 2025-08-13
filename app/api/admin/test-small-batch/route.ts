import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { preprocessRouteSubject } from '@/lib/route-preprocessing';

export async function GET(request: NextRequest) {
  try {
    const db = getDb();
    
    console.log('开始小批量测试...');
    
    // 1. 清空数据库
    db.prepare('DELETE FROM duty_records').run();
    
    // 2. 获取少量考勤记录进行测试
    const attendanceQuery = `
      SELECT 
        ar.id,
        ar.employee_id,
        ar.attendance_date,
        ar.attendance_subject as route_subject
      FROM attendance_records ar
      WHERE ar.attendance_subject IS NOT NULL 
        AND ar.attendance_subject != ''
        AND ar.attendance_date BETWEEN '2025-07-01' AND '2025-07-02'
      LIMIT 10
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
    
    // 4. 准备插入语句
    const insertStmt = db.prepare(`
      INSERT INTO duty_records (
        employee_id, attendance_date, route_subject, matched_route,
        route_relation_type, base_work_hours, extra_work_hours,
        total_work_hours, route_ratio, calculation_details,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    // 5. 插入记录
    let insertedCount = 0;
    let errorCount = 0;
    const errors = [];
    
    for (const record of attendanceRecords) {
      try {
        const calculationDetails = {
          originalRouteSubject: record.original_route_subject,
          preprocessed: record.original_route_subject !== record.route_subject,
          calculationMethod: '小批量测试'
        };
        
        const result = insertStmt.run(
          record.employee_id,
          record.attendance_date,
          record.route_subject,
          record.route_subject, // 简化：匹配交路就是处理后的交路
          'exact', // 简化：都设为完全匹配
          10.0, // 简化：固定工时
          0.0,
          10.0,
          1.0,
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
    
    // 6. 验证结果
    const finalCount = db.prepare('SELECT COUNT(*) as count FROM duty_records').get() as { count: number };
    
    // 7. 获取插入的记录样本
    const sampleRecords = db.prepare(`
      SELECT 
        dr.*,
        e.name as employee_name
      FROM duty_records dr
      LEFT JOIN employees e ON dr.employee_id = e.id
      LIMIT 5
    `).all();
    
    return NextResponse.json({
      success: true,
      message: '小批量测试完成',
      results: {
        attendanceRecords: attendanceRecords.length,
        insertedCount,
        errorCount,
        finalCount: finalCount.count,
        preprocessingResults: preprocessingResults.filter(r => r.changed)
      },
      sampleRecords,
      errors: errors.slice(0, 3), // 只显示前3个错误
      validation: {
        dataIntegrity: finalCount.count === insertedCount,
        preprocessingWorking: preprocessingResults.some(r => r.changed)
      }
    });
    
  } catch (error) {
    console.error('❌ 小批量测试失败:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '未知错误'
    }, { status: 500 });
  }
}
