"use client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { X, Filter, RotateCcw } from "lucide-react"

interface FilterState {
  department?: string
  team?: string
  employee?: string
  sequence?: number
  timeSlot?: string
  dateRange?: { start: string; end: string }
}

interface FilterStatusPanelProps {
  filters: FilterState
  onFilterChange: (newFilters: Partial<FilterState>) => void
  onFilterClear: () => void
  dataCount: number
  totalCount: number
}

export function FilterStatusPanel({
  filters,
  onFilterChange,
  onFilterClear,
  dataCount,
  totalCount,
}: FilterStatusPanelProps) {
  const hasActiveFilters = Object.values(filters).some((value) => value !== undefined)

  const getSequenceName = (sequence: number): string => {
    const names: { [key: number]: string } = { 1: "出乘", 2: "途中", 3: "退乘" }
    return names[sequence] || ""
  }

  const removeFilter = (key: keyof FilterState) => {
    onFilterChange({ [key]: undefined })
  }

  return (
    <Card className="mb-6">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center space-x-2">
            <Filter className="w-5 h-5" />
            <span>筛选状态</span>
          </CardTitle>
          <div className="flex items-center space-x-2">
            <span className="text-sm text-muted-foreground">
              显示 {dataCount} / {totalCount} 条记录
            </span>
            {hasActiveFilters && (
              <Button variant="outline" size="sm" onClick={onFilterClear}>
                <RotateCcw className="w-4 h-4 mr-2" />
                清除所有筛选
              </Button>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {hasActiveFilters ? (
          <div className="flex flex-wrap gap-2">
            {filters.department && (
              <Badge variant="secondary" className="flex items-center gap-1">
                车队: {filters.department}
                <X className="w-3 h-3 cursor-pointer hover:text-red-500" onClick={() => removeFilter("department")} />
              </Badge>
            )}
            {filters.team && (
              <Badge variant="secondary" className="flex items-center gap-1">
                班组: {filters.team}
                <X className="w-3 h-3 cursor-pointer hover:text-red-500" onClick={() => removeFilter("team")} />
              </Badge>
            )}
            {filters.employee && (
              <Badge variant="secondary" className="flex items-center gap-1">
                人员: {filters.employee}
                <X className="w-3 h-3 cursor-pointer hover:text-red-500" onClick={() => removeFilter("employee")} />
              </Badge>
            )}
            {filters.sequence && (
              <Badge variant="secondary" className="flex items-center gap-1">
                考勤序号: {getSequenceName(filters.sequence)}
                <X className="w-3 h-3 cursor-pointer hover:text-red-500" onClick={() => removeFilter("sequence")} />
              </Badge>
            )}
            {filters.timeSlot && (
              <Badge variant="secondary" className="flex items-center gap-1">
                时间段: {filters.timeSlot}
                <X className="w-3 h-3 cursor-pointer hover:text-red-500" onClick={() => removeFilter("timeSlot")} />
              </Badge>
            )}
            {filters.dateRange && (
              <Badge variant="secondary" className="flex items-center gap-1">
                日期: {filters.dateRange.start} ~ {filters.dateRange.end}
                <X className="w-3 h-3 cursor-pointer hover:text-red-500" onClick={() => removeFilter("dateRange")} />
              </Badge>
            )}
          </div>
        ) : (
          <div className="text-sm text-muted-foreground">暂无筛选条件，显示全部数据</div>
        )}
      </CardContent>
    </Card>
  )
}
