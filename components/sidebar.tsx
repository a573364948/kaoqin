"use client"

import { useState } from "react"
import { usePathname } from "next/navigation"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import {
  BarChart3,
  Calendar,
  FileText,
  Home,
  Menu,
  Settings,
  Upload,
  ChevronDown,
  Train,
  Users,
  Building,
  Users2,
} from "lucide-react"
import Link from "next/link"

interface SidebarProps {
  className?: string
}

const menuItems = [
  {
    title: "数据概览",
    icon: Home,
    href: "/",
  },
  {
    title: "数据导入",
    icon: Upload,
    href: "/import",
  },
  {
    title: "考勤数据",
    icon: Calendar,
    href: "/management",
  },
  {
    title: "考勤基础数据",
    icon: Building,
    children: [
      {
        title: "车队管理",
        href: "/management/squads",
      },
      {
        title: "班组管理",
        href: "/management/teams",
      },
      {
        title: "员工管理",
        href: "/management/employees",
      },
    ],
  },
  {
    title: "考勤报表",
    icon: FileText,
    children: [
      {
        title: "日考勤汇总",
        href: "/reports/daily-summary",
      },
      {
        title: "周考勤汇总",
        href: "/reports/weekly-summary",
      },
      {
        title: "月考勤汇总",
        href: "/reports/monthly-summary",
      },
      {
        title: "打卡失败分析",
        href: "/reports/failure-analysis",
      },
    ],
  },
  {
    title: "列车时刻表",
    icon: Train,
    children: [
      {
        title: "时刻表查询",
        href: "/timetable/query",
      },
      {
        title: "数据导入",
        href: "/timetable/import",
      },
      {
        title: "车底交路",
        href: "/timetable/rolling-stock-routes",
      },
      {
        title: "职工值乘工时",
        href: "/timetable/duty-work-hours",
      },
      {
        title: "职工值乘日历",
        href: "/timetable/duty-calendar",
      },
      {
        title: "交路工时查询器",
        href: "/timetable/route-work-hours-calculator",
      },
      {
        title: "基础管理",
        href: "/timetable/management",
      },
    ],
  },
  {
    title: "系统设置",
    icon: Settings,
    href: "/settings",
  },
]

export function Sidebar({ className }: SidebarProps) {
  const [collapsed, setCollapsed] = useState(false)
  const [expandedMenus, setExpandedMenus] = useState<string[]>([])
  const pathname = usePathname()

  const toggleMenu = (title: string) => {
    setExpandedMenus(prev =>
      prev.includes(title)
        ? prev.filter(item => item !== title)
        : [...prev, title]
    )
  }

  return (
    <div
      className={cn(
        "flex flex-col bg-gradient-to-b from-slate-900 to-slate-800 text-white shadow-xl transition-all duration-300",
        collapsed ? "w-16" : "w-64",
        className,
      )}
    >
      {/* Header */}
      <div className="flex flex-col p-4 border-b border-slate-700/50">
        <div className="flex items-center justify-between mb-3">
          {!collapsed && (
            <h2 className="text-lg font-bold text-white tracking-chinese-tight leading-tight">考勤分析系统</h2>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setCollapsed(!collapsed)}
            className="h-8 w-8 p-0 text-slate-300 hover:text-white hover:bg-slate-700/50 rounded-md"
          >
            <Menu className="h-4 w-4" />
          </Button>
        </div>

        {/* 系统切换按钮 */}
        {!collapsed && (
          <div className="relative">
            <Button
              variant="outline"
              size="sm"
              className="w-full justify-between bg-slate-800/50 border-slate-600 text-slate-200 hover:bg-slate-700/50 hover:text-white text-xs"
              onClick={() => {
                // 预留功能：切换到交路管理系统
                alert("交路管理系统功能即将上线，敬请期待！")
              }}
            >
              <div className="flex items-center">
                <BarChart3 className="h-3 w-3 mr-2" />
                <span>考勤分析</span>
              </div>
              <ChevronDown className="h-3 w-3" />
            </Button>
          </div>
        )}

        {collapsed && (
          <div className="flex justify-center mt-2">
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0 text-slate-300 hover:text-white hover:bg-slate-700/50 rounded-md"
              title="切换系统"
              onClick={() => {
                alert("交路管理系统功能即将上线，敬请期待！")
              }}
            >
              <Train className="h-4 w-4" />
            </Button>
          </div>
        )}
      </div>

      {/* Menu Items */}
      <nav className="flex-1 p-3">
        <ul className="space-y-2">
          {menuItems.map((item) => {
            const Icon = item.icon
            const hasChildren = item.children && item.children.length > 0
            const isExpanded = expandedMenus.includes(item.title)
            const isActive = item.href ? pathname === item.href : false
            const hasActiveChild = hasChildren && item.children?.some(child => pathname === child.href)

            return (
              <li key={item.title}>
                {hasChildren ? (
                  // 有子菜单的项目
                  <div>
                    <Button
                      variant="ghost"
                      className={cn(
                        "w-full justify-start text-slate-300 hover:text-white hover:bg-slate-700/50 transition-all duration-200 rounded-lg font-chinese",
                        collapsed ? "px-2" : "px-3 py-2.5",
                        (hasActiveChild || isExpanded) && "bg-slate-700/50 text-white",
                      )}
                      title={collapsed ? item.title : undefined}
                      onClick={() => !collapsed && toggleMenu(item.title)}
                    >
                      <Icon className={cn("h-5 w-5", collapsed ? "mx-auto" : "mr-3")} />
                      {!collapsed && (
                        <>
                          <span className="font-medium tracking-chinese text-sm leading-relaxed flex-1 text-left">{item.title}</span>
                          <ChevronDown className={cn("h-4 w-4 transition-transform", isExpanded && "rotate-180")} />
                        </>
                      )}
                    </Button>

                    {/* 子菜单 */}
                    {!collapsed && isExpanded && (
                      <ul className="mt-2 ml-6 space-y-1">
                        {item.children?.map((child) => {
                          const isChildActive = pathname === child.href
                          return (
                            <li key={child.href}>
                              <Link href={child.href}>
                                <Button
                                  variant="ghost"
                                  className={cn(
                                    "w-full justify-start text-slate-400 hover:text-white hover:bg-slate-700/30 transition-all duration-200 rounded-md font-chinese text-sm py-2",
                                    isChildActive && "bg-blue-600 text-white shadow-lg hover:bg-blue-500",
                                  )}
                                >
                                  <span className="font-medium tracking-chinese leading-relaxed">{child.title}</span>
                                </Button>
                              </Link>
                            </li>
                          )
                        })}
                      </ul>
                    )}
                  </div>
                ) : (
                  // 没有子菜单的项目
                  <Link href={item.href!}>
                    <Button
                      variant="ghost"
                      className={cn(
                        "w-full justify-start text-slate-300 hover:text-white hover:bg-slate-700/50 transition-all duration-200 rounded-lg font-chinese",
                        collapsed ? "px-2" : "px-3 py-2.5",
                        isActive && "bg-blue-600 text-white shadow-lg hover:bg-blue-500",
                      )}
                      title={collapsed ? item.title : undefined}
                    >
                      <Icon className={cn("h-5 w-5", collapsed ? "mx-auto" : "mr-3")} />
                      {!collapsed && (
                        <span className="font-medium tracking-chinese text-sm leading-relaxed">{item.title}</span>
                      )}
                    </Button>
                  </Link>
                )}
              </li>
            )
          })}
        </ul>
      </nav>

      {/* Footer */}
      <div className="p-4 border-t border-slate-700/50">
        {!collapsed && (
          <div className="text-xs text-slate-400 font-chinese leading-relaxed">
            <div className="mb-1">版本 v1.0.0</div>
            <div>© 2024 考勤分析系统</div>
          </div>
        )}
      </div>
    </div>
  )
}
