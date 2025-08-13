import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

// 添加dynamic配置以支持动态路由
export const dynamic = 'force-dynamic';

// 禁用缓存
export const revalidate = 0;

// 获取指定列车的站点信息
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const trainId = parseInt(params.id);

    if (isNaN(trainId)) {
      return NextResponse.json(
        { success: false, error: 'Invalid train ID' },
        { status: 400 }
      );
    }

    const db = getDb();

    // 获取列车站点信息
    const stations = db.prepare(`
      SELECT
        id,
        station_sequence,
        station_name,
        train_number_at_station,
        arrival_time,
        departure_time,
        running_days,
        distance_km,
        is_overnight_station
      FROM train_stations
      WHERE train_id = ?
      ORDER BY station_sequence
    `).all(trainId);

    const response = NextResponse.json({
      success: true,
      stations
    });

    // 添加缓存控制头，防止浏览器缓存
    response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    response.headers.set('Pragma', 'no-cache');
    response.headers.set('Expires', '0');

    return response;

  } catch (error) {
    console.error('Error fetching train stations:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json(
      { success: false, error: 'Failed to fetch train stations', details: errorMessage },
      { status: 500 }
    );
  }
}

// 添加或更新列车站点信息
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const trainId = parseInt(params.id);

    if (isNaN(trainId)) {
      return NextResponse.json(
        { success: false, error: 'Invalid train ID' },
        { status: 400 }
      );
    }

    const body = await request.json();
    const { stations } = body;

    if (!Array.isArray(stations)) {
      return NextResponse.json(
        { success: false, error: 'Stations must be an array' },
        { status: 400 }
      );
    }

    const db = getDb();

    // 开始事务
    db.exec('BEGIN TRANSACTION');

    try {
      // 删除现有的站点信息
      db.prepare('DELETE FROM train_stations WHERE train_id = ?').run(trainId);

      // 插入新的站点信息
      const insertStmt = db.prepare(`
        INSERT INTO train_stations (
          train_id, station_sequence, station_name, train_number_at_station,
          arrival_time, departure_time, running_days, distance_km, is_overnight_station
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      for (const station of stations) {
        insertStmt.run(
          trainId,
          station.station_sequence,
          station.station_name,
          station.train_number_at_station,
          station.arrival_time,
          station.departure_time,
          station.running_days || 0,
          station.distance_km || 0,
          station.is_overnight_station ? 1 : 0
        );
      }

      // 提交事务
      db.exec('COMMIT');

      return NextResponse.json({
        success: true,
        message: 'Train stations updated successfully'
      });

    } catch (error) {
      // 回滚事务
      db.exec('ROLLBACK');
      throw error;
    }

  } catch (error) {
    console.error('Error updating train stations:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json(
      { success: false, error: 'Failed to update train stations', details: errorMessage },
      { status: 500 }
    );
  }
}
