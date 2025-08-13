import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

// 添加dynamic配置以支持动态路由
export const dynamic = 'force-dynamic';

// 获取站点列表
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || '';
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '50');
    const offset = (page - 1) * limit;

    const db = await getDb();
    
    // 构建查询条件
    let whereClause = 'WHERE 1=1';
    const params: any[] = [];
    
    if (search) {
      whereClause += ` AND (
        station_name LIKE ? OR 
        station_code LIKE ? OR 
        province LIKE ? OR
        city LIKE ?
      )`;
      const searchPattern = `%${search}%`;
      params.push(searchPattern, searchPattern, searchPattern, searchPattern);
    }

    // 获取总数
    const countQuery = `SELECT COUNT(*) as total FROM stations ${whereClause}`;
    const countResult = db.prepare(countQuery).get(params);
    const total = countResult?.total || 0;

    // 获取站点列表
    const query = `
      SELECT
        id, station_code, station_name, province, city, is_major_station,
        created_at, updated_at
      FROM stations
      ${whereClause}
      ORDER BY station_name
      LIMIT ? OFFSET ?
    `;

    const stations = db.prepare(query).all([...params, limit, offset]);

    return NextResponse.json({
      success: true,
      stations,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    });

  } catch (error) {
    console.error('Error fetching stations:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json(
      { success: false, error: 'Failed to fetch stations', details: errorMessage },
      { status: 500 }
    );
  }
}

// 创建新站点
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { station_code, station_name, province, city, is_major_station } = body;

    if (!station_name) {
      return NextResponse.json(
        { success: false, error: 'station_name is required' },
        { status: 400 }
      );
    }

    const db = await getDb();
    
    // 检查站点名称是否已存在
    const existing = await db.get(`
      SELECT id FROM stations WHERE station_name = ?
    `, [station_name]);

    if (existing) {
      return NextResponse.json(
        { success: false, error: 'Station name already exists' },
        { status: 400 }
      );
    }

    const result = await db.run(`
      INSERT INTO stations (station_code, station_name, province, city, is_major_station)
      VALUES (?, ?, ?, ?, ?)
    `, [station_code, station_name, province, city, is_major_station ? 1 : 0]);

    return NextResponse.json({
      success: true,
      stationId: result.lastID,
      message: 'Station created successfully'
    });

  } catch (error) {
    console.error('Error creating station:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json(
      { success: false, error: 'Failed to create station', details: errorMessage },
      { status: 500 }
    );
  }
}
