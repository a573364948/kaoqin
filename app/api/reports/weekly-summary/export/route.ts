import { NextResponse, NextRequest } from 'next/server';
import { getDb } from '@/lib/db';
import * as XLSX from 'xlsx';

// 添加dynamic配置以支持动态路由
export const dynamic = 'force-dynamic';

// 获取一周的日期范围
function getWeekDateRange(date: string) {
  const targetDate = new Date(date);
  const dayOfWeek = targetDate.getDay();
  const diff = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  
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

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const date = searchParams.get('date') || new Date().toISOString().split('T')[0];
  
  try {
    const db = await getDb();
    const weekRange = getWeekDateRange(date);
    
    // 获取周汇总数据
    const weekSummary = await db.get(`
      SELECT 
        COUNT(DISTINCT e.id) * 7 as total_checks,
        COUNT(DISTINCT ar.employee_id || ar.attendance_date) as actual_checks,
        COUNT(DISTINCT CASE WHEN ar.result = '正常' THEN ar.employee_id || ar.attendance_date END) as normal_checks,
        COUNT(DISTINCT CASE WHEN ar.result = '异常打卡' THEN ar.employee_id || ar.attendance_date END) as abnormal_checks,
        COUNT(DISTINCT e.id) as total_employees
      FROM employees e
      LEFT JOIN attendance_records ar ON e.id = ar.employee_id 
        AND ar.attendance_date BETWEEN ? AND ?
      WHERE e.status = 'active'
    `, [weekRange.start, weekRange.end]);
    
    // 获取每日趋势数据
    const dailyTrends = await db.all(`
      SELECT 
        dates.date,
        COUNT(DISTINCT e.id) as total_employees,
        COUNT(DISTINCT ar.employee_id) as checked_employees,
        COUNT(DISTINCT CASE WHEN ar.result = '正常' THEN ar.employee_id END) as normal_count,
        COUNT(DISTINCT CASE WHEN ar.result = '异常打卡' THEN ar.employee_id END) as abnormal_count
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
    
    // 获取车队统计
    const squadStats = await db.all(`
      SELECT 
        s.name as squad_name,
        COUNT(DISTINCT e.id) * 7 as total_checks,
        COUNT(DISTINCT ar.employee_id || ar.attendance_date) as actual_checks,
        COUNT(DISTINCT CASE WHEN ar.result = '正常' THEN ar.employee_id || ar.attendance_date END) as normal_checks,
        COUNT(DISTINCT CASE WHEN ar.result = '异常打卡' THEN ar.employee_id || ar.attendance_date END) as abnormal_checks,
        COUNT(DISTINCT e.id) as employee_count
      FROM squads s
      LEFT JOIN employees e ON s.id = e.squad_id AND e.status = 'active'
      LEFT JOIN attendance_records ar ON e.id = ar.employee_id 
        AND ar.attendance_date BETWEEN ? AND ?
      GROUP BY s.id, s.name
      ORDER BY s.name
    `, [weekRange.start, weekRange.end]);
    
    // 获取异常人员明细
    const abnormalDetails = await db.all(`
      SELECT 
        e.employee_id,
        e.name,
        s.name as squad_name,
        t.name as team_name,
        ar.attendance_date,
        ar.sequence,
        CASE 
          WHEN ar.sequence = 1 THEN '出乘'
          WHEN ar.sequence = 2 THEN '途中'
          WHEN ar.sequence = 3 THEN '退乘'
        END as sequence_name,
        ar.result,
        ar.check_time,
        ar.remark
      FROM attendance_records ar
      JOIN employees e ON ar.employee_id = e.id
      JOIN squads s ON e.squad_id = s.id
      JOIN teams t ON e.team_id = t.id
      WHERE ar.attendance_date BETWEEN ? AND ?
        AND ar.result != '正常'
      ORDER BY ar.attendance_date, e.employee_id, ar.sequence
    `, [weekRange.start, weekRange.end]);
    
    // 创建工作簿，设置编码
    const wb = XLSX.utils.book_new();
    wb.Props = {
      Title: "周考勤汇总报表",
      Subject: "考勤统计",
      Author: "考勤系统",
      CreatedDate: new Date()
    };
    
    // 1. 周汇总表
    const summaryData = [
      ['周考勤汇总报表'],
      [`报表周期：${weekRange.start} 至 ${weekRange.end}`],
      [''],
      ['统计项', '数值', '百分比'],
      ['总人数', weekSummary.total_employees || 0, ''],
      ['应出勤次数', weekSummary.total_checks || 0, '100%'],
      ['实际出勤次数', weekSummary.actual_checks || 0, `${((weekSummary.actual_checks / weekSummary.total_checks) * 100).toFixed(1)}%`],
      ['正常出勤次数', weekSummary.normal_checks || 0, `${((weekSummary.normal_checks / weekSummary.total_checks) * 100).toFixed(1)}%`],
      ['异常打卡次数', weekSummary.abnormal_checks || 0, `${((weekSummary.abnormal_checks / weekSummary.total_checks) * 100).toFixed(1)}%`],
      ['缺勤次数', (weekSummary.total_checks - weekSummary.actual_checks) || 0, `${(((weekSummary.total_checks - weekSummary.actual_checks) / weekSummary.total_checks) * 100).toFixed(1)}%`],
    ];
    
    const ws_summary = XLSX.utils.aoa_to_sheet(summaryData);
    
    // 设置合并单元格
    ws_summary['!merges'] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: 2 } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: 2 } }
    ];
    
    // 设置列宽
    ws_summary['!cols'] = [
      { wch: 20 },  // 统计项
      { wch: 15 },  // 数值
      { wch: 15 }   // 百分比
    ];
    
    XLSX.utils.book_append_sheet(wb, ws_summary, '周汇总');
    
    // 2. 每日趋势表
    const trendHeaders = ['日期', '星期', '总人数', '正常出勤', '异常打卡', '缺勤人数', '出勤率', '异常率', '缺勤率'];
    const trendData = dailyTrends.map(day => {
      const dayOfWeek = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][new Date(day.date).getDay()];
      const absent = day.total_employees - day.checked_employees;
      return [
        day.date,
        dayOfWeek,
        day.total_employees || 0,
        day.normal_count || 0,
        day.abnormal_count || 0,
        absent || 0,
        day.total_employees > 0 ? `${((day.normal_count / day.total_employees) * 100).toFixed(1)}%` : '0%',
        day.total_employees > 0 ? `${((day.abnormal_count / day.total_employees) * 100).toFixed(1)}%` : '0%',
        day.total_employees > 0 ? `${((absent / day.total_employees) * 100).toFixed(1)}%` : '0%'
      ];
    });
    
    const ws_trends = XLSX.utils.aoa_to_sheet([trendHeaders, ...trendData]);
    
    // 设置列宽
    ws_trends['!cols'] = [
      { wch: 12 },  // 日期
      { wch: 8 },   // 星期
      { wch: 10 },  // 总人数
      { wch: 10 },  // 正常出勤
      { wch: 10 },  // 异常打卡
      { wch: 10 },  // 缺勤人数
      { wch: 10 },  // 出勤率
      { wch: 10 },  // 异常率
      { wch: 10 }   // 缺勤率
    ];
    
    XLSX.utils.book_append_sheet(wb, ws_trends, '每日趋势');
    
    // 3. 车队统计表
    const squadHeaders = ['车队名称', '员工人数', '应出勤次数', '实际出勤', '正常出勤', '异常打卡', '缺勤次数', '出勤率', '异常率', '缺勤率'];
    const squadData = squadStats.map(squad => {
      const absent = squad.total_checks - squad.actual_checks;
      return [
        squad.squad_name,
        squad.employee_count || 0,
        squad.total_checks || 0,
        squad.actual_checks || 0,
        squad.normal_checks || 0,
        squad.abnormal_checks || 0,
        absent || 0,
        squad.total_checks > 0 ? `${((squad.normal_checks / squad.total_checks) * 100).toFixed(1)}%` : '0%',
        squad.total_checks > 0 ? `${((squad.abnormal_checks / squad.total_checks) * 100).toFixed(1)}%` : '0%',
        squad.total_checks > 0 ? `${((absent / squad.total_checks) * 100).toFixed(1)}%` : '0%'
      ];
    });
    
    const ws_squads = XLSX.utils.aoa_to_sheet([squadHeaders, ...squadData]);
    
    // 设置列宽
    ws_squads['!cols'] = [
      { wch: 15 },  // 车队名称
      { wch: 10 },  // 员工人数
      { wch: 12 },  // 应出勤次数
      { wch: 10 },  // 实际出勤
      { wch: 10 },  // 正常出勤
      { wch: 10 },  // 异常打卡
      { wch: 10 },  // 缺勤次数
      { wch: 10 },  // 出勤率
      { wch: 10 },  // 异常率
      { wch: 10 }   // 缺勤率
    ];
    
    XLSX.utils.book_append_sheet(wb, ws_squads, '车队统计');
    
    // 4. 异常明细表
    const abnormalHeaders = ['日期', '工号', '姓名', '车队', '班组', '打卡时段', '结果', '打卡时间', '备注'];
    const abnormalData = abnormalDetails.map(record => [
      record.attendance_date,
      record.employee_id,
      record.name,
      record.squad_name,
      record.team_name,
      record.sequence_name,
      record.result,
      record.check_time || '',
      record.remark || ''
    ]);
    
    const ws_abnormal = XLSX.utils.aoa_to_sheet([abnormalHeaders, ...abnormalData]);
    
    // 设置列宽
    ws_abnormal['!cols'] = [
      { wch: 12 },  // 日期
      { wch: 10 },  // 工号
      { wch: 10 },  // 姓名
      { wch: 15 },  // 车队
      { wch: 15 },  // 班组
      { wch: 10 },  // 打卡时段
      { wch: 10 },  // 结果
      { wch: 15 },  // 打卡时间
      { wch: 20 }   // 备注
    ];
    
    XLSX.utils.book_append_sheet(wb, ws_abnormal, '异常明细');
    
    // 生成Excel文件，使用base64编码避免乱码
    const buf = XLSX.write(wb, { 
      bookType: 'xlsx', 
      type: 'buffer',
      bookSST: false,
      compression: true
    });
    
    // 使用英文文件名避免编码问题
    const fileName = `weekly_summary_${weekRange.start}_to_${weekRange.end}.xlsx`;
    
    return new NextResponse(buf, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet; charset=utf-8',
        'Content-Disposition': `attachment; filename="${fileName}"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0'
      },
    });
    
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ 
      error: 'Failed to export weekly summary report', 
      details: errorMessage 
    }, { status: 500 });
  }
} 