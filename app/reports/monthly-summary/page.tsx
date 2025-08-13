"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"

import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Settings, Bell, RefreshCw, User, ChevronDown } from "lucide-react"
import { MonthlySummaryReport } from "@/components/reports/monthly-summary"

export default function MonthlySummaryReportPage() {
  const [lastUpdated, setLastUpdated] = useState(new Date())

  const handleRefresh = () => {
    setLastUpdated(new Date())
  }

  return (
    <div className="w-full">
      <MonthlySummaryReport />
    </div>
  )
}