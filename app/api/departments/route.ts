import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function GET() {
  try {
    const db = getDb();
    
    const departments = db.prepare(`
      SELECT DISTINCT s.name, COUNT(e.id) as employee_count
      FROM squads s
      LEFT JOIN employees e ON s.id = e.squad_id
      GROUP BY s.id, s.name
      ORDER BY s.name
    `).all();
    
    return NextResponse.json({
      success: true,
      data: departments
    });
    
  } catch (error) {
    console.error('获取部门列表失败:', error);
    return NextResponse.json({
      success: false,
      error: '获取部门列表失败'
    }, { status: 500 });
  }
}
