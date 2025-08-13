import { NextResponse, NextRequest } from 'next/server';
import { getDb } from '@/lib/db';

interface RouteContext {
  params: {
    id: string;
  };
}

// 获取单个员工的详细信息
export async function GET(request: NextRequest, { params }: RouteContext) {
  const { id } = params;
  try {
    const db = getDb();
    const employee = db.prepare(`
        SELECT e.*, s.name as squad_name, t.name as team_name
        FROM employees e
        LEFT JOIN squads s ON e.squad_id = s.id
        LEFT JOIN teams t ON e.team_id = t.id
        WHERE e.id = ?
    `).get(id);

    if (!employee) {
      return NextResponse.json({ error: 'Employee not found' }, { status: 404 });
    }
    return NextResponse.json({
      success: true,
      data: employee
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: 'Failed to fetch employee', details: errorMessage }, { status: 500 });
  }
}

// 更新员工信息
export async function PUT(request: Request, { params }: RouteContext) {
  const { id } = params;
  try {
    const { employee_id, name, squad_id, team_id, position, status } = await request.json();

    if (!employee_id || !name || !squad_id || !team_id) {
      return NextResponse.json({ error: 'employee_id, name, squad_id, and team_id are required' }, { status: 400 });
    }

    const db = getDb();

    // 检查员工是否存在
    const existingEmployee = db.prepare('SELECT * FROM employees WHERE id = ?').get(id);
    if (!existingEmployee) {
        return NextResponse.json({ error: 'Employee not found' }, { status: 404 });
    }

    const result = db.prepare(
      `UPDATE employees SET
        employee_id = ?,
        name = ?,
        squad_id = ?,
        team_id = ?,
        position = ?,
        status = ?,
        updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`
    ).run([employee_id, name, squad_id, team_id, position, status, id]);

    if (result.changes === 0) {
        return NextResponse.json({ error: 'Employee not found or no changes made' }, { status: 404 });
    }

    const updatedEmployee = db.prepare('SELECT * FROM employees WHERE id = ?').get(id);
    return NextResponse.json(updatedEmployee);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    if (errorMessage.includes('UNIQUE constraint failed')) {
      return NextResponse.json({ error: 'An employee with this employee_id already exists.' }, { status: 409 });
    }
    return NextResponse.json({ error: 'Failed to update employee', details: errorMessage }, { status: 500 });
  }
}

// 删除员工
export async function DELETE(request: Request, { params }: RouteContext) {
    const { id } = params;
    try {
        const db = getDb();
        const result = db.prepare('DELETE FROM employees WHERE id = ?').run(id);

        if (result.changes === 0) {
            return NextResponse.json({ error: 'Employee not found' }, { status: 404 });
        }

        // 也可选择性地删除关联的考勤记录，或设置级联删除
        // await db.run('DELETE FROM attendance_records WHERE employee_id = ?', id);

        return new NextResponse(null, { status: 204 }); // No Content
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        return NextResponse.json({ error: 'Failed to delete employee', details: errorMessage }, { status: 500 });
    }
} 