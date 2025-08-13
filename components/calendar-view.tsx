"use client"

import { useState, useMemo } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { ChevronLeft, ChevronRight, Calendar, Users } from "lucide-react"
import { cn } from "@/lib/utils"

// 模拟考勤数据
const attendanceData = [
  {
    id: 1,
    date: "2024-12-16",
    employee: "张建国",
    department: "京秦车队",
    team: "京秦18组",
    result: "正常",
    status: "normal",
    trainNumber: "C125",
    sequence: 1,
    checkTime: "07:30",
  },
  {
    id: 2,
    date: "2024-12-16",
    employee: "李明华",
    department: "京秦车队",
    team: "京秦19组",
    result: "异常时段打卡",
    status: "abnormal",
    trainNumber: "G5678",
    sequence: 2,
    checkTime: "14:30",
  },
  {
    id: 3,
    date: "2024-12-15",
    employee: "王小红",
    department: "京津车队",
    team: "京津12组",
    result: "缺勤",
    status: "absent",
    trainNumber: "D1234",
    sequence: 1,
    checkTime: "-",
  },
  {
    id: 4,
    date: "2024-12-15",
    employee: "张建国",
    department: "京秦车队",
    team: "京秦18组",
    result: "正常",
    status: "normal",
    trainNumber: "C125",
    sequence: 1,
    checkTime: "07:25",
  },
  {
    id: 5,
    date: "2024-12-14",
    employee: "赵大明",
    department: "京沪车队",
    team: "京沪05组",
    result: "正常",
    status: "normal",
    trainNumber: "G123",
    sequence: 3,
    checkTime: "19:45",
  },
]

interface CalendarViewProps {
  data?: any[]
}

export function CalendarView({ data = attendanceData }: CalendarViewProps) {
  const [currentDate, setCurrentDate] = useState(new Date())
  const [viewMode, setViewMode] = useState<"month" | "week" | "day">("month")
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [showDetailDialog, setShowDetailDialog] = useState(false)

  // 获取当前视图的日期范围
  const getDateRange = () => {
    const year = currentDate.getFullYear()
    const month = currentDate.getMonth()
    const date = currentDate.getDate()

    switch (viewMode) {
      case "month":
        const firstDay = new Date(year, month, 1)
        const lastDay = new Date(year, month + 1, 0)
        return { start: firstDay, end: lastDay }
      case "week":
        const startOfWeek = new Date(currentDate)
        startOfWeek.setDate(date - currentDate.getDay())
        const endOfWeek = new Date(startOfWeek)
        endOfWeek.setDate(startOfWeek.getDate() + 6)
        return { start: startOfWeek, end: endOfWeek }
      case "day":
        const dayStart = new Date(year, month, date)
        const dayEnd = new Date(year, month, date)
        return { start: dayStart, end: dayEnd }
      default:
        return { start: new Date(), end: new Date() }
    }
  }

  // 按日期分组考勤数据
  const groupedData = useMemo(() => {
    const grouped: { [key: string]: any[] } = {}
    data.forEach((item) => {
      if (!grouped[item.date]) {
        grouped[item.date] = []
      }
      grouped[item.date].push(item)
    })
    return grouped
  }, [data])

  // 获取日期的考勤统计
  const getDateStats = (dateStr: string) => {
    const dayData = groupedData[dateStr] || []
    const normal = dayData.filter((item) => item.status === "normal").length
    const abnormal = dayData.filter((item) => item.status === "abnormal").length
    const absent = dayData.filter((item) => item.status === "absent").length
    const total = dayData.length

    return { normal, abnormal, absent, total, data: dayData }
  }

  // 导航函数
  const navigateDate = (direction: "prev" | "next") => {
    const newDate = new Date(currentDate)
    switch (viewMode) {
      case "month":
        newDate.setMonth(newDate.getMonth() + (direction === "next" ? 1 : -1))
        break
      case "week":
        newDate.setDate(newDate.getDate() + (direction === "next" ? 7 : -7))
        break
      case "day":
        newDate.setDate(newDate.getDate() + (direction === "next" ? 1 : -1))
        break
    }
    setCurrentDate(newDate)
  }

  // 跳转到今天
  const goToToday = () => {
    setCurrentDate(new Date())
  }

  // 格式化日期显示
  const formatDateHeader = () => {
    const year = currentDate.getFullYear()
    const month = currentDate.getMonth() + 1
    const date = currentDate.getDate()

    switch (viewMode) {
      case "month":
        return `${year}年${month}月`
      case "week":
        const { start, end } = getDateRange()
        return `${start.getFullYear()}年${start.getMonth() + 1}月${start.getDate()}日 - ${end.getFullYear()}年${
          end.getMonth() + 1
        }月${end.getDate()}日`
      case "day":
        return `${year}年${month}月${date}日`
      default:
        return ""
    }
  }

  // 处理日期点击
  const handleDateClick = (dateStr: string) => {
    setSelectedDate(dateStr)
    setShowDetailDialog(true)
  }

  // 获取日期单元格的样式类
  const getDateCellClass = (dateStr: string, isCurrentMonth = true) => {
    const stats = getDateStats(dateStr)
    const today = new Date().toISOString().split("T")[0]
    const isToday = dateStr === today

    let bgColor = ""
    if (stats.total > 0) {
      if (stats.absent > 0) {
        bgColor = "bg-red-100 border-red-200"
      } else if (stats.abnormal > 0) {
        bgColor = "bg-yellow-100 border-yellow-200"
      } else {
        bgColor = "bg-green-100 border-green-200"
      }
    }

    return cn(
      "min-h-[80px] p-2 border border-gray-200 cursor-pointer hover:bg-gray-50 transition-colors",
      bgColor,
      isToday && "ring-2 ring-blue-500",
      !isCurrentMonth && "text-gray-400 bg-gray-50",
    )
  }

  // 渲染月历视图
  const renderMonthView = () => {
    const year = currentDate.getFullYear()
    const month = currentDate.getMonth()
    const firstDay = new Date(year, month, 1)
    const lastDay = new Date(year, month + 1, 0)
    const startDate = new Date(firstDay)
    startDate.setDate(startDate.getDate() - firstDay.getDay())

    const weeks = []
    const currentWeekDate = new Date(startDate)

    for (let week = 0; week < 6; week++) {
      const days = []
      for (let day = 0; day < 7; day++) {
        const dateStr = currentWeekDate.toISOString().split("T")[0]
        const isCurrentMonth = currentWeekDate.getMonth() === month
        const stats = getDateStats(dateStr)

        days.push(
          <div
            key={dateStr}
            className={getDateCellClass(dateStr, isCurrentMonth)}
            onClick={() => handleDateClick(dateStr)}
          >
            <div className="flex justify-between items-start mb-1">
              <span className="text-sm font-medium">{currentWeekDate.getDate()}</span>
              {stats.total > 0 && (
                <Badge variant="secondary" className="text-xs">
                  {stats.total}
                </Badge>
              )}
            </div>
            {stats.total > 0 && (
              <div className="space-y-1">
                {stats.normal > 0 && (
                  <div className="flex items-center text-xs text-green-700">
                    <div className="w-2 h-2 bg-green-500 rounded-full mr-1"></div>
                    正常 {stats.normal}
                  </div>
                )}
                {stats.abnormal > 0 && (
                  <div className="flex items-center text-xs text-yellow-700">
                    <div className="w-2 h-2 bg-yellow-500 rounded-full mr-1"></div>
                    异常 {stats.abnormal}
                  </div>
                )}
                {stats.absent > 0 && (
                  <div className="flex items-center text-xs text-red-700">
                    <div className="w-2 h-2 bg-red-500 rounded-full mr-1"></div>
                    缺勤 {stats.absent}
                  </div>
                )}
              </div>
            )}
          </div>,
        )
        currentWeekDate.setDate(currentWeekDate.getDate() + 1)
      }
      weeks.push(
        <div key={week} className="grid grid-cols-7 gap-0">
          {days}
        </div>,
      )
    }

    return (
      <div className="space-y-0">
        {/* 星期标题 */}
        <div className="grid grid-cols-7 gap-0 mb-2">
          {["日", "一", "二", "三", "四", "五", "六"].map((day) => (
            <div key={day} className="p-2 text-center text-sm font-medium text-gray-600 bg-gray-100">
              {day}
            </div>
          ))}
        </div>
        {weeks}
      </div>
    )
  }

  // 渲染周历视图
  const renderWeekView = () => {
    const { start } = getDateRange()
    const weekDays = []
    const currentDay = new Date(start)

    for (let i = 0; i < 7; i++) {
      const dateStr = currentDay.toISOString().split("T")[0]
      const stats = getDateStats(dateStr)
      const dayName = ["日", "一", "二", "三", "四", "五", "六"][currentDay.getDay()]

      weekDays.push(
        <div key={dateStr} className="flex-1">
          <div className="text-center mb-2 p-2 bg-gray-100 rounded">
            <div className="text-sm text-gray-600">{dayName}</div>
            <div className="font-medium">{currentDay.getDate()}</div>
          </div>
          <div
            className={cn(
              "min-h-[200px] p-3 border border-gray-200 rounded cursor-pointer hover:bg-gray-50",
              stats.total > 0 && "bg-blue-50",
            )}
            onClick={() => handleDateClick(dateStr)}
          >
            {stats.data.map((item, index) => (
              <div
                key={index}
                className={cn(
                  "mb-2 p-2 rounded text-xs",
                  item.status === "normal" && "bg-green-100 text-green-800",
                  item.status === "abnormal" && "bg-yellow-100 text-yellow-800",
                  item.status === "absent" && "bg-red-100 text-red-800",
                )}
              >
                <div className="font-medium">{item.employee}</div>
                <div>{item.trainNumber}</div>
                <div>{item.checkTime}</div>
              </div>
            ))}
          </div>
        </div>,
      )
      currentDay.setDate(currentDay.getDate() + 1)
    }

    return <div className="flex gap-2">{weekDays}</div>
  }

  // 渲染日历视图
  const renderDayView = () => {
    const dateStr = currentDate.toISOString().split("T")[0]
    const stats = getDateStats(dateStr)

    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">正常考勤</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{stats.normal}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">异常考勤</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-yellow-600">{stats.abnormal}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">缺勤</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-red-600">{stats.absent}</div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>详细记录</CardTitle>
          </CardHeader>
          <CardContent>
            {stats.data.length > 0 ? (
              <div className="space-y-3">
                {stats.data.map((item, index) => (
                  <div key={index} className="flex items-center justify-between p-3 border rounded-lg">
                    <div className="flex items-center space-x-4">
                      <div>
                        <div className="font-medium">{item.employee}</div>
                        <div className="text-sm text-gray-600">
                          {item.department} - {item.team}
                        </div>
                      </div>
                      <div className="text-sm">
                        <div>车次: {item.trainNumber}</div>
                        <div>打卡: {item.checkTime}</div>
                      </div>
                    </div>
                    <Badge
                      className={cn(
                        item.status === "normal" && "bg-green-100 text-green-800",
                        item.status === "abnormal" && "bg-yellow-100 text-yellow-800",
                        item.status === "absent" && "bg-red-100 text-red-800",
                      )}
                    >
                      {item.result}
                    </Badge>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-gray-500">
                <Calendar className="mx-auto h-12 w-12 mb-4" />
                <div>当日无考勤记录</div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    )
  }

  const selectedDateStats = selectedDate ? getDateStats(selectedDate) : null

  return (
    <div className="space-y-4">
      {/* 日历控制栏 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <Tabs value={viewMode} onValueChange={(value) => setViewMode(value as "month" | "week" | "day")}>
            <TabsList>
              <TabsTrigger value="month">月历</TabsTrigger>
              <TabsTrigger value="week">周历</TabsTrigger>
              <TabsTrigger value="day">日历</TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="flex items-center space-x-2">
            <Button variant="outline" size="sm" onClick={() => navigateDate("prev")}>
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <Button variant="outline" size="sm" onClick={goToToday}>
              今天
            </Button>
            <Button variant="outline" size="sm" onClick={() => navigateDate("next")}>
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>

        <div className="flex items-center space-x-4">
          <h2 className="text-lg font-semibold">{formatDateHeader()}</h2>
          <Select
            value={currentDate.getFullYear().toString()}
            onValueChange={(year) => {
              const newDate = new Date(currentDate)
              newDate.setFullYear(Number.parseInt(year))
              setCurrentDate(newDate)
            }}
          >
            <SelectTrigger className="w-24">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Array.from({ length: 10 }, (_, i) => new Date().getFullYear() - 5 + i).map((year) => (
                <SelectItem key={year} value={year.toString()}>
                  {year}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* 图例 */}
      <div className="flex items-center space-x-6 text-sm">
        <div className="flex items-center space-x-2">
          <div className="w-4 h-4 bg-green-100 border border-green-200 rounded"></div>
          <span>正常考勤</span>
        </div>
        <div className="flex items-center space-x-2">
          <div className="w-4 h-4 bg-yellow-100 border border-yellow-200 rounded"></div>
          <span>异常考勤</span>
        </div>
        <div className="flex items-center space-x-2">
          <div className="w-4 h-4 bg-red-100 border border-red-200 rounded"></div>
          <span>缺勤</span>
        </div>
        <div className="flex items-center space-x-2">
          <div className="w-4 h-4 border-2 border-blue-500 rounded"></div>
          <span>今天</span>
        </div>
      </div>

      {/* 日历内容 */}
      <Card>
        <CardContent className="p-4">
          {viewMode === "month" && renderMonthView()}
          {viewMode === "week" && renderWeekView()}
          {viewMode === "day" && renderDayView()}
        </CardContent>
      </Card>

      {/* 日期详情弹窗 */}
      <Dialog open={showDetailDialog} onOpenChange={setShowDetailDialog}>
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle className="flex items-center space-x-2">
              <Calendar className="w-5 h-5" />
              <span>{selectedDate} 考勤详情</span>
            </DialogTitle>
            <DialogDescription>查看该日期的详细考勤记录</DialogDescription>
          </DialogHeader>
          {selectedDateStats && (
            <div className="space-y-4">
              {/* 统计概览 */}
              <div className="grid grid-cols-4 gap-4">
                <div className="text-center p-3 bg-gray-50 rounded">
                  <div className="text-2xl font-bold text-gray-800">{selectedDateStats.total}</div>
                  <div className="text-sm text-gray-600">总记录</div>
                </div>
                <div className="text-center p-3 bg-green-50 rounded">
                  <div className="text-2xl font-bold text-green-600">{selectedDateStats.normal}</div>
                  <div className="text-sm text-green-600">正常</div>
                </div>
                <div className="text-center p-3 bg-yellow-50 rounded">
                  <div className="text-2xl font-bold text-yellow-600">{selectedDateStats.abnormal}</div>
                  <div className="text-sm text-yellow-600">异常</div>
                </div>
                <div className="text-center p-3 bg-red-50 rounded">
                  <div className="text-2xl font-bold text-red-600">{selectedDateStats.absent}</div>
                  <div className="text-sm text-red-600">缺勤</div>
                </div>
              </div>

              {/* 详细记录列表 */}
              <div className="max-h-[300px] overflow-y-auto">
                {selectedDateStats.data.length > 0 ? (
                  <div className="space-y-2">
                    {selectedDateStats.data.map((item, index) => (
                      <div key={index} className="flex items-center justify-between p-3 border rounded-lg">
                        <div className="flex items-center space-x-3">
                          <div className="flex items-center space-x-2">
                            {item.status === "normal" && <div className="w-3 h-3 bg-green-500 rounded-full"></div>}
                            {item.status === "abnormal" && <div className="w-3 h-3 bg-yellow-500 rounded-full"></div>}
                            {item.status === "absent" && <div className="w-3 h-3 bg-red-500 rounded-full"></div>}
                          </div>
                          <div>
                            <div className="font-medium">{item.employee}</div>
                            <div className="text-sm text-gray-600">
                              {item.department} - {item.team}
                            </div>
                          </div>
                        </div>
                        <div className="text-right text-sm">
                          <div>车次: {item.trainNumber}</div>
                          <div className="text-gray-600">
                            {item.checkTime === "-" ? "未打卡" : `打卡: ${item.checkTime}`}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    <Users className="mx-auto h-12 w-12 mb-4" />
                    <div>该日期无考勤记录</div>
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
