"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { TrendingUp, TrendingDown, RefreshCw } from "lucide-react"

interface AnimatedStatsCardProps {
  title: string
  value: number
  previousValue: number
  suffix?: string
  icon?: React.ReactNode
}

export function AnimatedStatsCard({ title, value, previousValue, suffix = "", icon }: AnimatedStatsCardProps) {
  const [displayValue, setDisplayValue] = useState(previousValue)
  const [isAnimating, setIsAnimating] = useState(false)

  const animateValue = (start: number, end: number, duration = 1000) => {
    setIsAnimating(true)
    const startTime = Date.now()
    const difference = end - start

    const updateValue = () => {
      const elapsed = Date.now() - startTime
      const progress = Math.min(elapsed / duration, 1)

      // 使用缓动函数
      const easeOutQuart = 1 - Math.pow(1 - progress, 4)
      const currentValue = start + difference * easeOutQuart

      setDisplayValue(currentValue)

      if (progress < 1) {
        requestAnimationFrame(updateValue)
      } else {
        setIsAnimating(false)
      }
    }

    requestAnimationFrame(updateValue)
  }

  useEffect(() => {
    animateValue(previousValue, value)
  }, [value, previousValue])

  const trend = value > previousValue ? "up" : "down"
  const trendPercentage = (((value - previousValue) / previousValue) * 100).toFixed(1)

  return (
    <Card className="relative overflow-hidden">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        {icon}
      </CardHeader>
      <CardContent>
        <div className="text-3xl font-bold transition-all duration-300">
          {displayValue.toFixed(1)}
          {suffix}
        </div>
        <div
          className={`flex items-center text-xs mt-2 transition-all duration-300 ${
            trend === "up" ? "text-green-600" : "text-red-600"
          }`}
        >
          {trend === "up" ? <TrendingUp className="w-3 h-3 mr-1" /> : <TrendingDown className="w-3 h-3 mr-1" />}
          {Math.abs(Number.parseFloat(trendPercentage))}% 较上次
        </div>

        {/* 动画指示器 */}
        {isAnimating && (
          <div className="absolute top-2 right-2">
            <RefreshCw className="w-3 h-3 animate-spin text-blue-500" />
          </div>
        )}

        {/* 背景动画效果 */}
        <div
          className={`absolute inset-0 bg-gradient-to-r opacity-5 transition-opacity duration-1000 ${
            isAnimating ? "opacity-10" : "opacity-5"
          } ${trend === "up" ? "from-green-500 to-transparent" : "from-red-500 to-transparent"}`}
        />
      </CardContent>
    </Card>
  )
}
