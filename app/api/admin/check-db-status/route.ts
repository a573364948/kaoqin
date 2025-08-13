import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const db = getDb();
    
    // 检查各个表的记录数
    const attendanceCount = db.prepare('SELECT COUNT(*) as count FROM attendance_records').get() as { count: number };
    const dutyCount = db.prepare('SELECT COUNT(*) as count FROM duty_records').get() as { count: number };
    const employeeCount = db.prepare('SELECT COUNT(*) as count FROM employees').get() as { count: number };
    const trainCount = db.prepare('SELECT COUNT(*) as count FROM trains').get() as { count: number };
    
    // 获取一些样本数据
    const sampleAttendance = db.prepare(`
      SELECT attendance_subject, COUNT(*) as count 
      FROM attendance_records 
      WHERE attendance_subject IS NOT NULL 
      GROUP BY attendance_subject 
      ORDER BY count DESC 
      LIMIT 5
    `).all();
    
    const sampleDuty = db.prepare(`
      SELECT route_subject, COUNT(*) as count 
      FROM duty_records 
      GROUP BY route_subject 
      ORDER BY count DESC 
      LIMIT 5
    `).all();
    
    return NextResponse.json({
      success: true,
      message: '数据库状态检查完成',
      tableCounts: {
        attendance_records: attendanceCount.count,
        duty_records: dutyCount.count,
        employees: employeeCount.count,
        trains: trainCount.count
      },
      sampleData: {
        attendance: sampleAttendance,
        duty: sampleDuty
      },
      status: {
        hasAttendanceData: attendanceCount.count > 0,
        hasDutyData: dutyCount.count > 0,
        hasEmployeeData: employeeCount.count > 0,
        hasTrainData: trainCount.count > 0
      }
    });
    
  } catch (error) {
    console.error('检查数据库状态失败:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '检查失败'
    }, { status: 500 });
  }
}
