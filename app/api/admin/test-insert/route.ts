import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const db = getDb();
    
    console.log('开始测试插入...');
    
    // 1. 检查当前记录数
    const beforeCount = db.prepare('SELECT COUNT(*) as count FROM duty_records').get() as { count: number };
    console.log(`插入前记录数: ${beforeCount.count}`);
    
    // 2. 准备插入语句
    const insertStmt = db.prepare(`
      INSERT INTO duty_records (
        employee_id, attendance_date, route_subject, matched_route,
        route_relation_type, base_work_hours, extra_work_hours,
        total_work_hours, route_ratio, calculation_details,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    // 3. 插入测试记录
    const testRecord = {
      employee_id: 1,
      attendance_date: '2025-07-01',
      route_subject: 'K411/K412', // 预处理后的数据
      matched_route: 'K411/K412',
      route_relation_type: 'exact',
      base_work_hours: 31.5,
      extra_work_hours: 0.0,
      total_work_hours: 31.5,
      route_ratio: 1.0,
      calculation_details: JSON.stringify({
        originalRouteSubject: 'K411/K411/K412/K412',
        preprocessed: true,
        calculationMethod: '测试插入'
      }),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    
    console.log('插入测试记录:', testRecord);
    
    const result = insertStmt.run(
      testRecord.employee_id,
      testRecord.attendance_date,
      testRecord.route_subject,
      testRecord.matched_route,
      testRecord.route_relation_type,
      testRecord.base_work_hours,
      testRecord.extra_work_hours,
      testRecord.total_work_hours,
      testRecord.route_ratio,
      testRecord.calculation_details,
      testRecord.created_at,
      testRecord.updated_at
    );
    
    console.log('插入结果:', result);
    
    // 4. 检查插入后记录数
    const afterCount = db.prepare('SELECT COUNT(*) as count FROM duty_records').get() as { count: number };
    console.log(`插入后记录数: ${afterCount.count}`);
    
    // 5. 查询刚插入的记录
    const insertedRecord = db.prepare(`
      SELECT * FROM duty_records 
      WHERE employee_id = ? AND attendance_date = ? AND route_subject = ?
    `).get(testRecord.employee_id, testRecord.attendance_date, testRecord.route_subject);
    
    console.log('查询到的记录:', insertedRecord);
    
    return NextResponse.json({
      success: true,
      message: '测试插入完成',
      results: {
        beforeCount: beforeCount.count,
        afterCount: afterCount.count,
        insertResult: result,
        insertedRecord,
        recordsAdded: afterCount.count - beforeCount.count
      },
      testRecord
    });
    
  } catch (error) {
    console.error('❌ 测试插入失败:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '未知错误'
    }, { status: 500 });
  }
}
