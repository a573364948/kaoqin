import { NextResponse, NextRequest } from 'next/server';
import { getDb } from '@/lib/db';

// 添加dynamic配置以支持动态路由
export const dynamic = 'force-dynamic';

// 生成月考勤汇总报表
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const month = searchParams.get('month');
  
  if (!month) {
    return NextResponse.json({ error: 'Month parameter is required' }, { status: 400 });
  }
  
  try {
    const db = getDb();
    
    // 解析月份
    const [year, monthNum] = month.split('-').map(Number);
    const startDate = `${year}-${String(monthNum).padStart(2, '0')}-01`;
    const totalDays = new Date(year, monthNum, 0).getDate();
    const endDate = `${year}-${String(monthNum).padStart(2, '0')}-${String(totalDays).padStart(2, '0')}`; // 月末
    
    // 计算上月日期范围（用于同比）
    const lastMonthYear = monthNum === 1 ? year - 1 : year;
    const lastMonthNum = monthNum === 1 ? 12 : monthNum - 1;
    const lastMonthStart = `${lastMonthYear}-${String(lastMonthNum).padStart(2, '0')}-01`;
    const lastMonthTotalDays = new Date(lastMonthYear, lastMonthNum, 0).getDate();
    const lastMonthEnd = `${lastMonthYear}-${String(lastMonthNum).padStart(2, '0')}-${String(lastMonthTotalDays).padStart(2, '0')}`;
    
    // 1. 获取月度汇总数据
    const summaryData = db.prepare(`
      SELECT 
        COUNT(DISTINCT ar.attendance_date) as work_days,
        COUNT(DISTINCT ar.employee_id) as total_personnel,
        COUNT(*) as total_attendance_count,
        COUNT(CASE WHEN ar.result = '正常' THEN 1 END) as total_normal,
        COUNT(CASE WHEN ar.result NOT IN ('正常', '缺勤') THEN 1 END) as total_abnormal,
        COUNT(CASE WHEN ar.result = '缺勤' THEN 1 END) as total_absent
      FROM attendance_records ar
      WHERE ar.attendance_date >= ? AND ar.attendance_date <= ?
    `).get(startDate, endDate) as any;
    
    // 获取上月数据用于对比
    const lastMonthSummary = db.prepare(`
      SELECT 
        COUNT(CASE WHEN result = '正常' THEN 1 END) * 100.0 / COUNT(*) as attendance_rate,
        COUNT(*) as total_checks
      FROM attendance_records
      WHERE attendance_date >= ? AND attendance_date <= ?
    `).get(lastMonthStart, lastMonthEnd) as any;
    
    // 计算平均出勤率
    const avgAttendanceRate = summaryData?.total_attendance_count > 0 
      ? ((summaryData.total_normal / summaryData.total_attendance_count) * 100).toFixed(1)
      : '0';
    
    const lastMonthRate = lastMonthSummary?.attendance_rate?.toFixed(1) || '0';
    const rateChange = (parseFloat(avgAttendanceRate) - parseFloat(lastMonthRate)).toFixed(1);
    
    // 2. 获取最佳和最差考勤日
    const bestWorstDays = db.prepare(`
      SELECT 
        attendance_date,
        COUNT(CASE WHEN result = '正常' THEN 1 END) * 100.0 / COUNT(*) as attendance_rate,
        COUNT(*) as total_count
      FROM attendance_records
      WHERE attendance_date >= ? AND attendance_date <= ?
      GROUP BY attendance_date
      ORDER BY attendance_rate DESC
    `).all(startDate, endDate) as any[];
    
    const bestDay = bestWorstDays.length > 0 ? {
      date: bestWorstDays[0].attendance_date,
      rate: bestWorstDays[0].attendance_rate.toFixed(1),
      count: bestWorstDays[0].total_count
    } : null;
    
    const worstDay = bestWorstDays.length > 0 ? {
      date: bestWorstDays[bestWorstDays.length - 1].attendance_date,
      rate: bestWorstDays[bestWorstDays.length - 1].attendance_rate.toFixed(1),
      count: bestWorstDays[bestWorstDays.length - 1].total_count
    } : null;
    
    // 3. 获取最佳和最差车队
    const squadPerformance = db.prepare(`
      SELECT
        s.id,
        s.name as squad_name,
        COUNT(CASE WHEN ar.result = '正常' THEN 1 END) * 100.0 / COUNT(*) as attendance_rate,
        COUNT(*) as total_checks,
        COUNT(CASE WHEN ar.result = '正常' THEN 1 END) as normal_count,
        COUNT(CASE WHEN ar.result != '正常' THEN 1 END) as abnormal_count,
        COUNT(CASE WHEN ar.result = '缺勤' THEN 1 END) as absent_count
      FROM attendance_records ar
      JOIN employees e ON ar.employee_id = e.id
      JOIN squads s ON e.squad_id = s.id
      WHERE ar.attendance_date >= ? AND ar.attendance_date <= ?
      GROUP BY s.id, s.name
      ORDER BY attendance_rate DESC
    `).all(startDate, endDate) as any[];
    
    const bestSquad = squadPerformance.length > 0 ? {
      name: squadPerformance[0].squad_name,
      rate: squadPerformance[0].attendance_rate.toFixed(1)
    } : null;
    
    const worstSquad = squadPerformance.length > 0 ? {
      name: squadPerformance[squadPerformance.length - 1].squad_name,
      rate: squadPerformance[squadPerformance.length - 1].attendance_rate.toFixed(1)
    } : null;
    
    
    // 4. 获取日度趋势数据（增强版）
    const dailyTrends = db.prepare(`
      SELECT 
        ar.attendance_date as date,
        strftime('%w', ar.attendance_date) as day_of_week,
        COUNT(CASE WHEN ar.result = '正常' THEN 1 END) * 100.0 / COUNT(*) as attendance_rate,
        COUNT(CASE WHEN ar.result = '正常' THEN 1 END) as normal_count,
        COUNT(CASE WHEN ar.result IN ('异常打卡', '异常时段打卡') THEN 1 END) as abnormal_count,
        COUNT(CASE WHEN ar.result = '缺勤' THEN 1 END) as absent_count,
        COUNT(DISTINCT ar.employee_id) as total_employees
      FROM attendance_records ar
      WHERE ar.attendance_date >= ? AND ar.attendance_date <= ?
      GROUP BY ar.attendance_date
      ORDER BY ar.attendance_date
    `).all(startDate, endDate) as any[];
    
    // 计算移动平均（7天）
    const dailyTrendsWithMA = dailyTrends.map((day, index) => {
      let ma7 = null;
      if (index >= 6) {
        const sum = dailyTrends.slice(index - 6, index + 1)
          .reduce((acc, d) => acc + d.attendance_rate, 0);
        ma7 = (sum / 7).toFixed(1);
      }
      return {
        ...day,
        attendanceRate: parseFloat(day.attendance_rate.toFixed(1)),
        dayOfWeek: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][parseInt(day.day_of_week)],
        ma7: ma7 ? parseFloat(ma7) : null
      };
    });
    
    // 5. 获取周度统计（增强版）
    const weeklyStats = [];
    let currentWeek = 1;
    let weekStart = 0;
    
    for (let i = 0; i < dailyTrends.length; i += 7) {
      const weekEnd = Math.min(i + 6, dailyTrends.length - 1);
      const weekData = dailyTrends.slice(i, weekEnd + 1);
      
      if (weekData.length > 0) {
        const weekTotal = weekData.reduce((acc, day) => ({
          normal: acc.normal + day.normal_count,
          abnormal: acc.abnormal + day.abnormal_count,
          absent: acc.absent + day.absent_count,
          total: acc.total + day.normal_count + day.abnormal_count + day.absent_count
        }), { normal: 0, abnormal: 0, absent: 0, total: 0 });
        
        const avgRate = weekTotal.total > 0 
          ? ((weekTotal.normal / weekTotal.total) * 100).toFixed(1)
          : '0';
        
        // 判断趋势
        let trend = '稳定';
        if (weeklyStats.length > 0) {
          const prevRate = parseFloat(weeklyStats[weeklyStats.length - 1].avgAttendanceRate);
          const currentRate = parseFloat(avgRate);
          if (currentRate > prevRate + 1) trend = '上升';
          else if (currentRate < prevRate - 1) trend = '下降';
        }
        
        const weekStartDate = weekData[0].date;
        const weekEndDate = weekData[weekData.length - 1].date;
        
        weeklyStats.push({
          week: `第${currentWeek}周`,
          dateRange: `${weekStartDate} ~ ${weekEndDate}`,
          avgAttendanceRate: avgRate,
          totalNormal: weekTotal.normal,
          totalAbnormal: weekTotal.abnormal,
          totalAbsent: weekTotal.absent,
          totalChecks: weekTotal.total,
          trend
        });
        
        currentWeek++;
      }
    }
    
    // 6. 按星期统计
    const dayOfWeekStats = db.prepare(`
      SELECT 
        strftime('%w', attendance_date) as day_of_week,
        COUNT(CASE WHEN result = '正常' THEN 1 END) * 100.0 / COUNT(*) as avg_rate,
        COUNT(*) as total_checks
      FROM attendance_records
      WHERE attendance_date >= ? AND attendance_date <= ?
      GROUP BY day_of_week
      ORDER BY day_of_week
    `).all(startDate, endDate) as any[];
    
    const weekdayAnalysis = dayOfWeekStats.map(day => ({
      dayOfWeek: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][parseInt(day.day_of_week)],
      dayIndex: parseInt(day.day_of_week),
      avgAttendanceRate: parseFloat(day.avg_rate.toFixed(1)),
      totalChecks: day.total_checks
    }));
    
    // 7. 车队统计（增强版）
    const squadStats = squadPerformance.map((squad) => ({
      squadId: squad.id,
      squadName: squad.squad_name,
      avgAttendanceRate: squad.attendance_rate.toFixed(1),
      totalChecks: squad.total_checks,
      totalNormal: squad.normal_count,
      totalAbnormal: squad.abnormal_count,
      totalAbsent: squad.absent_count,
      abnormalRate: ((squad.abnormal_count / squad.total_checks) * 100).toFixed(1),
      absentRate: ((squad.absent_count / squad.total_checks) * 100).toFixed(1)
    })); // 移除重复排序，保持与SQL查询结果一致
    
    // 8. 车队日度趋势
    const squadDailyTrends = db.prepare(`
      SELECT 
        ar.attendance_date as date,
        s.name as squad_name,
        COUNT(CASE WHEN ar.result = '正常' THEN 1 END) * 100.0 / COUNT(*) as attendance_rate
      FROM attendance_records ar
      JOIN employees e ON ar.employee_id = e.id
      JOIN squads s ON e.squad_id = s.id
      WHERE ar.attendance_date >= ? AND ar.attendance_date <= ?
      GROUP BY ar.attendance_date, s.id, s.name
      ORDER BY ar.attendance_date, s.name
    `).all(startDate, endDate) as any[];
    
    // 9. 异常分析（增强版）
    const exceptionDetails = db.prepare(`
      SELECT 
        ar.result as reason,
        ar.sequence,
        CASE 
          WHEN ar.sequence = 1 THEN '出乘'
          WHEN ar.sequence = 2 THEN '途中'
          WHEN ar.sequence = 3 THEN '退乘'
          ELSE '其他'
        END as time_slot,
        COUNT(*) as count
      FROM attendance_records ar
      WHERE ar.attendance_date >= ? AND ar.attendance_date <= ?
        AND ar.result != '正常'
      GROUP BY ar.result, ar.sequence
      ORDER BY count DESC
    `).all(startDate, endDate) as any[];
    
    // 按原因分组
    const reasonStats: { [key: string]: number } = {};
    const timeSlotStats: { [key: string]: { absent: number, abnormal: number, total: number } } = {};
    let totalExceptions = 0;

    exceptionDetails.forEach(item => {
      totalExceptions += item.count;

      // 统计原因
      if (!reasonStats[item.reason]) {
        reasonStats[item.reason] = 0;
      }
      reasonStats[item.reason] += item.count;

      // 统计时段（分类统计缺勤和异常时段打卡）
      if (item.time_slot) {
        if (!timeSlotStats[item.time_slot]) {
          timeSlotStats[item.time_slot] = { absent: 0, abnormal: 0, total: 0 };
        }

        if (item.reason === '缺勤') {
          timeSlotStats[item.time_slot].absent += item.count;
        } else {
          timeSlotStats[item.time_slot].abnormal += item.count;
        }
        timeSlotStats[item.time_slot].total += item.count;
      }
    });

    const topReasons = Object.entries(reasonStats).map(([reason, count]) => ({
      reason,
      count: count as number,
      percentage: totalExceptions > 0 ? (((count as number) / totalExceptions) * 100).toFixed(1) : '0'
    })).sort((a, b) => b.count - a.count);

    const timeDistribution = Object.entries(timeSlotStats).map(([timeSlot, stats]) => ({
      timeSlot,
      absent: stats.absent,
      abnormal: stats.abnormal,
      total: stats.total,
      percentage: totalExceptions > 0 ? ((stats.total / totalExceptions) * 100).toFixed(1) : '0'
    })).sort((a, b) => b.total - a.total);
    
    // 10. 连续异常人员统计
    const continuousAbnormal = db.prepare(`
      WITH abnormal_sequences AS (
        SELECT
          e.id as employee_id,
          e.name,
          s.name as squad_name,
          ar.attendance_date,
          ar.result,
          ROW_NUMBER() OVER (PARTITION BY e.id ORDER BY ar.attendance_date) -
          ROW_NUMBER() OVER (PARTITION BY e.id, (ar.result != '正常') ORDER BY ar.attendance_date) as grp
        FROM attendance_records ar
        JOIN employees e ON ar.employee_id = e.id
        JOIN squads s ON e.squad_id = s.id
        WHERE ar.attendance_date >= ? AND ar.attendance_date <= ?
      ),
      continuous_groups AS (
        SELECT
          employee_id,
          name,
          squad_name,
          grp,
          COUNT(*) as consecutive_days,
          MIN(attendance_date) as start_date,
          MAX(attendance_date) as end_date
        FROM abnormal_sequences
        WHERE result != '正常'
        GROUP BY employee_id, name, squad_name, grp
        HAVING consecutive_days >= 3
      )
      SELECT
        employee_id,
        name,
        squad_name,
        MAX(consecutive_days) as abnormal_days,
        start_date,
        end_date
      FROM continuous_groups
      GROUP BY employee_id, name, squad_name
      ORDER BY abnormal_days DESC
      LIMIT 20
    `).all(startDate, endDate) as any[];

    // 11. 异常频次最多的员工统计
    const topAbnormalEmployees = db.prepare(`
      SELECT
        e.id as employee_id,
        e.name,
        s.name as squad_name,
        COUNT(*) as abnormal_count,
        ROUND(COUNT(*) * 100.0 / (
          SELECT COUNT(*)
          FROM attendance_records ar2
          WHERE ar2.employee_id = e.id
            AND ar2.attendance_date >= ?
            AND ar2.attendance_date <= ?
        ), 1) as abnormal_rate
      FROM attendance_records ar
      JOIN employees e ON ar.employee_id = e.id
      JOIN squads s ON e.squad_id = s.id
      WHERE ar.attendance_date >= ? AND ar.attendance_date <= ?
        AND ar.result != '正常'
      GROUP BY e.id, e.name, s.name
      HAVING abnormal_count > 0
      ORDER BY abnormal_count DESC
      LIMIT 10
    `).all(startDate, endDate, startDate, endDate) as any[];
    
    // 组装返回数据
    const responseData = {
      month: `${year}年${monthNum}月`,
      summary: {
        totalDays,
        workDays: summaryData?.work_days || 0,
        avgAttendanceRate,
        lastMonthRate,
        rateChange,
        totalPersonnel: summaryData?.total_personnel || 0,
        totalAttendanceCount: summaryData?.total_attendance_count || 0,
        totalNormal: summaryData?.total_normal || 0,
        totalAbnormal: summaryData?.total_abnormal || 0,
        totalAbsent: summaryData?.total_absent || 0,
        bestDay,
        worstDay,
        bestSquad,
        worstSquad
      },
      dailyTrends: dailyTrendsWithMA,
      weeklyStats,
      weekdayAnalysis,
      squadStats,
      squadDailyTrends,
      exceptionAnalysis: {
        topReasons,
        timeDistribution,
        totalExceptions,
        continuousAbnormal,
        topAbnormalEmployees
      }
    };
    
    return NextResponse.json(responseData, {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
      },
    });
    
  } catch (error) {
    console.error('Error generating monthly report:', error);
    return NextResponse.json({ 
      error: 'Failed to generate report', 
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
} 