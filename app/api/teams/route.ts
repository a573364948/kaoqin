import { NextResponse, NextRequest } from 'next/server';
import { getDb } from '@/lib/db';

// 添加dynamic配置以支持动态路由
export const dynamic = 'force-dynamic';

// 获取班组列表，支持按车队筛选
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;
    const squadId = searchParams.get('squadId');
    
    const db = getDb();

    let query = `
      SELECT DISTINCT
        t.id,
        t.name,
        t.code,
        t.squad_id,
        s.name as squad_name,
        COUNT(DISTINCT e.id) as employee_count
      FROM teams t
      LEFT JOIN squads s ON t.squad_id = s.id
      LEFT JOIN employees e ON t.id = e.team_id
    `;

    const params: any[] = [];

    if (squadId) {
      query += ' WHERE t.squad_id = ?';
      params.push(squadId);
    }

    query += ' GROUP BY t.id, t.name, t.code, t.squad_id, s.name ORDER BY t.name';

    const teams = db.prepare(query).all(params);
    
    return NextResponse.json({
      success: true,
      data: teams
    });
    
  } catch (error) {
    console.error('Failed to fetch teams:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ 
      success: false, 
      error: 'Failed to fetch teams', 
      details: errorMessage 
    }, { status: 500 });
  }
}

// 创建一个新的班组
export async function POST(request: Request) {
  try {
    const { name, code, description, squad_id } = await request.json();

    if (!name || !squad_id) {
      return NextResponse.json({ error: 'Team name and squad_id are required' }, { status: 400 });
    }

    const db = getDb();

    // 验证车队是否存在
    const squadExists = db.prepare('SELECT id FROM squads WHERE id = ?').get(squad_id);
    if (!squadExists) {
        return NextResponse.json({ error: 'The specified squad does not exist' }, { status: 404 });
    }

    const result = db.prepare(
      'INSERT INTO teams (name, code, description, squad_id) VALUES (?, ?, ?, ?)'
    ).run(name, code, description, squad_id);

    const newTeamId = result.lastInsertRowid;
    const newTeam = db.prepare('SELECT * FROM teams WHERE id = ?').get(newTeamId);

    return NextResponse.json(newTeam, { status: 201 });
  } catch (error) {
    console.error('Failed to create team:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    if (errorMessage.includes('UNIQUE constraint failed')) {
        return NextResponse.json({ error: 'A team with this code already exists.' }, { status: 409 });
    }
    return NextResponse.json({ error: 'Failed to create team', details: errorMessage }, { status: 500 });
  }
} 