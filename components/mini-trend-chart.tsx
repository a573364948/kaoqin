"use client"

import { LineChart, Area, ResponsiveContainer } from "recharts"

const data = [
  { value: 95.2 },
  { value: 96.1 },
  { value: 94.8 },
  { value: 97.3 },
  { value: 96.5 },
  { value: 95.9 },
  { value: 96.8 },
]

export function MiniTrendChart() {
  return (
    <ResponsiveContainer width="100%" height={40}>
      <LineChart data={data}>
        <defs>
          <linearGradient id="miniTrendGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
            <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
          </linearGradient>
        </defs>
        <Area
          type="monotone"
          dataKey="value"
          stroke="#10b981"
          strokeWidth={2}
          fill="url(#miniTrendGradient)"
          dot={false}
          animationBegin={0}
          animationDuration={800}
          animationEasing="ease-out"
        />
      </LineChart>
    </ResponsiveContainer>
  )
}
