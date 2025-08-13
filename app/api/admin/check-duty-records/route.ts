import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const db = getDb();
    
    // 获取查询参数
    const { searchParams } = new URL(request.url);
    const routeSubject = searchParams.get('route_subject');
    const limit = parseInt(searchParams.get('limit') || '50');
    
    let query = `
      SELECT 
        employee_id,
        attendance_date,
        route_subject,
        total_work_hours,
        route_relation_type
      FROM duty_records
    `;
    
    const params: any[] = [];
    
    if (routeSubject) {
      query += ` WHERE route_subject LIKE ?`;
      params.push(`%${routeSubject}%`);
    }
    
    query += ` ORDER BY employee_id, attendance_date LIMIT ?`;
    params.push(limit);
    
    const records = db.prepare(query).all(...params);
    
    return NextResponse.json({
      success: true,
      data: records,
      count: records.length
    });
    
  } catch (error) {
    console.error('查询值乘记录失败:', error);
    return NextResponse.json(
      { success: false, error: '查询失败' },
      { status: 500 }
    );
  }
}
