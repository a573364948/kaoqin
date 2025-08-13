"use client"

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts"

interface TimePeriodData {
  sequence: number
  name: string
  total: number
  normal: number
  abnormal: number
  attendanceRate: number
}

interface TimePeriodAnalysisProps {
  data?: TimePeriodData[]
}

export function TimePeriodAnalysis({ data = [] }: TimePeriodAnalysisProps) {
  // 转换数据格式
  const chartData = data.map(item => ({
    period: item.name,
    attendance: parseFloat(item.attendanceRate.toFixed(1)),
    exception: parseFloat((100 - item.attendanceRate).toFixed(1))
  }))

  // 如果没有数据，显示默认状态
  if (chartData.length === 0) {
    return (
      <div className="flex items-center justify-center h-[250px] text-gray-400">
        <p className="text-sm">暂无数据</p>
      </div>
    )
  }

  return (
    <ResponsiveContainer width="100%" height={250}>
      <BarChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 20 }}>
        <defs>
          <linearGradient id="attendanceGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#10b981" stopOpacity={0.9} />
            <stop offset="95%" stopColor="#059669" stopOpacity={1} />
          </linearGradient>
          <linearGradient id="exceptionGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.9} />
            <stop offset="95%" stopColor="#d97706" stopOpacity={1} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" strokeOpacity={0.5} />
        <XAxis
          dataKey="period"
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
        <Bar
          dataKey="attendance"
          fill="url(#attendanceGrad)"
          name="出勤率 (%)"
          radius={[4, 4, 0, 0]}
          animationBegin={0}
          animationDuration={1000}
          animationEasing="ease-out"
        />
        <Bar
          dataKey="exception"
          fill="url(#exceptionGrad)"
          name="异常率 (%)"
          radius={[4, 4, 0, 0]}
          animationBegin={300}
          animationDuration={1000}
          animationEasing="ease-out"
        />
      </BarChart>
    </ResponsiveContainer>
  )
}
