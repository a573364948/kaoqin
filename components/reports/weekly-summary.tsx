"use client"

import React, { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Calendar,
  Download,
  RefreshCw,
  Users,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  BarChart3,
  Clock,
  ChevronLeft,
  ChevronRight,
  Printer,
  CheckCircle,
  ArrowLeft,
} from "lucide-react"
import {
  LineChart,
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
} from "recharts"
import html2canvas from "html2canvas"
import jsPDF from "jspdf"

interface WeeklySummaryData {
  week_range: {
    start: string
    end: string
    dates: string[]
  }
  summary: {
    total_employees: number
    total_records: number
    normal_records: number
    abnormal_records: number
    absent_records: number
    // 兼容旧字段
    total_checks: number
    normal_checks: number
    abnormal_checks: number
    absent_checks: number
    attendance_rate: string
    abnormal_rate: string
    absent_rate: string
    last_week_rate: string
    rate_change: string
    best_day: any
    worst_day: any
  }
  daily_trends: Array<{
    date: string
    dayOfWeek: string
    total_employees: number
    normal_count: number
    abnormal_count: number
    absent_count: number
    attendance_rate: string
    abnormal_rate: string
    absent_rate: string
    total_records?: number
  }>
  squad_stats: Array<{
    squad_id: number
    squad_name: string
    total_checks: number
    normal_checks: number
    abnormal_checks: number
    attendance_rate: string
    abnormal_rate: string
    absent_rate: string
  }>
  squad_daily_trends: Array<{
    date: string
    squad_name: string
    attendance_rate: number
  }>
  abnormal_squads: Array<{
    squad_name: string
    total_employees: number
    abnormal_count: number
    abnormal_rate: number
  }>
  continuous_abnormal: Array<{
    employee_id: string
    name: string
    squad_name: string
    team_name: string
    abnormal_days: number
    dates: string
  }>
  top_abnormal_employees: Array<{
    employee_id: string
    name: string
    squad_name: string
    team_name: string
    abnormal_count: number
    absent_count?: number
    total_problem_count?: number
    abnormal_details?: string
    problem_details?: string
  }>
  abnormal_time_distribution: Array<{
    sequence: number
    sequence_name: string
    abnormal_count: number
  }>
}

export function WeeklySummaryReport() {
  const router = useRouter()
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0])
  const [loading, setLoading] = useState(false)
  const [data, setData] = useState<WeeklySummaryData | null>(null)
  const [activeTab, setActiveTab] = useState("overview")

  // 获取报表数据
  const fetchReportData = async () => {
    setLoading(true)
    try {
      const response = await fetch(`/api/reports/weekly-summary?date=${selectedDate}`)
      if (!response.ok) {
        throw new Error('Failed to fetch report data')
      }
      const result = await response.json()
      setData(result)
    } catch (error) {
      console.error('Error fetching report data:', error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchReportData()
  }, [selectedDate])

  // 切换到上一周
  const goToPreviousWeek = () => {
    const date = new Date(selectedDate)
    date.setDate(date.getDate() - 7)
    setSelectedDate(date.toISOString().split('T')[0])
  }

  // 切换到下一周
  const goToNextWeek = () => {
    const date = new Date(selectedDate)
    date.setDate(date.getDate() + 7)
    setSelectedDate(date.toISOString().split('T')[0])
  }

  // 辅助函数：等待元素出现
  const waitForElement = async (selector: string, timeout = 5000): Promise<Element | null> => {
    const startTime = Date.now();
    while (Date.now() - startTime < timeout) {
      const element = document.querySelector(selector);
      if (element) {
        return element;
      }
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    return null;
  };

  const handleExport = async () => {
    try {
      // 显示加载提示
      const loadingElement = document.createElement('div')
      loadingElement.innerHTML = '<div style="position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); background: white; padding: 20px; border-radius: 8px; box-shadow: 0 4px 6px rgba(0,0,0,0.1); z-index: 9999;">正在生成PDF，请稍候...</div>'
      document.body.appendChild(loadingElement)
      
      const pdf = new jsPDF('p', 'mm', 'a4')
      const pageWidth = pdf.internal.pageSize.getWidth()
      const pageHeight = pdf.internal.pageSize.getHeight()
      const margin = 10
      const contentWidth = pageWidth - 2 * margin
      let currentY = margin
      
      // 获取报表容器
      const reportElement = document.getElementById('weekly-report-container')
      if (!reportElement) {
        throw new Error('Report element not found')
      }
      
      // 创建临时容器用于渲染各个部分
      const tempContainer = document.createElement('div')
      tempContainer.style.position = 'fixed'
      tempContainer.style.top = '-9999px'
      tempContainer.style.left = '-9999px'
      tempContainer.style.width = '1000px'
      tempContainer.style.backgroundColor = '#ffffff'
      tempContainer.style.fontFamily = 'system-ui, -apple-system, sans-serif'
      document.body.appendChild(tempContainer)
      
      // 保存当前激活的标签
      const currentActiveTab = activeTab
      
      // 1. 捕获标题和汇总卡片
      const headerCard = reportElement.querySelector('.space-y-6 > div:first-child') as HTMLElement
      const summaryCards = reportElement.querySelector('.grid.grid-cols-1.md\\:grid-cols-4') as HTMLElement
      
      if (headerCard && summaryCards) {
        tempContainer.innerHTML = ''
        tempContainer.appendChild(headerCard.cloneNode(true))
        tempContainer.appendChild(summaryCards.cloneNode(true))
        
        const headerCanvas = await html2canvas(tempContainer, {
          scale: 2,
          backgroundColor: '#ffffff',
          logging: false
        } as any)
        
        const headerHeight = (headerCanvas.height * contentWidth) / headerCanvas.width
        pdf.addImage(headerCanvas.toDataURL('image/png'), 'PNG', margin, currentY, contentWidth, headerHeight)
        currentY += headerHeight + 5
      }
      
      // 2. 捕获总览标签页内容
      setActiveTab('overview')
      await new Promise(resolve => setTimeout(resolve, 1500)) // 增加等待时间确保标签页切换完成
      
      const overviewContent = reportElement.querySelector('[role="tabpanel"][data-state="active"]')
      if (overviewContent) {
        // 添加标题
        tempContainer.innerHTML = '<h2 style="font-size: 20px; margin-bottom: 20px; color: #000;">一、总览分析</h2>'
        const titleCanvas = await html2canvas(tempContainer, { scale: 2, backgroundColor: '#ffffff', logging: false } as any)
        const titleHeight = (titleCanvas.height * contentWidth) / titleCanvas.width
        
        if (currentY + titleHeight > pageHeight - margin) {
          pdf.addPage()
          currentY = margin
        }
        pdf.addImage(titleCanvas.toDataURL('image/png'), 'PNG', margin, currentY, contentWidth, titleHeight)
        currentY += titleHeight + 5
        
        // 直接截取页面上的图表区域
        const chartGrid = overviewContent.querySelector('.grid.grid-cols-1.md\\:grid-cols-2') as HTMLElement
        if (chartGrid) {
          await new Promise(resolve => setTimeout(resolve, 1000)) // 等待图表动画完成
          
          const chartsCanvas = await html2canvas(chartGrid, {
            scale: 2,
            backgroundColor: '#ffffff',
            logging: false,
            useCORS: true,
            allowTaint: true
          } as any)
          
          const chartsHeight = (chartsCanvas.height * contentWidth) / chartsCanvas.width
          if (currentY + chartsHeight > pageHeight - margin) {
            pdf.addPage()
            currentY = margin
          }
          
          pdf.addImage(chartsCanvas.toDataURL('image/png'), 'PNG', margin, currentY, contentWidth, chartsHeight)
          currentY += chartsHeight + 5
        }
        
        // 捕获每日数据表格
        const dailyTable = overviewContent.querySelector('.mt-6') as HTMLElement
        if (dailyTable) {
          const tableCanvas = await html2canvas(dailyTable, {
            scale: 2,
            backgroundColor: '#ffffff',
            logging: false,
            useCORS: true,
            allowTaint: true
          } as any)
          
          const tableHeight = (tableCanvas.height * contentWidth) / tableCanvas.width
          if (currentY + tableHeight > pageHeight - margin) {
            pdf.addPage()
            currentY = margin
          }
          
          pdf.addImage(tableCanvas.toDataURL('image/png'), 'PNG', margin, currentY, contentWidth, tableHeight)
          currentY += tableHeight + 5
        }
      }
      
      // 3. 捕获趋势分析标签页
      setActiveTab('trends')
      await new Promise(resolve => setTimeout(resolve, 1500)) // 增加等待时间确保标签页切换完成
      
      const trendsContent = reportElement.querySelector('[role="tabpanel"][data-state="active"]')
      if (trendsContent) {
        // 添加新页面
        pdf.addPage()
        currentY = margin
        
        tempContainer.innerHTML = '<h2 style="font-size: 20px; margin-bottom: 20px; color: #000;">二、趋势分析</h2>'
        const titleCanvas = await html2canvas(tempContainer, { scale: 2, backgroundColor: '#ffffff', logging: false } as any)
        const titleHeight = (titleCanvas.height * contentWidth) / titleCanvas.width
        pdf.addImage(titleCanvas.toDataURL('image/png'), 'PNG', margin, currentY, contentWidth, titleHeight)
        currentY += titleHeight + 5
        
        const trendCharts = trendsContent.querySelectorAll('.space-y-6 > div')
        for (const chart of trendCharts) {
          await new Promise(resolve => setTimeout(resolve, 1000)) // 等待图表动画完成
          
          const chartCanvas = await html2canvas(chart as HTMLElement, {
            scale: 2,
            backgroundColor: '#ffffff',
            logging: false,
            useCORS: true,
            allowTaint: true
          } as any)
          
          const chartHeight = (chartCanvas.height * contentWidth) / chartCanvas.width
          if (currentY + chartHeight > pageHeight - margin) {
            pdf.addPage()
            currentY = margin
          }
          
          pdf.addImage(chartCanvas.toDataURL('image/png'), 'PNG', margin, currentY, contentWidth, chartHeight)
          currentY += chartHeight + 10
        }
      }
      
      // 4. 捕获车队对比标签页
      setActiveTab('squads')
      await new Promise(resolve => setTimeout(resolve, 1500)) // 增加等待时间确保标签页切换完成
      
      const squadsContent = reportElement.querySelector('[role="tabpanel"][data-state="active"]')
      if (squadsContent) {
        // 添加新页面
        pdf.addPage()
        currentY = margin
        
        tempContainer.innerHTML = '<h2 style="font-size: 20px; margin-bottom: 20px; color: #000;">三、车队对比分析</h2>'
        const titleCanvas = await html2canvas(tempContainer, { scale: 2, backgroundColor: '#ffffff', logging: false } as any)
        const titleHeight = (titleCanvas.height * contentWidth) / titleCanvas.width
        pdf.addImage(titleCanvas.toDataURL('image/png'), 'PNG', margin, currentY, contentWidth, titleHeight)
        currentY += titleHeight + 5
        
        const squadElements = squadsContent.querySelectorAll('.space-y-6 > div')
        for (const element of squadElements) {
          await new Promise(resolve => setTimeout(resolve, 1000)) // 等待图表动画完成
          
          const elementCanvas = await html2canvas(element as HTMLElement, {
            scale: 2,
            backgroundColor: '#ffffff',
            logging: false,
            useCORS: true,
            allowTaint: true
          } as any)
          
          const elementHeight = (elementCanvas.height * contentWidth) / elementCanvas.width
          if (currentY + elementHeight > pageHeight - margin) {
            pdf.addPage()
            currentY = margin
          }
          
          pdf.addImage(elementCanvas.toDataURL('image/png'), 'PNG', margin, currentY, contentWidth, elementHeight)
          currentY += elementHeight + 10
        }
      }
      
      // 5. 捕获异常分析标签页
      setActiveTab('abnormal')
      await new Promise(resolve => setTimeout(resolve, 1500)) // 增加等待时间确保标签页切换完成
      
      const abnormalContent = reportElement.querySelector('[role="tabpanel"][data-state="active"]')
      if (abnormalContent) {
        // 只选择特定的卡片（异常率超标车队和本周异常次数排行榜）
        const abnormalSquadsCard = abnormalContent.querySelector('.border-yellow-200.bg-yellow-50') as HTMLElement
        const topAbnormalCard = Array.from(abnormalContent.querySelectorAll('div.space-y-6 > div'))
          .find(el => el.textContent?.includes('本周问题考勤排行榜') && !el.classList.contains('continuous-abnormal-card')) as HTMLElement
        
        const cardsToExport = [abnormalSquadsCard, topAbnormalCard].filter(Boolean)
        
        if (cardsToExport.length > 0) {
          // 添加新页面
          pdf.addPage()
          currentY = margin
          
          tempContainer.innerHTML = '<h2 style="font-size: 20px; margin-bottom: 20px; color: #000;">四、异常分析</h2>'
          const titleCanvas = await html2canvas(tempContainer, { scale: 2, backgroundColor: '#ffffff', logging: false } as any)
          const titleHeight = (titleCanvas.height * contentWidth) / titleCanvas.width
          pdf.addImage(titleCanvas.toDataURL('image/png'), 'PNG', margin, currentY, contentWidth, titleHeight)
          currentY += titleHeight + 5
          
          for (const element of cardsToExport) {
            if (!element) continue
            
            const elementCanvas = await html2canvas(element, {
              scale: 2,
              backgroundColor: '#ffffff',
              logging: false,
              useCORS: true,
              allowTaint: true
            } as any)
            
            const elementHeight = (elementCanvas.height * contentWidth) / elementCanvas.width
            if (currentY + elementHeight > pageHeight - margin) {
              pdf.addPage()
              currentY = margin
            }
            
            pdf.addImage(elementCanvas.toDataURL('image/png'), 'PNG', margin, currentY, contentWidth, elementHeight)
            currentY += elementHeight + 10
          }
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
        pdf.text(`周考勤汇总报表 ${data?.week_range.start} 至 ${data?.week_range.end} - 第 ${i} 页，共 ${pageCount} 页`, pageWidth / 2, pageHeight - 10, { align: 'center' })
        pdf.setTextColor(0)
      }
      
      // 清理
      document.body.removeChild(tempContainer)
      document.body.removeChild(loadingElement)
      
      // 保存PDF
      pdf.save(`周考勤汇总报表_${data?.week_range.start}_至_${data?.week_range.end}.pdf`)
      
    } catch (error) {
      console.error('Error exporting PDF:', error)
      alert('PDF导出失败，请稍后重试')
      // 清理可能残留的元素
      const tempElements = document.querySelectorAll('div[style*="position: fixed"][style*="z-index: 9999"]')
      tempElements.forEach(el => el.remove())
    }
  }

  // 添加Excel导出处理函数
  const handleExcelExport = async () => {
    try {
      const response = await fetch(`/api/reports/weekly-summary/export?date=${selectedDate}`);
      
      if (!response.ok) {
        throw new Error('导出失败');
      }
      
      // 获取文件名
      const contentDisposition = response.headers.get('Content-Disposition');
      let filename = `weekly_summary_${data?.week_range.start}_to_${data?.week_range.end}.xlsx`;
      
      if (contentDisposition) {
        const filenameMatch = contentDisposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
        if (filenameMatch && filenameMatch[1]) {
          filename = filenameMatch[1].replace(/['"]/g, '');
        }
      }
      
      // 下载文件
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
    } catch (error) {
      console.error('Excel导出失败:', error);
      alert('Excel导出失败，请稍后重试');
    }
  }

  const handlePrint = () => {
    window.print()
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-4" />
          <p className="text-gray-500">加载报表数据中...</p>
        </div>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <AlertTriangle className="w-8 h-8 text-red-500 mx-auto mb-4" />
          <p className="text-gray-500">加载数据失败</p>
        </div>
      </div>
    )
  }

  // 准备图表数据
  const chartColors = {
    normal: "#10b981",
    abnormal: "#f59e0b",
    absent: "#ef4444",
  }

  const pieData = [
    { name: "正常出勤", value: data.summary.normal_checks, color: chartColors.normal },
    { name: "异常打卡", value: data.summary.abnormal_checks, color: chartColors.abnormal },
    { name: "缺勤", value: data.summary.absent_checks, color: chartColors.absent },
  ]

  // 准备车队对比数据
  const squadComparisonData = data.squad_daily_trends.reduce((acc, item) => {
    const existing = acc.find(d => d.date === item.date)
    if (existing) {
      existing[item.squad_name] = item.attendance_rate
    } else {
      acc.push({
        date: item.date,
        dayOfWeek: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][new Date(item.date).getDay()],
        [item.squad_name]: item.attendance_rate,
      })
    }
    return acc
  }, [] as any[])

  const squadNames = [...new Set(data.squad_daily_trends.map(item => item.squad_name))]
  const squadColors = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6']

  return (
    <div className="space-y-6" id="weekly-report-container">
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
                <CardTitle className="text-2xl">周考勤汇总报表</CardTitle>
                <CardDescription>
                  {data.week_range.start} 至 {data.week_range.end} 考勤数据分析
                </CardDescription>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2">
                <Button variant="outline" size="icon" onClick={goToPreviousWeek}>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <div className="flex items-center space-x-2">
                  <Label htmlFor="date">选择日期</Label>
                  <Input
                    id="date"
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="w-40"
                  />
                </div>
                <Button variant="outline" size="icon" onClick={goToNextWeek}>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
              <Button variant="outline" onClick={fetchReportData}>
                <RefreshCw className="w-4 h-4 mr-2" />
                刷新
              </Button>
              <Button variant="outline" onClick={handlePrint}>
                <Printer className="w-4 h-4 mr-2" />
                打印
              </Button>
              <Button onClick={handleExcelExport} variant="outline">
                <Download className="w-4 h-4 mr-2" />
                导出Excel
              </Button>
              <Button onClick={handleExport} data-export-button>
                <Download className="w-4 h-4 mr-2" />
                导出PDF
              </Button>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* 周汇总统计 */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card>
          <CardContent className="p-6">
            <div className="space-y-2">
              <p className="text-sm font-medium text-gray-600">本周出勤率</p>
              <div className="flex items-baseline space-x-2">
                <p className="text-2xl font-bold text-green-600">{data.summary.attendance_rate}%</p>
                <Badge variant={parseFloat(data.summary.rate_change) >= 0 ? "default" : "destructive"}>
                  {parseFloat(data.summary.rate_change) >= 0 ? <TrendingUp className="w-3 h-3 mr-1" /> : <TrendingDown className="w-3 h-3 mr-1" />}
                  {Math.abs(parseFloat(data.summary.rate_change))}%
                </Badge>
              </div>
              <p className="text-xs text-gray-500">
                正常出勤{data.summary.normal_records || data.summary.normal_checks}次 / 总考勤{data.summary.total_records || data.summary.total_checks}次
              </p>
              <p className="text-xs text-gray-500">较上周{parseFloat(data.summary.rate_change) >= 0 ? '上升' : '下降'}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="space-y-2">
              <p className="text-sm font-medium text-gray-600">最佳出勤日</p>
              <p className="text-lg font-bold">{data.summary.best_day.dayOfWeek}</p>
              <div className="flex items-center space-x-2">
                <Progress value={parseFloat(data.summary.best_day.attendance_rate)} className="flex-1" />
                <span className="text-sm text-green-600 font-medium">{data.summary.best_day.attendance_rate}%</span>
              </div>
              <p className="text-xs text-gray-500">{data.summary.best_day.date}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="space-y-2">
              <p className="text-sm font-medium text-gray-600">最差出勤日</p>
              <p className="text-lg font-bold">{data.summary.worst_day.dayOfWeek}</p>
              <div className="flex items-center space-x-2">
                <Progress value={parseFloat(data.summary.worst_day.attendance_rate)} className="flex-1" />
                <span className="text-sm text-red-600 font-medium">{data.summary.worst_day.attendance_rate}%</span>
              </div>
              <p className="text-xs text-gray-500">{data.summary.worst_day.date}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="space-y-2">
              <p className="text-sm font-medium text-gray-600">异常预警</p>
              <p className="text-2xl font-bold text-yellow-600">{data.abnormal_squads.length}</p>
              <p className="text-xs text-gray-500">个车队异常率超标</p>
              <p className="text-2xl font-bold text-red-600 mt-2">{data.continuous_abnormal.length}</p>
              <p className="text-xs text-gray-500">人连续异常3天以上</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 详细数据标签页 */}
      <Card>
        <CardContent className="p-0">
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="grid w-full grid-cols-5">
              <TabsTrigger value="overview">总览</TabsTrigger>
              <TabsTrigger value="trends">趋势分析</TabsTrigger>
              <TabsTrigger value="squads">车队对比</TabsTrigger>
              <TabsTrigger value="abnormal">异常分析</TabsTrigger>
              <TabsTrigger value="details">详细数据</TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* 出勤构成饼图 */}
                <Card>
                  <CardHeader>
                    <CardTitle>本周出勤构成</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={300}>
                      <PieChart>
                        <Pie
                          data={pieData}
                          cx="50%"
                          cy="50%"
                          labelLine={false}
                          label={({ name, percent }) => `${name} ${(percent * 100).toFixed(1)}%`}
                          outerRadius={80}
                          fill="#8884d8"
                          dataKey="value"
                        >
                          {pieData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                {/* 异常时段分布 */}
                <Card>
                  <CardHeader>
                    <CardTitle>异常时段分布</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {data.abnormal_time_distribution && data.abnormal_time_distribution.length > 0 ? (
                      <ResponsiveContainer width="100%" height={300}>
                        <BarChart data={data.abnormal_time_distribution}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="sequence_name" />
                          <YAxis />
                          <Tooltip />
                          <Bar dataKey="abnormal_count" fill="#f59e0b" />
                        </BarChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="flex items-center justify-center h-[300px] text-gray-500">
                        <div className="text-center">
                          <BarChart3 className="w-12 h-12 mx-auto mb-2 text-gray-300" />
                          <p>暂无异常时段数据</p>
                          <p className="text-sm mt-1">本周没有异常打卡记录</p>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* 每日数据表格 */}
              <div className="mt-6">
                <h3 className="text-lg font-semibold mb-4">每日考勤数据</h3>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>日期</TableHead>
                      <TableHead>星期</TableHead>
                      <TableHead className="text-center">打卡人次</TableHead>
                      <TableHead className="text-center">正常出勤</TableHead>
                      <TableHead className="text-center">异常打卡</TableHead>
                      <TableHead className="text-center">缺勤人数</TableHead>
                      <TableHead className="text-center">出勤率</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.daily_trends.map((day) => (
                      <TableRow key={day.date}>
                        <TableCell>{day.date}</TableCell>
                        <TableCell>{day.dayOfWeek}</TableCell>
                        <TableCell className="text-center font-medium">{day.total_records || (day.normal_count + day.abnormal_count + day.absent_count)}</TableCell>
                        <TableCell className="text-center text-green-600">{day.normal_count}</TableCell>
                        <TableCell className="text-center text-yellow-600">{day.abnormal_count}</TableCell>
                        <TableCell className="text-center text-red-600">{day.absent_count}</TableCell>
                        <TableCell className="text-center">
                          <Badge variant="outline" className="bg-green-50">
                            {day.attendance_rate}%
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </TabsContent>

            <TabsContent value="trends" className="p-6">
              <div className="space-y-6">
                {/* 出勤率趋势图 */}
                <Card>
                  <CardHeader>
                    <CardTitle>本周出勤率趋势</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={300}>
                      <LineChart data={data.daily_trends.map(day => ({
                        ...day,
                        attendance_rate: parseFloat(day.attendance_rate),
                        abnormal_rate: parseFloat(day.abnormal_rate),
                        absent_rate: parseFloat(day.absent_rate)
                      }))}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="dayOfWeek" />
                        <YAxis domain={[0, 100]} />
                        <Tooltip />
                        <Legend />
                        <Line 
                          type="monotone" 
                          dataKey="attendance_rate" 
                          stroke={chartColors.normal} 
                          name="出勤率(%)"
                          strokeWidth={2}
                        />
                        <Line 
                          type="monotone" 
                          dataKey="abnormal_rate" 
                          stroke={chartColors.abnormal} 
                          name="异常率(%)"
                          strokeWidth={2}
                        />
                        <Line 
                          type="monotone" 
                          dataKey="absent_rate" 
                          stroke={chartColors.absent} 
                          name="缺勤率(%)"
                          strokeWidth={2}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                {/* 人数变化趋势 */}
                <Card>
                  <CardHeader>
                    <CardTitle>本周人数变化趋势</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={data.daily_trends}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="dayOfWeek" />
                        <YAxis />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="normal_count" stackId="a" fill={chartColors.normal} name="正常出勤" />
                        <Bar dataKey="abnormal_count" stackId="a" fill={chartColors.abnormal} name="异常打卡" />
                        <Bar dataKey="absent_count" stackId="a" fill={chartColors.absent} name="缺勤" />
                      </BarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="squads" className="p-6">
              <div className="space-y-6">
                {/* 车队出勤率对比 */}
                <Card>
                  <CardHeader>
                    <CardTitle>各车队每日出勤率对比</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={400}>
                      <LineChart data={squadComparisonData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="dayOfWeek" />
                        <YAxis domain={[0, 100]} />
                        <Tooltip />
                        <Legend />
                        {squadNames.map((squad, index) => (
                          <Line
                            key={squad}
                            type="monotone"
                            dataKey={squad}
                            stroke={squadColors[index % squadColors.length]}
                            name={squad}
                            strokeWidth={2}
                          />
                        ))}
                      </LineChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                {/* 车队周统计表 */}
                <Card>
                  <CardHeader>
                    <CardTitle>车队周考勤统计</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>车队名称</TableHead>
                          <TableHead className="text-center">应出勤次数</TableHead>
                          <TableHead className="text-center">正常出勤</TableHead>
                          <TableHead className="text-center">异常打卡</TableHead>
                          <TableHead className="text-center">出勤率</TableHead>
                          <TableHead className="text-center">异常率</TableHead>
                          <TableHead className="text-center">缺勤率</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {data.squad_stats.map((squad) => (
                          <TableRow key={squad.squad_id}>
                            <TableCell className="font-medium">{squad.squad_name}</TableCell>
                            <TableCell className="text-center">{squad.total_checks}</TableCell>
                            <TableCell className="text-center text-green-600">{squad.normal_checks}</TableCell>
                            <TableCell className="text-center text-yellow-600">{squad.abnormal_checks}</TableCell>
                            <TableCell className="text-center">
                              <Badge variant="outline" className="bg-green-50">
                                {squad.attendance_rate}%
                              </Badge>
                            </TableCell>
                            <TableCell className="text-center">
                              <Badge variant="outline" className="bg-yellow-50">
                                {squad.abnormal_rate}%
                              </Badge>
                            </TableCell>
                            <TableCell className="text-center">
                              <Badge variant="outline" className="bg-red-50">
                                {squad.absent_rate}%
                              </Badge>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="abnormal" className="p-6">
              <div className="space-y-6">
                {/* 异常车队警告 */}
                {data.abnormal_squads.length > 0 && (
                  <Card className="border-yellow-200 bg-yellow-50">
                    <CardHeader>
                      <CardTitle className="flex items-center space-x-2 text-yellow-800">
                        <AlertTriangle className="w-5 h-5" />
                        <span>异常率超标车队</span>
                      </CardTitle>
                      <CardDescription>以下车队本周异常率超过10%，需要重点关注</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {data.abnormal_squads.map((squad, index) => (
                          <div key={index} className="p-4 bg-white rounded-lg border border-yellow-200">
                            <div className="flex items-center justify-between">
                              <div>
                                <p className="font-medium">{squad.squad_name}</p>
                                <p className="text-sm text-gray-600">
                                  异常{squad.abnormal_count}次 / 总{squad.total_employees * 7}次
                                </p>
                              </div>
                              <Badge variant="destructive" className="text-lg">
                                {squad.abnormal_rate.toFixed(1)}%
                              </Badge>
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* 连续异常人员 - 仅在页面显示，不在PDF中显示 */}
                <Card className="continuous-abnormal-card">
                  <CardHeader>
                    <CardTitle className="flex items-center space-x-2">
                      <Clock className="w-5 h-5" />
                      <span>连续异常人员（3天及以上）</span>
                    </CardTitle>
                    <CardDescription>需要重点关注的连续异常考勤人员</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {data.continuous_abnormal.length > 0 ? (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>工号</TableHead>
                            <TableHead>姓名</TableHead>
                            <TableHead>车队</TableHead>
                            <TableHead>班组</TableHead>
                            <TableHead>连续异常天数</TableHead>
                            <TableHead>异常日期</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {data.continuous_abnormal.map((person, index) => (
                            <TableRow key={index}>
                              <TableCell>{person.employee_id}</TableCell>
                              <TableCell className="font-medium">{person.name}</TableCell>
                              <TableCell>{person.squad_name}</TableCell>
                              <TableCell>{person.team_name}</TableCell>
                              <TableCell>
                                <Badge variant="destructive">{person.abnormal_days}天</Badge>
                              </TableCell>
                              <TableCell className="text-sm">{person.dates}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    ) : (
                      <div className="text-center py-8 text-gray-500">
                        <CheckCircle className="w-12 h-12 mx-auto mb-2 text-green-500" />
                        <p>本周无连续异常3天以上的人员</p>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* 本周异常次数最多的员工 */}
                {data.top_abnormal_employees && data.top_abnormal_employees.length > 0 && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center space-x-2">
                        <AlertTriangle className="w-5 h-5" />
                        <span>本周问题考勤排行榜（前10名）</span>
                      </CardTitle>
                      <CardDescription>本周异常打卡和缺勤次数最多的员工</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>排名</TableHead>
                            <TableHead>工号</TableHead>
                            <TableHead>姓名</TableHead>
                            <TableHead>车队</TableHead>
                            <TableHead>班组</TableHead>
                            <TableHead className="text-center">异常次数</TableHead>
                            <TableHead className="text-center">缺勤次数</TableHead>
                            <TableHead className="text-center">总计</TableHead>
                            <TableHead>详情</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {data.top_abnormal_employees.map((person, index) => (
                            <TableRow key={index}>
                              <TableCell className="font-bold">{index + 1}</TableCell>
                              <TableCell>{person.employee_id}</TableCell>
                              <TableCell className="font-medium">{person.name}</TableCell>
                              <TableCell>{person.squad_name}</TableCell>
                              <TableCell>{person.team_name}</TableCell>
                              <TableCell className="text-center">
                                <Badge variant="outline" className="bg-yellow-50">
                                  {person.abnormal_count}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-center">
                                <Badge variant="outline" className="bg-red-50">
                                  {person.absent_count || 0}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-center">
                                <Badge variant="destructive">
                                  {person.total_problem_count || person.abnormal_count + (person.absent_count || 0)}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-sm max-w-xs">
                                <div className="truncate" title={person.problem_details || person.abnormal_details}>
                                  {person.problem_details || person.abnormal_details}
                                </div>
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

            <TabsContent value="details" className="p-6">
              <div className="space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle>周考勤汇总数据</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="p-4 border rounded-lg">
                        <p className="text-sm text-gray-600">总人数</p>
                        <p className="text-2xl font-bold">{data.summary.total_employees}</p>
                      </div>
                      <div className="p-4 border rounded-lg">
                        <p className="text-sm text-gray-600">应出勤次数</p>
                        <p className="text-2xl font-bold">{data.summary.total_checks}</p>
                      </div>
                      <div className="p-4 border rounded-lg">
                        <p className="text-sm text-gray-600">正常出勤</p>
                        <p className="text-2xl font-bold text-green-600">{data.summary.normal_checks}</p>
                      </div>
                      <div className="p-4 border rounded-lg">
                        <p className="text-sm text-gray-600">异常+缺勤</p>
                        <p className="text-2xl font-bold text-red-600">
                          {data.summary.abnormal_checks + data.summary.absent_checks}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  )
} 