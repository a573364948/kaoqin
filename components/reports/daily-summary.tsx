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
import jsPDF from 'jspdf'
import html2canvas from 'html2canvas'
import {
  Calendar,
  Download,
  RefreshCw,
  AlertCircle,
  Users,
  CheckCircle,
  XCircle,
  Clock,
  TrendingUp,
  TrendingDown,
  Printer,
  FileText,
  ArrowLeft,
} from "lucide-react"

interface DailySummaryData {
  date: string
  summary: {
    total_attendance_count: number  // 当日考勤总次数
    normal_count: number
    abnormal_count: number
    absent_count: number
    attendance_rate: string
    abnormal_rate: string
    absent_rate: string
  }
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
  }>
  absent_details: Array<{
    employee_id: string
    name: string
    squad_name: string
    team_name: string
    result: string
  }>
}

export function DailySummaryReport() {
  const router = useRouter()
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0])
  const [loading, setLoading] = useState(false)
  const [data, setData] = useState<DailySummaryData | null>(null)
  const [activeTab, setActiveTab] = useState("summary")

  // 获取报表数据
  const fetchReportData = async () => {
    setLoading(true)
    try {
      const response = await fetch(`/api/reports/daily-summary?date=${selectedDate}`)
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

  const handleExport = async () => {
    try {
      const response = await fetch(`/api/reports/daily-summary/export?date=${selectedDate}`)
      if (!response.ok) {
        throw new Error('Failed to export report')
      }
      
      // 获取文件数据
      const blob = await response.blob()
      
      // 创建下载链接
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `日考勤汇总报表_${selectedDate}.xlsx`
      document.body.appendChild(a)
      a.click()
      
      // 清理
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

  const handleExportPDF = async () => {
    try {
      // 显示加载提示
      const loadingElement = document.createElement('div')
      loadingElement.innerHTML = '<div style="position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); background: white; padding: 20px; border-radius: 8px; box-shadow: 0 4px 6px rgba(0,0,0,0.1); z-index: 9999;">正在生成PDF，请稍候...</div>'
      document.body.appendChild(loadingElement)
      
      const pdf = new jsPDF('p', 'mm', 'a4')
      const pageWidth = pdf.internal.pageSize.getWidth()
      const pageHeight = pdf.internal.pageSize.getHeight()
      const margin = 15
      const contentWidth = pageWidth - 2 * margin
      const maxContentHeight = pageHeight - 2 * margin - 10 // 留出页码空间
      let currentY = margin
      let pageNumber = 1
      
      // 添加自定义字体以支持中文
      pdf.setFont('helvetica')
      
      // 创建一个临时容器来组织要导出的内容
      const tempContainer = document.createElement('div')
      tempContainer.style.position = 'absolute'
      tempContainer.style.left = '-9999px'
      tempContainer.style.width = '794px' // A4宽度
      tempContainer.style.background = 'white'
      tempContainer.style.padding = '20px'
      document.body.appendChild(tempContainer)
      
      // 辅助函数：添加内容到PDF，自动处理分页
      const addContentToPDF = async (element: HTMLElement) => {
        const canvas = await html2canvas(element, {
          scale: 2,
          useCORS: true,
          logging: false,
          backgroundColor: '#ffffff'
        } as any)
        
        const imgWidth = contentWidth
        const imgHeight = (canvas.height * imgWidth) / canvas.width
        
        // 检查是否需要新页面
        if (currentY + imgHeight > maxContentHeight && currentY > margin) {
          // 添加页码
          pdf.setFontSize(10)
          pdf.setTextColor(128)
          pdf.text(`第 ${pageNumber} 页`, pageWidth / 2, pageHeight - 10, { align: 'center' })
          pdf.setTextColor(0)
          
          pdf.addPage()
          pageNumber++
          currentY = margin
        }
        
        // 如果单个元素高度超过页面高度，需要特殊处理
        if (imgHeight > maxContentHeight) {
          // 对于超长内容，我们仍然需要分割，但会尽量在合适的位置分割
          const imgData = canvas.toDataURL('image/png')
          let remainingHeight = imgHeight
          let sourceY = 0
          
          while (remainingHeight > 0) {
            const chunkHeight = Math.min(remainingHeight, maxContentHeight - currentY)
            const sourceHeight = (chunkHeight * canvas.height) / imgHeight
            
            // 创建一个临时canvas来裁剪图片
            const tempCanvas = document.createElement('canvas')
            tempCanvas.width = canvas.width
            tempCanvas.height = sourceHeight
            const tempCtx = tempCanvas.getContext('2d')!
            tempCtx.drawImage(canvas, 0, -sourceY, canvas.width, canvas.height)
            
            pdf.addImage(tempCanvas.toDataURL('image/png'), 'PNG', margin, currentY, imgWidth, chunkHeight)
            
            remainingHeight -= chunkHeight
            sourceY += sourceHeight
            currentY += chunkHeight
            
            if (remainingHeight > 0) {
              pdf.setFontSize(10)
              pdf.setTextColor(128)
              pdf.text(`第 ${pageNumber} 页`, pageWidth / 2, pageHeight - 10, { align: 'center' })
              pdf.setTextColor(0)
              
              pdf.addPage()
              pageNumber++
              currentY = margin
            }
          }
        } else {
          // 正常添加图片
          const imgData = canvas.toDataURL('image/png')
          pdf.addImage(imgData, 'PNG', margin, currentY, imgWidth, imgHeight)
          currentY += imgHeight
        }
        
        // 添加间距
        currentY += 10
      }
      
      // 1. 添加标题
      const titleElement = document.createElement('div')
      titleElement.innerHTML = `
        <div style="text-align: center; margin-bottom: 25px;">
          <h1 style="font-size: 28px; font-weight: bold; margin-bottom: 12px;">日考勤汇总报表</h1>
          <p style="font-size: 16px; color: #666;">报表日期：${selectedDate}</p>
          <p style="font-size: 16px; color: #666;">生成时间：${new Date().toLocaleString('zh-CN')}</p>
        </div>
        <hr style="margin: 25px 0; border: 1px solid #e5e5e5;">
      `
      tempContainer.appendChild(titleElement)
      await addContentToPDF(titleElement)
      tempContainer.removeChild(titleElement)
      
      // 2. 添加汇总统计卡片
      const summaryCards = document.createElement('div')
      summaryCards.innerHTML = `
        <h2 style="font-size: 20px; font-weight: bold; margin-bottom: 18px;">一、汇总统计</h2>
        <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 18px; margin-bottom: 35px;">
          <div style="border: 1px solid #e5e5e5; border-radius: 8px; padding: 18px;">
            <div style="color: #666; font-size: 16px;">考勤总次数</div>
            <div style="font-size: 28px; font-weight: bold; color: #1e40af;">${data?.summary.total_attendance_count || 0}次</div>
          </div>
          <div style="border: 1px solid #e5e5e5; border-radius: 8px; padding: 18px;">
            <div style="color: #666; font-size: 16px;">正常打卡</div>
            <div style="font-size: 28px; font-weight: bold; color: #16a34a;">${data?.summary.normal_count || 0}次</div>
            <div style="font-size: 14px; color: #666;">出勤率：${data?.summary.attendance_rate || 0}%</div>
          </div>
          <div style="border: 1px solid #e5e5e5; border-radius: 8px; padding: 18px;">
            <div style="color: #666; font-size: 16px;">异常打卡</div>
            <div style="font-size: 28px; font-weight: bold; color: #ca8a04;">${data?.summary.abnormal_count || 0}次</div>
            <div style="font-size: 14px; color: #666;">异常率：${data?.summary.abnormal_rate || 0}%</div>
          </div>
          <div style="border: 1px solid #e5e5e5; border-radius: 8px; padding: 18px;">
            <div style="color: #666; font-size: 16px;">缺勤次数</div>
            <div style="font-size: 28px; font-weight: bold; color: #dc2626;">${data?.summary.absent_count || 0}次</div>
            <div style="font-size: 14px; color: #666;">缺勤率：${data?.summary.absent_rate || 0}%</div>
          </div>
        </div>
      `
      tempContainer.appendChild(summaryCards)
      await addContentToPDF(summaryCards)
      tempContainer.removeChild(summaryCards)
      
      // 3. 添加车队出勤率排名
      if (data?.squad_stats && data.squad_stats.length > 0) {
        const squadRanking = document.createElement('div')
        const sortedSquads = [...data.squad_stats].sort((a, b) => parseFloat(b.attendance_rate) - parseFloat(a.attendance_rate))
        squadRanking.innerHTML = `
          <h2 style="font-size: 20px; font-weight: bold; margin-bottom: 18px;">二、车队出勤率排名</h2>
          <div style="margin-bottom: 35px;">
            ${sortedSquads.slice(0, 5).map((squad, index) => `
              <div style="display: flex; justify-content: space-between; align-items: center; padding: 12px; margin-bottom: 10px; border: 1px solid #e5e5e5; border-radius: 6px; background-color: ${index === 0 ? '#f0f9ff' : '#f9fafb'};">
                <div style="display: flex; align-items: center;">
                  <span style="display: inline-block; width: 32px; height: 32px; line-height: 32px; text-align: center; background-color: ${index === 0 ? '#3b82f6' : '#6b7280'}; color: white; border-radius: 50%; margin-right: 12px; font-weight: bold; font-size: 16px;">
                    ${index + 1}
                  </span>
                  <span style="font-weight: 500; font-size: 18px;">${squad.squad_name}</span>
                </div>
                <div style="text-align: right;">
                  <div style="font-size: 22px; font-weight: bold; color: ${index === 0 ? '#3b82f6' : '#374151'};">${squad.attendance_rate}%</div>
                  <div style="font-size: 14px; color: #666;">${squad.normal_count}/${squad.total_attendance_count}次</div>
                </div>
              </div>
            `).join('')}
          </div>
        `
        tempContainer.appendChild(squadRanking)
        await addContentToPDF(squadRanking)
        tempContainer.removeChild(squadRanking)
      }
      
      // 4. 添加车队统计表格
      if (data?.squad_stats && data.squad_stats.length > 0) {
        const squadTable = document.createElement('div')
        squadTable.innerHTML = `
          <h2 style="font-size: 20px; font-weight: bold; margin-bottom: 18px;">三、车队统计</h2>
          <table style="width: 100%; border-collapse: collapse; margin-bottom: 35px;">
            <thead>
              <tr style="background-color: #3b82f6; color: white;">
                <th style="border: 1px solid #ddd; padding: 10px; text-align: left; font-size: 16px;">车队名称</th>
                <th style="border: 1px solid #ddd; padding: 10px; text-align: center; font-size: 16px;">总次数</th>
                <th style="border: 1px solid #ddd; padding: 10px; text-align: center; font-size: 16px;">正常</th>
                <th style="border: 1px solid #ddd; padding: 10px; text-align: center; font-size: 16px;">异常</th>
                <th style="border: 1px solid #ddd; padding: 10px; text-align: center; font-size: 16px;">缺勤</th>
                <th style="border: 1px solid #ddd; padding: 10px; text-align: center; font-size: 16px;">出勤率</th>
                <th style="border: 1px solid #ddd; padding: 10px; text-align: center; font-size: 16px;">异常率</th>
                <th style="border: 1px solid #ddd; padding: 10px; text-align: center; font-size: 16px;">缺勤率</th>
              </tr>
            </thead>
            <tbody>
              ${data.squad_stats.map((squad, index) => `
                <tr style="background-color: ${index % 2 === 0 ? '#f9fafb' : 'white'};">
                  <td style="border: 1px solid #ddd; padding: 10px; font-size: 16px;">${squad.squad_name}</td>
                  <td style="border: 1px solid #ddd; padding: 10px; text-align: center; font-size: 16px;">${squad.total_attendance_count}</td>
                  <td style="border: 1px solid #ddd; padding: 10px; text-align: center; color: #16a34a; font-size: 16px;">${squad.normal_count}</td>
                  <td style="border: 1px solid #ddd; padding: 10px; text-align: center; color: #ca8a04; font-size: 16px;">${squad.abnormal_count}</td>
                  <td style="border: 1px solid #ddd; padding: 10px; text-align: center; color: #dc2626; font-size: 16px;">${squad.absent_count}</td>
                  <td style="border: 1px solid #ddd; padding: 10px; text-align: center; font-weight: bold; color: #16a34a; font-size: 16px;">${squad.attendance_rate}%</td>
                  <td style="border: 1px solid #ddd; padding: 10px; text-align: center; font-weight: bold; color: #ca8a04; font-size: 16px;">${squad.abnormal_rate}%</td>
                  <td style="border: 1px solid #ddd; padding: 10px; text-align: center; font-weight: bold; color: #dc2626; font-size: 16px;">${squad.absent_rate}%</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        `
        tempContainer.appendChild(squadTable)
        await addContentToPDF(squadTable)
        tempContainer.removeChild(squadTable)
      }
      
      // 5. 添加班组排名分析
      if (data?.team_stats && data.team_stats.length > 0) {
        // 计算综合得分：出勤率 * 人数权重
        const teamScores = data.team_stats.map(team => ({
          ...team,
          score: parseFloat(team.attendance_rate) * Math.log(team.total_attendance_count + 1)
        }))
        const sortedTeams = teamScores.sort((a, b) => b.score - a.score)
        
        // 表现优秀班组
        const topTeams = document.createElement('div')
        topTeams.innerHTML = `
          <h2 style="font-size: 20px; font-weight: bold; margin-bottom: 18px;">四、班组表现分析</h2>
          <h3 style="font-size: 18px; font-weight: bold; margin-bottom: 12px; color: #16a34a;">表现优秀班组（前5名）</h3>
          <table style="width: 100%; border-collapse: collapse; margin-bottom: 25px;">
            <thead>
              <tr style="background-color: #dcfce7; color: #000;">
                <th style="border: 1px solid #ddd; padding: 10px; text-align: center; font-size: 16px;">排名</th>
                <th style="border: 1px solid #ddd; padding: 10px; text-align: left; font-size: 16px;">车队</th>
                <th style="border: 1px solid #ddd; padding: 10px; text-align: left; font-size: 16px;">班组</th>
                <th style="border: 1px solid #ddd; padding: 10px; text-align: center; font-size: 16px;">考勤次数</th>
                <th style="border: 1px solid #ddd; padding: 10px; text-align: center; font-size: 16px;">出勤率</th>
                <th style="border: 1px solid #ddd; padding: 10px; text-align: center; font-size: 16px;">正常/异常/缺勤</th>
              </tr>
            </thead>
            <tbody>
              ${sortedTeams.slice(0, 5).map((team, index) => `
                <tr style="background-color: ${index % 2 === 0 ? '#f0fdf4' : 'white'};">
                  <td style="border: 1px solid #ddd; padding: 10px; text-align: center; font-weight: bold; color: #16a34a; font-size: 16px;">${index + 1}</td>
                  <td style="border: 1px solid #ddd; padding: 10px; font-size: 16px;">${team.squad_name}</td>
                  <td style="border: 1px solid #ddd; padding: 10px; font-weight: 500; font-size: 16px;">${team.team_name}</td>
                  <td style="border: 1px solid #ddd; padding: 10px; text-align: center; font-size: 16px;">${team.total_attendance_count}</td>
                  <td style="border: 1px solid #ddd; padding: 10px; text-align: center; font-weight: bold; color: #16a34a; font-size: 16px;">${team.attendance_rate}%</td>
                  <td style="border: 1px solid #ddd; padding: 10px; text-align: center; font-size: 16px;">
                    <span style="color: #16a34a;">${team.normal_count}</span>/
                    <span style="color: #ca8a04;">${team.abnormal_count}</span>/
                    <span style="color: #dc2626;">${team.absent_count}</span>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        `
        tempContainer.appendChild(topTeams)
        await addContentToPDF(topTeams)
        tempContainer.removeChild(topTeams)
        
        // 需要关注班组
        const bottomTeams = document.createElement('div')
        bottomTeams.innerHTML = `
          <h3 style="font-size: 18px; font-weight: bold; margin-bottom: 12px; color: #dc2626;">需要关注班组（后5名）</h3>
          <table style="width: 100%; border-collapse: collapse; margin-bottom: 35px;">
            <thead>
              <tr style="background-color: #fee2e2; color: #000;">
                <th style="border: 1px solid #ddd; padding: 10px; text-align: center; font-size: 16px;">排名</th>
                <th style="border: 1px solid #ddd; padding: 10px; text-align: left; font-size: 16px;">车队</th>
                <th style="border: 1px solid #ddd; padding: 10px; text-align: left; font-size: 16px;">班组</th>
                <th style="border: 1px solid #ddd; padding: 10px; text-align: center; font-size: 16px;">考勤次数</th>
                <th style="border: 1px solid #ddd; padding: 10px; text-align: center; font-size: 16px;">出勤率</th>
                <th style="border: 1px solid #ddd; padding: 10px; text-align: center; font-size: 16px;">正常/异常/缺勤</th>
              </tr>
            </thead>
            <tbody>
              ${sortedTeams.slice(-5).reverse().map((team, index) => `
                <tr style="background-color: ${index % 2 === 0 ? '#fef2f2' : 'white'};">
                  <td style="border: 1px solid #ddd; padding: 10px; text-align: center; font-weight: bold; color: #dc2626; font-size: 16px;">${sortedTeams.length - 4 + index}</td>
                  <td style="border: 1px solid #ddd; padding: 10px; font-size: 16px;">${team.squad_name}</td>
                  <td style="border: 1px solid #ddd; padding: 10px; font-weight: 500; font-size: 16px;">${team.team_name}</td>
                  <td style="border: 1px solid #ddd; padding: 10px; text-align: center; font-size: 16px;">${team.total_attendance_count}</td>
                  <td style="border: 1px solid #ddd; padding: 10px; text-align: center; font-weight: bold; color: #dc2626; font-size: 16px;">${team.attendance_rate}%</td>
                  <td style="border: 1px solid #ddd; padding: 10px; text-align: center; font-size: 16px;">
                    <span style="color: #16a34a;">${team.normal_count}</span>/
                    <span style="color: #ca8a04;">${team.abnormal_count}</span>/
                    <span style="color: #dc2626;">${team.absent_count}</span>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        `
        tempContainer.appendChild(bottomTeams)
        await addContentToPDF(bottomTeams)
        tempContainer.removeChild(bottomTeams)
      }
      
      // 6. 添加时段分析
      if (data?.sequence_stats && data.sequence_stats.length > 0) {
        const sequenceAnalysis = document.createElement('div')
        sequenceAnalysis.innerHTML = `
          <h2 style="font-size: 20px; font-weight: bold; margin-bottom: 18px;">五、时段分析</h2>
          <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 18px; margin-bottom: 35px;">
            ${data.sequence_stats.map(seq => `
              <div style="border: 1px solid #e5e5e5; border-radius: 8px; padding: 18px;">
                <h3 style="font-size: 18px; font-weight: bold; margin-bottom: 12px; color: #1e40af;">${seq.sequence_name}</h3>
                <div style="margin-bottom: 10px;">
                  <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
                    <span style="color: #666; font-size: 16px;">打卡总数</span>
                    <span style="font-weight: bold; font-size: 16px;">${seq.total_records}</span>
                  </div>
                  <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
                    <span style="color: #666; font-size: 16px;">正常打卡</span>
                    <span style="color: #16a34a; font-weight: bold; font-size: 16px;">${seq.normal_count}</span>
                  </div>
                  <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
                    <span style="color: #666; font-size: 16px;">异常打卡</span>
                    <span style="color: #ca8a04; font-weight: bold; font-size: 16px;">${seq.abnormal_count}</span>
                  </div>
                  <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
                    <span style="color: #666; font-size: 16px;">缺勤次数</span>
                    <span style="color: #dc2626; font-weight: bold; font-size: 16px;">${seq.absent_count}</span>
                  </div>
                </div>
                <div style="border-top: 1px solid #e5e5e5; padding-top: 10px; margin-top: 10px;">
                  <div style="display: flex; justify-content: space-between; align-items: center;">
                    <span style="color: #333; font-size: 16px; font-weight: 500;">正常率</span>
                    <span style="background-color: #dcfce7; color: #16a34a; padding: 4px 10px; border-radius: 4px; font-weight: bold; font-size: 16px;">${seq.normal_rate}%</span>
                  </div>
                </div>
              </div>
            `).join('')}
          </div>
        `
        tempContainer.appendChild(sequenceAnalysis)
        await addContentToPDF(sequenceAnalysis)
        tempContainer.removeChild(sequenceAnalysis)
      }
      
      // 添加最后一页的页码
      pdf.setFontSize(10)
      pdf.setTextColor(128)
      pdf.text(`第 ${pageNumber} 页`, pageWidth / 2, pageHeight - 10, { align: 'center' })
      pdf.setTextColor(0)
      
      // 清理临时元素
      document.body.removeChild(tempContainer)
      document.body.removeChild(loadingElement)
      
      // 保存PDF
      pdf.save(`日考勤汇总报表_${selectedDate}.pdf`)
      
    } catch (error) {
      console.error('Error exporting PDF:', error)
      alert('PDF导出失败，请稍后重试')
      // 清理可能残留的元素
      const tempElements = document.querySelectorAll('div[style*="position: absolute"][style*="left: -9999px"], div[style*="position: fixed"][style*="z-index: 9999"]')
      tempElements.forEach(el => el.remove())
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

  return (
    <div className="space-y-6" id="daily-summary-report">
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
                <CardTitle className="text-2xl">日考勤汇总报表</CardTitle>
                <CardDescription>查看指定日期的考勤汇总情况</CardDescription>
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
              <Button variant="outline" onClick={fetchReportData}>
                <RefreshCw className="w-4 h-4 mr-2" />
                刷新
              </Button>
              <Button variant="outline" onClick={handlePrint}>
                <Printer className="w-4 h-4 mr-2" />
                打印
              </Button>
              <Button onClick={handleExport} variant="outline">
                <Download className="w-4 h-4 mr-2" />
                导出Excel
              </Button>
              <Button onClick={handleExportPDF}>
                <FileText className="w-4 h-4 mr-2" />
                导出PDF
              </Button>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* 汇总统计卡片 */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">当日需考勤</p>
                <p className="text-2xl font-bold">{data.summary.total_attendance_count}</p>
                <p className="text-xs text-gray-500 mt-1">当日考勤总次数</p>
              </div>
              <Users className="h-8 w-8 text-blue-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">正常打卡</p>
                <p className="text-2xl font-bold text-green-600">{data.summary.normal_count}</p>
                <div className="flex items-center mt-1">
                  <Progress value={parseFloat(data.summary.attendance_rate)} className="w-20 h-2 mr-2" />
                  <span className="text-xs text-gray-500">{data.summary.attendance_rate}%</span>
                </div>
              </div>
              <CheckCircle className="h-8 w-8 text-green-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">异常打卡</p>
                <p className="text-2xl font-bold text-yellow-600">{data.summary.abnormal_count}</p>
                <div className="flex items-center mt-1">
                  <Progress value={parseFloat(data.summary.abnormal_rate)} className="w-20 h-2 mr-2" />
                  <span className="text-xs text-gray-500">{data.summary.abnormal_rate}%</span>
                </div>
              </div>
              <AlertCircle className="h-8 w-8 text-yellow-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">缺勤次数</p>
                <p className="text-2xl font-bold text-red-600">{data.summary.absent_count}</p>
                <div className="flex items-center mt-1">
                  <Progress value={parseFloat(data.summary.absent_rate)} className="w-20 h-2 mr-2" />
                  <span className="text-xs text-gray-500">{data.summary.absent_rate}%</span>
                </div>
              </div>
              <XCircle className="h-8 w-8 text-red-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 详细数据标签页 */}
      <Card>
        <CardContent className="p-0">
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="grid w-full grid-cols-5">
              <TabsTrigger value="summary">总体概况</TabsTrigger>
              <TabsTrigger value="squad">车队统计</TabsTrigger>
              <TabsTrigger value="team">班组统计</TabsTrigger>
              <TabsTrigger value="sequence">时段分析</TabsTrigger>
              <TabsTrigger value="exception">异常明细</TabsTrigger>
            </TabsList>

            <TabsContent value="summary" className="p-6">
              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-semibold mb-4">考勤总体情况</h3>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="p-4 border rounded-lg">
                      <p className="text-sm text-gray-600">出勤率</p>
                      <p className="text-2xl font-bold text-green-600">{data.summary.attendance_rate}%</p>
                    </div>
                    <div className="p-4 border rounded-lg">
                      <p className="text-sm text-gray-600">异常率</p>
                      <p className="text-2xl font-bold text-yellow-600">{data.summary.abnormal_rate}%</p>
                    </div>
                    <div className="p-4 border rounded-lg">
                      <p className="text-sm text-gray-600">缺勤率</p>
                      <p className="text-2xl font-bold text-red-600">{data.summary.absent_rate}%</p>
                    </div>
                    <div className="p-4 border rounded-lg">
                      <p className="text-sm text-gray-600">统计日期</p>
                      <p className="text-2xl font-bold">{data.date}</p>
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="text-lg font-semibold mb-4">各车队出勤率排名</h3>
                  <div className="space-y-2">
                    {data.squad_stats
                      .sort((a, b) => parseFloat(b.attendance_rate) - parseFloat(a.attendance_rate))
                      .map((squad, index) => (
                        <div key={squad.squad_id} className="flex items-center justify-between p-3 border rounded-lg">
                          <div className="flex items-center space-x-3">
                            <Badge variant={index === 0 ? "default" : "secondary"}>
                              第{index + 1}名
                            </Badge>
                            <span className="font-medium">{squad.squad_name}</span>
                          </div>
                          <div className="flex items-center space-x-4">
                            <span className="text-sm text-gray-600">
                              {squad.normal_count}/{squad.total_attendance_count}次
                            </span>
                            <Badge variant="outline" className="font-bold">
                              {squad.attendance_rate}%
                            </Badge>
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="squad" className="p-6">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>车队名称</TableHead>
                    <TableHead className="text-center">总次数</TableHead>
                    <TableHead className="text-center">正常打卡</TableHead>
                    <TableHead className="text-center">异常打卡</TableHead>
                    <TableHead className="text-center">缺勤次数</TableHead>
                    <TableHead className="text-center">出勤率</TableHead>
                    <TableHead className="text-center">异常率</TableHead>
                    <TableHead className="text-center">缺勤率</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.squad_stats.map((squad) => (
                    <TableRow key={squad.squad_id}>
                      <TableCell className="font-medium">{squad.squad_name}</TableCell>
                      <TableCell className="text-center">{squad.total_attendance_count}</TableCell>
                      <TableCell className="text-center">
                        <span className="text-green-600">{squad.normal_count}</span>
                      </TableCell>
                      <TableCell className="text-center">
                        <span className="text-yellow-600">{squad.abnormal_count}</span>
                      </TableCell>
                      <TableCell className="text-center">
                        <span className="text-red-600">{squad.absent_count}</span>
                      </TableCell>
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
            </TabsContent>

            <TabsContent value="team" className="p-6">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>车队</TableHead>
                    <TableHead>班组名称</TableHead>
                    <TableHead className="text-center">总次数</TableHead>
                    <TableHead className="text-center">正常打卡</TableHead>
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
                        <span className="text-green-600">{team.normal_count}</span>
                      </TableCell>
                      <TableCell className="text-center">
                        <span className="text-yellow-600">{team.abnormal_count}</span>
                      </TableCell>
                      <TableCell className="text-center">
                        <span className="text-red-600">{team.absent_count}</span>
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

            <TabsContent value="sequence" className="p-6">
              <div className="space-y-6">
                <h3 className="text-lg font-semibold">考勤时段分析</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {data.sequence_stats.map((seq) => (
                    <Card key={seq.sequence}>
                      <CardHeader>
                        <CardTitle className="text-lg">{seq.sequence_name}</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-3">
                          <div className="flex justify-between items-center">
                            <span className="text-sm text-gray-600">打卡总数</span>
                            <span className="font-semibold">{seq.total_records}</span>
                          </div>
                          <div className="flex justify-between items-center">
                            <span className="text-sm text-gray-600">正常打卡</span>
                            <span className="text-green-600 font-semibold">{seq.normal_count}</span>
                          </div>
                          <div className="flex justify-between items-center">
                            <span className="text-sm text-gray-600">异常打卡</span>
                            <span className="text-yellow-600 font-semibold">{seq.abnormal_count}</span>
                          </div>
                          <div className="pt-3 border-t">
                            <div className="flex justify-between items-center">
                              <span className="text-sm font-medium">正常率</span>
                              <Badge variant="outline" className="bg-green-50">
                                {seq.normal_rate}%
                              </Badge>
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            </TabsContent>

            <TabsContent value="exception" className="p-6">
              <div className="space-y-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-semibold">异常考勤人员明细</h3>
                  <Badge variant="destructive">
                    共 {data.abnormal_details.length + data.absent_details.length} 人
                  </Badge>
                </div>

                <Tabs defaultValue="abnormal" className="w-full">
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="abnormal">
                      异常打卡 ({data.abnormal_details.length})
                    </TabsTrigger>
                    <TabsTrigger value="absent">
                      缺勤人员 ({data.absent_details.length})
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="abnormal">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>工号</TableHead>
                          <TableHead>姓名</TableHead>
                          <TableHead>车队</TableHead>
                          <TableHead>班组</TableHead>
                          <TableHead>异常类型</TableHead>
                          <TableHead>打卡时段</TableHead>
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
                            <TableCell>
                              {person.sequence === 1 ? '出乘' : person.sequence === 2 ? '途中' : '退乘'}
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
                              <Badge variant="destructive">{person.result}</Badge>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TabsContent>
                </Tabs>
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  )
} 