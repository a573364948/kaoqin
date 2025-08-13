"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import {
  Calendar,
  Users,
  TrendingUp,
  TrendingDown,
  RefreshCw,
  Printer,
  Download,
  FileText,
  FileSpreadsheet,
  ChevronDown,
  BarChart3,
  LineChart,
  Building2,
  AlertTriangle,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
} from "lucide-react"
import {
  LineChart as RechartsLineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
} from "recharts"
import html2canvas from "html2canvas"
import jsPDF from "jspdf"

// 数据接口定义
interface MonthlySummaryData {
  month: string
  summary: {
    totalDays: number
    workDays: number
    avgAttendanceRate: string
    lastMonthRate: string
    rateChange: string
    totalPersonnel: number
    totalAttendanceCount: number
    totalNormal: number
    totalAbnormal: number
    totalAbsent: number
    bestDay: { date: string; rate: string; count: number } | null
    worstDay: { date: string; rate: string; count: number } | null
    bestSquad: { name: string; rate: string } | null
    worstSquad: { name: string; rate: string } | null
  }
  dailyTrends: Array<{
    date: string
    dayOfWeek: string
    attendanceRate: number
    normalCount: number
    abnormalCount: number
    absentCount: number
    totalEmployees: number
    ma7: number | null
  }>
  weeklyStats: Array<{
    week: string
    dateRange: string
    avgAttendanceRate: string
    totalNormal: number
    totalAbnormal: number
    totalAbsent: number
    totalChecks: number
    trend: string
  }>
  weekdayAnalysis: Array<{
    dayOfWeek: string
    dayIndex: number
    avgAttendanceRate: number
    totalChecks: number
  }>
  squadStats: Array<{
    squadId: number
    squadName: string
    avgAttendanceRate: string
    totalChecks: number
    totalNormal: number
    totalAbnormal: number
    totalAbsent: number
    abnormalRate: string
    absentRate: string
  }>
  squadDailyTrends: Array<{
    date: string
    squad_name: string
    attendance_rate: number
  }>
  exceptionAnalysis: {
    topReasons: Array<{
      reason: string
      count: number
      percentage: string
    }>
    timeDistribution: Array<{
      timeSlot: string
      count: number
      percentage: string
    }>
    totalExceptions: number
    continuousAbnormal: Array<{
      employee_id: number
      name: string
      squad_name: string
      abnormal_days: number
    }>
  }
}

export function MonthlySummaryReportTabs() {
  const router = useRouter()
  const [data, setData] = useState<MonthlySummaryData | null>(null)
  const [loading, setLoading] = useState(false)
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date()
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  })
  const [activeTab, setActiveTab] = useState("overview")

  // 图表颜色配置
  const chartColors = {
    normal: '#10b981',
    abnormal: '#f59e0b', 
    absent: '#ef4444',
    primary: '#3b82f6',
    secondary: '#8b5cf6'
  }

  // 获取报表数据
  const fetchReportData = async () => {
    if (!selectedMonth) return
    
    setLoading(true)
    try {
      const response = await fetch(`/api/reports/monthly-summary?month=${selectedMonth}`)
      if (!response.ok) {
        throw new Error('Failed to fetch report data')
      }
      const result = await response.json()
      setData(result)
    } catch (error) {
      console.error('Error fetching report data:', error)
      alert('获取报表数据失败，请稍后重试')
    } finally {
      setLoading(false)
    }
  }

  // 初始加载数据
  useEffect(() => {
    fetchReportData()
  }, [selectedMonth])

  // PDF导出功能
  const handleExportPDF = async () => {
    if (!data) return
    
    try {
      const loadingElement = document.createElement('div')
      loadingElement.innerHTML = '<div style="position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); background: white; padding: 20px; border-radius: 8px; box-shadow: 0 4px 12px rgba(0,0,0,0.15); z-index: 9999; font-family: sans-serif;">正在生成PDF，请稍候...</div>'
      document.body.appendChild(loadingElement)

      const pdf = new jsPDF('p', 'mm', 'a4')
      const pageWidth = 210
      const pageHeight = 297
      
      const tabs = ['overview', 'trends', 'squads', 'exceptions']
      const tabNames = {
        overview: '月度概览',
        trends: '趋势分析', 
        squads: '车队对比',
        exceptions: '异常分析'
      }
      
      const currentActiveTab = activeTab
      
      for (let i = 0; i < tabs.length; i++) {
        const tab = tabs[i]
        setActiveTab(tab)
        await new Promise(resolve => setTimeout(resolve, 1000))
        
        const tabContent = document.querySelector(`[data-tab="${tab}"]`)
        if (tabContent) {
          const canvas = await html2canvas(tabContent as HTMLElement, {
            scale: 2,
            useCORS: true,
            allowTaint: true,
            backgroundColor: '#ffffff'
          })
          
          const imgData = canvas.toDataURL('image/png')
          const imgWidth = pageWidth - 20
          const imgHeight = (canvas.height * imgWidth) / canvas.width
          
          if (i > 0) {
            pdf.addPage()
          }
          
          // 添加标题
          pdf.setFontSize(16)
          pdf.setTextColor(0)
          pdf.text(`${data.month} 月考勤汇总报表 - ${tabNames[tab as keyof typeof tabNames]}`, pageWidth / 2, 15, { align: 'center' })
          
          // 添加图片
          pdf.addImage(imgData, 'PNG', 10, 25, imgWidth, Math.min(imgHeight, pageHeight - 40))
        }
      }
      
      // 恢复原始标签页
      setActiveTab(currentActiveTab)
      
      // 添加页码
      const pageCount = (pdf.internal as any).pages.length - 1
      for (let i = 1; i <= pageCount; i++) {
        pdf.setPage(i)
        pdf.setFontSize(9)
        pdf.setTextColor(128)
        pdf.text(`月考勤汇总报表 ${data.month} - 第 ${i} 页，共 ${pageCount} 页`, pageWidth / 2, pageHeight - 10, { align: 'center' })
        pdf.setTextColor(0)
      }
      
      // 清理
      document.body.removeChild(loadingElement)
      
      // 保存PDF
      pdf.save(`月考勤汇总报表_${selectedMonth}.pdf`)
      
    } catch (error) {
      console.error('Error exporting PDF:', error)
      alert('PDF导出失败，请稍后重试')
    }
  }

  // Excel导出功能
  const handleExportExcel = async () => {
    try {
      const response = await fetch(`/api/reports/monthly-summary/export?month=${selectedMonth}&format=excel`)
      if (!response.ok) {
        throw new Error('Failed to export report')
      }
      
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `月考勤汇总报表_${selectedMonth}.xlsx`
      document.body.appendChild(a)
      a.click()
      
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
    } catch (error) {
      console.error('Error exporting report:', error)
      alert('导出失败，请稍后重试')
    }
  }

  const handlePrint = () => {
    window.print()
  }

  return (
    <div className="space-y-6" id="monthly-summary-report-tabs">
      {/* 报表头部 */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <Button variant="outline" onClick={() => router.back()}>
                <ArrowLeft className="h-4 w-4 mr-2" />
                返回
              </Button>
              <div>
                <CardTitle className="text-2xl">月考勤汇总报表</CardTitle>
                <CardDescription>
                  {data ? `${data.month} 考勤数据分析` : '查看指定月份的考勤汇总情况'}
                </CardDescription>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2">
                <Label htmlFor="month">选择月份</Label>
                <input
                  id="month"
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="px-3 py-2 border rounded-md"
                />
              </div>
              <Button variant="outline" onClick={fetchReportData} disabled={loading}>
                <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
                刷新
              </Button>
              <Button variant="outline" onClick={handlePrint}>
                <Printer className="w-4 h-4 mr-2" />
                打印
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline">
                    <Download className="w-4 h-4 mr-2" />
                    导出
                    <ChevronDown className="w-4 h-4 ml-2" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  <DropdownMenuItem onClick={handleExportPDF}>
                    <FileText className="w-4 h-4 mr-2" />
                    导出PDF
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={handleExportExcel}>
                    <FileSpreadsheet className="w-4 h-4 mr-2" />
                    导出Excel
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </CardHeader>
      </Card>

      {!data ? (
        <Card>
          <CardContent className="p-12 text-center">
            <Calendar className="w-12 h-12 mx-auto mb-4 text-gray-400" />
            <p className="text-gray-500">请选择月份查看报表</p>
          </CardContent>
        </Card>
      ) : (
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="overview" className="flex items-center space-x-2">
              <BarChart3 className="w-4 h-4" />
              <span>月度概览</span>
            </TabsTrigger>
            <TabsTrigger value="trends" className="flex items-center space-x-2">
              <LineChart className="w-4 h-4" />
              <span>趋势分析</span>
            </TabsTrigger>
            <TabsTrigger value="squads" className="flex items-center space-x-2">
              <Building2 className="w-4 h-4" />
              <span>车队对比</span>
            </TabsTrigger>
            <TabsTrigger value="exceptions" className="flex items-center space-x-2">
              <AlertTriangle className="w-4 h-4" />
              <span>异常分析</span>
            </TabsTrigger>
          </TabsList>

          {/* 月度概览标签页 */}
          <TabsContent value="overview" className="mt-6" data-tab="overview">
            <div className="space-y-6">
              {/* 核心指标卡片 */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <Card>
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-600">统计天数</p>
                        <p className="text-2xl font-bold">{data.summary.workDays}</p>
                        <p className="text-xs text-gray-500 mt-1">共{data.summary.totalDays}天</p>
                      </div>
                      <Calendar className="h-8 w-8 text-blue-600" />
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-600">总人数</p>
                        <p className="text-2xl font-bold">{data.summary.totalPersonnel}</p>
                        <p className="text-xs text-gray-500 mt-1">活跃员工</p>
                      </div>
                      <Users className="h-8 w-8 text-green-600" />
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-600">平均出勤率</p>
                        <p className="text-2xl font-bold">{data.summary.avgAttendanceRate}%</p>
                        <div className="flex items-center mt-1">
                          {parseFloat(data.summary.rateChange) >= 0 ? (
                            <TrendingUp className="h-3 w-3 text-green-500 mr-1" />
                          ) : (
                            <TrendingDown className="h-3 w-3 text-red-500 mr-1" />
                          )}
                          <p className={`text-xs ${parseFloat(data.summary.rateChange) >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                            {data.summary.rateChange}% vs上月
                          </p>
                        </div>
                      </div>
                      <TrendingUp className="h-8 w-8 text-orange-600" />
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-600">总打卡次数</p>
                        <p className="text-2xl font-bold">{data.summary.totalAttendanceCount.toLocaleString()}</p>
                        <p className="text-xs text-gray-500 mt-1">本月累计</p>
                      </div>
                      <BarChart3 className="h-8 w-8 text-purple-600" />
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* 最佳最差分析 */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">最佳表现</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {data.summary.bestDay && (
                      <div className="flex items-center justify-between p-3 bg-green-50 rounded-lg">
                        <div>
                          <p className="text-sm font-medium text-green-800">最佳考勤日</p>
                          <p className="text-lg font-bold text-green-900">{data.summary.bestDay.date}</p>
                          <p className="text-xs text-green-600">出勤率 {data.summary.bestDay.rate}%</p>
                        </div>
                        <Calendar className="h-8 w-8 text-green-600" />
                      </div>
                    )}
                    {data.summary.bestSquad && (
                      <div className="flex items-center justify-between p-3 bg-blue-50 rounded-lg">
                        <div>
                          <p className="text-sm font-medium text-blue-800">最佳车队</p>
                          <p className="text-lg font-bold text-blue-900">{data.summary.bestSquad.name}</p>
                          <p className="text-xs text-blue-600">出勤率 {data.summary.bestSquad.rate}%</p>
                        </div>
                        <Building2 className="h-8 w-8 text-blue-600" />
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">需要关注</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {data.summary.worstDay && (
                      <div className="flex items-center justify-between p-3 bg-red-50 rounded-lg">
                        <div>
                          <p className="text-sm font-medium text-red-800">最差考勤日</p>
                          <p className="text-lg font-bold text-red-900">{data.summary.worstDay.date}</p>
                          <p className="text-xs text-red-600">出勤率 {data.summary.worstDay.rate}%</p>
                        </div>
                        <Calendar className="h-8 w-8 text-red-600" />
                      </div>
                    )}
                    {data.summary.worstSquad && (
                      <div className="flex items-center justify-between p-3 bg-orange-50 rounded-lg">
                        <div>
                          <p className="text-sm font-medium text-orange-800">待改进车队</p>
                          <p className="text-lg font-bold text-orange-900">{data.summary.worstSquad.name}</p>
                          <p className="text-xs text-orange-600">出勤率 {data.summary.worstSquad.rate}%</p>
                        </div>
                        <Building2 className="h-8 w-8 text-orange-600" />
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* 周度统计表 */}
              <Card>
                <CardHeader>
                  <CardTitle>周度考勤统计</CardTitle>
                  <CardDescription>按周汇总的考勤数据和趋势分析</CardDescription>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>周次</TableHead>
                        <TableHead>日期范围</TableHead>
                        <TableHead className="text-center">平均出勤率</TableHead>
                        <TableHead className="text-center">正常</TableHead>
                        <TableHead className="text-center">异常</TableHead>
                        <TableHead className="text-center">缺勤</TableHead>
                        <TableHead className="text-center">趋势</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.weeklyStats.map((week) => (
                        <TableRow key={week.week}>
                          <TableCell className="font-medium">{week.week}</TableCell>
                          <TableCell className="text-sm">{week.dateRange}</TableCell>
                          <TableCell className="text-center">
                            <Badge variant="outline" className="bg-green-50">
                              {week.avgAttendanceRate}%
                            </Badge>
                          </TableCell>
                          <TableCell className="text-center">{week.totalNormal}</TableCell>
                          <TableCell className="text-center">{week.totalAbnormal}</TableCell>
                          <TableCell className="text-center">{week.totalAbsent}</TableCell>
                          <TableCell className="text-center">
                            {week.trend === '上升' ? (
                              <TrendingUp className="h-4 w-4 text-green-500 mx-auto" />
                            ) : week.trend === '下降' ? (
                              <TrendingDown className="h-4 w-4 text-red-500 mx-auto" />
                            ) : (
                              <span className="text-gray-400">-</span>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* 趋势分析标签页 */}
          <TabsContent value="trends" className="mt-6" data-tab="trends">
            <div className="space-y-6">
              {/* 日度出勤率趋势图 */}
              <Card>
                <CardHeader>
                  <CardTitle>月度出勤率趋势</CardTitle>
                  <CardDescription>显示每日出勤率变化趋势，包含7日移动平均线</CardDescription>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={400}>
                    <RechartsLineChart data={data.dailyTrends}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis
                        dataKey="date"
                        tick={{ fontSize: 12 }}
                        tickFormatter={(value) => {
                          const date = new Date(value)
                          return `${date.getMonth() + 1}/${date.getDate()}`
                        }}
                      />
                      <YAxis domain={[0, 100]} />
                      <Tooltip
                        labelFormatter={(value) => `日期: ${value}`}
                        formatter={(value: any, name: string) => [
                          `${parseFloat(value).toFixed(1)}%`,
                          name === 'attendanceRate' ? '出勤率' : '7日均线'
                        ]}
                      />
                      <Legend />
                      <Line
                        type="monotone"
                        dataKey="attendanceRate"
                        stroke={chartColors.primary}
                        name="日出勤率"
                        strokeWidth={2}
                        dot={{ r: 3 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="ma7"
                        stroke={chartColors.secondary}
                        name="7日移动平均"
                        strokeWidth={2}
                        strokeDasharray="5 5"
                        dot={false}
                      />
                    </RechartsLineChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              {/* 星期分析雷达图 */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle>星期出勤模式分析</CardTitle>
                    <CardDescription>各星期的出勤率分布情况</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={300}>
                      <RadarChart data={data.weekdayAnalysis.map(item => ({
                        ...item,
                        dayName: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][item.dayIndex]
                      }))}>
                        <PolarGrid />
                        <PolarAngleAxis dataKey="dayName" />
                        <PolarRadiusAxis domain={[0, 100]} />
                        <Radar
                          name="出勤率"
                          dataKey="avgAttendanceRate"
                          stroke={chartColors.primary}
                          fill={chartColors.primary}
                          fillOpacity={0.3}
                        />
                        <Tooltip formatter={(value: any) => [`${parseFloat(value).toFixed(1)}%`, '出勤率']} />
                      </RadarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>星期统计详情</CardTitle>
                    <CardDescription>各星期的详细考勤数据</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>星期</TableHead>
                          <TableHead className="text-center">出勤率</TableHead>
                          <TableHead className="text-center">打卡次数</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {data.weekdayAnalysis.map((day) => (
                          <TableRow key={day.dayIndex}>
                            <TableCell className="font-medium">
                              {['周日', '周一', '周二', '周三', '周四', '周五', '周六'][day.dayIndex]}
                            </TableCell>
                            <TableCell className="text-center">
                              <Badge
                                variant="outline"
                                className={
                                  day.avgAttendanceRate >= 95 ? 'bg-green-50 text-green-700' :
                                  day.avgAttendanceRate >= 90 ? 'bg-yellow-50 text-yellow-700' :
                                  'bg-red-50 text-red-700'
                                }
                              >
                                {day.avgAttendanceRate.toFixed(1)}%
                              </Badge>
                            </TableCell>
                            <TableCell className="text-center">{day.totalChecks}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              </div>

              {/* 月度人数变化趋势 */}
              <Card>
                <CardHeader>
                  <CardTitle>月度人数变化趋势</CardTitle>
                  <CardDescription>显示正常、异常、缺勤人数的每日变化</CardDescription>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={350}>
                    <BarChart data={data.dailyTrends}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis
                        dataKey="date"
                        tick={{ fontSize: 12 }}
                        tickFormatter={(value) => {
                          const date = new Date(value)
                          return `${date.getMonth() + 1}/${date.getDate()}`
                        }}
                      />
                      <YAxis />
                      <Tooltip
                        labelFormatter={(value) => `日期: ${value}`}
                        formatter={(value: any, name: string) => [
                          value,
                          name === 'normalCount' ? '正常出勤' :
                          name === 'abnormalCount' ? '异常打卡' : '缺勤'
                        ]}
                      />
                      <Legend />
                      <Bar dataKey="normalCount" stackId="a" fill={chartColors.normal} name="正常出勤" />
                      <Bar dataKey="abnormalCount" stackId="a" fill={chartColors.abnormal} name="异常打卡" />
                      <Bar dataKey="absentCount" stackId="a" fill={chartColors.absent} name="缺勤" />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* 车队对比标签页 */}
          <TabsContent value="squads" className="mt-6" data-tab="squads">
            <div className="space-y-6">
              {/* 车队排行榜 */}
              <Card>
                <CardHeader>
                  <CardTitle>车队出勤率排行榜</CardTitle>
                  <CardDescription>按月度平均出勤率排序的车队表现</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {data.squadStats
                      .sort((a, b) => parseFloat(b.avgAttendanceRate) - parseFloat(a.avgAttendanceRate))
                      .map((squad, index) => (
                        <div key={squad.squadId} className="flex items-center justify-between p-4 border rounded-lg">
                          <div className="flex items-center space-x-4">
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white font-bold ${
                              index === 0 ? 'bg-yellow-500' :
                              index === 1 ? 'bg-gray-400' :
                              index === 2 ? 'bg-orange-600' : 'bg-blue-500'
                            }`}>
                              {index + 1}
                            </div>
                            <div>
                              <p className="font-medium">{squad.squadName}</p>
                              <p className="text-sm text-gray-500">应出勤 {squad.totalChecks} 次</p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="text-lg font-bold">{squad.avgAttendanceRate}%</p>
                            <div className="flex space-x-2 text-xs">
                              <span className="text-green-600">正常 {squad.totalNormal}</span>
                              <span className="text-orange-600">异常 {squad.totalAbnormal}</span>
                              <span className="text-red-600">缺勤 {squad.totalAbsent}</span>
                            </div>
                          </div>
                        </div>
                      ))}
                  </div>
                </CardContent>
              </Card>

              {/* 车队日度趋势对比图 */}
              <Card>
                <CardHeader>
                  <CardTitle>各车队日度出勤率对比</CardTitle>
                  <CardDescription>显示各车队在月度期间的出勤率变化趋势</CardDescription>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={400}>
                    <RechartsLineChart data={(() => {
                      // 处理车队对比数据
                      const squadComparisonData = data.squadDailyTrends.reduce((acc, item) => {
                        const existing = acc.find(d => d.date === item.date)
                        if (existing) {
                          existing[item.squad_name] = item.attendance_rate
                        } else {
                          acc.push({
                            date: item.date,
                            [item.squad_name]: item.attendance_rate,
                          })
                        }
                        return acc
                      }, [] as any[])
                      return squadComparisonData
                    })()}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis
                        dataKey="date"
                        tick={{ fontSize: 12 }}
                        tickFormatter={(value) => {
                          const date = new Date(value)
                          return `${date.getMonth() + 1}/${date.getDate()}`
                        }}
                      />
                      <YAxis domain={[0, 100]} />
                      <Tooltip
                        labelFormatter={(value) => `日期: ${value}`}
                        formatter={(value: any, name: string) => [`${parseFloat(value).toFixed(1)}%`, name]}
                      />
                      <Legend />
                      {[...new Set(data.squadDailyTrends.map(item => item.squad_name))].map((squadName, index) => (
                        <Line
                          key={squadName}
                          type="monotone"
                          dataKey={squadName}
                          stroke={['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'][index % 5]}
                          name={squadName}
                          strokeWidth={2}
                        />
                      ))}
                    </RechartsLineChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              {/* 车队详细统计表 */}
              <Card>
                <CardHeader>
                  <CardTitle>车队月度考勤统计</CardTitle>
                  <CardDescription>各车队的详细考勤数据统计</CardDescription>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>车队名称</TableHead>
                        <TableHead className="text-center">应出勤</TableHead>
                        <TableHead className="text-center">正常</TableHead>
                        <TableHead className="text-center">异常</TableHead>
                        <TableHead className="text-center">缺勤</TableHead>
                        <TableHead className="text-center">出勤率</TableHead>
                        <TableHead className="text-center">异常率</TableHead>
                        <TableHead className="text-center">缺勤率</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.squadStats.map((squad) => (
                        <TableRow key={squad.squadId}>
                          <TableCell className="font-medium">{squad.squadName}</TableCell>
                          <TableCell className="text-center">{squad.totalChecks}</TableCell>
                          <TableCell className="text-center">{squad.totalNormal}</TableCell>
                          <TableCell className="text-center">{squad.totalAbnormal}</TableCell>
                          <TableCell className="text-center">{squad.totalAbsent}</TableCell>
                          <TableCell className="text-center">
                            <Badge
                              variant="outline"
                              className={
                                parseFloat(squad.avgAttendanceRate) >= 95 ? 'bg-green-50 text-green-700' :
                                parseFloat(squad.avgAttendanceRate) >= 90 ? 'bg-yellow-50 text-yellow-700' :
                                'bg-red-50 text-red-700'
                              }
                            >
                              {squad.avgAttendanceRate}%
                            </Badge>
                          </TableCell>
                          <TableCell className="text-center">{squad.abnormalRate}%</TableCell>
                          <TableCell className="text-center">{squad.absentRate}%</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* 异常分析标签页 */}
          <TabsContent value="exceptions" className="mt-6" data-tab="exceptions">
            <div className="space-y-6">
              {/* 异常概览卡片 */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Card>
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-600">异常总数</p>
                        <p className="text-2xl font-bold text-red-600">{data.exceptionAnalysis.totalExceptions}</p>
                        <p className="text-xs text-gray-500 mt-1">本月累计</p>
                      </div>
                      <AlertTriangle className="h-8 w-8 text-red-600" />
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-600">异常率</p>
                        <p className="text-2xl font-bold text-orange-600">
                          {((data.exceptionAnalysis.totalExceptions / data.summary.totalAttendanceCount) * 100).toFixed(1)}%
                        </p>
                        <p className="text-xs text-gray-500 mt-1">占总打卡次数</p>
                      </div>
                      <BarChart3 className="h-8 w-8 text-orange-600" />
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-600">连续异常人员</p>
                        <p className="text-2xl font-bold text-purple-600">{data.exceptionAnalysis.continuousAbnormal.length}</p>
                        <p className="text-xs text-gray-500 mt-1">≥3天异常</p>
                      </div>
                      <Users className="h-8 w-8 text-purple-600" />
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* 异常原因分析 */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle>异常原因分布</CardTitle>
                    <CardDescription>各类异常原因的占比情况</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={300}>
                      <PieChart>
                        <Pie
                          data={data.exceptionAnalysis.topReasons}
                          cx="50%"
                          cy="50%"
                          labelLine={false}
                          label={({ reason, percentage }) => `${reason} ${percentage}%`}
                          outerRadius={80}
                          fill="#8884d8"
                          dataKey="count"
                        >
                          {data.exceptionAnalysis.topReasons.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={['#ef4444', '#f59e0b', '#8b5cf6', '#10b981', '#3b82f6'][index % 5]} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(value: any, name: string) => [value, '次数']} />
                      </PieChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>异常时间分布</CardTitle>
                    <CardDescription>异常打卡的时间段分布</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={data.exceptionAnalysis.timeDistribution}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="timeSlot" />
                        <YAxis />
                        <Tooltip formatter={(value: any) => [value, '次数']} />
                        <Bar dataKey="count" fill={chartColors.abnormal} />
                      </BarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
              </div>

              {/* 异常原因详细统计 */}
              <Card>
                <CardHeader>
                  <CardTitle>异常原因详细统计</CardTitle>
                  <CardDescription>各类异常原因的详细数据</CardDescription>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>异常原因</TableHead>
                        <TableHead className="text-center">次数</TableHead>
                        <TableHead className="text-center">占比</TableHead>
                        <TableHead className="text-center">趋势</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.exceptionAnalysis.topReasons.map((reason, index) => (
                        <TableRow key={reason.reason}>
                          <TableCell className="font-medium">{reason.reason}</TableCell>
                          <TableCell className="text-center">{reason.count}</TableCell>
                          <TableCell className="text-center">
                            <Badge variant="outline" className="bg-orange-50">
                              {reason.percentage}%
                            </Badge>
                          </TableCell>
                          <TableCell className="text-center">
                            {index < 3 ? (
                              <TrendingUp className="h-4 w-4 text-red-500 mx-auto" />
                            ) : (
                              <span className="text-gray-400">-</span>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>

              {/* 连续异常人员列表 */}
              {data.exceptionAnalysis.continuousAbnormal.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle>连续异常人员</CardTitle>
                    <CardDescription>连续3天及以上异常的人员名单，需要重点关注</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>姓名</TableHead>
                          <TableHead>车队</TableHead>
                          <TableHead className="text-center">异常天数</TableHead>
                          <TableHead className="text-center">严重程度</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {data.exceptionAnalysis.continuousAbnormal.map((person) => (
                          <TableRow key={person.employee_id}>
                            <TableCell className="font-medium">{person.name}</TableCell>
                            <TableCell>{person.squad_name}</TableCell>
                            <TableCell className="text-center">{person.abnormal_days}</TableCell>
                            <TableCell className="text-center">
                              <Badge
                                variant="outline"
                                className={
                                  person.abnormal_days >= 7 ? 'bg-red-50 text-red-700' :
                                  person.abnormal_days >= 5 ? 'bg-orange-50 text-orange-700' :
                                  'bg-yellow-50 text-yellow-700'
                                }
                              >
                                {person.abnormal_days >= 7 ? '严重' :
                                 person.abnormal_days >= 5 ? '较重' : '一般'}
                              </Badge>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              )}
            </div>
          </TabsContent>
        </Tabs>
      )}
    </div>
  )
}
