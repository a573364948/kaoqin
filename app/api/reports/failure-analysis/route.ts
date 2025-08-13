import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'

export const dynamic = 'force-dynamic'

type SquadStat = {
  squad_id: number
  squad_name: string
  total_records: number
  absent_count: number
  overtime_count: number
  failure_total: number
  failure_rate: number
  absent_rate: number
  overtime_rate: number
}

type TeamStat = {
  team_id: number
  team_name: string
  squad_id: number
  squad_name: string
  total_records: number
  absent_count: number
  overtime_count: number
  failure_total: number
  failure_rate: number
  absent_rate: number
  overtime_rate: number
}

type EmployeeFailure = {
  employee_pk: number
  employee_id: string
  name: string
  squad_name: string
  team_name: string
  total_records: number
  absent_count: number
  overtime_count: number
  failure_total: number
  failure_rate: number
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl
    const startDate = searchParams.get('startDate')
    const endDate = searchParams.get('endDate')
    const squadId = searchParams.get('squadId')
    const teamId = searchParams.get('teamId')
    const topN = parseInt(searchParams.get('topN') || '50', 10)
    const minRecords = parseInt(searchParams.get('minRecords') || '1', 10)
    
    // 分页参数
    const teamPage = parseInt(searchParams.get('teamPage') || '1', 10)
    const teamLimit = parseInt(searchParams.get('teamLimit') || '20', 10)
    const personnelPage = parseInt(searchParams.get('personnelPage') || '1', 10)
    const personnelLimit = parseInt(searchParams.get('personnelLimit') || '20', 10)

    if (!startDate || !endDate) {
      return NextResponse.json({ success: false, error: '缺少起止日期参数' }, { status: 400 })
    }

    const db = getDb()

    // 通用 WHERE 子句与参数
    const whereClauses: string[] = ['ar.attendance_date >= ?', 'ar.attendance_date <= ?']
    const params: any[] = [startDate, endDate]

    if (squadId) {
      whereClauses.push('e.squad_id = ?')
      params.push(squadId)
    }
    if (teamId) {
      whereClauses.push('e.team_id = ?')
      params.push(teamId)
    }
    const whereSql = whereClauses.length ? `WHERE ${whereClauses.join(' AND ')}` : ''

    // 总体汇总
    const summary = db.prepare(
      `SELECT 
         COUNT(*) as total_records,
         COUNT(CASE WHEN ar.result = '缺勤' THEN 1 END) as absent_count,
         COUNT(CASE WHEN ar.result = '异常时段打卡' THEN 1 END) as overtime_count
       FROM attendance_records ar
       JOIN employees e ON ar.employee_id = e.id
       ${whereSql}`
    ).get(...params) as any

    const total_records = summary?.total_records || 0
    const absent_count = summary?.absent_count || 0
    const overtime_count = summary?.overtime_count || 0
    const failure_total = absent_count + overtime_count
    const failure_rate = total_records > 0 ? failure_total / total_records : 0

    // 按车队（部门）统计
    const squadRows = db.prepare(
      `SELECT 
         s.id as squad_id,
         s.name as squad_name,
         COUNT(*) as total_records,
         COUNT(CASE WHEN ar.result = '缺勤' THEN 1 END) as absent_count,
         COUNT(CASE WHEN ar.result = '异常时段打卡' THEN 1 END) as overtime_count,
         CAST(COUNT(CASE WHEN ar.result IN ('缺勤', '异常时段打卡') THEN 1 END) AS REAL) / COUNT(*) as failure_rate
       FROM attendance_records ar
       JOIN employees e ON ar.employee_id = e.id
       JOIN squads s ON e.squad_id = s.id
       ${whereSql}
       GROUP BY s.id, s.name
       ORDER BY failure_rate DESC, s.name`
    ).all(...params) as any[]

    const squad_stats: SquadStat[] = squadRows.map(row => {
      const tr = row.total_records || 0
      const ac = row.absent_count || 0
      const oc = row.overtime_count || 0
      const ft = ac + oc
      return {
        squad_id: row.squad_id,
        squad_name: row.squad_name,
        total_records: tr,
        absent_count: ac,
        overtime_count: oc,
        failure_total: ft,
        failure_rate: tr > 0 ? ft / tr : 0,
        absent_rate: tr > 0 ? ac / tr : 0,
        overtime_rate: tr > 0 ? oc / tr : 0,
      }
    })

    // 按班组统计 - 先查询总数
    const teamCountQuery = `
      SELECT COUNT(*) as total FROM (
        SELECT t.id
        FROM attendance_records ar
        JOIN employees e ON ar.employee_id = e.id
        JOIN teams t ON e.team_id = t.id
        JOIN squads s ON e.squad_id = s.id
        ${whereSql}
        GROUP BY t.id, t.name, s.id, s.name
      )
    `
    const teamTotalCount = (db.prepare(teamCountQuery).get(...params) as any)?.total || 0
    const teamTotalPages = Math.ceil(teamTotalCount / teamLimit)
    const teamOffset = (teamPage - 1) * teamLimit

    // 按班组统计 - 分页查询
    const teamRows = db.prepare(
      `SELECT 
         t.id as team_id,
         t.name as team_name,
         s.id as squad_id,
         s.name as squad_name,
         COUNT(*) as total_records,
         COUNT(CASE WHEN ar.result = '缺勤' THEN 1 END) as absent_count,
         COUNT(CASE WHEN ar.result = '异常时段打卡' THEN 1 END) as overtime_count
       FROM attendance_records ar
       JOIN employees e ON ar.employee_id = e.id
       JOIN teams t ON e.team_id = t.id
       JOIN squads s ON e.squad_id = s.id
       ${whereSql}
       GROUP BY t.id, t.name, s.id, s.name
       ORDER BY s.name, t.name
       LIMIT ? OFFSET ?`
    ).all(...params, teamLimit, teamOffset) as any[]

    const team_stats: TeamStat[] = teamRows.map(row => {
      const tr = row.total_records || 0
      const ac = row.absent_count || 0
      const oc = row.overtime_count || 0
      const ft = ac + oc
      return {
        team_id: row.team_id,
        team_name: row.team_name,
        squad_id: row.squad_id,
        squad_name: row.squad_name,
        total_records: tr,
        absent_count: ac,
        overtime_count: oc,
        failure_total: ft,
        failure_rate: tr > 0 ? ft / tr : 0,
        absent_rate: tr > 0 ? ac / tr : 0,
        overtime_rate: tr > 0 ? oc / tr : 0,
      }
    })

    // 重点人员（按失败率5%档位排序，同档位内按失败次数排序）- 先获取前100人
    const allEmployeeRows = db.prepare(
      `SELECT 
         e.id as employee_pk,
         e.employee_id,
         e.name,
         s.name as squad_name,
         t.name as team_name,
         COUNT(*) as total_records,
         COUNT(CASE WHEN ar.result = '缺勤' THEN 1 END) as absent_count,
         COUNT(CASE WHEN ar.result = '异常时段打卡' THEN 1 END) as overtime_count,
         CAST(COUNT(CASE WHEN ar.result IN ('缺勤', '异常时段打卡') THEN 1 END) AS REAL) / COUNT(*) as failure_rate_calc,
         FLOOR(CAST(COUNT(CASE WHEN ar.result IN ('缺勤', '异常时段打卡') THEN 1 END) AS REAL) / COUNT(*) * 100 / 5) as failure_rate_tier
       FROM attendance_records ar
       JOIN employees e ON ar.employee_id = e.id
       JOIN squads s ON e.squad_id = s.id
       JOIN teams t ON e.team_id = t.id
       ${whereSql}
       GROUP BY e.id, e.employee_id, e.name, s.name, t.name
       HAVING COUNT(*) >= ?
       ORDER BY failure_rate_tier DESC, COUNT(CASE WHEN ar.result IN ('缺勤', '异常时段打卡') THEN 1 END) DESC, COUNT(*) DESC
       LIMIT 100
      `
    ).all(...params, minRecords) as any[]

    // 分页显示前100人
    const personnelTotalCount = allEmployeeRows.length
    const personnelTotalPages = Math.ceil(personnelTotalCount / personnelLimit)
    const personnelOffset = (personnelPage - 1) * personnelLimit
    const employeeRows = allEmployeeRows.slice(personnelOffset, personnelOffset + personnelLimit)

    const employee_stats: EmployeeFailure[] = employeeRows.map(row => {
      const tr = row.total_records || 0
      const ac = row.absent_count || 0
      const oc = row.overtime_count || 0
      const ft = ac + oc
      return {
        employee_pk: row.employee_pk,
        employee_id: row.employee_id,
        name: row.name,
        squad_name: row.squad_name,
        team_name: row.team_name,
        total_records: tr,
        absent_count: ac,
        overtime_count: oc,
        failure_total: ft,
        failure_rate: tr > 0 ? ft / tr : 0,
      }
    })

    return NextResponse.json({
      success: true,
      data: {
        summary: {
          total_records,
          absent_count,
          overtime_count,
          failure_total,
          failure_rate,
        },
        squads: squad_stats,
        teams: team_stats,
        teamPagination: {
          page: teamPage,
          limit: teamLimit,
          total: teamTotalCount,
          totalPages: teamTotalPages,
        },
        key_personnel: employee_stats,
        personnelPagination: {
          page: personnelPage,
          limit: personnelLimit,
          total: personnelTotalCount,
          totalPages: personnelTotalPages,
        },
      }
    })
  } catch (error) {
    console.error('failure-analysis error:', error)
    return NextResponse.json({ success: false, error: '获取打卡失败分析失败' }, { status: 500 })
  }
}


