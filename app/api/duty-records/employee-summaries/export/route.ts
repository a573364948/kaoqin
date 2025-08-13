import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import * as XLSX from 'xlsx'

// 简易导出：复用 summaries 的查询参数，导出 CSV/JSON
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const format = (searchParams.get('format') || 'csv').toLowerCase()

    // 构建与 summaries 同口径的 where 条件，但导出时忽略分页，导出全部筛选结果
    const startDate = searchParams.get('startDate') || ''
    const endDate = searchParams.get('endDate') || ''
    const squadId = searchParams.get('squadId') || ''
    const employeeName = searchParams.get('employeeName') || ''
    const employeeNumbersRaw = searchParams.get('employeeNumbers') || ''
    const relationType = searchParams.get('relationType') || ''
    const hasExtraHours = searchParams.get('hasExtraHours') === 'true'
    const departmentName = searchParams.get('departmentName') || ''

    const employeeNumbers = Array.from(new Set(
      employeeNumbersRaw.split(/[\s,]+/).map(s => s.trim()).filter(Boolean)
    ))

    const db = getDb()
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
      const likeExpr = employeeNumbers.map(() => 'e.employee_id LIKE ?').join(' OR ')
      where.push(`(${likeExpr})`)
      for (const token of employeeNumbers) params.push(`%${token}%`)
    }
    const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : ''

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
      ORDER BY total_hours DESC
    `

    const records = db.prepare(recordsQuery).all(...params)

    if (format === 'json') {
      return new NextResponse(JSON.stringify(records), {
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Disposition': 'attachment; filename="employee-summaries.json"'
        }
      })
    }

    if (format === 'xlsx' || format === 'excel') {
      // 构造更友好的中文表头
      const rows = records.map((r: any) => ({
        工号: r.employee_number,
        姓名: r.employee_name,
        车队: r.squad_name,
        值乘次数: r.duty_count,
        总工时: r.total_hours,
        基础工时: r.base_hours,
        额外工时: r.extra_hours,
        平均单次工时: r.avg_hours,
        完全匹配: r.exact_count,
        子交路: r.subset_count,
        超集: r.superset_count,
        交集: r.intersection_count,
        无匹配: r.none_count,
        起始日期: r.first_date,
        结束日期: r.last_date,
      }))

      const wb = XLSX.utils.book_new()
      const ws = XLSX.utils.json_to_sheet(rows)
      XLSX.utils.book_append_sheet(wb, ws, '员工汇总')
      const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer

      return new NextResponse(buffer, {
        headers: {
          'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'Content-Disposition': 'attachment; filename="employee-summaries.xlsx"'
        }
      })
    }

    // CSV
    const headers = [
      'employee_id','employee_number','employee_name','squad_name','duty_count','total_hours','base_hours','extra_hours','avg_hours','exact_count','subset_count','superset_count','intersection_count','none_count','first_date','last_date'
    ]
    const lines = [headers.join(',')]
    for (const r of records) {
      const row = headers.map(h => (r[h] ?? '')).join(',')
      lines.push(row)
    }
    const csv = lines.join('\n')
    return new NextResponse(csv, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="employee-summaries.csv"'
      }
    })
  } catch (error) {
    console.error('employee-summaries export error:', error)
    return NextResponse.json({ success: false, error: 'Failed to export employee summaries' }, { status: 500 })
  }
}


