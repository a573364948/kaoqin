"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"

import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Settings, Bell, RefreshCw, User, ChevronDown } from "lucide-react"
import { DailySummaryReport } from "@/components/reports/daily-summary"

export default function DailySummaryReportPage() {
  const [lastUpdated, setLastUpdated] = useState(new Date())

  const handleRefresh = () => {
    setLastUpdated(new Date())
  }

  return (
    <div className="w-full">
      <DailySummaryReport />
    </div>
  )
}