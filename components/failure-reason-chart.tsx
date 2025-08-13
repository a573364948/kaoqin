"use client"

import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from "recharts"

interface FailureReason {
  result: string
  count: number
}

interface FailureReasonChartProps {
  data?: FailureReason[]
}

const COLORS = {
  "缺勤": "#ef4444",
  "异常打卡": "#f59e0b",
  "异常时段打卡": "#f59e0b",
  "其他": "#6b7280"
}

export function FailureReasonChart({ data = [] }: FailureReasonChartProps) {
  // 计算总数
  const total = data.reduce((sum, item) => sum + item.count, 0)
  
  // 转换数据格式，处理可能的编码问题
  const chartData = data.map(item => {
    // 尝试解码可能的编码问题
    let resultName = item.result
    
    // 根据常见的异常类型映射
    if (resultName.includes("缺勤") || resultName === "ç¼ºå¤") {
      resultName = "缺勤"
    } else if (resultName.includes("异常") || resultName === "å¼å¸¸æ¶æ®µæå¡") {
      resultName = "异常打卡"
    }
    
    return {
      name: resultName,
      value: total > 0 ? Math.round((item.count / total) * 100) : 0,
      count: item.count,
      color: COLORS[resultName as keyof typeof COLORS] || COLORS["其他"]
    }
  })

  // 如果没有数据，显示默认状态
  if (chartData.length === 0 || total === 0) {
    return (
      <div className="flex items-center justify-center h-[200px] text-gray-400">
        <p className="text-sm">暂无异常数据</p>
      </div>
    )
  }

  return (
    <ResponsiveContainer width="100%" height={200}>
      <PieChart>
        <defs>
          <linearGradient id="absentGradient" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#f87171" />
            <stop offset="100%" stopColor="#ef4444" />
          </linearGradient>
          <linearGradient id="abnormalGradient" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#fbbf24" />
            <stop offset="100%" stopColor="#f59e0b" />
          </linearGradient>
          <linearGradient id="otherGradient" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#9ca3af" />
            <stop offset="100%" stopColor="#6b7280" />
          </linearGradient>
        </defs>
        <Pie
          data={chartData}
          cx="50%"
          cy="50%"
          innerRadius={45}
          outerRadius={85}
          paddingAngle={3}
          dataKey="value"
          animationBegin={0}
          animationDuration={1000}
          animationEasing="ease-out"
        >
          {chartData.map((entry, index) => (
            <Cell 
              key={`cell-${index}`} 
              fill={
                entry.name === "缺勤" ? "url(#absentGradient)" :
                entry.name === "异常打卡" ? "url(#abnormalGradient)" :
                "url(#otherGradient)"
              } 
            />
          ))}
        </Pie>
        <Tooltip
          formatter={(value, name, props) => [`${value}% (${props.payload.count}次)`, "占比"]}
          contentStyle={{
            backgroundColor: "#1e293b",
            border: "none",
            borderRadius: "8px",
            color: "white",
            boxShadow: "0 10px 25px rgba(0,0,0,0.1)",
          }}
        />
        <Legend
          wrapperStyle={{
            paddingTop: "20px",
            fontSize: "12px",
          }}
        />
      </PieChart>
    </ResponsiveContainer>
  )
}
