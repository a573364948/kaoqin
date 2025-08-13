import { NextRequest, NextResponse } from 'next/server'
import * as XLSX from 'xlsx'

export const dynamic = 'force-dynamic'

// 复用主查询逻辑
import { GET as fetchAnalysis } from '../route'

export async function GET(request: NextRequest) {
  try {
    // 获取原始JSON数据
    const res = (await fetchAnalysis(request)) as any
    const json = await res.json()
    if (!json?.success) return res

    const { summary, squads, teams, key_personnel } = json.data

    const wb = XLSX.utils.book_new()

    // 概览
    const summaryWs = XLSX.utils.aoa_to_sheet([
      ['打卡失败分析概览'],
      [],
      ['统计项', '数值'],
      ['总打卡记录', summary.total_records],
      ['缺勤次数', summary.absent_count],
      ['超时打卡次数', summary.overtime_count],
      ['失败总次数', summary.failure_total],
      ['失败率', `${(summary.failure_rate * 100).toFixed(1)}%`],
    ])
    XLSX.utils.book_append_sheet(wb, summaryWs, '概览')

    // 部门（车队）
    const squadsWs = XLSX.utils.json_to_sheet(
      squads.map((s: any) => ({
        车队: s.squad_name,
        总打卡记录: s.total_records,
        缺勤次数: s.absent_count,
        超时打卡次数: s.overtime_count,
        失败总次数: s.failure_total,
        失败率: `${(s.failure_rate * 100).toFixed(1)}%`,
        缺勤占比: `${(s.absent_rate * 100).toFixed(1)}%`,
        超时占比: `${(s.overtime_rate * 100).toFixed(1)}%`,
      }))
    )
    XLSX.utils.book_append_sheet(wb, squadsWs, '车队统计')

    // 班组
    const teamsWs = XLSX.utils.json_to_sheet(
      teams.map((t: any) => ({
        车队: t.squad_name,
        班组: t.team_name,
        总打卡记录: t.total_records,
        缺勤次数: t.absent_count,
        超时打卡次数: t.overtime_count,
        失败总次数: t.failure_total,
        失败率: `${(t.failure_rate * 100).toFixed(1)}%`,
        缺勤占比: `${(t.absent_rate * 100).toFixed(1)}%`,
        超时占比: `${(t.overtime_rate * 100).toFixed(1)}%`,
      }))
    )
    XLSX.utils.book_append_sheet(wb, teamsWs, '班组统计')

    // 重点人员
    const keyWs = XLSX.utils.json_to_sheet(
      key_personnel.map((p: any) => ({
        工号: p.employee_id,
        姓名: p.name,
        车队: p.squad_name,
        班组: p.team_name,
        总打卡记录: p.total_records,
        缺勤次数: p.absent_count,
        超时打卡次数: p.overtime_count,
        失败总次数: p.failure_total,
        失败率: `${(p.failure_rate * 100).toFixed(1)}%`,
      }))
    )
    XLSX.utils.book_append_sheet(wb, keyWs, '重点人员')

    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' })
    return new NextResponse(buf, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': 'attachment; filename="failure-analysis.xlsx"',
      },
    })
  } catch (error) {
    console.error('failure-analysis export error:', error)
    return NextResponse.json({ success: false, error: '导出失败' }, { status: 500 })
  }
}


