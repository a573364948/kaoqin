import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { calculateRouteWorkHours, calculateDutyWorkHours, TrainInfo } from '@/lib/work-hours-calculation'
import { RouteMatchResult } from '@/lib/route-matching'

export const dynamic = 'force-dynamic'
export const revalidate = 0

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const baseTrainNumbers: string[] = body.baseTrainNumbers || []
    const subsetTrainNumbers: string[] = body.subsetTrainNumbers || []

    if (!Array.isArray(baseTrainNumbers) || baseTrainNumbers.length === 0) {
      return NextResponse.json({ success: false, error: 'baseTrainNumbers 不能为空' }, { status: 400 })
    }
    if (!Array.isArray(subsetTrainNumbers) || subsetTrainNumbers.length === 0) {
      return NextResponse.json({ success: false, error: 'subsetTrainNumbers 不能为空' }, { status: 400 })
    }

    // 校验：子集必须包含在基础交路中
    const baseSet = new Set(baseTrainNumbers)
    const invalid = subsetTrainNumbers.filter(t => !baseSet.has(t))
    if (invalid.length > 0) {
      return NextResponse.json({ success: false, error: `子交路包含不在基础交路中的车次: ${invalid.join(', ')}` }, { status: 400 })
    }

    const db = getDb()
    const placeholders = baseTrainNumbers.map(() => '?').join(',')
    const query = `
      SELECT train_number, departure_time, arrival_time, origin_station, destination_station, duration_minutes
      FROM trains WHERE train_number IN (${placeholders})
    `
    const rows = db.prepare(query).all(...baseTrainNumbers) as any[]
    if (!rows || rows.length === 0) {
      return NextResponse.json({ success: false, error: '未找到基础交路的车次数据' }, { status: 404 })
    }

    // 按 baseTrainNumbers 顺序重排
    const orderedBase = baseTrainNumbers.map(n => rows.find(r => r.train_number === n)).filter(Boolean) as any[]
    const baseTrains: TrainInfo[] = orderedBase.map(r => ({
      trainNumber: r.train_number,
      departureTime: r.departure_time || '',
      arrivalTime: r.arrival_time || '',
      durationMinutes: r.duration_minutes || 0,
    }))

    // 计算基础交路工时（使用基于时间线的运行天数）
    const baseWork = calculateRouteWorkHours('base', baseTrains, 0)

    // 组装匹配结果（子集）
    const matchResult: RouteMatchResult = {
      relationType: 'subset',
      matchedRoute: baseTrainNumbers.join('/'),
      confidence: 1,
      details: {
        dutyTrains: subsetTrainNumbers,
        matchedTrains: baseTrainNumbers,
        commonTrains: subsetTrainNumbers,
        extraTrains: [],
        missingTrains: []
      }
    }

    // 使用“职工值乘工时”分劈算法
    const dutyRoute = subsetTrainNumbers.join('/')
    const result = calculateDutyWorkHours(dutyRoute, matchResult, baseWork, baseTrains)

    return NextResponse.json({
      success: true,
      data: {
        totalWorkHours: result.totalWorkHours,
        baseTotalWorkHours: baseWork.totalWorkHours,
        routeRatio: result.routeRatio,
        runningDays: baseWork.runningDays
      }
    })
  } catch (error) {
    console.error('calculate-subset-work-hours error:', error)
    return NextResponse.json({ success: false, error: '子交路工时计算失败' }, { status: 500 })
  }
}


