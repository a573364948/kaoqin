"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Users,
  Clock,
  AlertTriangle,
  Settings,
  Bell,
  RefreshCw,
  User,
  ChevronDown,
  MoreHorizontal,
  Eye,
} from "lucide-react"
import { AttendanceChart } from "@/components/attendance-chart"
import { DepartmentComparison } from "@/components/department-comparison"

import { FailureReasonChart } from "@/components/failure-reason-chart"
import { TimePeriodAnalysis } from "@/components/time-period-analysis"

import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { AnimatedStatsCard } from "@/components/animated-stats-card"

interface DashboardData {
  date: string
  stats: {
    totalPersonnel: number
    attendanceRate: number
    failureRate: number
    normalAttendance: number
    abnormalAttendance: number
  }
  failureReasons: Array<{
    result: string
    count: number
  }>
  trend: Array<{
    date: string
    attendanceRate: number
    failureRate: number
  }>
  departmentComparison: Array<{
    id: number
    name: string
    attendanceRate: number
    failureRate: number
    totalEmployees: number
  }>

  timePeriodAnalysis: Array<{
    sequence: number
    name: string
    total: number
    normal: number
    abnormal: number
    attendanceRate: number
  }>
}

export default function Dashboard() {
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)
  const [mounted, setMounted] = useState(false)
  const [trendPeriod, setTrendPeriod] = useState("7")
  const [loading, setLoading] = useState(true)
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null)
  const [previousStats, setPreviousStats] = useState({
    totalPersonnel: 0,
    attendanceRate: 0,
    failureRate: 0,
  })

  const fetchDashboardData = async () => {
    setLoading(true)
    try {
      const response = await fetch(`/api/dashboard?trendDays=${trendPeriod}`)
      if (!response.ok) {
        throw new Error('Failed to fetch dashboard data')
      }
      const data: DashboardData = await response.json()

      // 保存当前数据作为"之前的数据"用于动画对比
      if (dashboardData) {
        setPreviousStats({
          totalPersonnel: dashboardData.stats.totalPersonnel,
          attendanceRate: dashboardData.stats.attendanceRate,
          failureRate: dashboardData.stats.failureRate,
        })
      }

      setDashboardData(data)
      setLastUpdated(new Date())
    } catch (error) {
      console.error('Error fetching dashboard data:', error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    setMounted(true)
    fetchDashboardData()
  }, [])

  useEffect(() => {
    fetchDashboardData()
  }, [trendPeriod])

  const handleRefresh = () => {
    fetchDashboardData()
  }

  if (loading || !dashboardData) {
    return (
      <div className="flex items-center justify-center min-h-96">
        <div className="text-center">
          <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-4" />
          <p className="text-gray-500">加载中...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="w-full">
          {/* Overview Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            {/* Total Personnel Card */}
            <AnimatedStatsCard
              title="总人数"
              value={dashboardData.stats.totalPersonnel}
              previousValue={previousStats.totalPersonnel}
              icon={<Users className="h-4 w-4 text-muted-foreground" />}
            />

            {/* Today's Attendance Rate Card */}
            <AnimatedStatsCard
              title="今日出勤率"
              value={dashboardData.stats.attendanceRate}
              previousValue={previousStats.attendanceRate}
              suffix="%"
              icon={<Clock className="h-4 w-4 text-muted-foreground" />}
            />

            {/* Check-in Failure Rate Card */}
            <AnimatedStatsCard
              title="打卡失败率"
              value={dashboardData.stats.failureRate}
              previousValue={previousStats.failureRate}
              suffix="%"
              icon={<AlertTriangle className="h-4 w-4 text-muted-foreground" />}
            />

            {/* Failure Reason Distribution Card */}
            <Card className="font-chinese">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium tracking-chinese-tight">失败原因占比</CardTitle>
                <MoreHorizontal className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <FailureReasonChart data={dashboardData.failureReasons} />
                <Button variant="link" size="sm" className="mt-2 p-0 h-auto font-chinese">
                  <Eye className="w-3 h-3 mr-1" />
                  查看详细异常列表
                </Button>
              </CardContent>
            </Card>
          </div>

          {/* Charts and Analysis */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
            {/* Attendance Trend Chart */}
            <Card className="font-chinese">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="tracking-chinese-tight">考勤趋势</CardTitle>
                    <CardDescription className="leading-relaxed">出勤率和失败率的日变化</CardDescription>
                  </div>
                  <Select value={trendPeriod} onValueChange={setTrendPeriod}>
                    <SelectTrigger className="w-24 font-chinese">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="font-chinese">
                      <SelectItem value="7">7天</SelectItem>
                      <SelectItem value="14">14天</SelectItem>
                      <SelectItem value="30">30天</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </CardHeader>
              <CardContent>
                <AttendanceChart data={dashboardData.trend} />
              </CardContent>
            </Card>

            {/* Department Comparison */}
            <Card className="font-chinese">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="tracking-chinese-tight">部门考勤对比</CardTitle>
                    <CardDescription className="leading-relaxed">各车队出勤率和异常率对比</CardDescription>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" size="sm" className="font-chinese">
                        排序
                        <ChevronDown className="w-4 h-4 ml-2" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent className="font-chinese">
                      <DropdownMenuItem>按出勤率排序</DropdownMenuItem>
                      <DropdownMenuItem>按异常率排序</DropdownMenuItem>
                      <DropdownMenuItem>按部门名称排序</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </CardHeader>
              <CardContent>
                <DepartmentComparison data={dashboardData.departmentComparison} />
              </CardContent>
            </Card>
          </div>

          {/* Additional Analysis */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
            {/* Time Period Analysis */}
            <Card className="font-chinese">
              <CardHeader>
                <CardTitle className="tracking-chinese-tight">时段分布分析</CardTitle>
                <CardDescription className="leading-relaxed">不同班次的考勤情况对比</CardDescription>
              </CardHeader>
              <CardContent>
                <TimePeriodAnalysis data={dashboardData.timePeriodAnalysis} />
              </CardContent>
            </Card>


          </div>
    </div>
  )
}
