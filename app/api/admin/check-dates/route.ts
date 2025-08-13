import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const db = getDb();
    
    // 检查考勤数据中的日期分布（包括6月数据）
    console.log('检查考勤数据日期分布...');
    const attendanceDates = db.prepare(`
      SELECT attendance_date, COUNT(*) as count
      FROM attendance_records
      WHERE attendance_date IS NOT NULL
      GROUP BY attendance_date
      ORDER BY attendance_date DESC
      LIMIT 20
    `).all();

    // 检查6月份考勤数据
    const juneAttendance = db.prepare(`
      SELECT attendance_date, COUNT(*) as count
      FROM attendance_records
      WHERE attendance_date LIKE '2025-06%'
        AND attendance_subject IS NOT NULL
        AND attendance_subject != ''
      GROUP BY attendance_date
      ORDER BY attendance_date DESC
    `).all();
    
    // 检查值乘记录中的日期分布
    console.log('检查值乘记录日期分布...');
    const dutyDates = db.prepare(`
      SELECT attendance_date, COUNT(*) as count 
      FROM duty_records 
      WHERE attendance_date IS NOT NULL 
      GROUP BY attendance_date 
      ORDER BY attendance_date DESC 
      LIMIT 10
    `).all();
    
    // 检查最近的考勤记录样本
    console.log('检查最近的考勤记录...');
    const recentAttendance = db.prepare(`
      SELECT employee_id, attendance_date, attendance_subject 
      FROM attendance_records 
      WHERE attendance_subject IS NOT NULL 
      ORDER BY id DESC 
      LIMIT 5
    `).all();
    
    // 检查最近的值乘记录样本
    console.log('检查最近的值乘记录...');
    const recentDuty = db.prepare(`
      SELECT employee_id, attendance_date, route_subject 
      FROM duty_records 
      ORDER BY id DESC 
      LIMIT 5
    `).all();
    
    // 检查表记录总数
    const attendanceCount = db.prepare('SELECT COUNT(*) as count FROM attendance_records').get() as { count: number };
    const dutyCount = db.prepare('SELECT COUNT(*) as count FROM duty_records').get() as { count: number };
    
    return NextResponse.json({
      success: true,
      message: '日期数据检查完成',
      data: {
        attendanceDates,
        dutyDates,
        juneAttendance,
        recentAttendance,
        recentDuty,
        counts: {
          attendance: attendanceCount.count,
          duty: dutyCount.count
        }
      }
    });
    
  } catch (error) {
    console.error('检查日期数据失败:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '检查日期数据失败'
    }, { status: 500 });
  }
}
