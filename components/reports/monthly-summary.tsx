"use client"

import React, { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import jsPDF from 'jspdf'
import html2canvas from 'html2canvas'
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
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  AreaChart,
  Area,
  ComposedChart,
} from "recharts"
import {
  Calendar,
  Download,
  RefreshCw,
  AlertCircle,
  Users,
  CheckCircle,
  XCircle,
  TrendingUp,
  TrendingDown,
  Printer,
  FileText,
  BarChart3,
  Activity,
  Clock,
  AlertTriangle,
  Eye,
} from "lucide-react"

// 定义数据接口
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
    // 移除 ma7 移动平均线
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
    rankChange?: string // 新增：排名变化
    performanceLevel?: 'excellent' | 'good' | 'average' | 'poor' // 新增：表现等级
  }>
  // 简化车队表现数据结构
  squadPerformance: {
    topPerformers: Array<{
      squadId: number
      squadName: string
      avgAttendanceRate: string
      rankChange: string
      improvement: string
    }>
    needAttention: Array<{
      squadId: number
      squadName: string
      avgAttendanceRate: string
      rankChange: string
      decline: string
    }>
    mostImproved: Array<{
      squadId: number
      squadName: string
      improvement: string
    }>
  }
  exceptionAnalysis: {
    topReasons: Array<{
      reason: string
      count: number
      percentage: string
    }>
    timeDistribution: Array<{
      timeSlot: string
      absent: number
      abnormal: number
      total: number
      percentage: string
    }>
    totalExceptions: number
    continuousAbnormal: Array<{
      employee_id: string
      name: string
      squad_name: string
      abnormal_days: number
      start_date?: string
      end_date?: string
    }> // 连续异常天数≥3天
    topAbnormalEmployees: Array<{
      employee_id: string
      name: string
      squad_name: string
      abnormal_count: number
      abnormal_rate: string
    }>
  }
}

export function MonthlySummaryReport() {
  const [selectedMonth, setSelectedMonth] = useState('')
  const [loading, setLoading] = useState(false)
  const [data, setData] = useState<MonthlySummaryData | null>(null)
  const [activeTab, setActiveTab] = useState('overview')
  const [refreshKey, setRefreshKey] = useState(0)
  const [showPreview, setShowPreview] = useState(false)
  const [previewImages, setPreviewImages] = useState<string[]>([])

  // 初始化月份选择为当前月
  useEffect(() => {
    const now = new Date()
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
    setSelectedMonth(currentMonth)
  }, [])

  // 获取报表数据
  const fetchReportData = async () => {
    if (!selectedMonth) return
    
    setLoading(true)
    try {
      const response = await fetch(`/api/reports/monthly-summary?month=${selectedMonth}`, {
        cache: 'no-store',
        headers: {
          'Cache-Control': 'no-cache'
        }
      })
      if (!response.ok) {
        throw new Error('Failed to fetch report data')
      }
      const result = await response.json()
      setData(result)
      setRefreshKey(prev => prev + 1) // 强制重新渲染
    } catch (error) {
      console.error('Error fetching report data:', error)
      alert('加载数据失败')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (selectedMonth) {
      fetchReportData()
    }
  }, [selectedMonth])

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



  // 智能分页函数：避免图表被切断，优先在逻辑分割点分页
  const addContentWithSmartPaging = async (pdf: any, canvas: HTMLCanvasElement, contentWidth: number, pageHeight: number, margin: number) => {
    const canvasHeight = (canvas.height * contentWidth) / canvas.width
    const maxHeightPerPage = pageHeight - 2 * margin

    // 如果内容可以放在一页内，直接添加
    if (canvasHeight <= maxHeightPerPage) {
      pdf.addImage(canvas.toDataURL('image/png'), 'PNG', margin, margin, contentWidth, canvasHeight)
      return
    }

    // 内容需要分页，使用智能分页策略
    // 分析canvas内容，寻找合适的分割点（通常是空白区域）
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
    const data = imageData.data

    // 寻找水平空白行作为分割点
    const findHorizontalBreakPoints = () => {
      const breakPoints: number[] = [0] // 起始点
      const minSectionHeight = 100 // 最小区块高度（像素）

      for (let y = minSectionHeight; y < canvas.height - minSectionHeight; y += 10) {
        let isBlankLine = true

        // 检查这一行是否主要是空白
        for (let x = 0; x < canvas.width; x += 5) {
          const pixelIndex = (y * canvas.width + x) * 4
          const r = data[pixelIndex]
          const g = data[pixelIndex + 1]
          const b = data[pixelIndex + 2]
          const a = data[pixelIndex + 3]

          // 如果不是白色或透明，则不是空白行
          if (a > 50 && (r < 240 || g < 240 || b < 240)) {
            isBlankLine = false
            break
          }
        }

        if (isBlankLine) {
          const heightInPDF = (y * contentWidth) / canvas.width
          const lastBreakPoint = breakPoints[breakPoints.length - 1]
          const lastBreakHeightInPDF = (lastBreakPoint * contentWidth) / canvas.width

          // 如果当前分割点与上一个分割点的距离合适，添加为分割点
          if (heightInPDF - lastBreakHeightInPDF > maxHeightPerPage * 0.6) {
            breakPoints.push(y)
          }
        }
      }

      breakPoints.push(canvas.height) // 结束点
      return breakPoints
    }

    const breakPoints = findHorizontalBreakPoints()

    // 根据分割点生成页面
    for (let i = 0; i < breakPoints.length - 1; i++) {
      if (i > 0) {
        pdf.addPage()
      }

      const startY = breakPoints[i]
      const endY = breakPoints[i + 1]
      const sectionHeight = endY - startY
      const sectionHeightInPDF = (sectionHeight * contentWidth) / canvas.width

      // 如果这个区块太高，仍然需要强制分割
      if (sectionHeightInPDF > maxHeightPerPage) {
        // 强制按页面高度分割
        let currentY = startY
        while (currentY < endY) {
          if (currentY > startY) {
            pdf.addPage()
          }

          const remainingHeight = endY - currentY
          const maxPixelsForThisPage = (maxHeightPerPage * canvas.width) / contentWidth
          const pixelsForThisPage = Math.min(remainingHeight, maxPixelsForThisPage)
          const heightForThisPageInPDF = (pixelsForThisPage * contentWidth) / canvas.width

          const pageCanvas = document.createElement('canvas')
          pageCanvas.width = canvas.width
          pageCanvas.height = pixelsForThisPage
          const pageCtx = pageCanvas.getContext('2d')

          if (pageCtx) {
            pageCtx.drawImage(canvas, 0, currentY, canvas.width, pixelsForThisPage, 0, 0, canvas.width, pixelsForThisPage)
            pdf.addImage(pageCanvas.toDataURL('image/png'), 'PNG', margin, margin, contentWidth, heightForThisPageInPDF)
          }

          currentY += pixelsForThisPage
        }
      } else {
        // 正常添加这个区块
        const pageCanvas = document.createElement('canvas')
        pageCanvas.width = canvas.width
        pageCanvas.height = sectionHeight
        const pageCtx = pageCanvas.getContext('2d')

        if (pageCtx) {
          pageCtx.drawImage(canvas, 0, startY, canvas.width, sectionHeight, 0, 0, canvas.width, sectionHeight)
          pdf.addImage(pageCanvas.toDataURL('image/png'), 'PNG', margin, margin, contentWidth, sectionHeightInPDF)
        }
      }
    }
  }

  const handleExportPDF = async () => {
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

      // 保存当前激活的标签
      const currentActiveTab = activeTab

      // 创建临时容器用于渲染
      const tempContainer = document.createElement('div')
      tempContainer.style.position = 'fixed'
      tempContainer.style.top = '-9999px'
      tempContainer.style.left = '-9999px'
      tempContainer.style.width = '800px'
      tempContainer.style.backgroundColor = '#ffffff'
      tempContainer.style.fontFamily = 'Microsoft YaHei, SimHei, sans-serif'
      tempContainer.style.padding = '20px'
      document.body.appendChild(tempContainer)

      // 获取报表容器
      const reportElement = document.getElementById('monthly-summary-report')
      if (!reportElement) {
        throw new Error('找不到报表容器')
      }

      // 1. 生成月度概览页面（完全按照预览逻辑）
      setActiveTab('overview')
      await new Promise(resolve => setTimeout(resolve, 1500))

      // 创建完整的月度概览页面
      tempContainer.innerHTML = `
        <div style="padding: 20px; background: white; font-family: Microsoft YaHei, SimHei, sans-serif;">
          <h2 style="font-size: 24px; margin-bottom: 30px; color: #000; border-bottom: 2px solid #3498db; padding-bottom: 10px;">一、月度概览</h2>
          <div id="stats-cards"></div>
          <div id="comparison-section"></div>
          <div id="charts-section"></div>
        </div>
      `

      // 1.1 获取统计卡片（在标签页外面）并调整为2x2布局
      const statsCards = reportElement.querySelector('.grid.grid-cols-1.md\\:grid-cols-4')
      if (statsCards) {
        const statsClone = statsCards.cloneNode(true) as HTMLElement
        // 修改为2行2列布局，适合PDF显示
        statsClone.className = 'grid grid-cols-2 gap-4'
        statsClone.style.marginBottom = '30px'

        // 调整每个卡片的样式，确保内容不会被截断
        const cards = statsClone.querySelectorAll('.bg-white, [class*="Card"]')
        cards.forEach((card: any) => {
          if (card.style) {
            card.style.minHeight = '120px'
            card.style.padding = '16px'
          }
        })

        const statsArea = tempContainer.querySelector('#stats-cards')
        if (statsArea) {
          statsArea.appendChild(statsClone)
        }
      }

      // 1.2 获取考勤对比（在标签页外面）
      const comparisonCards = reportElement.querySelector('.grid.grid-cols-1.md\\:grid-cols-2.gap-6')
      if (comparisonCards) {
        const comparisonClone = comparisonCards.cloneNode(true) as HTMLElement
        comparisonClone.style.marginBottom = '30px'

        // 确保考勤对比卡片有足够的高度
        const comparisonCardElements = comparisonClone.querySelectorAll('.bg-white, [class*="Card"]')
        comparisonCardElements.forEach((card: any) => {
          if (card.style) {
            card.style.minHeight = '140px'
            card.style.padding = '16px'
          }
        })

        const comparisonArea = tempContainer.querySelector('#comparison-section')
        if (comparisonArea) {
          comparisonArea.appendChild(comparisonClone)
        }
      }

      // 1.3 获取图表区域（在标签页内）
      const overviewContent = reportElement.querySelector('[role="tabpanel"][data-state="active"]')
      if (overviewContent) {
        const chartsClone = overviewContent.cloneNode(true) as HTMLElement
        chartsClone.style.width = '100%'
        chartsClone.style.height = 'auto'

        const chartsArea = tempContainer.querySelector('#charts-section')
        if (chartsArea) {
          chartsArea.appendChild(chartsClone)
        }
      }

      await new Promise(resolve => setTimeout(resolve, 2000))

      const overviewCanvas = await html2canvas(tempContainer, {
        scale: 2,
        backgroundColor: '#ffffff',
        logging: false,
        useCORS: true,
        allowTaint: true,
        width: 800,
        height: 1200
      } as any)

      const overviewHeight = (overviewCanvas.height * contentWidth) / overviewCanvas.width
      pdf.addImage(overviewCanvas.toDataURL('image/png'), 'PNG', margin, margin, contentWidth, overviewHeight)

      // 2. 生成趋势分析页面（完全按照预览逻辑）
      setActiveTab('trends')
      await new Promise(resolve => setTimeout(resolve, 1500))

      const trendsContent = reportElement.querySelector('[role="tabpanel"][data-state="active"]')
      if (trendsContent) {
        pdf.addPage()

        tempContainer.innerHTML = `
          <div style="padding: 20px; background: white;">
            <h2 style="font-size: 24px; margin-bottom: 30px; color: #000; border-bottom: 2px solid #3498db; padding-bottom: 10px;">二、趋势分析</h2>
            <div id="trends-content"></div>
          </div>
        `

        const trendsClone = trendsContent.cloneNode(true) as HTMLElement
        trendsClone.style.width = '100%'
        trendsClone.style.height = 'auto'

        const contentArea = tempContainer.querySelector('#trends-content')
        if (contentArea) {
          contentArea.appendChild(trendsClone)
        }

        await new Promise(resolve => setTimeout(resolve, 2000))

        const trendsCanvas = await html2canvas(tempContainer, {
          scale: 2,
          backgroundColor: '#ffffff',
          logging: false,
          useCORS: true,
          allowTaint: true,
          width: 800
          // 移除固定高度限制，让内容自然展开
        } as any)

        const trendsHeight = (trendsCanvas.height * contentWidth) / trendsCanvas.width

        // 检查是否需要分页（智能分页，避免图表被切断）
        if (trendsHeight > pageHeight - 2 * margin) {
          // 内容超过一页，使用智能分页
          await addContentWithSmartPaging(pdf, trendsCanvas, contentWidth, pageHeight, margin)
        } else {
          // 内容可以放在一页内
          pdf.addImage(trendsCanvas.toDataURL('image/png'), 'PNG', margin, margin, contentWidth, trendsHeight)
        }
      }

      // 3. 生成车队表现页面（完全按照预览逻辑）
      setActiveTab('squads')
      await new Promise(resolve => setTimeout(resolve, 1500))

      const squadsContent = reportElement.querySelector('[role="tabpanel"][data-state="active"]')
      if (squadsContent) {
        pdf.addPage()

        tempContainer.innerHTML = `
          <div style="padding: 20px; background: white;">
            <h2 style="font-size: 24px; margin-bottom: 30px; color: #000; border-bottom: 2px solid #3498db; padding-bottom: 10px;">三、车队表现</h2>
            <div id="squads-content"></div>
          </div>
        `

        const squadsClone = squadsContent.cloneNode(true) as HTMLElement
        squadsClone.style.width = '100%'
        squadsClone.style.height = 'auto'

        const contentArea = tempContainer.querySelector('#squads-content')
        if (contentArea) {
          contentArea.appendChild(squadsClone)
        }

        await new Promise(resolve => setTimeout(resolve, 2000))

        const squadsCanvas = await html2canvas(tempContainer, {
          scale: 2,
          backgroundColor: '#ffffff',
          logging: false,
          useCORS: true,
          allowTaint: true,
          width: 800
          // 移除固定高度限制，让内容自然展开
        } as any)

        const squadsHeight = (squadsCanvas.height * contentWidth) / squadsCanvas.width

        // 检查是否需要分页（智能分页，避免图表被切断）
        if (squadsHeight > pageHeight - 2 * margin) {
          // 内容超过一页，使用智能分页
          await addContentWithSmartPaging(pdf, squadsCanvas, contentWidth, pageHeight, margin)
        } else {
          // 内容可以放在一页内
          pdf.addImage(squadsCanvas.toDataURL('image/png'), 'PNG', margin, margin, contentWidth, squadsHeight)
        }
      }

      // 4. 生成异常分析页面（完全按照预览逻辑）
      setActiveTab('exception')
      await new Promise(resolve => setTimeout(resolve, 1500))

      const exceptionContent = reportElement.querySelector('[role="tabpanel"][data-state="active"]')
      if (exceptionContent) {
        pdf.addPage()

        tempContainer.innerHTML = `
          <div style="padding: 20px; background: white;">
            <h2 style="font-size: 24px; margin-bottom: 30px; color: #000; border-bottom: 2px solid #3498db; padding-bottom: 10px;">四、异常分析</h2>
            <div id="exception-content"></div>
          </div>
        `

        const exceptionClone = exceptionContent.cloneNode(true) as HTMLElement
        exceptionClone.style.width = '100%'
        exceptionClone.style.height = 'auto'

        const contentArea = tempContainer.querySelector('#exception-content')
        if (contentArea) {
          contentArea.appendChild(exceptionClone)
        }

        await new Promise(resolve => setTimeout(resolve, 2000))

        const exceptionCanvas = await html2canvas(tempContainer, {
          scale: 2,
          backgroundColor: '#ffffff',
          logging: false,
          useCORS: true,
          allowTaint: true,
          width: 800
          // 移除固定高度限制，让内容自然展开
        } as any)

        const exceptionHeight = (exceptionCanvas.height * contentWidth) / exceptionCanvas.width

        // 检查是否需要分页（智能分页，避免图表被切断）
        if (exceptionHeight > pageHeight - 2 * margin) {
          // 内容超过一页，使用智能分页
          await addContentWithSmartPaging(pdf, exceptionCanvas, contentWidth, pageHeight, margin)
        } else {
          // 内容可以放在一页内
          pdf.addImage(exceptionCanvas.toDataURL('image/png'), 'PNG', margin, margin, contentWidth, exceptionHeight)
        }
      }

      // 恢复原始标签页
      setActiveTab(currentActiveTab)

      // 添加页码（参考周考勤汇总表的简单方式）
      const pageCount = (pdf.internal as any).pages.length - 1
      for (let i = 1; i <= pageCount; i++) {
        pdf.setPage(i)
        pdf.setFontSize(9)
        pdf.setTextColor(128)
        pdf.text(`月考勤汇总报表 ${data?.month || selectedMonth} - 第 ${i} 页，共 ${pageCount} 页`, pageWidth / 2, pageHeight - 10, { align: 'center' })
        pdf.setTextColor(0)
      }

      // 清理
      document.body.removeChild(tempContainer)
      document.body.removeChild(loadingElement)

      // 保存PDF
      pdf.save(`月考勤汇总报表_${data?.month || selectedMonth}.pdf`)
    } catch (error) {
      console.error('Error exporting PDF:', error)
      alert('PDF导出失败，请稍后重试')

      // 清理可能残留的元素
      const tempElements = document.querySelectorAll('div[style*="position: fixed"][style*="z-index: 9999"]')
      tempElements.forEach(el => el.remove())
      const tempContainers = document.querySelectorAll('div[style*="position: fixed"][style*="top: -9999px"]')
      tempContainers.forEach(el => el.remove())
    }
  }

  const handlePrint = () => {
    window.print()
  }

  // PDF导出预览功能
  const handlePreviewPDF = async () => {
    try {
      // 显示加载提示
      const loadingElement = document.createElement('div')
      loadingElement.innerHTML = '<div style="position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); background: white; padding: 20px; border-radius: 8px; box-shadow: 0 4px 6px rgba(0,0,0,0.1); z-index: 9999;">正在生成预览，请稍候...</div>'
      document.body.appendChild(loadingElement)

      const images: string[] = []
      const currentActiveTab = activeTab

      // 创建临时容器用于渲染
      const tempContainer = document.createElement('div')
      tempContainer.style.position = 'fixed'
      tempContainer.style.top = '-9999px'
      tempContainer.style.left = '-9999px'
      tempContainer.style.width = '800px'
      tempContainer.style.backgroundColor = '#ffffff'
      tempContainer.style.fontFamily = 'Microsoft YaHei, SimHei, sans-serif'
      tempContainer.style.padding = '20px'
      document.body.appendChild(tempContainer)

      // 获取报表容器
      const reportElement = document.getElementById('monthly-summary-report')
      if (!reportElement) {
        throw new Error('找不到报表容器')
      }

      // 1. 预览月度概览（包含统计卡片、考勤对比和图表）
      setActiveTab('overview')
      await new Promise(resolve => setTimeout(resolve, 1500))

      // 创建完整的月度概览页面
      tempContainer.innerHTML = `
        <div style="padding: 20px; background: white; font-family: Microsoft YaHei, SimHei, sans-serif;">
          <h2 style="font-size: 24px; margin-bottom: 30px; color: #000; border-bottom: 2px solid #3498db; padding-bottom: 10px;">一、月度概览</h2>
          <div id="stats-cards"></div>
          <div id="comparison-section"></div>
          <div id="charts-section"></div>
        </div>
      `

      // 1.1 获取统计卡片（在标签页外面）并调整为2x2布局
      const statsCards = reportElement.querySelector('.grid.grid-cols-1.md\\:grid-cols-4')
      if (statsCards) {
        const statsClone = statsCards.cloneNode(true) as HTMLElement
        // 修改为2行2列布局，适合PDF显示
        statsClone.className = 'grid grid-cols-2 gap-4'
        statsClone.style.marginBottom = '30px'

        // 调整每个卡片的样式，确保内容不会被截断
        const cards = statsClone.querySelectorAll('.bg-white, [class*="Card"]')
        cards.forEach((card: any) => {
          if (card.style) {
            card.style.minHeight = '120px'
            card.style.padding = '16px'
          }
        })

        const statsArea = tempContainer.querySelector('#stats-cards')
        if (statsArea) {
          statsArea.appendChild(statsClone)
        }
      }

      // 1.2 获取考勤对比（在标签页外面）
      const comparisonCards = reportElement.querySelector('.grid.grid-cols-1.md\\:grid-cols-2.gap-6')
      if (comparisonCards) {
        const comparisonClone = comparisonCards.cloneNode(true) as HTMLElement
        comparisonClone.style.marginBottom = '30px'

        // 确保考勤对比卡片有足够的高度和间距
        const comparisonCardElements = comparisonClone.querySelectorAll('.bg-white, [class*="Card"]')
        comparisonCardElements.forEach((card: any) => {
          if (card.style) {
            card.style.minHeight = '140px'
            card.style.padding = '16px'
          }
        })

        const comparisonArea = tempContainer.querySelector('#comparison-section')
        if (comparisonArea) {
          comparisonArea.appendChild(comparisonClone)
        }
      }

      // 1.3 获取图表区域（在标签页内）
      const overviewContent = reportElement.querySelector('[role="tabpanel"][data-state="active"]')
      if (overviewContent) {
        const chartsClone = overviewContent.cloneNode(true) as HTMLElement
        const chartsArea = tempContainer.querySelector('#charts-section')
        if (chartsArea) {
          chartsArea.appendChild(chartsClone)
        }
      }

      await new Promise(resolve => setTimeout(resolve, 2000)) // 等待内容完全渲染

      const overviewCanvas = await html2canvas(tempContainer, {
        scale: 2,
        backgroundColor: '#ffffff',
        logging: false,
        useCORS: true,
        allowTaint: true,
        width: 800,
        height: 1400
      } as any)

      images.push(overviewCanvas.toDataURL('image/png'))

      // 2. 预览趋势分析（完整页面）
      setActiveTab('trends')
      await new Promise(resolve => setTimeout(resolve, 1500))

      const trendsContent = reportElement.querySelector('[role="tabpanel"][data-state="active"]')
      if (trendsContent) {
        tempContainer.innerHTML = `
          <div style="padding: 20px; background: white;">
            <h2 style="font-size: 24px; margin-bottom: 30px; color: #000; border-bottom: 2px solid #3498db; padding-bottom: 10px;">二、趋势分析</h2>
            <div id="trends-content"></div>
          </div>
        `

        const trendsClone = trendsContent.cloneNode(true) as HTMLElement
        trendsClone.style.width = '100%'
        trendsClone.style.height = 'auto'

        const contentArea = tempContainer.querySelector('#trends-content')
        if (contentArea) {
          contentArea.appendChild(trendsClone)
        }

        await new Promise(resolve => setTimeout(resolve, 2000))

        const trendsCanvas = await html2canvas(tempContainer, {
          scale: 2,
          backgroundColor: '#ffffff',
          logging: false,
          useCORS: true,
          allowTaint: true,
          width: 800,
          height: 1200
        } as any)

        images.push(trendsCanvas.toDataURL('image/png'))
      }

      // 3. 预览车队表现（完整页面）
      setActiveTab('squads')
      await new Promise(resolve => setTimeout(resolve, 1500))

      const squadsContent = reportElement.querySelector('[role="tabpanel"][data-state="active"]')
      if (squadsContent) {
        tempContainer.innerHTML = `
          <div style="padding: 20px; background: white;">
            <h2 style="font-size: 24px; margin-bottom: 30px; color: #000; border-bottom: 2px solid #3498db; padding-bottom: 10px;">三、车队表现</h2>
            <div id="squads-content"></div>
          </div>
        `

        const squadsClone = squadsContent.cloneNode(true) as HTMLElement
        squadsClone.style.width = '100%'
        squadsClone.style.height = 'auto'

        const contentArea = tempContainer.querySelector('#squads-content')
        if (contentArea) {
          contentArea.appendChild(squadsClone)
        }

        await new Promise(resolve => setTimeout(resolve, 2000))

        const squadsCanvas = await html2canvas(tempContainer, {
          scale: 2,
          backgroundColor: '#ffffff',
          logging: false,
          useCORS: true,
          allowTaint: true,
          width: 800,
          height: 1200
        } as any)

        images.push(squadsCanvas.toDataURL('image/png'))
      }

      // 4. 预览异常分析（完整页面）
      setActiveTab('exception')
      await new Promise(resolve => setTimeout(resolve, 1500))

      const exceptionContent = reportElement.querySelector('[role="tabpanel"][data-state="active"]')
      if (exceptionContent) {
        tempContainer.innerHTML = `
          <div style="padding: 20px; background: white;">
            <h2 style="font-size: 24px; margin-bottom: 30px; color: #000; border-bottom: 2px solid #3498db; padding-bottom: 10px;">四、异常分析</h2>
            <div id="exception-content"></div>
          </div>
        `

        const exceptionClone = exceptionContent.cloneNode(true) as HTMLElement
        exceptionClone.style.width = '100%'
        exceptionClone.style.height = 'auto'

        const contentArea = tempContainer.querySelector('#exception-content')
        if (contentArea) {
          contentArea.appendChild(exceptionClone)
        }

        await new Promise(resolve => setTimeout(resolve, 2000))

        const exceptionCanvas = await html2canvas(tempContainer, {
          scale: 2,
          backgroundColor: '#ffffff',
          logging: false,
          useCORS: true,
          allowTaint: true,
          width: 800,
          height: 1200
        } as any)

        images.push(exceptionCanvas.toDataURL('image/png'))
      }

      // 恢复原始标签页
      setActiveTab(currentActiveTab)

      // 清理
      document.body.removeChild(tempContainer)
      document.body.removeChild(loadingElement)

      // 显示预览
      setPreviewImages(images)
      setShowPreview(true)
    } catch (error) {
      console.error('Error generating preview:', error)
      alert('预览生成失败，请稍后重试')
    }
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

  // 准备图表数据
  const chartColors = {
    normal: "#10b981",
    abnormal: "#f59e0b", 
    absent: "#ef4444",
    trend: "#3b82f6",
    ma: "#8b5cf6"
  }

  // 出勤构成饼图数据
  const attendanceComposition = data ? [
    { name: "正常出勤", value: data.summary.totalNormal, color: chartColors.normal },
    { name: "异常打卡", value: data.summary.totalAbnormal, color: chartColors.abnormal },
    { name: "缺勤", value: data.summary.totalAbsent, color: chartColors.absent }
  ] : []

  // 异常原因饼图数据
  const exceptionReasons = data?.exceptionAnalysis.topReasons || []

  return (
    <div className="space-y-6" id="monthly-summary-report" key={refreshKey}>
      {/* 报表头部 */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-2xl">月考勤汇总报表</CardTitle>
              <CardDescription>查看指定月份的考勤汇总情况</CardDescription>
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
              <Button variant="outline" onClick={fetchReportData}>
                <RefreshCw className="w-4 h-4 mr-2" />
                刷新
              </Button>
              <Button variant="outline" onClick={handlePrint}>
                <Printer className="w-4 h-4 mr-2" />
                打印
              </Button>
              <Button onClick={handleExportExcel} variant="outline">
                <Download className="w-4 h-4 mr-2" />
                导出Excel
              </Button>
              <Button onClick={handlePreviewPDF} variant="outline" className="border-blue-600 text-blue-600 hover:bg-blue-50">
                <Eye className="w-4 h-4 mr-2" />
                导出预览
              </Button>
              <Button onClick={handleExportPDF}>
                <FileText className="w-4 h-4 mr-2" />
                导出PDF
              </Button>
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
        <>
          {/* 月度汇总卡片 */}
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
                    <p className="text-sm font-medium text-gray-600">平均出勤率</p>
                    <p className="text-2xl font-bold text-green-600">{data.summary.avgAttendanceRate}%</p>
                    <div className="flex items-center mt-1">
                      {parseFloat(data.summary.rateChange) >= 0 ? (
                        <TrendingUp className="w-4 h-4 text-green-600 mr-1" />
                      ) : (
                        <TrendingDown className="w-4 h-4 text-red-600 mr-1" />
                      )}
                      <span className={`text-xs ${parseFloat(data.summary.rateChange) >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                        {Math.abs(parseFloat(data.summary.rateChange))}% vs上月
                      </span>
                    </div>
                  </div>
                  <Activity className="h-8 w-8 text-green-600" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">总考勤次数</p>
                    <p className="text-2xl font-bold">{data.summary.totalAttendanceCount}</p>
                    <p className="text-xs text-gray-500 mt-1">{data.summary.totalPersonnel}人</p>
                  </div>
                  <Users className="h-8 w-8 text-blue-600" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">正常/异常/缺勤</p>
                    <div className="flex items-center space-x-2">
                      <span className="text-lg font-bold text-green-600">{data.summary.totalNormal}</span>
                      <span className="text-gray-400">/</span>
                      <span className="text-lg font-bold text-yellow-600">{data.summary.totalAbnormal}</span>
                      <span className="text-gray-400">/</span>
                      <span className="text-lg font-bold text-red-600">{data.summary.totalAbsent}</span>
                    </div>
                  </div>
                  <BarChart3 className="h-8 w-8 text-purple-600" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* 最佳/最差统计 */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* 考勤日对比 */}
            <Card className="border-gray-200">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Calendar className="w-5 h-5" />
                  考勤日对比
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* 最佳考勤日 */}
                <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-sm text-green-700 font-medium">最佳考勤日</div>
                      <div className="text-xl font-bold text-green-600">
                        {data.summary.bestDay?.date || '-'}
                      </div>
                      {data.summary.bestDay && (
                        <div className="text-sm text-green-600">
                          出勤率: {data.summary.bestDay.rate}%
                        </div>
                      )}
                    </div>
                    <div className="text-2xl">🏆</div>
                  </div>
                </div>

                {/* 最差考勤日 */}
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-sm text-red-700 font-medium">最差考勤日</div>
                      <div className="text-xl font-bold text-red-600">
                        {data.summary.worstDay?.date || '-'}
                      </div>
                      {data.summary.worstDay && (
                        <div className="text-sm text-red-600">
                          出勤率: {data.summary.worstDay.rate}%
                        </div>
                      )}
                    </div>
                    <div className="text-2xl">⚠️</div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* 车队对比 */}
            <Card className="border-gray-200">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Users className="w-5 h-5" />
                  车队对比
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* 最佳车队 */}
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-sm text-blue-700 font-medium">最佳车队</div>
                      <div className="text-xl font-bold text-blue-600">
                        {data.summary.bestSquad?.name || '-'}
                      </div>
                      {data.summary.bestSquad && (
                        <div className="text-sm text-blue-600">
                          出勤率: {data.summary.bestSquad.rate}%
                        </div>
                      )}
                    </div>
                    <div className="text-2xl">🥇</div>
                  </div>
                </div>

                {/* 最差车队 */}
                <div className="p-3 bg-orange-50 border border-orange-200 rounded-lg">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-sm text-orange-700 font-medium">最差车队</div>
                      <div className="text-xl font-bold text-orange-600">
                        {data.summary.worstSquad?.name || '-'}
                      </div>
                      {data.summary.worstSquad && (
                        <div className="text-sm text-orange-600">
                          出勤率: {data.summary.worstSquad.rate}%
                        </div>
                      )}
                    </div>
                    <div className="text-2xl">🔻</div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* 详细数据标签页 */}
          <Card>
            <CardContent className="p-0">
              <Tabs value={activeTab} onValueChange={setActiveTab}>
                <TabsList className="grid w-full grid-cols-4">
                  <TabsTrigger value="overview">📊 月度概览</TabsTrigger>
                  <TabsTrigger value="trends">📈 趋势分析</TabsTrigger>
                  <TabsTrigger value="squads">🏢 车队表现</TabsTrigger>
                  <TabsTrigger value="exception">⚠️ 异常分析</TabsTrigger>
                </TabsList>

                <TabsContent value="overview" className="p-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* 月度出勤构成 */}
                    <Card>
                      <CardHeader>
                        <CardTitle>月度出勤构成</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <ResponsiveContainer width="100%" height={300}>
                          <PieChart>
                            <Pie
                              data={attendanceComposition}
                              cx="50%"
                              cy="50%"
                              labelLine={false}
                              label={({ name, percent }) => `${name} ${(percent * 100).toFixed(1)}%`}
                              outerRadius={80}
                              fill="#8884d8"
                              dataKey="value"
                            >
                              {attendanceComposition.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={entry.color} />
                              ))}
                            </Pie>
                            <Tooltip />
                          </PieChart>
                        </ResponsiveContainer>
                      </CardContent>
                    </Card>

                    {/* 周度对比雷达图 */}
                    <Card>
                      <CardHeader>
                        <CardTitle>按星期出勤分析</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <ResponsiveContainer width="100%" height={300}>
                          <RadarChart data={data.weekdayAnalysis}>
                            <PolarGrid />
                            <PolarAngleAxis dataKey="dayOfWeek" />
                            <PolarRadiusAxis angle={90} domain={[0, 100]} />
                            <Radar
                              name="平均出勤率"
                              dataKey="avgAttendanceRate"
                              stroke="#3b82f6"
                              fill="#3b82f6"
                              fillOpacity={0.6}
                            />
                            <Tooltip />
                          </RadarChart>
                        </ResponsiveContainer>
                      </CardContent>
                    </Card>
                  </div>
                </TabsContent>

                <TabsContent value="trends" className="p-6">
                  <div className="space-y-6">
                    {/* 月度考勤状态趋势图（三条曲线） */}
                    <Card>
                      <CardHeader>
                        <CardTitle>月度考勤状态趋势</CardTitle>
                        <CardDescription>正常考勤、缺勤、异常时段打卡三条曲线</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <ResponsiveContainer width="100%" height={400}>
                          <LineChart data={data.dailyTrends}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis
                              dataKey="date"
                              tickFormatter={(value) => new Date(value).getDate().toString()}
                            />
                            <YAxis />
                            <Tooltip
                              labelFormatter={(value) => `${value} (${new Date(value).toLocaleDateString('zh-CN', { weekday: 'short' })})`}
                              formatter={(value, name) => [value, name]}
                            />
                            <Legend />
                            <Line
                              type="monotoneX"
                              dataKey="normal_count"
                              stroke="#10b981"
                              name="正常考勤"
                              strokeWidth={3}
                              dot={{ r: 5, strokeWidth: 2, fill: "#10b981" }}
                              activeDot={{ r: 6, strokeWidth: 2 }}
                            />
                            <Line
                              type="monotoneX"
                              dataKey="absent_count"
                              stroke="#ef4444"
                              name="缺勤"
                              strokeWidth={3}
                              dot={{ r: 5, strokeWidth: 2, fill: "#ef4444" }}
                              activeDot={{ r: 6, strokeWidth: 2 }}
                            />
                            <Line
                              type="monotoneX"
                              dataKey="abnormal_count"
                              stroke="#f59e0b"
                              name="异常时段打卡"
                              strokeWidth={3}
                              dot={{ r: 5, strokeWidth: 2, fill: "#f59e0b" }}
                              activeDot={{ r: 6, strokeWidth: 2 }}
                            />
                          </LineChart>
                        </ResponsiveContainer>
                      </CardContent>
                    </Card>

                    {/* 星期分析和月度对比 */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {/* 星期分析柱状图 */}
                      <Card>
                        <CardHeader>
                          <CardTitle>星期出勤分析</CardTitle>
                          <CardDescription>各星期的平均出勤率</CardDescription>
                        </CardHeader>
                        <CardContent>
                          <ResponsiveContainer width="100%" height={300}>
                            <BarChart data={data.weekdayAnalysis}>
                              <CartesianGrid strokeDasharray="3 3" />
                              <XAxis dataKey="dayOfWeek" />
                              <YAxis domain={[0, 100]} />
                              <Tooltip />
                              <Bar
                                dataKey="avgAttendanceRate"
                                name="平均出勤率(%)"
                              >
                                {data.weekdayAnalysis.map((entry, index) => (
                                  <Cell
                                    key={`cell-${index}`}
                                    fill={[
                                      '#ef4444', // 周一 - 红色
                                      '#f97316', // 周二 - 橙色
                                      '#eab308', // 周三 - 黄色
                                      '#22c55e', // 周四 - 绿色
                                      '#3b82f6', // 周五 - 蓝色
                                      '#8b5cf6', // 周六 - 紫色
                                      '#ec4899'  // 周日 - 粉色
                                    ][index % 7]}
                                  />
                                ))}
                              </Bar>
                            </BarChart>
                          </ResponsiveContainer>
                        </CardContent>
                      </Card>

                      {/* 月度对比图 */}
                      <Card>
                        <CardHeader>
                          <CardTitle>月度对比</CardTitle>
                          <CardDescription>本月与上月出勤率对比</CardDescription>
                        </CardHeader>
                        <CardContent>
                          <div className="space-y-4">
                            <div className="flex items-center justify-between p-4 bg-green-50 rounded-lg">
                              <div>
                                <p className="text-sm text-gray-600">本月平均出勤率</p>
                                <p className="text-2xl font-bold text-green-600">{data.summary.avgAttendanceRate}%</p>
                              </div>
                              <TrendingUp className="h-8 w-8 text-green-600" />
                            </div>
                            <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                              <div>
                                <p className="text-sm text-gray-600">上月平均出勤率</p>
                                <p className="text-2xl font-bold text-gray-600">{data.summary.lastMonthRate}%</p>
                              </div>
                              <Activity className="h-8 w-8 text-gray-600" />
                            </div>
                            <div className="flex items-center justify-center p-4 border rounded-lg">
                              <div className="text-center">
                                <p className="text-sm text-gray-600">环比变化</p>
                                <div className="flex items-center justify-center mt-2">
                                  {parseFloat(data.summary.rateChange) >= 0 ? (
                                    <TrendingUp className="w-5 h-5 text-green-600 mr-2" />
                                  ) : (
                                    <TrendingDown className="w-5 h-5 text-red-600 mr-2" />
                                  )}
                                  <span className={`text-xl font-bold ${parseFloat(data.summary.rateChange) >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                                    {Math.abs(parseFloat(data.summary.rateChange))}%
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </div>

                    {/* 周度统计 */}
                    <Card>
                      <CardHeader>
                        <CardTitle>周度考勤统计</CardTitle>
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
                                <TableCell>{week.week}</TableCell>
                                <TableCell className="text-sm">{week.dateRange}</TableCell>
                                <TableCell className="text-center">
                                  <Badge variant="outline" className="bg-green-50">
                                    {week.avgAttendanceRate}%
                                  </Badge>
                                </TableCell>
                                <TableCell className="text-center text-green-600">{week.totalNormal}</TableCell>
                                <TableCell className="text-center text-yellow-600">{week.totalAbnormal}</TableCell>
                                <TableCell className="text-center text-red-600">{week.totalAbsent}</TableCell>
                                <TableCell className="text-center">
                                  {week.trend === '上升' && <TrendingUp className="w-4 h-4 text-green-600 mx-auto" />}
                                  {week.trend === '下降' && <TrendingDown className="w-4 h-4 text-red-600 mx-auto" />}
                                  {week.trend === '稳定' && <span className="text-gray-500">-</span>}
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </CardContent>
                    </Card>
                  </div>
                </TabsContent>

                <TabsContent value="squads" className="p-6">
                  <div className="space-y-6">
                    {/* 车队排行榜 */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {/* 表现优秀车队 */}
                      <Card className="border-green-200 bg-green-50">
                        <CardHeader>
                          <CardTitle className="text-green-800">🏆 表现优秀车队 (前3名)</CardTitle>
                        </CardHeader>
                        <CardContent>
                          <div className="space-y-3">
                            {data.squadStats
                              .sort((a, b) => parseFloat(b.avgAttendanceRate) - parseFloat(a.avgAttendanceRate))
                              .slice(0, 3)
                              .map((squad, index) => (
                              <div key={squad.squadId} className="flex items-center justify-between p-3 bg-white rounded-lg">
                                <div className="flex items-center space-x-3">
                                  <span className="text-2xl">
                                    {index === 0 ? '🥇' : index === 1 ? '🥈' : '🥉'}
                                  </span>
                                  <div>
                                    <p className="font-medium">{squad.squadName}</p>
                                    <p className="text-sm text-gray-500">出勤率: {squad.avgAttendanceRate}%</p>
                                  </div>
                                </div>
                                <div className="text-right">
                                  <TrendingUp className="w-5 h-5 text-green-600 mx-auto" />
                                  <p className="text-xs text-green-600">优秀</p>
                                </div>
                              </div>
                            ))}
                          </div>
                        </CardContent>
                      </Card>

                      {/* 需要关注车队 */}
                      <Card className="border-orange-200 bg-orange-50">
                        <CardHeader>
                          <CardTitle className="text-orange-800">⚠️ 需要关注车队 (后3名)</CardTitle>
                        </CardHeader>
                        <CardContent>
                          <div className="space-y-3">
                            {data.squadStats
                              .sort((a, b) => parseFloat(a.avgAttendanceRate) - parseFloat(b.avgAttendanceRate))
                              .slice(0, 3)
                              .map((squad, index) => (
                              <div key={squad.squadId} className="flex items-center justify-between p-3 bg-white rounded-lg">
                                <div className="flex items-center space-x-3">
                                  <span className="text-2xl">🔻</span>
                                  <div>
                                    <p className="font-medium">{squad.squadName}</p>
                                    <p className="text-sm text-gray-500">出勤率: {squad.avgAttendanceRate}%</p>
                                  </div>
                                </div>
                                <div className="text-right">
                                  <TrendingDown className="w-5 h-5 text-orange-600 mx-auto" />
                                  <p className="text-xs text-orange-600">待改进</p>
                                </div>
                              </div>
                            ))}
                          </div>
                        </CardContent>
                      </Card>
                    </div>

                    {/* 分组对比图 */}
                    <Card>
                      <CardHeader>
                        <CardTitle>车队分组表现对比</CardTitle>
                        <CardDescription>将18个车队分为3组进行对比分析</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          {/* 优秀组 */}
                          <div className="p-4 bg-green-50 rounded-lg">
                            <h4 className="font-medium text-green-800 mb-3">优秀组 (前6名)</h4>
                            <div className="space-y-2">
                              {data.squadStats
                                .sort((a, b) => parseFloat(b.avgAttendanceRate) - parseFloat(a.avgAttendanceRate))
                                .slice(0, 6)
                                .map((squad) => (
                                <div key={squad.squadId} className="flex justify-between text-sm">
                                  <span className="truncate">{squad.squadName}</span>
                                  <span className="text-green-600 font-medium">{squad.avgAttendanceRate}%</span>
                                </div>
                              ))}
                            </div>
                            <div className="mt-3 pt-3 border-t border-green-200">
                              <p className="text-sm text-green-700">
                                平均: {(data.squadStats
                                  .sort((a, b) => parseFloat(b.avgAttendanceRate) - parseFloat(a.avgAttendanceRate))
                                  .slice(0, 6)
                                  .reduce((sum, squad) => sum + parseFloat(squad.avgAttendanceRate), 0) / 6).toFixed(1)}%
                              </p>
                            </div>
                          </div>

                          {/* 中等组 */}
                          <div className="p-4 bg-blue-50 rounded-lg">
                            <h4 className="font-medium text-blue-800 mb-3">中等组 (中间6名)</h4>
                            <div className="space-y-2">
                              {data.squadStats
                                .sort((a, b) => parseFloat(b.avgAttendanceRate) - parseFloat(a.avgAttendanceRate))
                                .slice(6, 12)
                                .map((squad) => (
                                <div key={squad.squadId} className="flex justify-between text-sm">
                                  <span className="truncate">{squad.squadName}</span>
                                  <span className="text-blue-600 font-medium">{squad.avgAttendanceRate}%</span>
                                </div>
                              ))}
                            </div>
                            <div className="mt-3 pt-3 border-t border-blue-200">
                              <p className="text-sm text-blue-700">
                                平均: {(data.squadStats
                                  .sort((a, b) => parseFloat(b.avgAttendanceRate) - parseFloat(a.avgAttendanceRate))
                                  .slice(6, 12)
                                  .reduce((sum, squad) => sum + parseFloat(squad.avgAttendanceRate), 0) / 6).toFixed(1)}%
                              </p>
                            </div>
                          </div>

                          {/* 待改进组 */}
                          <div className="p-4 bg-orange-50 rounded-lg">
                            <h4 className="font-medium text-orange-800 mb-3">待改进组 (后6名)</h4>
                            <div className="space-y-2">
                              {data.squadStats
                                .sort((a, b) => parseFloat(b.avgAttendanceRate) - parseFloat(a.avgAttendanceRate))
                                .slice(-6)
                                .map((squad) => (
                                <div key={squad.squadId} className="flex justify-between text-sm">
                                  <span className="truncate">{squad.squadName}</span>
                                  <span className="text-orange-600 font-medium">{squad.avgAttendanceRate}%</span>
                                </div>
                              ))}
                            </div>
                            <div className="mt-3 pt-3 border-t border-orange-200">
                              <p className="text-sm text-orange-700">
                                平均: {(data.squadStats
                                  .sort((a, b) => parseFloat(b.avgAttendanceRate) - parseFloat(a.avgAttendanceRate))
                                  .slice(-6)
                                  .reduce((sum, squad) => sum + parseFloat(squad.avgAttendanceRate), 0) / 6).toFixed(1)}%
                              </p>
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>

                    {/* 车队详细统计表 */}
                    <Card>
                      <CardHeader>
                        <CardTitle>车队月度考勤统计</CardTitle>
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
                                <TableCell className="text-center text-green-600">{squad.totalNormal}</TableCell>
                                <TableCell className="text-center text-yellow-600">{squad.totalAbnormal}</TableCell>
                                <TableCell className="text-center text-red-600">{squad.totalAbsent}</TableCell>
                                <TableCell className="text-center">
                                  <Badge variant="outline" className="bg-green-50">
                                    {squad.avgAttendanceRate}%
                                  </Badge>
                                </TableCell>
                                <TableCell className="text-center">
                                  <Badge variant="outline" className="bg-yellow-50">
                                    {squad.abnormalRate}%
                                  </Badge>
                                </TableCell>
                                <TableCell className="text-center">
                                  <Badge variant="outline" className="bg-red-50">
                                    {squad.absentRate}%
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

                <TabsContent value="exception" className="p-6">
                  <div className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {/* 异常原因分布 */}
                      <Card>
                        <CardHeader>
                          <CardTitle>异常原因分布</CardTitle>
                          <CardDescription>共{data.exceptionAnalysis.totalExceptions}次异常</CardDescription>
                        </CardHeader>
                        <CardContent>
                          {exceptionReasons.length > 0 ? (
                            <ResponsiveContainer width="100%" height={300}>
                              <PieChart>
                                <Pie
                                  data={exceptionReasons}
                                  cx="50%"
                                  cy="50%"
                                  labelLine={false}
                                  label={({ reason, percentage }) => `${reason} ${percentage}%`}
                                  outerRadius={80}
                                  fill="#8884d8"
                                  dataKey="count"
                                >
                                  {exceptionReasons.map((entry, index) => (
                                    <Cell key={`cell-${index}`} fill={['#f59e0b', '#ef4444', '#8b5cf6', '#3b82f6'][index % 4]} />
                                  ))}
                                </Pie>
                                <Tooltip />
                              </PieChart>
                            </ResponsiveContainer>
                          ) : (
                            <div className="flex items-center justify-center h-[300px] text-gray-500">
                              <div className="text-center">
                                <CheckCircle className="w-12 h-12 mx-auto mb-2 text-green-500" />
                                <p>本月无异常记录</p>
                              </div>
                            </div>
                          )}
                        </CardContent>
                      </Card>

                      {/* 异常时段分布 */}
                      <Card>
                        <CardHeader>
                          <CardTitle>异常时段分布</CardTitle>
                          <CardDescription>各时段的缺勤和异常时段打卡分布</CardDescription>
                        </CardHeader>
                        <CardContent>
                          {data.exceptionAnalysis.timeDistribution.length > 0 ? (
                            <ResponsiveContainer width="100%" height={300}>
                              <BarChart data={data.exceptionAnalysis.timeDistribution}>
                                <CartesianGrid strokeDasharray="3 3" />
                                <XAxis dataKey="timeSlot" />
                                <YAxis />
                                <Tooltip
                                  formatter={(value, name) => [
                                    value,
                                    name === 'absent' ? '缺勤' : '异常时段打卡'
                                  ]}
                                  labelFormatter={(label) => `时段: ${label}`}
                                />
                                <Legend
                                  formatter={(value) => value === 'absent' ? '缺勤' : '异常时段打卡'}
                                />
                                <Bar dataKey="absent" stackId="a" fill="#ef4444" name="absent" />
                                <Bar dataKey="abnormal" stackId="a" fill="#f59e0b" name="abnormal" />
                              </BarChart>
                            </ResponsiveContainer>
                          ) : (
                            <div className="flex items-center justify-center h-[300px] text-gray-500">
                              <div className="text-center">
                                <Clock className="w-12 h-12 mx-auto mb-2 text-gray-300" />
                                <p>暂无时段数据</p>
                              </div>
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    </div>

                    {/* 重点关注人员 */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {/* 连续异常人员（≥3天） */}
                      <Card>
                        <CardHeader>
                          <CardTitle className="flex items-center space-x-2">
                            <AlertTriangle className="w-5 h-5 text-red-600" />
                            <span>连续异常人员（≥3天）</span>
                          </CardTitle>
                          <CardDescription>连续多天异常考勤的人员</CardDescription>
                        </CardHeader>
                        <CardContent>
                          {data.exceptionAnalysis.continuousAbnormal && data.exceptionAnalysis.continuousAbnormal.length > 0 ? (
                            <div className="space-y-3">
                              {data.exceptionAnalysis.continuousAbnormal
                                .slice(0, 10)
                                .map((person) => (
                                <div key={person.employee_id} className="flex items-center justify-between p-3 border rounded-lg bg-red-50">
                                  <div>
                                    <p className="font-medium">{person.name}</p>
                                    <p className="text-sm text-gray-600">{person.squad_name}</p>
                                    {person.start_date && person.end_date && (
                                      <p className="text-xs text-gray-500">
                                        {person.start_date} ~ {person.end_date}
                                      </p>
                                    )}
                                  </div>
                                  <Badge variant="destructive">连续{person.abnormal_days}天</Badge>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div className="text-center py-8 text-gray-500">
                              <CheckCircle className="w-12 h-12 mx-auto mb-2 text-green-500" />
                              <p>本月无连续异常3天以上的人员</p>
                            </div>
                          )}
                        </CardContent>
                      </Card>

                      {/* 异常频次排行（新增） */}
                      <Card>
                        <CardHeader>
                          <CardTitle className="flex items-center space-x-2">
                            <BarChart3 className="w-5 h-5 text-orange-600" />
                            <span>异常频次排行</span>
                          </CardTitle>
                          <CardDescription>月度异常次数最多的前10名</CardDescription>
                        </CardHeader>
                        <CardContent>
                          {data.exceptionAnalysis.topAbnormalEmployees && data.exceptionAnalysis.topAbnormalEmployees.length > 0 ? (
                            <div className="space-y-3">
                              {data.exceptionAnalysis.topAbnormalEmployees.slice(0, 10).map((person, index) => (
                                <div key={person.employee_id} className="flex items-center justify-between p-3 border rounded-lg bg-orange-50">
                                  <div className="flex items-center space-x-3">
                                    <span className="text-lg font-bold text-orange-600">#{index + 1}</span>
                                    <div>
                                      <p className="font-medium">{person.name}</p>
                                      <p className="text-sm text-gray-600">{person.squad_name}</p>
                                    </div>
                                  </div>
                                  <div className="text-right">
                                    <Badge variant="outline" className="bg-orange-100">
                                      {person.abnormal_count}次
                                    </Badge>
                                    <p className="text-xs text-orange-600 mt-1">{person.abnormal_rate}%</p>
                                  </div>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div className="text-center py-8 text-gray-500">
                              <CheckCircle className="w-12 h-12 mx-auto mb-2 text-green-500" />
                              <p>暂无异常频次数据</p>
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    </div>

                    {/* 车队异常率排行（新增） */}
                    <Card>
                      <CardHeader>
                        <CardTitle>车队异常率排行</CardTitle>
                        <CardDescription>按车队统计的异常率排序（包含缺勤和异常时段打卡）</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                          {data.squadStats
                            .sort((a, b) => parseFloat(b.abnormalRate) - parseFloat(a.abnormalRate))
                            .slice(0, 9)
                            .map((squad, index) => (
                            <div key={squad.squadId} className={`p-4 rounded-lg border ${
                              index < 3 ? 'bg-red-50 border-red-200' :
                              index < 6 ? 'bg-yellow-50 border-yellow-200' :
                              'bg-green-50 border-green-200'
                            }`}>
                              <div className="flex items-center justify-between">
                                <div>
                                  <p className="font-medium truncate">{squad.squadName}</p>
                                  <p className="text-sm text-gray-600">异常率: {squad.abnormalRate}%</p>
                                </div>
                                <div className="text-right">
                                  <span className={`text-lg font-bold ${
                                    index < 3 ? 'text-red-600' :
                                    index < 6 ? 'text-yellow-600' :
                                    'text-green-600'
                                  }`}>
                                    #{index + 1}
                                  </span>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        </>
      )}

      {/* PDF导出预览对话框 */}
      {showPreview && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg max-w-4xl max-h-[90vh] overflow-auto">
            <div className="p-6">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-semibold">PDF导出预览</h3>
                <div className="flex gap-2">
                  <Button onClick={handleExportPDF} className="bg-red-600 hover:bg-red-700">
                    <FileText className="w-4 h-4 mr-2" />
                    确认导出PDF
                  </Button>
                  <Button onClick={() => setShowPreview(false)} variant="outline">
                    关闭预览
                  </Button>
                </div>
              </div>

              <div className="space-y-6">
                {previewImages.map((image, index) => {
                  const sectionNames = ['一、月度概览', '二、趋势分析', '三、车队表现', '四、异常分析']
                  return (
                    <div key={index} className="border rounded-lg p-4 bg-gray-50">
                      <div className="text-lg font-semibold text-gray-800 mb-3">
                        {sectionNames[index] || `第 ${index + 1} 部分`}
                      </div>
                      <div className="bg-white p-2 rounded border">
                        <img
                          src={image}
                          alt={`预览页面 ${index + 1}`}
                          className="w-full border rounded shadow-sm"
                          style={{ maxWidth: '100%', height: 'auto', maxHeight: '600px', objectFit: 'contain' }}
                        />
                      </div>
                      <div className="text-sm text-gray-600 mt-2">
                        此部分将在PDF中占用 {index === 0 ? '1-2' : '1'} 页
                      </div>
                    </div>
                  )
                })}
              </div>

              <div className="mt-6 text-center">
                <p className="text-sm text-gray-600">
                  预览显示了PDF导出的主要内容。点击"确认导出PDF"生成完整的PDF文件。
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}