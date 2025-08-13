"use client"

import { LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Area, Line } from "recharts"

interface TrendData {
  date: string
  attendanceRate: number
  failureRate: number
}

interface AttendanceChartProps {
  data?: TrendData[]
}

export function AttendanceChart({ data = [] }: AttendanceChartProps) {
  // 格式化日期显示
  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr)
    return `${date.getMonth() + 1}/${date.getDate()}`
  }

  // 转换数据格式
  const chartData = data.map(item => ({
    date: formatDate(item.date),
    attendance: parseFloat(item.attendanceRate.toFixed(1)),
    failure: parseFloat(item.failureRate.toFixed(1))
  }))

  // 如果没有数据，显示默认状态
  if (chartData.length === 0) {
    return (
      <div className="flex items-center justify-center h-[300px] text-gray-400">
        <p className="text-sm">暂无数据</p>
      </div>
    )
  }

  return (
    <ResponsiveContainer width="100%" height={300}>
      <LineChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 20 }}>
        <defs>
          <linearGradient id="attendanceGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
            <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="failureGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3} />
            <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
          </linearGradient>
        </defs>
        <XAxis
          dataKey="date"
          axisLine={false}
          tickLine={false}
          tick={{ fill: "#64748b", fontSize: 12 }}
        />
        <YAxis
          axisLine={false}
          tickLine={false}
          tick={{ fill: "#64748b", fontSize: 12 }}
          domain={[0, 100]}
        />
        <Tooltip
          contentStyle={{
            backgroundColor: "#1e293b",
            border: "none",
            borderRadius: "8px",
            color: "white",
            boxShadow: "0 10px 25px rgba(0,0,0,0.1)",
          }}
          formatter={(value: number) => `${value}%`}
        />
        <Line
          type="monotone"
          dataKey="attendance"
          stroke="#3b82f6"
          strokeWidth={3}
          dot={{ fill: "#3b82f6", strokeWidth: 2, r: 4 }}
          activeDot={{ r: 6, fill: "#3b82f6" }}
          animationBegin={0}
          animationDuration={1500}
          animationEasing="ease-out"
        />
        <Line
          type="monotone"
          dataKey="failure"
          stroke="#ef4444"
          strokeWidth={3}
          dot={{ fill: "#ef4444", strokeWidth: 2, r: 4 }}
          activeDot={{ r: 6, fill: "#ef4444" }}
          animationBegin={300}
          animationDuration={1500}
          animationEasing="ease-out"
        />
      </LineChart>
    </ResponsiveContainer>
  )
}
