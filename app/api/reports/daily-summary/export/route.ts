import { NextResponse, NextRequest } from 'next/server';
import { getDb } from '@/lib/db';
import * as XLSX from 'xlsx';

// 添加dynamic配置以支持动态路由
export const dynamic = 'force-dynamic';

// 导出日考勤汇总报表
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const date = searchParams.get('date') || new Date().toISOString().split('T')[0];
  
  try {
    const db = await getDb();
    
    // 获取报表数据（复用日考勤汇总API的查询逻辑）
    const summaryData = await db.get(`
      SELECT 
        COUNT(DISTINCT e.id) as total_employees,
        COUNT(DISTINCT ar.employee_id) as checked_employees,
        COUNT(DISTINCT CASE WHEN ar.result = '正常' THEN ar.employee_id END) as normal_count,
        COUNT(DISTINCT CASE WHEN ar.result = '异常打卡' THEN ar.employee_id END) as abnormal_count,
        COUNT(DISTINCT CASE WHEN ar.result = '缺勤' OR ar.employee_id IS NULL THEN e.id END) as absent_count
      FROM employees e
      LEFT JOIN attendance_records ar ON e.id = ar.employee_id AND ar.attendance_date = ?
      WHERE e.status = 'active'
    `, [date]);
    
    const squadStats = await db.all(`
      SELECT 
        s.name as squad_name,
        COUNT(DISTINCT e.id) as total_employees,
        COUNT(DISTINCT CASE WHEN ar.result = '正常' THEN ar.employee_id END) as normal_count,
        COUNT(DISTINCT CASE WHEN ar.result = '异常打卡' THEN ar.employee_id END) as abnormal_count,
        COUNT(DISTINCT CASE WHEN ar.result = '缺勤' OR ar.employee_id IS NULL THEN e.id END) as absent_count
      FROM squads s
      LEFT JOIN employees e ON s.id = e.squad_id AND e.status = 'active'
      LEFT JOIN attendance_records ar ON e.id = ar.employee_id AND ar.attendance_date = ?
      GROUP BY s.id, s.name
      ORDER BY s.name
    `, [date]);
    
    const exceptionDetails = await db.all(`
      SELECT 
        e.employee_id as '工号',
        e.name as '姓名',
        s.name as '车队',
        t.name as '班组',
        CASE 
          WHEN ar.result IS NULL THEN '缺勤'
          ELSE ar.result
        END as '考勤结果',
        CASE 
          WHEN ar.sequence = 1 THEN '出乘'
          WHEN ar.sequence = 2 THEN '途中'
          WHEN ar.sequence = 3 THEN '退乘'
          ELSE '-'
        END as '打卡时段',
        COALESCE(ar.check_time, '-') as '打卡时间',
        COALESCE(ar.location, '-') as '打卡地点'
      FROM employees e
      JOIN squads s ON e.squad_id = s.id
      JOIN teams t ON e.team_id = t.id
      LEFT JOIN attendance_records ar ON e.id = ar.employee_id AND ar.attendance_date = ?
      WHERE e.status = 'active' 
        AND (ar.result != '正常' OR ar.result IS NULL)
      ORDER BY s.name, t.name, e.name
    `, [date]);
    
    // 创建工作簿
    const wb = XLSX.utils.book_new();
    
    // 汇总数据工作表
    const summaryWs = XLSX.utils.aoa_to_sheet([
      [`日考勤汇总报表 - ${date}`],
      [],
      ['统计项目', '数值', '占比'],
      ['总人数', summaryData.total_employees, '100%'],
      ['正常出勤', summaryData.normal_count, `${((summaryData.normal_count / summaryData.total_employees) * 100).toFixed(1)}%`],
      ['异常打卡', summaryData.abnormal_count, `${((summaryData.abnormal_count / summaryData.total_employees) * 100).toFixed(1)}%`],
      ['缺勤人数', summaryData.absent_count, `${((summaryData.absent_count / summaryData.total_employees) * 100).toFixed(1)}%`],
    ]);
    XLSX.utils.book_append_sheet(wb, summaryWs, '考勤汇总');
    
    // 车队统计工作表
    const squadData = [
      ['车队名称', '总人数', '正常出勤', '异常打卡', '缺勤人数', '出勤率', '异常率', '缺勤率'],
      ...squadStats.map(squad => [
        squad.squad_name,
        squad.total_employees,
        squad.normal_count,
        squad.abnormal_count,
        squad.absent_count,
        `${((squad.normal_count / squad.total_employees) * 100).toFixed(1)}%`,
        `${((squad.abnormal_count / squad.total_employees) * 100).toFixed(1)}%`,
        `${((squad.absent_count / squad.total_employees) * 100).toFixed(1)}%`,
      ])
    ];
    const squadWs = XLSX.utils.aoa_to_sheet(squadData);
    XLSX.utils.book_append_sheet(wb, squadWs, '车队统计');
    
    // 异常明细工作表
    const exceptionWs = XLSX.utils.json_to_sheet(exceptionDetails);
    XLSX.utils.book_append_sheet(wb, exceptionWs, '异常明细');
    
    // 生成Excel文件
    const buffer = XLSX.write(wb, { bookType: 'xlsx', type: 'buffer' });
    
    // 返回文件
    return new NextResponse(buffer, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="daily_summary_${date}.xlsx"`,
      },
    });
    
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ 
      error: 'Failed to export daily summary report', 
      details: errorMessage 
    }, { status: 500 });
  }
} 