import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'

// 强制替换指定车次字符串（from -> to），覆盖 trains.train_number、trains.rolling_stock_route、train_stations.train_number_at_station
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}))
    const from: string = String(body.from || '').trim().toUpperCase()
    const to: string = String(body.to || '').trim().toUpperCase()
    if (!from || !to) {
      return NextResponse.json({ success: false, error: 'from/to 参数必填' }, { status: 400 })
    }

    const db = getDb()
    db.exec('BEGIN')
    try {
      const upd1 = db.prepare('UPDATE trains SET train_number = ?, updated_at = CURRENT_TIMESTAMP WHERE train_number = ?').run(to, from)
      const upd2 = db.prepare('UPDATE trains SET rolling_stock_route = REPLACE(rolling_stock_route, ?, ?), updated_at = CURRENT_TIMESTAMP WHERE rolling_stock_route LIKE ?').run(from, to, `%${from}%`)
      const upd3 = db.prepare('UPDATE train_stations SET train_number_at_station = ? WHERE train_number_at_station = ?').run(to, from)
      db.exec('COMMIT')
      return NextResponse.json({
        success: true,
        data: {
          trainsRenamed: upd1.changes,
          routesReplaced: upd2.changes,
          stationRenamed: upd3.changes,
        }
      })
    } catch (e) {
      db.exec('ROLLBACK')
      throw e
    }
  } catch (error) {
    console.error('force-replace-train-number error:', error)
    return NextResponse.json({ success: false, error: 'Failed to replace train number' }, { status: 500 })
  }
}


