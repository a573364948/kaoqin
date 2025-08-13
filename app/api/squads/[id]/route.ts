import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

interface RouteContext {
  params: {
    id: string;
  };
}

// 更新车队信息
export async function PUT(request: Request, { params }: RouteContext) {
  const { id } = params;
  try {
    const { name, code, description } = await request.json();
    if (!name) return NextResponse.json({ error: 'Name is required' }, { status: 400 });

    const db = getDb();
    const result = db.prepare(
      'UPDATE squads SET name = ?, code = ?, description = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
    ).run([name, code, description, id]);

    if (result.changes === 0) return NextResponse.json({ error: 'Squad not found' }, { status: 404 });

    const updatedSquad = db.prepare('SELECT * FROM squads WHERE id = ?').get(id);
    return NextResponse.json(updatedSquad);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    if (errorMessage.includes('UNIQUE constraint failed')) {
      return NextResponse.json({ error: 'A squad with this name or code already exists.' }, { status: 409 });
    }
    return NextResponse.json({ error: 'Failed to update squad', details: errorMessage }, { status: 500 });
  }
}

// 删除车队
export async function DELETE(request: Request, { params }: RouteContext) {
    const { id } = params;
    try {
        const db = await getDb();
        // 注意：在真实应用中，需要考虑级联删除或阻止删除有关联班组的车队
        const result = await db.run('DELETE FROM squads WHERE id = ?', id);

        if (result.changes === 0) {
            return NextResponse.json({ error: 'Squad not found' }, { status: 404 });
        }
        return new NextResponse(null, { status: 204 });
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        return NextResponse.json({ error: 'Failed to delete squad', details: errorMessage }, { status: 500 });
    }
} 