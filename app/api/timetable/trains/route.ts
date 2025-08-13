import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

// 添加dynamic配置以支持动态路由
export const dynamic = 'force-dynamic';

// 禁用缓存
export const revalidate = 0;

// 获取列车列表
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || '';
    const speedLevel = searchParams.get('speed_level') || '';
    const squadName = searchParams.get('squad_name') || '';
    const isOvernight = searchParams.get('is_overnight') || '';
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '50');

    const db = getDb();

    // 构建查询条件
    let whereConditions = [];
    let queryParams = [];

    if (search) {
      whereConditions.push(`(
        t.train_number LIKE ? OR
        t.origin_station LIKE ? OR
        t.destination_station LIKE ? OR
        t.squad_names LIKE ?
      )`);
      const searchPattern = `%${search}%`;
      queryParams.push(searchPattern, searchPattern, searchPattern, searchPattern);
    }

    if (speedLevel && speedLevel !== 'all') {
      whereConditions.push('t.speed_level = ?');
      queryParams.push(speedLevel);
    }

    if (squadName && squadName !== 'all') {
      whereConditions.push('t.squad_names LIKE ?');
      queryParams.push(`%${squadName}%`);
    }

    if (isOvernight && isOvernight !== 'all') {
      whereConditions.push('t.is_overnight_train = ?');
      queryParams.push(isOvernight === 'true' ? 1 : 0);
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

    // 获取总数
    const countQuery = `SELECT COUNT(*) as total FROM trains t ${whereClause}`;
    const countResult = db.prepare(countQuery).get(...queryParams);
    const total = countResult?.total || 0;

    // 获取分页数据
    const offset = (page - 1) * limit;
    const dataQuery = `
      SELECT
        t.id,
        t.train_number,
        t.start_date,
        t.end_date,
        t.squad_names,
        t.origin_station,
        t.destination_station,
        t.departure_time,
        t.arrival_time,
        t.train_type_code,
        t.speed_level,
        t.operation_pattern,
        t.distance_km,
        t.duration_minutes,
        t.is_overnight_train
      FROM trains t
      ${whereClause}
      ORDER BY t.train_number
      LIMIT ? OFFSET ?
    `;

    const trains = db.prepare(dataQuery).all(...queryParams, limit, offset);

    const response = NextResponse.json({
      success: true,
      trains,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    });

    // 添加缓存控制头，防止浏览器缓存
    response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    response.headers.set('Pragma', 'no-cache');
    response.headers.set('Expires', '0');

    return response;

  } catch (error) {
    console.error('Error fetching trains:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json(
      { success: false, error: 'Failed to fetch trains', details: errorMessage },
      { status: 500 }
    );
  }
}

// 创建新列车记录
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      train_number,
      start_date,
      end_date,
      squad_names,
      origin_station,
      destination_station,
      departure_time,
      arrival_time,
      train_type_code,
      car_count,
      power_supply,
      toilet_type,
      train_category,
      speed_level,
      operation_pattern,
      suspension_status,
      crew_count,
      distance_km,
      duration_minutes,
      route_description,
      rolling_stock_route,
      depot_out,
      depot_in
    } = body;

    // 验证必填字段
    if (!train_number || !start_date || !end_date || !origin_station || !destination_station || !departure_time || !arrival_time) {
      return NextResponse.json(
        { success: false, error: 'Missing required fields' },
        { status: 400 }
      );
    }

    const db = getDb();
    
    const result = db.prepare(`
      INSERT INTO trains (
        train_number, start_date, end_date, squad_names, origin_station, destination_station,
        departure_time, arrival_time, train_type_code, car_count, power_supply, toilet_type,
        train_category, speed_level, operation_pattern, suspension_status, crew_count,
        distance_km, duration_minutes, route_description, rolling_stock_route, depot_out, depot_in
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      train_number, start_date, end_date, squad_names, origin_station, destination_station,
      departure_time, arrival_time, train_type_code, car_count, power_supply, toilet_type,
      train_category, speed_level, operation_pattern, suspension_status, crew_count,
      distance_km, duration_minutes, route_description, rolling_stock_route, depot_out, depot_in
    );

    return NextResponse.json({
      success: true,
      trainId: result.lastInsertRowid,
      message: 'Train created successfully'
    });

  } catch (error) {
    console.error('Error creating train:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json(
      { success: false, error: 'Failed to create train', details: errorMessage },
      { status: 500 }
    );
  }
}
