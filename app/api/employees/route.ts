import { NextResponse, NextRequest } from 'next/server';
import { getDb } from '@/lib/db';

// 添加dynamic配置以支持动态路由
export const dynamic = 'force-dynamic';

// 获取员工列表，支持按姓名或工号搜索和分页
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const name = searchParams.get('name');
  const employeeId = searchParams.get('employee_id');
  const squadId = searchParams.get('squad_id');
  const teamId = searchParams.get('team_id');
  const page = parseInt(searchParams.get('page') || '1');
  const limit = parseInt(searchParams.get('limit') || '20');
  const offset = (page - 1) * limit;

  try {
    const db = getDb();

    // 构建基础查询
    let baseQuery = `
      FROM employees e
      JOIN squads s ON e.squad_id = s.id
      JOIN teams t ON e.team_id = t.id
    `;
    const params: (string | number)[] = [];
    const countParams: (string | number)[] = [];

    let whereClauses: string[] = [];
    if (name) {
      whereClauses.push('e.name LIKE ?');
      params.push(`%${name}%`);
      countParams.push(`%${name}%`);
    }
    if (employeeId) {
      whereClauses.push('e.employee_id LIKE ?');
      params.push(`%${employeeId}%`);
      countParams.push(`%${employeeId}%`);
    }
    if (squadId && squadId !== 'all') {
      whereClauses.push('e.squad_id = ?');
      params.push(squadId);
      countParams.push(squadId);
    }
    if (teamId && teamId !== 'all') {
      whereClauses.push('e.team_id = ?');
      params.push(teamId);
      countParams.push(teamId);
    }

    const whereClause = whereClauses.length > 0 ? ' WHERE ' + whereClauses.join(' AND ') : '';

    // 获取总数
    const countQuery = `SELECT COUNT(*) as total ${baseQuery} ${whereClause}`;
    const countResult = db.prepare(countQuery).get(countParams);
    const total = countResult.total;

    // 获取分页数据
    const dataQuery = `
      SELECT e.id, e.employee_id, e.name, e.position, e.status, e.squad_id, e.team_id,
             s.name as squad_name, t.name as team_name
      ${baseQuery} ${whereClause}
      ORDER BY e.created_at DESC
      LIMIT ? OFFSET ?
    `;
    params.push(limit, offset);

    const employees = db.prepare(dataQuery).all(params);

    const totalPages = Math.ceil(total / limit);

    return NextResponse.json({
      success: true,
      data: employees,
      pagination: {
        page,
        limit,
        total,
        totalPages
      }
    });
  } catch (error) {
    console.error('Failed to fetch employees:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: 'Failed to fetch employees', details: errorMessage }, { status: 500 });
  }
}

// 创建一个新员工
export async function POST(request: Request) {
  try {
    const { employee_id, name, squad_id, team_id, position, status } = await request.json();

    if (!employee_id || !name || !squad_id || !team_id) {
      return NextResponse.json({ error: 'employee_id, name, squad_id, and team_id are required' }, { status: 400 });
    }

    const db = getDb();

    // 验证车队和班组是否存在
    const squad = db.prepare('SELECT id FROM squads WHERE id = ?').get(squad_id);
    if (!squad) return NextResponse.json({ error: 'Squad not found' }, { status: 404 });
    const team = db.prepare('SELECT id FROM teams WHERE id = ? AND squad_id = ?').get([team_id, squad_id]);
    if (!team) return NextResponse.json({ error: 'Team not found or does not belong to the specified squad' }, { status: 404 });

    const result = db.prepare(
      'INSERT INTO employees (employee_id, name, squad_id, team_id, position, status) VALUES (?, ?, ?, ?, ?, ?)'
    ).run([employee_id, name, squad_id, team_id, position, status || 'active']);

    const newEmployeeId = result.lastInsertRowid;
    const newEmployee = db.prepare('SELECT * FROM employees WHERE id = ?').get(newEmployeeId);

    return NextResponse.json(newEmployee, { status: 201 });
  } catch (error) {
    console.error('Failed to create employee:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    if (errorMessage.includes('UNIQUE constraint failed')) {
      return NextResponse.json({ error: 'An employee with this employee_id already exists.' }, { status: 409 });
    }
    return NextResponse.json({ error: 'Failed to create employee', details: errorMessage }, { status: 500 });
  }
} 