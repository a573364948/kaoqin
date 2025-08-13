"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"

import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Settings, Bell, RefreshCw, User, ChevronDown } from "lucide-react"
import { WeeklySummaryReport } from "@/components/reports/weekly-summary"

export default function WeeklySummaryReportPage() {
  const [lastUpdated, setLastUpdated] = useState(new Date())

  const handleRefresh = () => {
    setLastUpdated(new Date())
  }

  return (
    <div className="w-full">

      <WeeklySummaryReport />
    </div>
  )
}