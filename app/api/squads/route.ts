import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

// 获取所有车队
export async function GET() {
  try {
    const db = getDb();

    const squads = db.prepare(`
      SELECT DISTINCT
        s.id,
        s.name,
        s.code,
        s.description,
        COUNT(DISTINCT e.id) as employee_count
      FROM squads s
      LEFT JOIN employees e ON s.id = e.squad_id
      GROUP BY s.id, s.name, s.code, s.description
      ORDER BY s.name
    `).all();
    
    return NextResponse.json({
      success: true,
      data: squads
    });
    
  } catch (error) {
    console.error('Failed to fetch squads:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ 
      success: false, 
      error: 'Failed to fetch squads', 
      details: errorMessage 
    }, { status: 500 });
  }
}

// 创建一个新的车队
export async function POST(request: Request) {
  try {
    const { name, code, description } = await request.json();

    if (!name) {
      return NextResponse.json({ error: 'Squad name is required' }, { status: 400 });
    }

    const db = getDb();
    const result = db.prepare(
      'INSERT INTO squads (name, code, description) VALUES (?, ?, ?)'
    ).run(name, code, description);

    const newSquadId = result.lastInsertRowid;
    const newSquad = db.get('SELECT * FROM squads WHERE id = ?', newSquadId);

    return NextResponse.json(newSquad, { status: 201 });
  } catch (error) {
    console.error('Failed to create squad:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    // 检查是否是唯一性约束失败
    if (errorMessage.includes('UNIQUE constraint failed')) {
        return NextResponse.json({ error: 'A squad with this name or code already exists.' }, { status: 409 });
    }
    return NextResponse.json({ error: 'Failed to create squad', details: errorMessage }, { status: 500 });
  }
} 