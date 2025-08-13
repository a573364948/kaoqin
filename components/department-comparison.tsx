"use client"

import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid } from "recharts"

interface DepartmentData {
  id: number
  name: string
  attendanceRate: number
  failureRate: number
  totalEmployees: number
}

interface DepartmentComparisonProps {
  data?: DepartmentData[]
}

export function DepartmentComparison({ data = [] }: DepartmentComparisonProps) {
  // 转换数据格式，只显示前5个部门
  const chartData = data.slice(0, 5).map(item => ({
    department: item.name,
    attendance: parseFloat(item.attendanceRate.toFixed(1)),
    exceptions: parseFloat(item.failureRate.toFixed(1))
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
      <BarChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 60 }}>
        <CartesianGrid strokeDasharray="3 3" opacity={0.1} />
        <XAxis
          dataKey="department"
          angle={-45}
          textAnchor="end"
          height={100}
          tick={{ fill: "#64748b", fontSize: 12 }}
        />
        <YAxis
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
          fill="#10b981"
          name="出勤率 (%)"
          radius={[4, 4, 0, 0]}
        />
        <Bar
          dataKey="exceptions"
          fill="#f59e0b"
          name="异常率 (%)"
          radius={[4, 4, 0, 0]}
        />
      </BarChart>
    </ResponsiveContainer>
  )
}
