"use client"

import { useState, useEffect, useRef } from "react"
import { usePathname } from "next/navigation"
import { Sidebar } from "@/components/sidebar"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Settings, Bell, RefreshCw, User, ChevronDown, ArrowRightLeft } from "lucide-react"

const MAIN_UI_URL = process.env.NEXT_PUBLIC_MAIN_UI_URL || 'http://localhost:5173'
const KAOQIN_UI_URL = process.env.NEXT_PUBLIC_KAOQIN_UI_URL || 'http://localhost:4000'
const PERSONNEL_UI_URL = process.env.NEXT_PUBLIC_PERSONNEL_UI_URL || 'http://localhost:3000/personnel-ui'

// 页面配置映射
const PAGE_CONFIG = {
  '/': {
    title: '考勤分析系统',
    subtitle: '铁路乘务人员考勤分析和管理系统'
  },
  '/dashboard': {
    title: '数据概览',
    subtitle: '查看考勤数据统计和分析报告'
  },
  '/import': {
    title: '数据导入',
    subtitle: '导入考勤数据和列车时刻表'
  },
  '/analysis': {
    title: '考勤分析',
    subtitle: '分析考勤数据和生成报告'
  },
  '/reports': {
    title: '报表中心',
    subtitle: '查看和导出各类考勤报表'
  },
  '/reports/daily-summary': {
    title: '日考勤汇总表',
    subtitle: '查看每日考勤汇总数据'
  },
  '/reports/weekly-summary': {
    title: '周考勤汇总表',
    subtitle: '查看每周考勤汇总数据'
  },
  '/reports/monthly-summary': {
    title: '月考勤汇总表',
    subtitle: '查看每月考勤汇总数据'
  },
  '/reports/failure-analysis': {
    title: '打卡失败分析',
    subtitle: '缺勤与超时按部门/班组的次数、比例与重点人员'
  },
  '/timetable': {
    title: '列车时刻表系统',
    subtitle: '管理列车时刻表、车底交路和值乘工时'
  },
  '/timetable/query': {
    title: '时刻表查询',
    subtitle: '查询列车时刻表和车次信息'
  },
  '/timetable/import': {
    title: '数据导入',
    subtitle: '导入列车时刻表数据'
  },
  '/timetable/rolling-stock-routes': {
    title: '车底交路',
    subtitle: '管理车底交路和运行计划'
  },
  '/timetable/duty-work-hours': {
    title: '职工值乘工时',
    subtitle: '查看和管理职工值乘工时'
  },
  '/timetable/duty-calendar': {
    title: '职工值乘日历',
    subtitle: '以日历形式查看职工值乘安排'
  },
  '/timetable/route-work-hours-calculator': {
    title: '交路工时查询器',
    subtitle: '计算和查询交路工时'
  },
  '/timetable/management': {
    title: '基础管理',
    subtitle: '管理车队、班组和基础数据'
  },
  '/management': {
    title: '考勤管理系统',
    subtitle: '管理车队、班组、员工和考勤数据'
  },
  '/management/employees': {
    title: '员工管理',
    subtitle: '管理员工信息和组织架构'
  },
  '/settings': {
    title: '系统设置',
    subtitle: '配置系统参数和用户设置'
  }
}

export function UnifiedLayout({ children }: { children: React.ReactNode }) {
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)
  const [mounted, setMounted] = useState(false)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [isNavigating, setIsNavigating] = useState(false)
  const [systemMenuOpen, setSystemMenuOpen] = useState(false)
  const closeSystemMenuTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pathname = usePathname()

  useEffect(() => {
    setMounted(true)
    setLastUpdated(new Date())
  }, [])

  const cancelSystemMenuClose = () => {
    if (!closeSystemMenuTimer.current) return
    clearTimeout(closeSystemMenuTimer.current)
    closeSystemMenuTimer.current = null
  }

  const scheduleSystemMenuClose = () => {
    cancelSystemMenuClose()
    closeSystemMenuTimer.current = setTimeout(() => {
      setSystemMenuOpen(false)
      closeSystemMenuTimer.current = null
    }, 150)
  }

  useEffect(() => {
    return () => cancelSystemMenuClose()
  }, [])

  const normalizeSystemUrl = (rawUrl: string) => {
    if (!rawUrl) return rawUrl
    try {
      const target = new URL(rawUrl)
      const currentHost = window.location.hostname
      const currentProtocol = window.location.protocol
      if (currentHost && (target.hostname === 'localhost' || target.hostname === '127.0.0.1')) {
        target.hostname = currentHost
        target.protocol = currentProtocol
      }
      return target.toString()
    } catch {
      return rawUrl
    }
  }

  const openExternalSystem = (url: string) => {
    if (!url) return
    const finalUrl = normalizeSystemUrl(url)
    const win = window.open(finalUrl, '_blank', 'noopener,noreferrer')
    if (win) win.opener = null
  }

  // 监听路由变化，更新最后更新时间
  useEffect(() => {
    if (mounted) {
      setIsNavigating(true)
      setLastUpdated(new Date())

      // 短暂显示导航状态后隐藏
      const timer = setTimeout(() => {
        setIsNavigating(false)
      }, 200)

      return () => clearTimeout(timer)
    }
  }, [pathname, mounted])

  const handleRefresh = async () => {
    if (mounted && !isRefreshing) {
      setIsRefreshing(true)
      setLastUpdated(new Date())

      // 添加一个短暂的延迟来显示刷新状态
      setTimeout(() => {
        setIsRefreshing(false)
        // 只有用户明确点击刷新按钮才刷新页面
        console.log('Manual refresh triggered by user')
        window.location.reload()
      }, 300)
    }
  }

  // 获取当前页面配置
  const getCurrentPageConfig = () => {
    // 精确匹配
    if (PAGE_CONFIG[pathname as keyof typeof PAGE_CONFIG]) {
      return PAGE_CONFIG[pathname as keyof typeof PAGE_CONFIG]
    }
    
    // 模糊匹配（用于动态路由）
    const segments = pathname.split('/').filter(Boolean)
    if (segments.length > 0) {
      const basePath = `/${segments[0]}`
      if (PAGE_CONFIG[basePath as keyof typeof PAGE_CONFIG]) {
        return PAGE_CONFIG[basePath as keyof typeof PAGE_CONFIG]
      }
    }
    
    // 默认配置
    return PAGE_CONFIG['/']
  }

  const pageConfig = getCurrentPageConfig()

  return (
    <div className="flex min-h-screen bg-gray-50 font-chinese">
      {/* Sidebar */}
      <Sidebar />

      {/* Main Content */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <header className="bg-white border-b border-gray-200 px-6 py-4 sticky top-0 z-40">
          {/* 导航加载指示器 */}
          {isNavigating && (
            <div className="absolute top-0 left-0 right-0 h-1 bg-blue-500 animate-pulse"></div>
          )}
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <h1 className="text-2xl font-bold text-gray-900 tracking-chinese-tight leading-tight">
                {pageConfig.title}
              </h1>
              <div className="text-sm text-muted-foreground font-chinese leading-relaxed">
                {pageConfig.subtitle}
              </div>
            </div>
            <div className="flex items-center space-x-4">
              <span className="text-sm text-gray-500 font-chinese leading-relaxed">
                最后更新: {mounted && lastUpdated ? lastUpdated.toLocaleTimeString() : '--:--:--'}
              </span>
              <DropdownMenu open={systemMenuOpen} onOpenChange={setSystemMenuOpen}>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className="font-chinese"
                    onMouseEnter={() => {
                      cancelSystemMenuClose()
                      setSystemMenuOpen(true)
                    }}
                    onMouseLeave={scheduleSystemMenuClose}
                    onFocus={() => setSystemMenuOpen(true)}
                  >
                    <ArrowRightLeft className="w-4 h-4 mr-2" />
                    系统切换
                    <ChevronDown className="w-4 h-4 ml-2" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  className="font-chinese"
                  onMouseEnter={() => {
                    cancelSystemMenuClose()
                    setSystemMenuOpen(true)
                  }}
                  onMouseLeave={scheduleSystemMenuClose}
                >
                  <DropdownMenuItem onClick={() => openExternalSystem(MAIN_UI_URL)}>主业务系统</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => openExternalSystem(KAOQIN_UI_URL)}>考勤系统</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => openExternalSystem(PERSONNEL_UI_URL)}>人员信息系统</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <Button
                variant="outline"
                size="sm"
                onClick={handleRefresh}
                disabled={isRefreshing}
                className="font-chinese"
              >
                <RefreshCw className={`w-4 h-4 mr-2 ${isRefreshing ? 'animate-spin' : ''}`} />
                {isRefreshing ? '刷新中...' : '刷新'}
              </Button>
              <Button variant="outline" size="sm">
                <Bell className="w-4 h-4" />
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="font-chinese">
                    <User className="w-4 h-4 mr-2" />
                    管理员
                    <ChevronDown className="w-4 h-4 ml-2" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="font-chinese">
                  <DropdownMenuItem>个人设置</DropdownMenuItem>
                  <DropdownMenuItem>系统设置</DropdownMenuItem>
                  <DropdownMenuItem>退出登录</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <Button variant="outline" size="sm">
                <Settings className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </header>

        {/* Content */}
        <div className="flex-1 p-6 w-full" style={{ maxWidth: '100%' }}>
          {children}
        </div>
      </div>
    </div>
  )
}
