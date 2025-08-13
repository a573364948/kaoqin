import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'

// 批量员工汇总：按员工聚合周期内工时
// 支持筛选：startDate, endDate, employeeNumbers(逗号/空格分隔), employeeName, squadId, relationType, hasExtraHours, page, limit, sort
// sort 例如: totalHours_desc, avgHours_asc, dutyCount_desc

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const startDate = searchParams.get('startDate') || ''
    const endDate = searchParams.get('endDate') || ''
    const squadId = searchParams.get('squadId') || ''
    const departmentName = searchParams.get('departmentName') || ''
    const employeeName = searchParams.get('employeeName') || ''
    const employeeNumbersRaw = searchParams.get('employeeNumbers') || ''
    const relationType = searchParams.get('relationType') || ''
    const hasExtraHours = searchParams.get('hasExtraHours') === 'true'
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10))
    const limit = Math.max(1, Math.min(200, parseInt(searchParams.get('limit') || '20', 10)))
    const offset = (page - 1) * limit
    const sort = (searchParams.get('sort') || 'totalHours_desc').toLowerCase()

    // 解析员工工号列表（数字/字符串均可，去重）
    const employeeNumbers = Array.from(
      new Set(
        employeeNumbersRaw
          .split(/[\s,]+/)
          .map(s => s.trim())
          .filter(Boolean)
      )
    )

    const db = getDb()

    // 构建 where 条件
    const where: string[] = []
    const params: any[] = []

    if (startDate) { where.push('dr.attendance_date >= ?'); params.push(startDate) }
    if (endDate) { where.push('dr.attendance_date <= ?'); params.push(endDate) }
    if (squadId) { where.push('e.squad_id = ?'); params.push(parseInt(squadId, 10)) }
    if (departmentName) { where.push('s.name = ?'); params.push(departmentName) }
    if (employeeName) { where.push('e.name LIKE ?'); params.push(`%${employeeName}%`) }
    if (relationType && relationType !== 'all') { where.push('dr.route_relation_type = ?'); params.push(relationType) }
    if (hasExtraHours) { where.push('dr.extra_work_hours > 0') }

    if (employeeNumbers.length > 0) {
      // 模糊匹配：任意包含即可（支持前缀/中间/后缀，如输入 51 命中 5110、A51B）
      const likeExpr = employeeNumbers.map(() => 'e.employee_id LIKE ?').join(' OR ')
      where.push(`(${likeExpr})`)
      for (const token of employeeNumbers) {
        params.push(`%${token}%`)
      }
    }

    const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : ''

    // 排序
    const sortMap: Record<string, string> = {
      'totalhours_desc': 'total_hours DESC',
      'totalhours_asc': 'total_hours ASC',
      'avghours_desc': 'avg_hours DESC',
      'avghours_asc': 'avg_hours ASC',
      'dutycount_desc': 'duty_count DESC',
      'dutycount_asc': 'duty_count ASC',
      'employee_desc': 'employee_number DESC',
      'employee_asc': 'employee_number ASC',
    }
    const orderBy = sortMap[sort] || 'total_hours DESC'

    // 统计总员工数（用于分页）
    const countQuery = `
      SELECT COUNT(*) AS cnt FROM (
        SELECT dr.employee_id
        FROM duty_records dr
        LEFT JOIN employees e ON dr.employee_id = e.id
        LEFT JOIN squads s ON e.squad_id = s.id
        ${whereClause}
        GROUP BY dr.employee_id
      ) t
    `
    const totalCount = (db.prepare(countQuery).get(...params) as any)?.cnt || 0

    // 汇总记录
    const recordsQuery = `
      SELECT
        dr.employee_id,
        e.employee_id AS employee_number,
        e.name AS employee_name,
        s.name AS squad_name,
        COUNT(*) AS duty_count,
        ROUND(SUM(dr.total_work_hours), 1) AS total_hours,
        ROUND(SUM(dr.base_work_hours), 1) AS base_hours,
        ROUND(SUM(dr.extra_work_hours), 1) AS extra_hours,
        ROUND(AVG(dr.total_work_hours), 1) AS avg_hours,
        SUM(CASE WHEN dr.route_relation_type = 'exact' THEN 1 ELSE 0 END) AS exact_count,
        SUM(CASE WHEN dr.route_relation_type = 'subset' THEN 1 ELSE 0 END) AS subset_count,
        SUM(CASE WHEN dr.route_relation_type = 'superset' THEN 1 ELSE 0 END) AS superset_count,
        SUM(CASE WHEN dr.route_relation_type = 'intersection' THEN 1 ELSE 0 END) AS intersection_count,
        SUM(CASE WHEN dr.route_relation_type = 'none' THEN 1 ELSE 0 END) AS none_count,
        MIN(dr.attendance_date) AS first_date,
        MAX(dr.attendance_date) AS last_date
      FROM duty_records dr
      LEFT JOIN employees e ON dr.employee_id = e.id
      LEFT JOIN squads s ON e.squad_id = s.id
      ${whereClause}
      GROUP BY dr.employee_id, e.employee_id, e.name, s.name
      ORDER BY ${orderBy}
      LIMIT ? OFFSET ?
    `

    const records = db.prepare(recordsQuery).all(...params, limit, offset)

    // totals（筛选合计，不受分页影响）
    const totalsQuery = `
      SELECT
        COUNT(DISTINCT dr.employee_id) AS employee_count,
        ROUND(SUM(dr.total_work_hours), 1) AS total_hours,
        ROUND(SUM(dr.base_work_hours), 1) AS base_hours,
        ROUND(SUM(dr.extra_work_hours), 1) AS extra_hours,
        COUNT(*) AS duty_count
      FROM duty_records dr
      LEFT JOIN employees e ON dr.employee_id = e.id
      LEFT JOIN squads s ON e.squad_id = s.id
      ${whereClause}
    `
    const totals = db.prepare(totalsQuery).get(...params) as any

    return NextResponse.json({
      success: true,
      data: {
        records,
        pagination: {
          page,
          limit,
          total: totalCount,
          totalPages: Math.ceil(totalCount / limit)
        },
        totals: {
          employeeCount: totals?.employee_count || 0,
          totalHours: totals?.total_hours || 0,
          baseHours: totals?.base_hours || 0,
          extraHours: totals?.extra_hours || 0,
          dutyCount: totals?.duty_count || 0,
          avgHoursPerEmployee: totals?.employee_count ? Number(((totals.total_hours || 0) / totals.employee_count).toFixed(1)) : 0,
          avgHoursPerDuty: totals?.duty_count ? Number(((totals.total_hours || 0) / totals.duty_count).toFixed(1)) : 0,
        }
      }
    })
  } catch (error) {
    console.error('employee-summaries error:', error)
    return NextResponse.json({ success: false, error: 'Failed to get employee summaries' }, { status: 500 })
  }
}


