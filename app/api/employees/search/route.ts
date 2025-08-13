import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q');
    
    if (!query || query.length < 2) {
      return NextResponse.json({
        success: true,
        data: []
      });
    }
    
    const db = getDb();
    
    const employees = db.prepare(`
      SELECT 
        e.id,
        e.name,
        e.employee_id as number,
        s.name as squad_name
      FROM employees e
      LEFT JOIN squads s ON e.squad_id = s.id
      WHERE e.name LIKE ? OR e.employee_id LIKE ?
      ORDER BY e.name
      LIMIT 10
    `).all(`%${query}%`, `%${query}%`);
    
    return NextResponse.json({
      success: true,
      data: employees
    });
    
  } catch (error) {
    console.error('搜索员工失败:', error);
    return NextResponse.json({
      success: false,
      error: '搜索员工失败'
    }, { status: 500 });
  }
}
