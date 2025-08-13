"use client"

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  Area,
  AreaChart,
} from "recharts"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { TrendingUp, TrendingDown } from "lucide-react"
import { X } from "lucide-react"

// 筛选状态类型定义
interface FilterState {
  department?: string
  team?: string
  employee?: string
  sequence?: number
  timeSlot?: string
  dateRange?: { start: string; end: string }
}

interface ChartProps {
  filters: FilterState
  onFilterChange: (newFilters: Partial<FilterState>) => void
  onFilterClear: () => void
}

// 失败率对比数据
const failureRateData = [
  { name: "出乘", normal: 92, abnormal: 6, absent: 2, total: 100 },
  { name: "途中", normal: 88, abnormal: 8, absent: 4, total: 100 },
  { name: "退乘", normal: 95, abnormal: 3, absent: 2, total: 100 },
]

// 时间段失败率数据
const timeSlotData = [
  { time: "06:00", 出乘: 5, 途中: 3, 退乘: 2 },
  { time: "08:00", 出乘: 8, 途中: 6, 退乘: 4 },
  { time: "10:00", 出乘: 12, 途中: 15, 退乘: 8 },
  { time: "12:00", 出乘: 6, 途中: 18, 退乘: 12 },
  { time: "14:00", 出乘: 4, 途中: 22, 退乘: 15 },
  { time: "16:00", 出乘: 3, 途中: 12, 退乘: 20 },
  { time: "18:00", 出乘: 2, 途中: 8, 退乘: 25 },
  { time: "20:00", 出乘: 1, 途中: 5, 退乘: 18 },
  { time: "22:00", 出乘: 1, 途中: 3, 退乘: 12 },
]

// 趋势数据
const trendData = [
  { date: "12/10", failureRate: 4.2, target: 5.0 },
  { date: "12/11", failureRate: 3.8, target: 5.0 },
  { date: "12/12", failureRate: 5.1, target: 5.0 },
  { date: "12/13", failureRate: 2.9, target: 5.0 },
  { date: "12/14", failureRate: 4.5, target: 5.0 },
  { date: "12/15", failureRate: 6.2, target: 5.0 },
  { date: "12/16", failureRate: 3.7, target: 5.0 },
]

// 失败原因数据
const failureReasonData = [
  { name: "异常时段打卡", value: 65, color: "#f59e0b" },
  { name: "缺勤", value: 35, color: "#ef4444" },
]

// 车队排行数据
const teamRankingData = [
  { name: "京秦车队", failureRate: 2.1, trend: "down", change: -0.3 },
  { name: "京津车队", failureRate: 3.8, trend: "up", change: 0.5 },
  { name: "京沪车队", failureRate: 4.2, trend: "up", change: 0.8 },
  { name: "京广车队", failureRate: 5.1, trend: "down", change: -0.2 },
  { name: "京哈车队", failureRate: 6.3, trend: "up", change: 1.2 },
]

// 人员排行数据
const personnelRankingData = [
  { name: "张某某", team: "京津12组", failures: 8, rate: 12.5 },
  { name: "李某某", team: "京沪05组", failures: 7, rate: 11.2 },
  { name: "王某某", team: "京秦18组", failures: 6, rate: 9.8 },
  { name: "赵某某", team: "京广03组", failures: 5, rate: 8.9 },
  { name: "刘某某", team: "京哈07组", failures: 5, rate: 8.1 },
]

// 更新失败率对比图表
export function FailureRateComparisonChart({ filters, onFilterChange }: ChartProps) {
  // 根据筛选条件过滤数据
  const filteredData = failureRateData.filter((item) => {
    if (filters.sequence && item.name !== getSequenceName(filters.sequence)) return false
    return true
  })

  const handleBarClick = (data: any) => {
    const sequenceMap: { [key: string]: number } = { 出乘: 1, 途中: 2, 退乘: 3 }
    onFilterChange({ sequence: sequenceMap[data.name] })
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>考勤序号失败率对比</CardTitle>
            <CardDescription>不同考勤序号的打卡失败率分析</CardDescription>
          </div>
          {filters.sequence && (
            <Button variant="outline" size="sm" onClick={() => onFilterChange({ sequence: undefined })}>
              <X className="w-3 h-3 mr-1" />
              清除筛选
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={filteredData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="name" />
            <YAxis />
            <Tooltip
              contentStyle={{
                backgroundColor: "#1e293b",
                border: "none",
                borderRadius: "8px",
                color: "white",
              }}
            />
            <Bar
              dataKey="normal"
              stackId="a"
              fill="#10b981"
              name="正常"
              onClick={handleBarClick}
              style={{ cursor: "pointer" }}
            />
            <Bar
              dataKey="abnormal"
              stackId="a"
              fill="#f59e0b"
              name="异常时段"
              onClick={handleBarClick}
              style={{ cursor: "pointer" }}
            />
            <Bar
              dataKey="absent"
              stackId="a"
              fill="#ef4444"
              name="缺勤"
              onClick={handleBarClick}
              style={{ cursor: "pointer" }}
            />
          </BarChart>
        </ResponsiveContainer>
        {filters.sequence && (
          <div className="mt-2 text-sm text-blue-600">当前筛选: {getSequenceName(filters.sequence)}</div>
        )}
      </CardContent>
    </Card>
  )
}

// 更新时间段热力图
export function TimeSlotHeatmapChart({ filters, onFilterChange }: ChartProps) {
  const filteredData = timeSlotData.filter((item) => {
    if (filters.timeSlot && item.time !== filters.timeSlot) return false
    return true
  })

  const handleAreaClick = (data: any) => {
    onFilterChange({ timeSlot: data.time })
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>打卡时间分布热力图</CardTitle>
            <CardDescription>24小时打卡时间分布情况</CardDescription>
          </div>
          {filters.timeSlot && (
            <Button variant="outline" size="sm" onClick={() => onFilterChange({ timeSlot: undefined })}>
              <X className="w-3 h-3 mr-1" />
              清除筛选
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={300}>
          <AreaChart data={filteredData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="time" />
            <YAxis />
            <Tooltip
              contentStyle={{
                backgroundColor: "#1e293b",
                border: "none",
                borderRadius: "8px",
                color: "white",
              }}
            />
            <Area
              type="monotone"
              dataKey="出乘"
              stackId="1"
              stroke="#3b82f6"
              fill="#3b82f6"
              fillOpacity={0.6}
              onClick={handleAreaClick}
              style={{ cursor: "pointer" }}
            />
            <Area
              type="monotone"
              dataKey="途中"
              stackId="1"
              stroke="#f59e0b"
              fill="#f59e0b"
              fillOpacity={0.6}
              onClick={handleAreaClick}
              style={{ cursor: "pointer" }}
            />
            <Area
              type="monotone"
              dataKey="退乘"
              stackId="1"
              stroke="#10b981"
              fill="#10b981"
              fillOpacity={0.6}
              onClick={handleAreaClick}
              style={{ cursor: "pointer" }}
            />
          </AreaChart>
        </ResponsiveContainer>
        {filters.timeSlot && <div className="mt-2 text-sm text-blue-600">当前筛选: {filters.timeSlot}</div>}
      </CardContent>
    </Card>
  )
}

export function FailureTrendChart() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>失败率趋势分析</CardTitle>
        <CardDescription>最近7天打卡失败率变化趋势</CardDescription>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={trendData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="date" />
            <YAxis />
            <Tooltip
              contentStyle={{
                backgroundColor: "#1e293b",
                border: "none",
                borderRadius: "8px",
                color: "white",
              }}
            />
            <Line
              type="monotone"
              dataKey="failureRate"
              stroke="#ef4444"
              strokeWidth={3}
              dot={{ fill: "#ef4444", strokeWidth: 2, r: 4 }}
              name="失败率(%)"
            />
            <Line
              type="monotone"
              dataKey="target"
              stroke="#94a3b8"
              strokeWidth={2}
              strokeDasharray="5 5"
              dot={false}
              name="目标线(%)"
            />
          </LineChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  )
}

export function FailureReasonPieChart() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>失败原因分布</CardTitle>
        <CardDescription>打卡失败原因占比分析</CardDescription>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={250}>
          <PieChart>
            <Pie
              data={failureReasonData}
              cx="50%"
              cy="50%"
              innerRadius={60}
              outerRadius={100}
              paddingAngle={5}
              dataKey="value"
            >
              {failureReasonData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{
                backgroundColor: "#1e293b",
                border: "none",
                borderRadius: "8px",
                color: "white",
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="flex justify-center space-x-4 mt-4">
          {failureReasonData.map((item, index) => (
            <div key={index} className="flex items-center space-x-2">
              <div className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }}></div>
              <span className="text-sm">
                {item.name}: {item.value}%
              </span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

// 更新车队排行图表
export function TeamRankingChart({ filters, onFilterChange }: ChartProps) {
  const filteredData = teamRankingData.filter((team) => {
    if (filters.department && team.name !== filters.department) return false
    return true
  })

  const handleTeamClick = (team: any) => {
    onFilterChange({ department: team.name })
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>车队失败率排行</CardTitle>
            <CardDescription>各车队打卡失败率排名</CardDescription>
          </div>
          {filters.department && (
            <Button variant="outline" size="sm" onClick={() => onFilterChange({ department: undefined })}>
              <X className="w-3 h-3 mr-1" />
              清除筛选
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {filteredData.map((team, index) => (
            <div
              key={index}
              className={`flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50 cursor-pointer transition-colors ${
                filters.department === team.name ? "bg-blue-50 border-blue-200" : ""
              }`}
              onClick={() => handleTeamClick(team)}
            >
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center font-bold text-sm">
                  {index + 1}
                </div>
                <div>
                  <div className="font-medium">{team.name}</div>
                  <div className="text-sm text-gray-500">失败率: {team.failureRate}%</div>
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <Badge variant={team.trend === "up" ? "destructive" : "default"}>
                  {team.trend === "up" ? (
                    <TrendingUp className="w-3 h-3 mr-1" />
                  ) : (
                    <TrendingDown className="w-3 h-3 mr-1" />
                  )}
                  {Math.abs(team.change)}%
                </Badge>
                <Button size="sm" variant="outline">
                  详情
                </Button>
              </div>
            </div>
          ))}
        </div>
        {filters.department && <div className="mt-2 text-sm text-blue-600">当前筛选: {filters.department}</div>}
      </CardContent>
    </Card>
  )
}

// 更新人员排行图表
export function PersonnelRankingChart({ filters, onFilterChange }: ChartProps) {
  const filteredData = personnelRankingData.filter((person) => {
    if (filters.employee && person.name !== filters.employee) return false
    if (filters.team && person.team !== filters.team) return false
    return true
  })

  const handlePersonClick = (person: any) => {
    onFilterChange({ employee: person.name, team: person.team })
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>人员失败次数排行</CardTitle>
            <CardDescription>打卡失败次数最多的人员</CardDescription>
          </div>
          {(filters.employee || filters.team) && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => onFilterChange({ employee: undefined, team: undefined })}
            >
              <X className="w-3 h-3 mr-1" />
              清除筛选
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {filteredData.map((person, index) => (
            <div
              key={index}
              className={`flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50 cursor-pointer transition-colors ${
                filters.employee === person.name ? "bg-blue-50 border-blue-200" : ""
              }`}
              onClick={() => handlePersonClick(person)}
            >
              <div className="flex items-center space-x-3">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm ${
                    index < 3 ? "bg-red-100 text-red-600" : "bg-gray-100 text-gray-600"
                  }`}
                >
                  {index + 1}
                </div>
                <div>
                  <div className="font-medium">{person.name}</div>
                  <div className="text-sm text-gray-500">{person.team}</div>
                </div>
              </div>
              <div className="text-right">
                <div className="font-bold text-red-600">{person.failures}次</div>
                <div className="text-sm text-gray-500">{person.rate}%</div>
              </div>
            </div>
          ))}
        </div>
        {(filters.employee || filters.team) && (
          <div className="mt-2 text-sm text-blue-600">
            当前筛选: {filters.employee ? `${filters.employee} (${filters.team})` : filters.team}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

// 辅助函数
function getSequenceName(sequence: number): string {
  const names: { [key: number]: string } = { 1: "出乘", 2: "途中", 3: "退乘" }
  return names[sequence] || ""
}
