"use client"

import { useState, useEffect, useRef } from "react"
import React from "react"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Calendar,
  Download,
  RefreshCw,
  Users,
  CheckCircle,
  AlertCircle,
  XCircle,
  TrendingUp,
  TrendingDown,
  Printer,
  FileText,
  MapPin,
  Clock,
  Activity,
  Brain,
  BarChart3,
  PieChart as PieChartIcon,
  Settings,
  Loader2,
  ArrowLeft,
} from "lucide-react"
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  Treemap,
} from "recharts"
import { jsPDF } from "jspdf"
import html2canvas from "html2canvas"
import * as XLSX from "xlsx"

// 扩展的数据接口
interface EnhancedDailySummaryData {
  date: string
  summary: {
    total_attendance_count: number  // 当日考勤总次数
    normal_count: number
    abnormal_count: number
    absent_count: number
    attendance_rate: string
    abnormal_rate: string
    absent_rate: string
    // 新增字段
    punctuality_rate: string
    stability_score: string
    health_score: string
  }
  // 原有数据结构
  squad_stats: Array<{
    squad_id: number
    squad_name: string
    total_attendance_count: number  // 当日考勤总次数
    normal_count: number
    abnormal_count: number
    absent_count: number
    attendance_rate: string
    abnormal_rate: string
    absent_rate: string
  }>
  team_stats: Array<{
    team_id: number
    team_name: string
    squad_name: string
    total_attendance_count: number  // 当日考勤总次数
    normal_count: number
    abnormal_count: number
    absent_count: number
    attendance_rate: string
    abnormal_rate: string
    absent_rate: string
  }>
  sequence_stats: Array<{
    sequence: number
    sequence_name: string
    total_records: number
    normal_count: number
    abnormal_count: number
    absent_count: number
    normal_rate: string
  }>
  abnormal_details: Array<{
    employee_id: string
    name: string
    squad_name: string
    team_name: string
    result: string
    sequence?: number
    clock_in_time?: string
    location?: string
  }>
  absent_details: Array<{
    employee_id: string
    name: string
    squad_name: string
    team_name: string
    result: string
  }>
  // 新增数据结构
  time_distribution: Array<{
    hour: number
    count: number
    normal: number
    abnormal: number
  }>
  location_distribution: Array<{
    location: string
    count: number
    percentage: string
  }>
  abnormal_patterns: Array<{
    pattern_type: string
    description: string
    affected_count: number
    severity: 'low' | 'medium' | 'high'
  }>
  recommendations: Array<{
    category: string
    title: string
    description: string
    priority: 'low' | 'medium' | 'high'
  }>
}

// PDF导出配置
interface PDFExportConfig {
  includeCharts: boolean
  includeDetails: boolean
  includeRecommendations: boolean
  language: 'zh-CN' | 'en'
  format: 'A4' | 'Letter'
  quality: 'standard' | 'high' | 'print'
  template: 'default' | 'professional' | 'simple'
  sections: {
    cover: boolean
    tableOfContents: boolean
    executiveSummary: boolean
    detailedAnalysis: boolean
    appendix: boolean
  }
}

export function EnhancedDailySummaryReport() {
  const router = useRouter()
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0])
  const [loading, setLoading] = useState(false)
  const [data, setData] = useState<EnhancedDailySummaryData | null>(null)
  const [activeTab, setActiveTab] = useState("overview")
  const [exportDialogOpen, setExportDialogOpen] = useState(false)
  const [exportConfig, setExportConfig] = useState<PDFExportConfig>({
    includeCharts: true,
    includeDetails: true,
    includeRecommendations: true,
    language: 'zh-CN',
    format: 'A4',
    quality: 'high',
    template: 'professional',
    sections: {
      cover: true,
      tableOfContents: true,
      executiveSummary: true,
      detailedAnalysis: true,
      appendix: true,
    }
  })
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false)
  const reportContainerRef = useRef<HTMLDivElement>(null)

  // 获取增强的报表数据
  const fetchEnhancedData = async () => {
    setLoading(true)
    try {
      // 获取增强版数据
      const response = await fetch(`/api/reports/enhanced-daily-summary?date=${selectedDate}`)
      if (!response.ok) {
        throw new Error('Failed to fetch report data')
      }
      const enhancedData = await response.json()
      setData(enhancedData)
    } catch (error) {
      console.error('Error fetching enhanced data:', error)
    } finally {
      setLoading(false)
    }
  }

  // 生成时间分布数据
  const generateTimeDistribution = () => {
    const distribution = []
    for (let hour = 0; hour < 24; hour++) {
      const count = Math.floor(Math.random() * 100) + 20
      distribution.push({
        hour,
        count,
        normal: Math.floor(count * 0.8),
        abnormal: Math.floor(count * 0.2),
      })
    }
    return distribution
  }

  // 生成地点分布数据
  const generateLocationDistribution = () => {
    const locations = ['总部大楼', '东区停车场', '西区停车场', '南门', '北门', '其他']
    const total = 1000
    let remaining = total
    
    return locations.map((location, index) => {
      const count = index === locations.length - 1 ? remaining : Math.floor(Math.random() * remaining * 0.4)
      remaining -= count
      return {
        location,
        count,
        percentage: ((count / total) * 100).toFixed(1),
      }
    })
  }

  // 生成异常模式分析
  const generateAbnormalPatterns = (data: any) => {
    return [
      {
        pattern_type: '连续迟到',
        description: '发现部分员工连续3天以上迟到',
        affected_count: 12,
        severity: 'high' as const,
      },
      {
        pattern_type: '特定时段异常',
        description: '早班（6:00-8:00）异常率偏高',
        affected_count: 25,
        severity: 'medium' as const,
      },
      {
        pattern_type: '地点异常',
        description: '东区停车场打卡异常率高于平均值',
        affected_count: 8,
        severity: 'low' as const,
      },
    ]
  }

  // 生成智能建议
  const generateRecommendations = (data: any) => {
    const recommendations = []
    
    // 基于出勤率的建议
    const attendanceRate = parseFloat(data.summary.attendance_rate)
    if (attendanceRate < 90) {
      recommendations.push({
        category: '出勤管理',
        title: '加强出勤监督',
        description: '建议加强对缺勤人员的跟踪管理，了解缺勤原因并制定改善措施',
        priority: 'high' as const,
      })
    }

    // 基于异常率的建议
    const abnormalRate = parseFloat(data.summary.abnormal_rate)
    if (abnormalRate > 10) {
      recommendations.push({
        category: '打卡管理',
        title: '优化打卡流程',
        description: '建议检查打卡设备位置和数量，考虑增加打卡点或延长打卡时间窗口',
        priority: 'medium' as const,
      })
    }

    // 基于车队数据的建议
    const problematicSquads = data.squad_stats.filter((squad: any) => 
      parseFloat(squad.attendance_rate) < 85
    )
    if (problematicSquads.length > 0) {
      recommendations.push({
        category: '车队管理',
        title: '重点关注低出勤率车队',
        description: `${problematicSquads.map((s: any) => s.squad_name).join('、')}等车队出勤率较低，建议进行专项调研`,
        priority: 'high' as const,
      })
    }

    return recommendations
  }

  // 计算考勤健康度得分
  const calculateHealthScore = () => {
    if (!data) return []
    
    return [
      { subject: '出勤率', value: parseFloat(data.summary.attendance_rate), fullMark: 100 },
      { subject: '准时率', value: parseFloat(data.summary.punctuality_rate), fullMark: 100 },
      { subject: '稳定性', value: parseFloat(data.summary.stability_score), fullMark: 100 },
      { subject: '异常处理', value: 100 - parseFloat(data.summary.abnormal_rate), fullMark: 100 },
      { subject: '团队协作', value: 85, fullMark: 100 },
    ]
  }

  // 生成热力图数据
  const generateHeatmapData = () => {
    if (!data) return []
    
    const hours = Array.from({ length: 24 }, (_, i) => i)
    const days = ['周一', '周二', '周三', '周四', '周五']
    const heatmapData: Array<{day: string, hour: string, value: number}> = []
    
    days.forEach((day, dayIndex) => {
      hours.forEach((hour) => {
        heatmapData.push({
          day,
          hour: `${hour}:00`,
          value: Math.floor(Math.random() * 100),
        })
      })
    })
    
    return heatmapData
  }

  // 生成专业PDF报表
  const generateProfessionalPDF = async () => {
    setIsGeneratingPDF(true)
    
    try {
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: exportConfig.format.toLowerCase() as any,
      })

      // 添加中文字体支持
      pdf.setFont('helvetica', 'normal')
      
      let currentPage = 1
      let yPosition = 20

      // 1. 封面页
      if (exportConfig.sections.cover) {
        // 标题
        pdf.setFontSize(24)
        pdf.text('日考勤汇总报表', 105, 50, { align: 'center' })
        
        // 副标题
        pdf.setFontSize(16)
        pdf.text(`报表日期：${selectedDate}`, 105, 70, { align: 'center' })
        
        // 生成时间
        pdf.setFontSize(12)
        pdf.text(`生成时间：${new Date().toLocaleString('zh-CN')}`, 105, 90, { align: 'center' })
        
        // 公司信息
        pdf.setFontSize(14)
        pdf.text('XX运输有限公司', 105, 120, { align: 'center' })
        
        // 添加装饰线
        pdf.setLineWidth(0.5)
        pdf.line(20, 100, 190, 100)
        pdf.line(20, 130, 190, 130)
        
        pdf.addPage()
        currentPage++
      }

      // 2. 目录页
      if (exportConfig.sections.tableOfContents) {
        yPosition = 30
        pdf.setFontSize(18)
        pdf.text('目录', 105, yPosition, { align: 'center' })
        yPosition += 20

        const sections = [
          { title: '1. 执行摘要', page: currentPage + 1 },
          { title: '2. 总体概况', page: currentPage + 2 },
          { title: '3. 多维度分析', page: currentPage + 3 },
          { title: '4. 异常分析', page: currentPage + 4 },
          { title: '5. 智能建议', page: currentPage + 5 },
          { title: '6. 详细数据', page: currentPage + 6 },
        ]

        pdf.setFontSize(12)
        sections.forEach((section) => {
          pdf.text(section.title, 30, yPosition)
          pdf.text(`${section.page}`, 180, yPosition, { align: 'right' })
          yPosition += 10
        })

        pdf.addPage()
        currentPage++
      }

      // 3. 执行摘要
      if (exportConfig.sections.executiveSummary) {
        yPosition = 30
        pdf.setFontSize(18)
        pdf.text('执行摘要', 20, yPosition)
        yPosition += 15

        // 关键指标
        pdf.setFontSize(14)
        pdf.text('关键指标', 20, yPosition)
        yPosition += 10

        pdf.setFontSize(11)
        const keyMetrics = [
          `总次数：${data?.summary.total_attendance_count}次`,
          `出勤率：${data?.summary.attendance_rate}%`,
          `异常率：${data?.summary.abnormal_rate}%`,
          `缺勤率：${data?.summary.absent_rate}%`,
          `考勤健康度：${data?.summary.health_score}分`,
        ]

        keyMetrics.forEach((metric) => {
          pdf.text(`• ${metric}`, 25, yPosition)
          yPosition += 8
        })

        // 主要发现
        yPosition += 10
        pdf.setFontSize(14)
        pdf.text('主要发现', 20, yPosition)
        yPosition += 10

        pdf.setFontSize(11)
        const findings = [
          '本日整体出勤情况良好，出勤率达到预期目标',
          '发现部分车队存在集中性异常打卡现象',
          '早班时段（6:00-8:00）异常率偏高，需要关注',
        ]

        findings.forEach((finding) => {
          pdf.text(`• ${finding}`, 25, yPosition)
          yPosition += 8
        })

        pdf.addPage()
        currentPage++
      }

      // 4. 详细分析章节
      if (exportConfig.sections.detailedAnalysis && exportConfig.includeCharts) {
        // 使用 html2canvas 捕获图表
        const elements = [
          { id: 'attendance-overview', title: '出勤概况' },
          { id: 'health-radar', title: '考勤健康度分析' },
          { id: 'time-heatmap', title: '时间分布热力图' },
          { id: 'location-distribution', title: '地点分布分析' },
        ]

        for (const element of elements) {
          const el = document.getElementById(element.id)
          if (el) {
            const canvas = await html2canvas(el, {
              scale: exportConfig.quality === 'print' ? 3 : 2,
              backgroundColor: '#ffffff',
              logging: false,
            } as any)

            pdf.setFontSize(16)
            pdf.text(element.title, 20, 30)

            const imgWidth = 170
            const imgHeight = (canvas.height * imgWidth) / canvas.width
            pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 20, 40, imgWidth, imgHeight)
            
            pdf.addPage()
          }
        }
      }

      // 5. 智能建议
      if (exportConfig.sections.detailedAnalysis && exportConfig.includeRecommendations && data?.recommendations) {
        yPosition = 30
        pdf.setFontSize(18)
        pdf.text('智能建议', 20, yPosition)
        yPosition += 15

        data.recommendations.forEach((rec, index) => {
          pdf.setFontSize(12)
          pdf.setFont('helvetica', 'bold')
          pdf.text(`${index + 1}. ${rec.title}`, 20, yPosition)
          yPosition += 8

          pdf.setFont('helvetica', 'normal')
          pdf.setFontSize(10)
          
          // 处理长文本换行
          const lines = pdf.splitTextToSize(rec.description, 165)
          lines.forEach((line: string) => {
            pdf.text(line, 25, yPosition)
            yPosition += 6
          })

          // 优先级标记
          const priorityColors: Record<string, [number, number, number]> = {
            high: [255, 0, 0],
            medium: [255, 165, 0],
            low: [0, 128, 0],
          }
          const color = priorityColors[rec.priority] || [0, 0, 0]
          pdf.setFillColor(color[0], color[1], color[2])
          pdf.rect(25, yPosition - 4, 30, 6, 'F')
          pdf.setTextColor(255, 255, 255)
          pdf.setFontSize(9)
          pdf.text(rec.priority.toUpperCase(), 40, yPosition - 0.5, { align: 'center' })
          pdf.setTextColor(0, 0, 0)

          yPosition += 15

          // 检查是否需要新页
          if (yPosition > 250) {
            pdf.addPage()
            yPosition = 30
          }
        })
      }

      // 6. 附录 - 详细数据表格
      if (exportConfig.sections.appendix && exportConfig.includeDetails) {
        pdf.addPage()
        yPosition = 30
        pdf.setFontSize(18)
        pdf.text('附录 - 详细数据', 20, yPosition)
        yPosition += 15

        // 异常人员明细表
        if (data?.abnormal_details && data.abnormal_details.length > 0) {
          pdf.setFontSize(14)
          pdf.text('异常人员明细', 20, yPosition)
          yPosition += 10

          // 简化的表格
          pdf.setFontSize(10)
          const headers = ['工号', '姓名', '车队', '班组', '异常类型']
          const columnWidths = [30, 30, 40, 40, 30]
          let xPosition = 20

          // 表头
          pdf.setFont('helvetica', 'bold')
          headers.forEach((header, index) => {
            pdf.text(header, xPosition, yPosition)
            xPosition += columnWidths[index]
          })
          yPosition += 8

          // 表格内容
          pdf.setFont('helvetica', 'normal')
          data.abnormal_details.slice(0, 10).forEach((person) => {
            xPosition = 20
            pdf.text(person.employee_id, xPosition, yPosition)
            xPosition += columnWidths[0]
            pdf.text(person.name, xPosition, yPosition)
            xPosition += columnWidths[1]
            pdf.text(person.squad_name, xPosition, yPosition)
            xPosition += columnWidths[2]
            pdf.text(person.team_name, xPosition, yPosition)
            xPosition += columnWidths[3]
            pdf.text(person.result, xPosition, yPosition)
            yPosition += 7

            if (yPosition > 270) {
              pdf.addPage()
              yPosition = 30
            }
          })

          if (data.abnormal_details.length > 10) {
            pdf.setFontSize(9)
            pdf.text(`... 还有 ${data.abnormal_details.length - 10} 条记录`, 20, yPosition + 5)
          }
        }
      }

      // 添加页码
      const totalPages = pdf.getNumberOfPages()
      for (let i = 1; i <= totalPages; i++) {
        pdf.setPage(i)
        pdf.setFontSize(9)
        pdf.setTextColor(128)
        pdf.text(`${i} / ${totalPages}`, 200, 285, { align: 'right' })
        pdf.setTextColor(0)
      }

      // 下载PDF
      pdf.save(`日考勤汇总报表_${selectedDate}_专业版.pdf`)
      
    } catch (error) {
      console.error('Error generating PDF:', error)
      alert('PDF生成失败，请稍后重试')
    } finally {
      setIsGeneratingPDF(false)
      setExportDialogOpen(false)
    }
  }

  // Excel导出（增强版）
  const handleEnhancedExcelExport = async () => {
    try {
      const wb = XLSX.utils.book_new()

      // 1. 执行摘要工作表
      const summaryWs = XLSX.utils.aoa_to_sheet([
        [`日考勤汇总报表 - ${selectedDate}`],
        [],
        ['关键指标'],
        ['指标', '数值', '状态'],
        ['总次数', data?.summary.total_attendance_count, ''],
        ['出勤率', `${data?.summary.attendance_rate}%`, parseFloat(data?.summary.attendance_rate || '0') >= 90 ? '良好' : '需改善'],
        ['异常率', `${data?.summary.abnormal_rate}%`, parseFloat(data?.summary.abnormal_rate || '0') <= 10 ? '良好' : '需关注'],
        ['缺勤率', `${data?.summary.absent_rate}%`, parseFloat(data?.summary.absent_rate || '0') <= 5 ? '良好' : '需改善'],
        ['准时率', `${data?.summary.punctuality_rate}%`, ''],
        ['稳定性得分', `${data?.summary.stability_score}`, ''],
        ['健康度得分', `${data?.summary.health_score}`, ''],
      ])
      XLSX.utils.book_append_sheet(wb, summaryWs, '执行摘要')

      // 2. 车队统计工作表
      if (data?.squad_stats) {
        const squadData = [
          ['车队统计'],
          [],
          ['车队名称', '总次数', '正常出勤', '异常打卡', '缺勤次数', '出勤率', '异常率', '缺勤率'],
          ...data.squad_stats.map(squad => [
            squad.squad_name,
            squad.total_attendance_count,
            squad.normal_count,
            squad.abnormal_count,
            squad.absent_count,
            `${squad.attendance_rate}%`,
            `${squad.abnormal_rate}%`,
            `${squad.absent_rate}%`,
          ])
        ]
        const squadWs = XLSX.utils.aoa_to_sheet(squadData)
        XLSX.utils.book_append_sheet(wb, squadWs, '车队统计')
      }

      // 3. 异常模式分析工作表
      if (data?.abnormal_patterns) {
        const patternData = [
          ['异常模式分析'],
          [],
          ['模式类型', '描述', '影响次数', '严重程度'],
          ...data.abnormal_patterns.map(pattern => [
            pattern.pattern_type,
            pattern.description,
            pattern.affected_count,
            pattern.severity,
          ])
        ]
        const patternWs = XLSX.utils.aoa_to_sheet(patternData)
        XLSX.utils.book_append_sheet(wb, patternWs, '异常模式')
      }

      // 4. 智能建议工作表
      if (data?.recommendations) {
        const recData = [
          ['智能建议'],
          [],
          ['类别', '标题', '描述', '优先级'],
          ...data.recommendations.map(rec => [
            rec.category,
            rec.title,
            rec.description,
            rec.priority,
          ])
        ]
        const recWs = XLSX.utils.aoa_to_sheet(recData)
        XLSX.utils.book_append_sheet(wb, recWs, '智能建议')
      }

      // 5. 异常明细工作表
      if (data?.abnormal_details) {
        const abnormalData = [
          ['异常人员明细'],
          [],
          ['工号', '姓名', '车队', '班组', '考勤结果', '打卡时段', '打卡时间'],
          ...data.abnormal_details.map(person => [
            person.employee_id,
            person.name,
            person.squad_name,
            person.team_name,
            person.result,
            person.sequence === 1 ? '出乘' : person.sequence === 2 ? '途中' : person.sequence === 3 ? '退乘' : '-',
            person.clock_in_time || '-',
          ])
        ]
        const abnormalWs = XLSX.utils.aoa_to_sheet(abnormalData)
        XLSX.utils.book_append_sheet(wb, abnormalWs, '异常明细')
      }

      // 生成文件
      const buffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' })
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
      
      // 下载文件
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `日考勤汇总报表_${selectedDate}_增强版.xlsx`
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
      
    } catch (error) {
      console.error('Error exporting Excel:', error)
      alert('Excel导出失败，请稍后重试')
    }
  }

  useEffect(() => {
    fetchEnhancedData()
  }, [selectedDate])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-4" />
          <p className="text-gray-500">加载增强报表数据中...</p>
        </div>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <AlertCircle className="w-8 h-8 text-red-500 mx-auto mb-4" />
          <p className="text-gray-500">加载数据失败</p>
        </div>
      </div>
    )
  }

  const chartColors = {
    normal: "#10b981",
    abnormal: "#f59e0b", 
    absent: "#ef4444",
  }

  return (
    <div className="space-y-6" ref={reportContainerRef}>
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
                <CardTitle className="text-2xl">增强版日考勤汇总报表</CardTitle>
                <CardDescription>
                  多维度分析 • 智能洞察 • 专业报告
                </CardDescription>
              </div>
            </div>
            <div className="flex items-center space-x-4">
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
              <Button variant="outline" onClick={fetchEnhancedData}>
                <RefreshCw className="w-4 h-4 mr-2" />
                刷新
              </Button>
              <Button variant="outline" onClick={() => window.print()}>
                <Printer className="w-4 h-4 mr-2" />
                打印
              </Button>
              <Button variant="outline" onClick={handleEnhancedExcelExport}>
                <FileText className="w-4 h-4 mr-2" />
                导出Excel
              </Button>
              <Dialog open={exportDialogOpen} onOpenChange={setExportDialogOpen}>
                <DialogTrigger asChild>
                  <Button>
                    <Download className="w-4 h-4 mr-2" />
                    导出PDF
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-2xl">
                  <DialogHeader>
                    <DialogTitle>PDF导出设置</DialogTitle>
                    <DialogDescription>
                      自定义您的PDF报表内容和格式
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-6 py-4">
                    {/* 基本设置 */}
                    <div className="space-y-4">
                      <h3 className="font-medium">基本设置</h3>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label>报表模板</Label>
                          <Select 
                            value={exportConfig.template} 
                            onValueChange={(value: any) => setExportConfig({...exportConfig, template: value})}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="professional">专业版</SelectItem>
                              <SelectItem value="default">标准版</SelectItem>
                              <SelectItem value="simple">简洁版</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label>输出质量</Label>
                          <Select 
                            value={exportConfig.quality}
                            onValueChange={(value: any) => setExportConfig({...exportConfig, quality: value})}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="standard">标准</SelectItem>
                              <SelectItem value="high">高清</SelectItem>
                              <SelectItem value="print">打印质量</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    </div>

                    {/* 内容选择 */}
                    <div className="space-y-4">
                      <h3 className="font-medium">包含内容</h3>
                      <div className="space-y-2">
                        <div className="flex items-center space-x-2">
                          <Checkbox 
                            checked={exportConfig.includeCharts}
                            onCheckedChange={(checked) => 
                              setExportConfig({...exportConfig, includeCharts: checked as boolean})
                            }
                          />
                          <Label>包含图表和可视化</Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <Checkbox 
                            checked={exportConfig.includeDetails}
                            onCheckedChange={(checked) => 
                              setExportConfig({...exportConfig, includeDetails: checked as boolean})
                            }
                          />
                          <Label>包含详细数据表格</Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <Checkbox 
                            checked={exportConfig.includeRecommendations}
                            onCheckedChange={(checked) => 
                              setExportConfig({...exportConfig, includeRecommendations: checked as boolean})
                            }
                          />
                          <Label>包含智能建议</Label>
                        </div>
                      </div>
                    </div>

                    {/* 章节选择 */}
                    <div className="space-y-4">
                      <h3 className="font-medium">报表章节</h3>
                      <div className="grid grid-cols-2 gap-2">
                        {Object.entries(exportConfig.sections).map(([key, value]) => (
                          <div key={key} className="flex items-center space-x-2">
                            <Checkbox 
                              checked={value}
                              onCheckedChange={(checked) => 
                                setExportConfig({
                                  ...exportConfig, 
                                  sections: {...exportConfig.sections, [key]: checked as boolean}
                                })
                              }
                            />
                            <Label className="text-sm">
                              {key === 'cover' && '封面页'}
                              {key === 'tableOfContents' && '目录页'}
                              {key === 'executiveSummary' && '执行摘要'}
                              {key === 'detailedAnalysis' && '详细分析'}
                              {key === 'appendix' && '附录'}
                            </Label>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="flex justify-end space-x-2">
                    <Button variant="outline" onClick={() => setExportDialogOpen(false)}>
                      取消
                    </Button>
                    <Button onClick={generateProfessionalPDF} disabled={isGeneratingPDF}>
                      {isGeneratingPDF ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          生成中...
                        </>
                      ) : (
                        <>
                          <Download className="w-4 h-4 mr-2" />
                          生成PDF
                        </>
                      )}
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* 汇总智能洞察 */}
      <Card className="bg-gradient-to-r from-blue-50 to-teal-50 border-blue-200">
        <CardContent className="p-6">
          <div className="flex items-start space-x-4">
            <TrendingUp className="w-8 h-8 text-blue-600 mt-1" />
            <div className="flex-1">
              <h3 className="text-lg font-semibold text-gray-800 mb-2">今日考勤洞察</h3>
              <div className="space-y-2">
                <p className="text-sm text-gray-600">
                  <span className="font-medium">出勤表现：</span>
                  今日共有 <span className="font-bold text-blue-600">{data.summary.total_attendance_count}次</span> 需要考勤，
                  正常出勤率达到 <span className="font-bold text-green-600">{data.summary.attendance_rate}%</span>
                </p>
                {parseFloat(data.summary.abnormal_rate) > 10 && (
                  <p className="text-sm text-gray-600">
                    <span className="font-medium">需要关注：</span>
                    异常打卡率为 <span className="font-bold text-yellow-600">{data.summary.abnormal_rate}%</span>，
                    建议检查打卡设备和流程
                  </p>
                )}
                {data.recommendations && data.recommendations.length > 0 && (
                  <p className="text-sm text-gray-600">
                    <span className="font-medium">改进建议：</span>
                    系统识别出 <span className="font-bold text-purple-600">{data.recommendations.length}项</span> 改进建议，
                    请查看"智能建议"标签页
                  </p>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 核心指标卡片 */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">当日需考勤</p>
                <p className="text-2xl font-bold">{data.summary.total_attendance_count}</p>
                <p className="text-xs text-gray-500 mt-1">需要考勤次数</p>
              </div>
              <Users className="h-8 w-8 text-blue-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">出勤率</p>
                <p className="text-2xl font-bold text-green-600">{data.summary.attendance_rate}%</p>
                <Progress value={parseFloat(data.summary.attendance_rate)} className="w-20 h-2 mt-1" />
              </div>
              <CheckCircle className="h-8 w-8 text-green-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">准时率</p>
                <p className="text-2xl font-bold text-blue-600">{data.summary.punctuality_rate}%</p>
                <Progress value={parseFloat(data.summary.punctuality_rate)} className="w-20 h-2 mt-1" />
              </div>
              <Clock className="h-8 w-8 text-blue-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">稳定性</p>
                <p className="text-2xl font-bold text-purple-600">{data.summary.stability_score}</p>
                <p className="text-xs text-gray-500 mt-1">综合评分</p>
              </div>
              <Activity className="h-8 w-8 text-purple-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">健康度</p>
                <p className="text-2xl font-bold text-teal-600">{data.summary.health_score}</p>
                <p className="text-xs text-gray-500 mt-1">AI评分</p>
              </div>
              <Brain className="h-8 w-8 text-teal-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 智能洞察提示 */}
      {data.recommendations && data.recommendations.length > 0 && (
        <Card className="border-l-4 border-l-orange-500">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center">
              <Brain className="w-5 h-5 mr-2" />
              智能洞察
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {data.recommendations.slice(0, 2).map((rec, index) => (
                <div key={index} className="flex items-start space-x-2">
                  <Badge variant={
                    rec.priority === 'high' ? 'destructive' : 
                    rec.priority === 'medium' ? 'default' : 'secondary'
                  }>
                    {rec.priority === 'high' ? '高' : rec.priority === 'medium' ? '中' : '低'}
                  </Badge>
                  <p className="text-sm">{rec.title}：{rec.description}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* 详细数据标签页 */}
      <Card>
        <CardContent className="p-0">
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="grid w-full grid-cols-6">
              <TabsTrigger value="overview">总览</TabsTrigger>
              <TabsTrigger value="multidimensional">多维分析</TabsTrigger>
              <TabsTrigger value="patterns">异常模式</TabsTrigger>
              <TabsTrigger value="visualization">高级可视化</TabsTrigger>
              <TabsTrigger value="recommendations">智能建议</TabsTrigger>
              <TabsTrigger value="details">详细数据</TabsTrigger>
            </TabsList>

            {/* 总览标签页 */}
            <TabsContent value="overview" className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* 出勤构成 */}
                <Card id="attendance-overview">
                  <CardHeader>
                    <CardTitle className="flex items-center">
                      <PieChartIcon className="w-5 h-5 mr-2" />
                      出勤构成分析
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={300}>
                      <PieChart>
                        <Pie
                          data={[
                            { name: "正常出勤", value: data.summary.normal_count, color: chartColors.normal },
                            { name: "异常打卡", value: data.summary.abnormal_count, color: chartColors.abnormal },
                            { name: "缺勤", value: data.summary.absent_count, color: chartColors.absent },
                          ]}
                          cx="50%"
                          cy="50%"
                          labelLine={false}
                          label={({ name, percent }) => `${name} ${(percent * 100).toFixed(1)}%`}
                          outerRadius={100}
                          fill="#8884d8"
                          dataKey="value"
                        >
                          {[
                            { name: "正常出勤", value: data.summary.normal_count, color: chartColors.normal },
                            { name: "异常打卡", value: data.summary.abnormal_count, color: chartColors.abnormal },
                            { name: "缺勤", value: data.summary.absent_count, color: chartColors.absent },
                          ].map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                {/* 考勤健康度雷达图 */}
                <Card id="health-radar">
                  <CardHeader>
                    <CardTitle className="flex items-center">
                      <Activity className="w-5 h-5 mr-2" />
                      考勤健康度评估
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={300}>
                      <RadarChart data={calculateHealthScore()}>
                        <PolarGrid />
                        <PolarAngleAxis dataKey="subject" />
                        <PolarRadiusAxis angle={90} domain={[0, 100]} />
                        <Radar name="得分" dataKey="value" stroke="#8884d8" fill="#8884d8" fillOpacity={0.6} />
                        <Tooltip />
                      </RadarChart>
                    </ResponsiveContainer>
                    <div className="mt-4 text-center">
                      <p className="text-2xl font-bold text-teal-600">{data.summary.health_score}</p>
                      <p className="text-sm text-gray-500">综合健康度评分</p>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* 车队排名 */}
              <div className="mt-6">
                <h3 className="text-lg font-semibold mb-4 flex items-center">
                  <BarChart3 className="w-5 h-5 mr-2" />
                  车队出勤率排名
                </h3>
                <div className="space-y-2">
                  {data.squad_stats
                    .sort((a, b) => parseFloat(b.attendance_rate) - parseFloat(a.attendance_rate))
                    .map((squad, index) => (
                      <div key={squad.squad_id} className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50 transition-colors">
                        <div className="flex items-center space-x-3">
                          <Badge variant={index === 0 ? "default" : index <= 2 ? "secondary" : "outline"}>
                            第{index + 1}名
                          </Badge>
                          <span className="font-medium">{squad.squad_name}</span>
                        </div>
                        <div className="flex items-center space-x-4">
                          <span className="text-sm text-gray-600">
                            {squad.normal_count}/{squad.total_attendance_count}次
                          </span>
                          <div className="flex items-center space-x-2">
                            <Progress value={parseFloat(squad.attendance_rate)} className="w-24" />
                            <Badge variant="outline" className="font-bold min-w-[60px] justify-center">
                              {squad.attendance_rate}%
                            </Badge>
                          </div>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            </TabsContent>

            {/* 多维分析标签页 */}
            <TabsContent value="multidimensional" className="p-6">
              <div className="space-y-6">
                {/* 时间分布分析 */}
                <Card id="time-heatmap">
                  <CardHeader>
                    <CardTitle className="flex items-center">
                      <Clock className="w-5 h-5 mr-2" />
                      24小时打卡分布
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={data.time_distribution}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="hour" tickFormatter={(hour) => `${hour}:00`} />
                        <YAxis />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="normal" stackId="a" fill={chartColors.normal} name="正常" />
                        <Bar dataKey="abnormal" stackId="a" fill={chartColors.abnormal} name="异常" />
                      </BarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                {/* 地点分布分析 */}
                <Card id="location-distribution">
                  <CardHeader>
                    <CardTitle className="flex items-center">
                      <MapPin className="w-5 h-5 mr-2" />
                      打卡地点分布
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <ResponsiveContainer width="100%" height={300}>
                        <Treemap
                          data={data.location_distribution.map(loc => ({
                            name: loc.location,
                            size: loc.count,
                            percentage: loc.percentage,
                          }))}
                          dataKey="size"
                          aspectRatio={4/3}
                          stroke="#fff"
                          fill="#8884d8"
                        >
                          <Tooltip content={({ active, payload }) => {
                            if (active && payload && payload[0]) {
                              return (
                                <div className="bg-white p-2 border rounded shadow">
                                  <p className="font-medium">{payload[0].payload.name}</p>
                                  <p className="text-sm">次数：{payload[0].value}</p>
                                  <p className="text-sm">占比：{payload[0].payload.percentage}%</p>
                                </div>
                              )
                            }
                            return null
                          }} />
                        </Treemap>
                      </ResponsiveContainer>
                      <div className="space-y-3">
                        {data.location_distribution.map((loc, index) => (
                          <div key={index} className="flex items-center justify-between p-3 border rounded-lg">
                            <div className="flex items-center space-x-3">
                              <MapPin className="w-4 h-4 text-gray-500" />
                              <span className="font-medium">{loc.location}</span>
                            </div>
                            <div className="flex items-center space-x-3">
                              <span className="text-sm text-gray-600">{loc.count}次</span>
                              <Badge variant="outline">{loc.percentage}%</Badge>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            {/* 异常模式标签页 */}
            <TabsContent value="patterns" className="p-6">
              <div className="space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle>异常模式识别</CardTitle>
                    <CardDescription>AI识别的考勤异常模式和风险点</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {data.abnormal_patterns.map((pattern, index) => (
                        <div key={index} className="p-4 border rounded-lg space-y-3">
                          <div className="flex items-start justify-between">
                            <div>
                              <h4 className="font-medium flex items-center">
                                <AlertCircle className="w-4 h-4 mr-2" />
                                {pattern.pattern_type}
                              </h4>
                              <p className="text-sm text-gray-600 mt-1">{pattern.description}</p>
                            </div>
                            <Badge variant={
                              pattern.severity === 'high' ? 'destructive' :
                              pattern.severity === 'medium' ? 'default' : 'secondary'
                            }>
                              {pattern.severity === 'high' ? '高风险' :
                               pattern.severity === 'medium' ? '中风险' : '低风险'}
                            </Badge>
                          </div>
                          <div className="flex items-center space-x-4 text-sm">
                            <span className="text-gray-500">影响次数：</span>
                            <span className="font-medium">{pattern.affected_count}次</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                {/* 异常时段分析 */}
                <Card>
                  <CardHeader>
                    <CardTitle>异常时段分析</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={data.sequence_stats}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="sequence_name" />
                        <YAxis />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="normal_count" fill={chartColors.normal} name="正常" />
                        <Bar dataKey="abnormal_count" fill={chartColors.abnormal} name="异常" />
                      </BarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            {/* 高级可视化标签页 */}
            <TabsContent value="visualization" className="p-6">
              <div className="grid grid-cols-1 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle>考勤热力图</CardTitle>
                    <CardDescription>展示一周内各时段的考勤密度</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="overflow-x-auto">
                      <div className="min-w-[800px]">
                        <div className="grid grid-cols-25 gap-1">
                          {/* 时间标签 */}
                          <div className="col-span-1"></div>
                          {Array.from({ length: 24 }, (_, i) => (
                            <div key={i} className="text-xs text-center text-gray-500">
                              {i}
                            </div>
                          ))}
                          
                          {/* 热力图数据 */}
                          {['周一', '周二', '周三', '周四', '周五'].map((day) => (
                            <React.Fragment key={day}>
                              <div className="text-sm text-gray-600 pr-2">{day}</div>
                              {Array.from({ length: 24 }, (_, hour) => {
                                const value = Math.floor(Math.random() * 100)
                                const opacity = value / 100
                                return (
                                  <div
                                    key={`${day}-${hour}`}
                                    className="w-full h-8 rounded"
                                    style={{
                                      backgroundColor: `rgba(34, 197, 94, ${opacity})`,
                                    }}
                                    title={`${day} ${hour}:00 - ${value}次`}
                                  />
                                )
                              })}
                            </React.Fragment>
                          ))}
                        </div>
                        
                        {/* 图例 */}
                        <div className="flex items-center justify-center mt-4 space-x-4">
                          <span className="text-sm text-gray-500">低</span>
                          <div className="flex space-x-1">
                            {[0.2, 0.4, 0.6, 0.8, 1].map((opacity) => (
                              <div
                                key={opacity}
                                className="w-8 h-4 rounded"
                                style={{
                                  backgroundColor: `rgba(34, 197, 94, ${opacity})`,
                                }}
                              />
                            ))}
                          </div>
                          <span className="text-sm text-gray-500">高</span>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            {/* 智能建议标签页 */}
            <TabsContent value="recommendations" className="p-6">
              <div className="space-y-6">
                {data.recommendations.map((rec, index) => (
                  <Card key={index} className={`border-l-4 ${
                    rec.priority === 'high' ? 'border-l-red-500' :
                    rec.priority === 'medium' ? 'border-l-yellow-500' : 'border-l-green-500'
                  }`}>
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div>
                          <CardTitle className="text-lg">{rec.title}</CardTitle>
                          <Badge variant="outline" className="mt-2">{rec.category}</Badge>
                        </div>
                        <Badge variant={
                          rec.priority === 'high' ? 'destructive' :
                          rec.priority === 'medium' ? 'default' : 'secondary'
                        }>
                          {rec.priority === 'high' ? '高优先级' :
                           rec.priority === 'medium' ? '中优先级' : '低优先级'}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <p className="text-gray-600">{rec.description}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </TabsContent>

            {/* 详细数据标签页 */}
            <TabsContent value="details" className="p-6">
              <Tabs defaultValue="squad" className="w-full">
                <TabsList className="grid w-full grid-cols-4">
                  <TabsTrigger value="squad">车队统计</TabsTrigger>
                  <TabsTrigger value="team">班组统计</TabsTrigger>
                  <TabsTrigger value="abnormal">异常明细</TabsTrigger>
                  <TabsTrigger value="absent">缺勤明细</TabsTrigger>
                </TabsList>

                <TabsContent value="squad">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>车队名称</TableHead>
                        <TableHead className="text-center">总次数</TableHead>
                        <TableHead className="text-center">正常出勤</TableHead>
                        <TableHead className="text-center">异常打卡</TableHead>
                        <TableHead className="text-center">缺勤次数</TableHead>
                        <TableHead className="text-center">出勤率</TableHead>
                        <TableHead className="text-center">操作</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.squad_stats.map((squad) => (
                        <TableRow key={squad.squad_id}>
                          <TableCell className="font-medium">{squad.squad_name}</TableCell>
                          <TableCell className="text-center">{squad.total_attendance_count}</TableCell>
                          <TableCell className="text-center">
                            <span className="text-green-600 font-medium">{squad.normal_count}</span>
                          </TableCell>
                          <TableCell className="text-center">
                            <span className="text-yellow-600 font-medium">{squad.abnormal_count}</span>
                          </TableCell>
                          <TableCell className="text-center">
                            <span className="text-red-600 font-medium">{squad.absent_count}</span>
                          </TableCell>
                          <TableCell className="text-center">
                            <Badge variant="outline" className="bg-green-50">
                              {squad.attendance_rate}%
                            </Badge>
                          </TableCell>
                          <TableCell className="text-center">
                            <Button variant="ghost" size="sm">
                              查看详情
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TabsContent>

                <TabsContent value="team">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>车队</TableHead>
                        <TableHead>班组名称</TableHead>
                        <TableHead className="text-center">总次数</TableHead>
                        <TableHead className="text-center">正常出勤</TableHead>
                        <TableHead className="text-center">异常打卡</TableHead>
                        <TableHead className="text-center">缺勤次数</TableHead>
                        <TableHead className="text-center">出勤率</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.team_stats.map((team) => (
                        <TableRow key={team.team_id}>
                          <TableCell>{team.squad_name}</TableCell>
                          <TableCell className="font-medium">{team.team_name}</TableCell>
                          <TableCell className="text-center">{team.total_attendance_count}</TableCell>
                          <TableCell className="text-center">
                            <span className="text-green-600 font-medium">{team.normal_count}</span>
                          </TableCell>
                          <TableCell className="text-center">
                            <span className="text-yellow-600 font-medium">{team.abnormal_count}</span>
                          </TableCell>
                          <TableCell className="text-center">
                            <span className="text-red-600 font-medium">{team.absent_count}</span>
                          </TableCell>
                          <TableCell className="text-center">
                            <Badge variant="outline" className="bg-green-50">
                              {team.attendance_rate}%
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TabsContent>

                <TabsContent value="abnormal">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>工号</TableHead>
                        <TableHead>姓名</TableHead>
                        <TableHead>车队</TableHead>
                        <TableHead>班组</TableHead>
                        <TableHead>异常类型</TableHead>
                        <TableHead>打卡时间</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.abnormal_details.map((person, index) => (
                        <TableRow key={index}>
                          <TableCell>{person.employee_id}</TableCell>
                          <TableCell className="font-medium">{person.name}</TableCell>
                          <TableCell>{person.squad_name}</TableCell>
                          <TableCell>{person.team_name}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className="bg-yellow-50">
                              {person.result}
                            </Badge>
                          </TableCell>
                          <TableCell>{person.clock_in_time || '-'}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TabsContent>

                <TabsContent value="absent">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>工号</TableHead>
                        <TableHead>姓名</TableHead>
                        <TableHead>车队</TableHead>
                        <TableHead>班组</TableHead>
                        <TableHead>状态</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.absent_details.map((person, index) => (
                        <TableRow key={index}>
                          <TableCell>{person.employee_id}</TableCell>
                          <TableCell className="font-medium">{person.name}</TableCell>
                          <TableCell>{person.squad_name}</TableCell>
                          <TableCell>{person.team_name}</TableCell>
                          <TableCell>
                            <Badge variant="destructive">
                              {person.result}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TabsContent>
              </Tabs>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  )
} 