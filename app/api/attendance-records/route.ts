import { NextResponse, NextRequest } from 'next/server';
import { getDb } from '@/lib/db';

// 添加dynamic配置以支持动态路由
export const dynamic = 'force-dynamic';

// 获取考勤记录，支持复杂筛选、分页和排序
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;

  // 分页参数
  const page = parseInt(searchParams.get('page') || '1', 10);
  const limit = parseInt(searchParams.get('limit') || '20', 10);
  const offset = (page - 1) * limit;

  // 排序参数
  const sortBy = searchParams.get('sortBy') || 'attendance_date';
  const sortOrder = searchParams.get('sortOrder') === 'asc' ? 'ASC' : 'DESC';

  // 筛选参数
  const startDate = searchParams.get('startDate'); // YYYY-MM-DD
  const endDate = searchParams.get('endDate'); // YYYY-MM-DD
  const employeeId = searchParams.get('employeeId');
  const employeeName = searchParams.get('employeeName');
  const squadId = searchParams.get('squadId');
  const teamId = searchParams.get('teamId');
  const attendanceSubject = searchParams.get('attendanceSubject');
  const sequences = searchParams.getAll('sequences').map(s => parseInt(s, 10)).filter(s => !isNaN(s));
  const results = searchParams.getAll('results'); // 'result=正常&result=缺勤'

  try {
    const db = getDb();

    let baseQuery = `
      SELECT
        ar.id, ar.attendance_date, ar.attendance_subject, ar.sequence, ar.time_range, ar.attendance_type, ar.attendance_count, ar.result, ar.clock_in_time, ar.status, ar.completeness,
        e.name as employee_name, e.employee_id,
        s.name as squad_name,
        t.name as team_name
      FROM attendance_records ar
      JOIN employees e ON ar.employee_id = e.id
      JOIN squads s ON e.squad_id = s.id
      JOIN teams t ON e.team_id = t.id
    `;

    let countQuery = `
      SELECT COUNT(ar.id) as total
      FROM attendance_records ar
      JOIN employees e ON ar.employee_id = e.id
      JOIN squads s ON e.squad_id = s.id
      JOIN teams t ON e.team_id = t.id
    `;

    const whereClauses: string[] = [];
    const params: (string | number)[] = [];

    if (startDate) {
      whereClauses.push('ar.attendance_date >= ?');
      params.push(startDate);
    }
    if (endDate) {
      whereClauses.push('ar.attendance_date <= ?');
      params.push(endDate);
    }
    if (employeeId) {
      whereClauses.push('e.employee_id LIKE ?');
      params.push(`%${employeeId}%`);
    }
    if (employeeName) {
      whereClauses.push('e.name LIKE ?');
      params.push(`%${employeeName}%`);
    }
    if (squadId) {
      whereClauses.push('e.squad_id = ?');
      params.push(squadId);
    }
    if (teamId) {
      whereClauses.push('e.team_id = ?');
      params.push(teamId);
    }
    if (attendanceSubject) {
      whereClauses.push('ar.attendance_subject LIKE ?');
      params.push(`%${attendanceSubject}%`);
    }
    if (sequences.length > 0) {
      whereClauses.push(`ar.sequence IN (${sequences.map(() => '?').join(',')})`);
      params.push(...sequences);
    }
    if (results.length > 0) {
      whereClauses.push(`ar.result IN (${results.map(() => '?').join(',')})`);
      params.push(...results);
    }

    if (whereClauses.length > 0) {
      const whereString = ' WHERE ' + whereClauses.join(' AND ');
      baseQuery += whereString;
      countQuery += whereString;
    }
    
    // 获取总数
    const totalRow = db.prepare(countQuery).get(params);
    const totalRecords = totalRow?.total || 0;
    const totalPages = Math.ceil(totalRecords / limit);

    // 添加排序和分页
    baseQuery += ` ORDER BY ${sortBy} ${sortOrder} LIMIT ? OFFSET ?`;
    params.push(limit, offset);

    const records = db.prepare(baseQuery).all(params);

    return NextResponse.json({
      data: records,
      pagination: {
        page,
        limit,
        totalRecords,
        totalPages,
      },
    });

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: 'Failed to fetch attendance records', details: errorMessage }, { status: 500 });
  }
} 