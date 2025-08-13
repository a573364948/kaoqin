import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const db = getDb();
    
    // 检查duty_records表结构
    const tableInfo = db.prepare("PRAGMA table_info(duty_records)").all();
    
    // 检查表是否存在
    const tableExists = db.prepare(`
      SELECT name FROM sqlite_master 
      WHERE type='table' AND name='duty_records'
    `).get();
    
    // 尝试一个简单的插入测试
    let insertTest = null;
    try {
      const testInsert = db.prepare(`
        INSERT INTO duty_records (
          employee_id, attendance_date, route_subject, matched_route,
          route_relation_type, base_work_hours, extra_work_hours,
          total_work_hours, route_ratio, calculation_details,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      
      testInsert.run(
        1, // employee_id
        '2025-07-01', // attendance_date
        'TEST/ROUTE', // route_subject
        'TEST/ROUTE', // matched_route
        'exact', // route_relation_type
        10.0, // base_work_hours
        0.0, // extra_work_hours
        10.0, // total_work_hours
        1.0, // route_ratio
        '{}', // calculation_details
        new Date().toISOString(), // created_at
        new Date().toISOString() // updated_at
      );
      
      insertTest = { success: true, message: '测试插入成功' };
      
      // 删除测试记录
      db.prepare("DELETE FROM duty_records WHERE route_subject = 'TEST/ROUTE'").run();
      
    } catch (insertError) {
      insertTest = { 
        success: false, 
        error: insertError instanceof Error ? insertError.message : '插入测试失败' 
      };
    }
    
    return NextResponse.json({
      success: true,
      message: '表结构检查完成',
      tableExists: !!tableExists,
      tableInfo,
      insertTest,
      debug: {
        tableColumns: tableInfo.map((col: any) => col.name),
        expectedColumns: [
          'id', 'employee_id', 'attendance_date', 'route_subject', 
          'matched_route', 'route_relation_type', 'base_work_hours', 
          'extra_work_hours', 'total_work_hours', 'route_ratio', 
          'calculation_details', 'created_at', 'updated_at'
        ]
      }
    });
    
  } catch (error) {
    console.error('检查表结构失败:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '检查失败'
    }, { status: 500 });
  }
}
