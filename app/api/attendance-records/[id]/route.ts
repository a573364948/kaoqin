import { NextResponse, NextRequest } from 'next/server';
import { getDb } from '@/lib/db';

interface RouteContext {
  params: {
    id: string;
  };
}

// 更新单条考勤记录
export async function PUT(request: Request, { params }: RouteContext) {
  const { id } = params;
  try {
    const body = await request.json();
    
    // 动态构建 SET 子句
    const fields = ['attendance_date', 'attendance_subject', 'sequence', 'time_range', 'attendance_type', 'attendance_count', 'result', 'clock_in_time', 'status', 'completeness'];
    const setClauses: string[] = [];
    const values: (string | number | null)[] = [];

    for (const field of fields) {
      if (body[field] !== undefined) {
        setClauses.push(`${field} = ?`);
        values.push(body[field]);
      }
    }

    if (setClauses.length === 0) {
      return NextResponse.json({ error: 'No valid fields provided for update' }, { status: 400 });
    }

    // 添加 updated_at
    setClauses.push('updated_at = CURRENT_TIMESTAMP');
    values.push(id); // for the WHERE clause

    const db = getDb();
    const query = `UPDATE attendance_records SET ${setClauses.join(', ')} WHERE id = ?`;

    const result = db.prepare(query).run(values);

    if (result.changes === 0) {
      return NextResponse.json({ error: 'Record not found or no changes made' }, { status: 404 });
    }

    const updatedRecord = db.prepare('SELECT * FROM attendance_records WHERE id = ?').get(id);
    return NextResponse.json(updatedRecord);

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: 'Failed to update attendance record', details: errorMessage }, { status: 500 });
  }
}

// 删除单条考勤记录
export async function DELETE(request: Request, { params }: RouteContext) {
  const { id } = params;
  try {
    const db = getDb();
    const result = db.prepare('DELETE FROM attendance_records WHERE id = ?').run(id);

    if (result.changes === 0) {
      return NextResponse.json({ error: 'Record not found' }, { status: 404 });
    }

    return new NextResponse(null, { status: 204 }); // No Content
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: 'Failed to delete attendance record', details: errorMessage }, { status: 500 });
  }
} 