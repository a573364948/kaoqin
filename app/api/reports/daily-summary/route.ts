import { NextResponse, NextRequest } from 'next/server';
import { getDb } from '@/lib/db';

// 添加dynamic配置以支持动态路由
export const dynamic = 'force-dynamic';

// 生成日考勤汇总报表
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const date = searchParams.get('date') || new Date().toISOString().split('T')[0];
  
  try {
    const db = getDb();

    // 1. 获取指定日期的考勤汇总数据 - 基于打卡记录次数
    const summaryData = db.prepare(`
      SELECT
        COUNT(*) as total_attendance_count,
        COUNT(CASE WHEN ar.result = '正常' THEN 1 END) as normal_count,
        COUNT(CASE WHEN ar.result IN ('异常打卡', '异常时段打卡') THEN 1 END) as abnormal_count,
        COUNT(CASE WHEN ar.result = '缺勤' THEN 1 END) as absent_count
      FROM attendance_records ar
      WHERE ar.attendance_date = ?
    `).get(date);
    
    // 2. 按车队统计
    const squadStats = db.prepare(`
      SELECT
        s.id as squad_id,
        s.name as squad_name,
        COUNT(*) as total_attendance_count,
        COUNT(CASE WHEN ar.result = '正常' THEN 1 END) as normal_count,
        COUNT(CASE WHEN ar.result NOT IN ('正常', '缺勤') THEN 1 END) as abnormal_count,
        COUNT(CASE WHEN ar.result = '缺勤' THEN 1 END) as absent_count
      FROM attendance_records ar
      JOIN employees e ON ar.employee_id = e.id
      JOIN squads s ON e.squad_id = s.id
      WHERE ar.attendance_date = ?
      GROUP BY s.id, s.name
      ORDER BY s.name
    `).all(date);

    // 3. 按班组统计 - 基于打卡记录次数
    const teamStats = db.prepare(`
      SELECT
        t.id as team_id,
        t.name as team_name,
        s.name as squad_name,
        COUNT(*) as total_attendance_count,
        COUNT(CASE WHEN ar.result = '正常' THEN 1 END) as normal_count,
        COUNT(CASE WHEN ar.result NOT IN ('正常', '缺勤') THEN 1 END) as abnormal_count,
        COUNT(CASE WHEN ar.result = '缺勤' THEN 1 END) as absent_count
      FROM attendance_records ar
      JOIN employees e ON ar.employee_id = e.id
      JOIN teams t ON e.team_id = t.id
      JOIN squads s ON t.squad_id = s.id
      WHERE ar.attendance_date = ?
      GROUP BY t.id, t.name, s.name
      ORDER BY s.name, t.name
    `).all(date);

    // 4. 获取异常人员明细（异常打卡和缺勤）
    const abnormalDetails = db.prepare(`
      SELECT
        e.employee_id,
        e.name,
        s.name as squad_name,
        t.name as team_name,
        ar.result,
        ar.sequence,
        ar.clock_in_time
      FROM attendance_records ar
      JOIN employees e ON ar.employee_id = e.id
      JOIN squads s ON e.squad_id = s.id
      JOIN teams t ON e.team_id = t.id
      WHERE ar.attendance_date = ? AND ar.result NOT IN ('正常', '缺勤')
      ORDER BY s.name, t.name, e.name
    `).all(date);
    
    // 5. 获取缺勤人员明细（有考勤记录但标记为缺勤的）
    const absentDetails = db.prepare(`
      SELECT
        e.employee_id,
        e.name,
        s.name as squad_name,
        t.name as team_name,
        ar.result
      FROM attendance_records ar
      JOIN employees e ON ar.employee_id = e.id
      JOIN squads s ON e.squad_id = s.id
      JOIN teams t ON e.team_id = t.id
      WHERE ar.attendance_date = ? AND ar.result = '缺勤'
      ORDER BY s.name, t.name, e.name
    `).all(date);

    // 6. 按时段统计（出乘、途中、退乘）
    const sequenceStats = db.prepare(`
      SELECT
        ar.sequence,
        COUNT(*) as total_records,
        COUNT(CASE WHEN ar.result = '正常' THEN 1 END) as normal_count,
        COUNT(CASE WHEN ar.result NOT IN ('正常', '缺勤') THEN 1 END) as abnormal_count,
        COUNT(CASE WHEN ar.result = '缺勤' THEN 1 END) as absent_count
      FROM attendance_records ar
      WHERE ar.attendance_date = ?
      GROUP BY ar.sequence
      ORDER BY ar.sequence
    `).all(date);
    
    // 计算汇总统计 - 基于当日考勤记录总次数
    const total = summaryData?.total_attendance_count || 0;
    const normal = summaryData?.normal_count || 0;
    const abnormal = summaryData?.abnormal_count || 0;
    const absent = summaryData?.absent_count || 0;
    
    // 出勤率 = 正常打卡次数 / 考勤总次数
    const attendanceRate = total > 0 ? ((normal / total) * 100).toFixed(1) : '0';
    // 异常率 = 异常打卡次数 / 考勤总次数
    const abnormalRate = total > 0 ? ((abnormal / total) * 100).toFixed(1) : '0';
    // 缺勤率 = 缺勤次数 / 考勤总次数
    const absentRate = total > 0 ? ((absent / total) * 100).toFixed(1) : '0';
    
    // 格式化车队统计数据
    const formattedSquadStats = squadStats.map(squad => ({
      ...squad,
      attendance_rate: squad.total_attendance_count > 0 
        ? ((squad.normal_count / squad.total_attendance_count) * 100).toFixed(1) 
        : '0',
      abnormal_rate: squad.total_attendance_count > 0 
        ? ((squad.abnormal_count / squad.total_attendance_count) * 100).toFixed(1) 
        : '0',
      absent_rate: squad.total_attendance_count > 0 
        ? ((squad.absent_count / squad.total_attendance_count) * 100).toFixed(1) 
        : '0',
    }));
    
    // 格式化班组统计数据
    const formattedTeamStats = teamStats.map(team => ({
      ...team,
      attendance_rate: team.total_attendance_count > 0 
        ? ((team.normal_count / team.total_attendance_count) * 100).toFixed(1) 
        : '0',
      abnormal_rate: team.total_attendance_count > 0 
        ? ((team.abnormal_count / team.total_attendance_count) * 100).toFixed(1) 
        : '0',
      absent_rate: team.total_attendance_count > 0 
        ? ((team.absent_count / team.total_attendance_count) * 100).toFixed(1) 
        : '0',
    }));
    
    // 格式化时段统计
    const formattedSequenceStats = sequenceStats.map(seq => ({
      sequence: seq.sequence,
      sequence_name: seq.sequence === 1 ? '出乘' : seq.sequence === 2 ? '途中' : '退乘',
      total_records: seq.total_records || 0,
      normal_count: seq.normal_count || 0,
      abnormal_count: seq.abnormal_count || 0,
      absent_count: seq.absent_count || 0,
      normal_rate: seq.total_records > 0 
        ? ((seq.normal_count / seq.total_records) * 100).toFixed(1) 
        : '0',
    }));
    
    return NextResponse.json({
      date,
      summary: {
        total_attendance_count: total,  // 当日考勤总次数
        normal_count: normal,
        abnormal_count: abnormal,
        absent_count: absent,
        attendance_rate: attendanceRate,
        abnormal_rate: abnormalRate,
        absent_rate: absentRate,
      },
      squad_stats: formattedSquadStats,
      team_stats: formattedTeamStats,
      sequence_stats: formattedSequenceStats,
      abnormal_details: abnormalDetails,
      absent_details: absentDetails,
      all_exception_details: [...abnormalDetails, ...absentDetails],
    }, {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
      },
    });
    
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ 
      error: 'Failed to generate daily summary report', 
      details: errorMessage 
    }, { status: 500 });
  }
} 