import { NextResponse, NextRequest } from 'next/server';
import { getDb } from '@/lib/db';

// 添加dynamic配置以支持动态路由
export const dynamic = 'force-dynamic';

// 获取一周的日期范围
function getWeekDateRange(date: string) {
  const targetDate = new Date(date);
  const dayOfWeek = targetDate.getDay();
  const diff = dayOfWeek === 0 ? -6 : 1 - dayOfWeek; // 调整到周一
  
  const monday = new Date(targetDate);
  monday.setDate(targetDate.getDate() + diff);
  
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  
  return {
    start: monday.toISOString().split('T')[0],
    end: sunday.toISOString().split('T')[0],
    dates: Array.from({ length: 7 }, (_, i) => {
      const date = new Date(monday);
      date.setDate(monday.getDate() + i);
      return date.toISOString().split('T')[0];
    })
  };
}

// 生成周考勤汇总报表
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const date = searchParams.get('date') || new Date().toISOString().split('T')[0];
  
  try {
    const db = await getDb();
    const weekRange = getWeekDateRange(date);
    
    // 1. 获取本周汇总数据
    const weekSummary = await db.get(`
      SELECT 
        COUNT(DISTINCT e.id) as total_employees,
        COUNT(ar.id) as total_records,
        COUNT(CASE WHEN ar.result = '正常' THEN 1 END) as normal_records,
        COUNT(CASE WHEN ar.result NOT IN ('正常', '缺勤') THEN 1 END) as abnormal_records,
        COUNT(CASE WHEN ar.result = '缺勤' THEN 1 END) as absent_records
      FROM employees e
      LEFT JOIN attendance_records ar ON e.id = ar.employee_id 
        AND ar.attendance_date BETWEEN ? AND ?
      WHERE e.status = 'active'
    `, [weekRange.start, weekRange.end]);
    
    // 2. 获取每日趋势数据
    const dailyTrends = await db.all(`
      SELECT 
        dates.date,
        COUNT(DISTINCT e.id) as total_employees,
        COUNT(ar.id) as total_records,
        COUNT(CASE WHEN ar.result = '正常' THEN 1 END) as normal_count,
        COUNT(CASE WHEN ar.result NOT IN ('正常', '缺勤') THEN 1 END) as abnormal_count,
        COUNT(CASE WHEN ar.result = '缺勤' THEN 1 END) as absent_count
      FROM (
        SELECT ? as date UNION ALL
        SELECT ? UNION ALL
        SELECT ? UNION ALL
        SELECT ? UNION ALL
        SELECT ? UNION ALL
        SELECT ? UNION ALL
        SELECT ?
      ) dates
      CROSS JOIN employees e
      LEFT JOIN attendance_records ar ON e.id = ar.employee_id AND ar.attendance_date = dates.date
      WHERE e.status = 'active'
      GROUP BY dates.date
      ORDER BY dates.date
    `, weekRange.dates);
    
    // 3. 获取上周对比数据
    const lastWeekRange = getWeekDateRange(
      new Date(new Date(weekRange.start).getTime() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
    );
    
    // 4. 按车队统计周数据
    const squadWeekStats = await db.all(`
      SELECT 
        s.id as squad_id,
        s.name as squad_name,
        COUNT(DISTINCT e.id) * 7 as total_checks,
        COUNT(DISTINCT ar.employee_id || ar.attendance_date) as actual_checks,
        COUNT(DISTINCT CASE WHEN ar.result = '正常' THEN ar.employee_id || ar.attendance_date END) as normal_checks,
        COUNT(DISTINCT CASE WHEN ar.result NOT IN ('正常', '缺勤') THEN ar.employee_id || ar.attendance_date END) as abnormal_checks,
        COUNT(DISTINCT e.id) as employee_count
      FROM squads s
      LEFT JOIN employees e ON s.id = e.squad_id AND e.status = 'active'
      LEFT JOIN attendance_records ar ON e.id = ar.employee_id 
        AND ar.attendance_date BETWEEN ? AND ?
      GROUP BY s.id, s.name
      ORDER BY s.name
    `, [weekRange.start, weekRange.end]);
    
    // 5. 获取异常集中的部门（异常率超过10%）
    const abnormalSquads = await db.all(`
      SELECT 
        s.name as squad_name,
        COUNT(DISTINCT e.id) as total_employees,
        COUNT(DISTINCT CASE WHEN ar.result NOT IN ('正常', '缺勤') THEN ar.employee_id || ar.attendance_date END) as abnormal_count,
        ROUND(COUNT(DISTINCT CASE WHEN ar.result NOT IN ('正常', '缺勤') THEN ar.employee_id || ar.attendance_date END) * 100.0 / 
              (COUNT(DISTINCT e.id) * 7), 1) as abnormal_rate
      FROM squads s
      JOIN employees e ON s.id = e.squad_id AND e.status = 'active'
      LEFT JOIN attendance_records ar ON e.id = ar.employee_id 
        AND ar.attendance_date BETWEEN ? AND ?
      GROUP BY s.id, s.name
      HAVING abnormal_rate > 10
      ORDER BY abnormal_rate DESC
    `, [weekRange.start, weekRange.end]);
    
    // 6. 获取连续异常的人员（3天及以上）
    const continuousAbnormal = await db.all(`
      WITH abnormal_days AS (
        SELECT 
          e.employee_id,
          e.name,
          s.name as squad_name,
          t.name as team_name,
          ar.attendance_date,
          ar.result,
          ROW_NUMBER() OVER (PARTITION BY e.id ORDER BY ar.attendance_date) -
          JULIANDAY(ar.attendance_date) as grp
        FROM employees e
        JOIN squads s ON e.squad_id = s.id
        JOIN teams t ON e.team_id = t.id
        JOIN attendance_records ar ON e.id = ar.employee_id
        WHERE ar.attendance_date BETWEEN ? AND ?
          AND ar.result != '正常'
      )
      SELECT 
        employee_id,
        name,
        squad_name,
        team_name,
        COUNT(*) as abnormal_days,
        GROUP_CONCAT(attendance_date, ', ') as dates
      FROM abnormal_days
      GROUP BY employee_id, name, squad_name, team_name, grp
      HAVING COUNT(*) >= 3
      ORDER BY abnormal_days DESC
    `, [weekRange.start, weekRange.end]);
    
    // 7. 获取本周异常次数最多的前10名员工
    const topAbnormalEmployees = await db.all(`
      SELECT 
        e.employee_id,
        e.name,
        s.name as squad_name,
        t.name as team_name,
        COUNT(CASE WHEN ar.result NOT IN ('正常', '缺勤') THEN 1 END) as abnormal_count,
        COUNT(CASE WHEN ar.result = '缺勤' THEN 1 END) as absent_count,
        COUNT(CASE WHEN ar.result != '正常' THEN 1 END) as total_problem_count,
        GROUP_CONCAT(
          CASE 
            WHEN ar.result = '缺勤' THEN '缺勤'
            WHEN ar.sequence = 1 THEN '出乘异常'
            WHEN ar.sequence = 2 THEN '途中异常'
            WHEN ar.sequence = 3 THEN '退乘异常'
          END || '(' || ar.attendance_date || ')', 
          ', '
        ) as problem_details
      FROM employees e
      JOIN squads s ON e.squad_id = s.id
      JOIN teams t ON e.team_id = t.id
      JOIN attendance_records ar ON e.id = ar.employee_id
      WHERE ar.attendance_date BETWEEN ? AND ?
        AND ar.result != '正常'
      GROUP BY e.id, e.employee_id, e.name, s.name, t.name
      ORDER BY total_problem_count DESC
      LIMIT 10
    `, [weekRange.start, weekRange.end]);
    
    // 8. 获取每日各车队出勤率（用于对比图表）
    const squadDailyTrends = await db.all(`
      SELECT 
        dates.date,
        s.name as squad_name,
        COUNT(DISTINCT e.id) as total_employees,
        COUNT(DISTINCT CASE WHEN ar.result = '正常' THEN ar.employee_id END) as normal_count,
        ROUND(COUNT(DISTINCT CASE WHEN ar.result = '正常' THEN ar.employee_id END) * 100.0 / 
              COUNT(DISTINCT e.id), 1) as attendance_rate
      FROM (
        SELECT ? as date UNION ALL
        SELECT ? UNION ALL
        SELECT ? UNION ALL
        SELECT ? UNION ALL
        SELECT ? UNION ALL
        SELECT ? UNION ALL
        SELECT ?
      ) dates
      CROSS JOIN squads s
      LEFT JOIN employees e ON s.id = e.squad_id AND e.status = 'active'
      LEFT JOIN attendance_records ar ON e.id = ar.employee_id AND ar.attendance_date = dates.date
      GROUP BY dates.date, s.id, s.name
      ORDER BY dates.date, s.name
    `, weekRange.dates);
    
    // 9. 获取异常时段分布
    const abnormalTimeDistribution = await db.all(`
      SELECT 
        ar.sequence,
        CASE 
          WHEN ar.sequence = 1 THEN '出乘'
          WHEN ar.sequence = 2 THEN '途中'
          WHEN ar.sequence = 3 THEN '退乘'
        END as sequence_name,
        COUNT(*) as abnormal_count
      FROM attendance_records ar
      WHERE ar.attendance_date BETWEEN ? AND ?
        AND ar.result NOT IN ('正常', '缺勤')
      GROUP BY ar.sequence
      ORDER BY ar.sequence
    `, [weekRange.start, weekRange.end]);
    
    // 计算统计数据
    const totalRecords = weekSummary?.total_records || 0;
    const normalRecords = weekSummary?.normal_records || 0;
    const abnormalRecords = weekSummary?.abnormal_records || 0;
    const absentRecords = weekSummary?.absent_records || 0;
    
    const weekAttendanceRate = totalRecords > 0 ? ((normalRecords / totalRecords) * 100).toFixed(1) : '0';
    const weekAbnormalRate = totalRecords > 0 ? ((abnormalRecords / totalRecords) * 100).toFixed(1) : '0';
    const weekAbsentRate = totalRecords > 0 ? ((absentRecords / totalRecords) * 100).toFixed(1) : '0';
    
    // 计算与上周对比
    const lastWeekSummary = await db.get(`
      SELECT 
        COUNT(ar.id) as total_records,
        COUNT(CASE WHEN ar.result = '正常' THEN 1 END) as normal_records
      FROM attendance_records ar
      JOIN employees e ON ar.employee_id = e.id
      WHERE ar.attendance_date BETWEEN ? AND ?
        AND e.status = 'active'
    `, [lastWeekRange.start, lastWeekRange.end]);
    
    const lastWeekRate = lastWeekSummary?.total_records > 0 
      ? ((lastWeekSummary.normal_records / lastWeekSummary.total_records) * 100).toFixed(1) 
      : '0';
    const rateChange = (parseFloat(weekAttendanceRate) - parseFloat(lastWeekRate)).toFixed(1);
    
    // 格式化每日趋势数据
    const formattedDailyTrends = dailyTrends.map(day => {
      return {
        date: day.date,
        dayOfWeek: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][new Date(day.date).getDay()],
        total_employees: day.total_employees,
        normal_count: day.normal_count,
        abnormal_count: day.abnormal_count,
        absent_count: day.absent_count,
        total_records: day.total_records,
        attendance_rate: day.total_records > 0 
          ? ((day.normal_count / day.total_records) * 100).toFixed(1) 
          : '0',
        abnormal_rate: day.total_records > 0 
          ? ((day.abnormal_count / day.total_records) * 100).toFixed(1) 
          : '0',
        absent_rate: day.total_records > 0 
          ? ((day.absent_count / day.total_records) * 100).toFixed(1) 
          : '0',
      }
    });
    
    // 找出最好和最差的日期
    const bestDay = formattedDailyTrends.reduce((best, current) => 
      parseFloat(current.attendance_rate) > parseFloat(best.attendance_rate) ? current : best
    );
    const worstDay = formattedDailyTrends.reduce((worst, current) => 
      parseFloat(current.attendance_rate) < parseFloat(worst.attendance_rate) ? current : worst
    );
    
    // 格式化车队周统计
    const formattedSquadStats = squadWeekStats.map(squad => ({
      ...squad,
      attendance_rate: squad.total_checks > 0 
        ? ((squad.normal_checks / squad.total_checks) * 100).toFixed(1) 
        : '0',
      abnormal_rate: squad.total_checks > 0 
        ? ((squad.abnormal_checks / squad.total_checks) * 100).toFixed(1) 
        : '0',
      absent_rate: squad.total_checks > 0 
        ? (((squad.total_checks - squad.actual_checks) / squad.total_checks) * 100).toFixed(1) 
        : '0',
    }));
    
    return NextResponse.json({
      week_range: weekRange,
      summary: {
        total_employees: weekSummary?.total_employees || 0,
        total_records: totalRecords,
        normal_records: normalRecords,
        abnormal_records: abnormalRecords,
        absent_records: absentRecords,
        attendance_rate: weekAttendanceRate,
        abnormal_rate: weekAbnormalRate,
        absent_rate: weekAbsentRate,
        last_week_rate: lastWeekRate,
        rate_change: rateChange,
        best_day: bestDay,
        worst_day: worstDay,
        total_checks: totalRecords,
        normal_checks: normalRecords,
        abnormal_checks: abnormalRecords,
        absent_checks: absentRecords,
      },
      daily_trends: formattedDailyTrends,
      squad_stats: formattedSquadStats,
      squad_daily_trends: squadDailyTrends,
      abnormal_squads: abnormalSquads,
      continuous_abnormal: continuousAbnormal,
      top_abnormal_employees: topAbnormalEmployees,
      abnormal_time_distribution: abnormalTimeDistribution,
    }, {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
      },
    });
    
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ 
      error: 'Failed to generate weekly summary report', 
      details: errorMessage 
    }, { status: 500 });
  }
} 