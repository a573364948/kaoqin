"use client"

import { useState, useEffect } from "react"
import { EnhancedDataImport } from "@/components/enhanced-data-import"
import { Button } from "@/components/ui/button"

import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Settings, Bell, RefreshCw, User, ChevronDown } from "lucide-react"

export default function ImportPage() {
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    setLastUpdated(new Date())
  }, [])

  const handleRefresh = () => {
    if (mounted) {
      setLastUpdated(new Date())
    }
  }

  return (
    <div className="w-full">
      <EnhancedDataImport />
    </div>
  )
}
