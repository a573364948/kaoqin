import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'

// 一次性数据修复：修正错误的车次（如 D66760 -> D6676），并同步规范交路与站点内的车次显示
// 规则：
// - 车次统一大写、去空格
// - 若匹配 [字母]+5位数字 且末位为 0，则去掉末位 0（示例：D66760 -> D6676）

function normalizeTrainNumber(input: any): string {
  if (!input) return input
  const raw = String(input).trim().toUpperCase()
  const m = raw.match(/^([A-Z]+)(\d+)$/)
  if (!m) return raw
  const prefix = m[1]
  let digits = m[2]
  if (digits.length === 5 && digits.endsWith('0')) {
    digits = digits.slice(0, 4)
  }
  return prefix + digits
}

function normalizeRouteKey(routeKey: any): string {
  if (!routeKey) return routeKey
  return String(routeKey)
    .split('/')
    .map(part => normalizeTrainNumber(part))
    .join('/')
}

export async function POST(request: NextRequest) {
  try {
    const db = getDb()

    let trainsScanned = 0
    let trainsUpdated = 0
    let stationsScanned = 0
    let stationsUpdated = 0

    const selectTrains = db.prepare('SELECT id, train_number, rolling_stock_route FROM trains')
    const updateTrain = db.prepare('UPDATE trains SET train_number = ?, rolling_stock_route = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')

    const selectStations = db.prepare('SELECT id, train_number_at_station FROM train_stations')
    const updateStation = db.prepare('UPDATE train_stations SET train_number_at_station = ? WHERE id = ?')

    db.exec('BEGIN')
    try {
      const trains = selectTrains.all() as Array<{ id: number; train_number: string; rolling_stock_route: string | null }>
      trains.forEach(t => {
        trainsScanned++
        const normalizedNum = normalizeTrainNumber(t.train_number)
        const normalizedRoute = normalizeRouteKey(t.rolling_stock_route)
        if (normalizedNum !== t.train_number || normalizedRoute !== (t.rolling_stock_route || '')) {
          updateTrain.run(normalizedNum, normalizedRoute, t.id)
          trainsUpdated++
        }
      })

      const stations = selectStations.all() as Array<{ id: number; train_number_at_station: string | null }>
      stations.forEach(s => {
        stationsScanned++
        const normalized = normalizeTrainNumber(s.train_number_at_station)
        if ((s.train_number_at_station || '') !== normalized) {
          updateStation.run(normalized, s.id)
          stationsUpdated++
        }
      })

      db.exec('COMMIT')
    } catch (e) {
      db.exec('ROLLBACK')
      throw e
    }

    return NextResponse.json({
      success: true,
      message: 'Train number normalization finished',
      data: {
        trainsScanned,
        trainsUpdated,
        stationsScanned,
        stationsUpdated,
      },
    })
  } catch (error) {
    console.error('fix-train-numbers error:', error)
    return NextResponse.json({ success: false, error: 'Failed to fix train numbers' }, { status: 500 })
  }
}


