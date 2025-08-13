import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

interface RouteContext {
  params: {
    id: string;
  };
}

// 更新班组信息
export async function PUT(request: Request, { params }: RouteContext) {
  const { id } = params;
  try {
    const { name, code, description, squad_id } = await request.json();
    if (!name || !squad_id) {
      return NextResponse.json({ error: 'Name and squad_id are required' }, { status: 400 });
    }

    const db = await getDb();
    const result = await db.run(
      'UPDATE teams SET name = ?, code = ?, description = ?, squad_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [name, code, description, squad_id, id]
    );

    if (result.changes === 0) return NextResponse.json({ error: 'Team not found' }, { status: 404 });
    
    const updatedTeam = db.prepare('SELECT * FROM teams WHERE id = ?').get(id);
    return NextResponse.json(updatedTeam);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    if (errorMessage.includes('UNIQUE constraint failed')) {
      return NextResponse.json({ error: 'A team with this code already exists.' }, { status: 409 });
    }
    return NextResponse.json({ error: 'Failed to update team', details: errorMessage }, { status: 500 });
  }
}

// 删除班组
export async function DELETE(request: Request, { params }: RouteContext) {
    const { id } = params;
    try {
        const db = await getDb();
        const result = await db.run('DELETE FROM teams WHERE id = ?', id);

        if (result.changes === 0) {
            return NextResponse.json({ error: 'Team not found' }, { status: 404 });
        }
        return new NextResponse(null, { status: 204 });
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        return NextResponse.json({ error: 'Failed to delete team', details: errorMessage }, { status: 500 });
    }
} 