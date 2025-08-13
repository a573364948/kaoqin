import { NextResponse, NextRequest } from 'next/server';
import { getDb } from '@/lib/db';

// 添加dynamic配置以支持动态路由
export const dynamic = 'force-dynamic';

// 获取仪表板统计数据
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;

  try {
    const db = getDb();
    const trendDays = parseInt(searchParams.get('trendDays') || '7');
    const currentDate = new Date().toISOString().split('T')[0];

    // 获取总人数
    const totalPersonnelResult = db.prepare(`
      SELECT COUNT(DISTINCT employee_id) as total
      FROM employees
      WHERE status = 'active'
    `).get();
    const totalPersonnel = totalPersonnelResult?.total || 0;

    // 获取今日考勤统计
    const todayStats = db.prepare(`
      SELECT
        COUNT(*) as total_records,
        COUNT(CASE WHEN result = '正常' THEN 1 END) as normal_count,
        COUNT(CASE WHEN result != '正常' THEN 1 END) as abnormal_count
      FROM attendance_records
      WHERE DATE(attendance_date) = ?
    `).get(currentDate);

    const normalAttendance = todayStats?.normal_count || 0;
    const abnormalAttendance = todayStats?.abnormal_count || 0;
    const totalRecords = todayStats?.total_records || 0;
    const attendanceRate = totalRecords > 0 ? (normalAttendance / totalRecords * 100) : 0;
    const failureRate = totalRecords > 0 ? (abnormalAttendance / totalRecords * 100) : 0;

    // 获取失败原因分布
    const failureReasons = db.prepare(`
      SELECT result, COUNT(*) as count
      FROM attendance_records
      WHERE DATE(attendance_date) = ? AND result != '正常'
      GROUP BY result
      ORDER BY count DESC
      LIMIT 10
    `).all(currentDate);

    // 获取趋势数据
    const trendData = [];
    const trendStmt = db.prepare(`
      SELECT
        COUNT(*) as total_records,
        COUNT(CASE WHEN result = '正常' THEN 1 END) as normal_count,
        COUNT(CASE WHEN result != '正常' THEN 1 END) as abnormal_count
      FROM attendance_records
      WHERE DATE(attendance_date) = ?
    `);

    for (let i = trendDays - 1; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];

      const dayStats = trendStmt.get(dateStr);

      const dayTotal = dayStats?.total_records || 0;
      const dayNormal = dayStats?.normal_count || 0;
      const dayAbnormal = dayStats?.abnormal_count || 0;

      trendData.push({
        date: dateStr,
        attendanceRate: dayTotal > 0 ? (dayNormal / dayTotal * 100) : 0,
        failureRate: dayTotal > 0 ? (dayAbnormal / dayTotal * 100) : 0
      });
    }

    return NextResponse.json({
      date: currentDate,
      stats: {
        totalPersonnel,
        attendanceRate: Math.round(attendanceRate * 10) / 10,
        failureRate: Math.round(failureRate * 10) / 10,
        normalAttendance,
        abnormalAttendance
      },
      failureReasons,
      trend: trendData,
      departmentComparison: [],
      timePeriodAnalysis: []
    });

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: 'Failed to fetch dashboard data', details: errorMessage }, { status: 500 });
  }
}