"use client"

import { useState } from "react"
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
  ScatterChart,
  Scatter,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  ComposedChart,
} from "recharts"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  BarChart3,
  LineChartIcon,
  PieChartIcon,
  TrendingUp,
  Zap,
  Target,
  Settings,
  Download,
  Maximize2,
  RefreshCw,
} from "lucide-react"

// 图表类型定义
export type ChartType = "bar" | "line" | "pie" | "area" | "scatter" | "radar" | "composed"

// 图表配置接口
export interface ChartConfig {
  type: ChartType
  title: string
  dataKey: string
  xAxisKey?: string
  yAxisKey?: string
  colors?: string[]
  showGrid?: boolean
  showTooltip?: boolean
  showLegend?: boolean
  height?: number
  width?: string
}

// 数据接口
export interface ChartData {
  [key: string]: any
}

// 预设颜色方案
const COLOR_SCHEMES = {
  default: ["#3b82f6", "#ef4444", "#10b981", "#f59e0b", "#8b5cf6"],
  professional: ["#1e40af", "#dc2626", "#059669", "#d97706", "#7c3aed"],
  pastel: ["#93c5fd", "#fca5a5", "#86efac", "#fde68a", "#c4b5fd"],
  dark: ["#1e293b", "#7f1d1d", "#064e3b", "#92400e", "#581c87"],
}

// 图表组件映射
const CHART_COMPONENTS = {
  bar: BarChart,
  line: LineChart,
  pie: PieChart,
  area: AreaChart,
  scatter: ScatterChart,
  radar: RadarChart,
  composed: ComposedChart,
}

// 图表图标映射
const CHART_ICONS = {
  bar: BarChart3,
  line: LineChartIcon,
  pie: PieChartIcon,
  area: TrendingUp,
  scatter: Zap,
  radar: Target,
  composed: Settings,
}

interface UnifiedChartProps {
  data: ChartData[]
  config: ChartConfig
  onConfigChange?: (config: ChartConfig) => void
  editable?: boolean
}

export function UnifiedChart({ data, config, onConfigChange, editable = false }: UnifiedChartProps) {
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [colorScheme, setColorScheme] = useState("default")

  const colors = COLOR_SCHEMES[colorScheme as keyof typeof COLOR_SCHEMES]

  const renderChart = () => {
    const commonProps = {
      data,
      width: "100%",
      height: config.height || 300,
    }

    switch (config.type) {
      case "bar":
        return (
          <BarChart {...commonProps}>
            {config.showGrid && <CartesianGrid strokeDasharray="3 3" />}
            <XAxis dataKey={config.xAxisKey || "name"} />
            <YAxis />
            {config.showTooltip && <Tooltip />}
            <Bar dataKey={config.dataKey} fill={colors[0]} />
          </BarChart>
        )

      case "line":
        return (
          <LineChart {...commonProps}>
            {config.showGrid && <CartesianGrid strokeDasharray="3 3" />}
            <XAxis dataKey={config.xAxisKey || "name"} />
            <YAxis />
            {config.showTooltip && <Tooltip />}
            <Line
              type="monotone"
              dataKey={config.dataKey}
              stroke={colors[0]}
              strokeWidth={2}
              dot={{ fill: colors[0] }}
            />
          </LineChart>
        )

      case "pie":
        return (
          <PieChart {...commonProps}>
            <Pie data={data} cx="50%" cy="50%" outerRadius={80} dataKey={config.dataKey} label>
              {data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />
              ))}
            </Pie>
            {config.showTooltip && <Tooltip />}
          </PieChart>
        )

      case "area":
        return (
          <AreaChart {...commonProps}>
            {config.showGrid && <CartesianGrid strokeDasharray="3 3" />}
            <XAxis dataKey={config.xAxisKey || "name"} />
            <YAxis />
            {config.showTooltip && <Tooltip />}
            <Area type="monotone" dataKey={config.dataKey} stroke={colors[0]} fill={colors[0]} fillOpacity={0.6} />
          </AreaChart>
        )

      case "scatter":
        return (
          <ScatterChart {...commonProps}>
            {config.showGrid && <CartesianGrid strokeDasharray="3 3" />}
            <XAxis dataKey={config.xAxisKey || "x"} />
            <YAxis dataKey={config.yAxisKey || "y"} />
            {config.showTooltip && <Tooltip />}
            <Scatter dataKey={config.dataKey} fill={colors[0]} />
          </ScatterChart>
        )

      case "radar":
        return (
          <RadarChart {...commonProps}>
            <PolarGrid />
            <PolarAngleAxis dataKey={config.xAxisKey || "name"} />
            <PolarRadiusAxis />
            <Radar dataKey={config.dataKey} stroke={colors[0]} fill={colors[0]} fillOpacity={0.6} />
            {config.showTooltip && <Tooltip />}
          </RadarChart>
        )

      case "composed":
        return (
          <ComposedChart {...commonProps}>
            {config.showGrid && <CartesianGrid strokeDasharray="3 3" />}
            <XAxis dataKey={config.xAxisKey || "name"} />
            <YAxis />
            {config.showTooltip && <Tooltip />}
            <Bar dataKey={config.dataKey} fill={colors[0]} />
            <Line type="monotone" dataKey={config.dataKey} stroke={colors[1]} />
          </ComposedChart>
        )

      default:
        return <div>Unsupported chart type</div>
    }
  }

  return (
    <Card className={isFullscreen ? "fixed inset-4 z-50 bg-white" : ""}>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center space-x-2">
            {(() => {
              const Icon = CHART_ICONS[config.type]
              return <Icon className="w-5 h-5" />
            })()}
            <span>{config.title}</span>
          </CardTitle>
          <div className="flex items-center space-x-2">
            {editable && (
              <>
                <Select value={colorScheme} onValueChange={setColorScheme}>
                  <SelectTrigger className="w-32">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="default">默认</SelectItem>
                    <SelectItem value="professional">专业</SelectItem>
                    <SelectItem value="pastel">柔和</SelectItem>
                    <SelectItem value="dark">深色</SelectItem>
                  </SelectContent>
                </Select>
                <Button variant="outline" size="sm">
                  <Settings className="w-4 h-4" />
                </Button>
              </>
            )}
            <Button variant="outline" size="sm">
              <RefreshCw className="w-4 h-4" />
            </Button>
            <Button variant="outline" size="sm">
              <Download className="w-4 h-4" />
            </Button>
            <Button variant="outline" size="sm" onClick={() => setIsFullscreen(!isFullscreen)}>
              <Maximize2 className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={config.height || 300}>
          {renderChart()}
        </ResponsiveContainer>
        {editable && (
          <div className="mt-4 flex flex-wrap gap-2">
            <Badge variant="outline">数据点: {data.length}</Badge>
            <Badge variant="outline">类型: {config.type}</Badge>
            <Badge variant="outline">配色: {colorScheme}</Badge>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

// 图表类型选择器
interface ChartTypeSelectorProps {
  selectedType: ChartType
  onTypeChange: (type: ChartType) => void
}

export function ChartTypeSelector({ selectedType, onTypeChange }: ChartTypeSelectorProps) {
  const chartTypes: { type: ChartType; label: string; icon: any }[] = [
    { type: "bar", label: "柱状图", icon: BarChart3 },
    { type: "line", label: "折线图", icon: LineChartIcon },
    { type: "pie", label: "饼图", icon: PieChartIcon },
    { type: "area", label: "面积图", icon: TrendingUp },
    { type: "scatter", label: "散点图", icon: Zap },
    { type: "radar", label: "雷达图", icon: Target },
    { type: "composed", label: "组合图", icon: Settings },
  ]

  return (
    <Tabs value={selectedType} onValueChange={(value) => onTypeChange(value as ChartType)}>
      <TabsList className="grid w-full grid-cols-4 lg:grid-cols-7">
        {chartTypes.map(({ type, label, icon: Icon }) => (
          <TabsTrigger key={type} value={type} className="flex flex-col items-center space-y-1">
            <Icon className="w-4 h-4" />
            <span className="text-xs">{label}</span>
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  )
}

// 图表配置面板
interface ChartConfigPanelProps {
  config: ChartConfig
  onConfigChange: (config: ChartConfig) => void
  availableFields: string[]
}

export function ChartConfigPanel({ config, onConfigChange, availableFields }: ChartConfigPanelProps) {
  const updateConfig = (updates: Partial<ChartConfig>) => {
    onConfigChange({ ...config, ...updates })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>图表配置</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <label className="text-sm font-medium">图表标题</label>
          <input
            type="text"
            value={config.title}
            onChange={(e) => updateConfig({ title: e.target.value })}
            className="w-full px-3 py-2 border rounded-md"
          />
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">数据字段</label>
          <Select value={config.dataKey} onValueChange={(value) => updateConfig({ dataKey: value })}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {availableFields.map((field) => (
                <SelectItem key={field} value={field}>
                  {field}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {(config.type === "bar" || config.type === "line" || config.type === "area") && (
          <div className="space-y-2">
            <label className="text-sm font-medium">X轴字段</label>
            <Select value={config.xAxisKey || ""} onValueChange={(value) => updateConfig({ xAxisKey: value })}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {availableFields.map((field) => (
                  <SelectItem key={field} value={field}>
                    {field}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <div className="space-y-2">
          <label className="text-sm font-medium">图表高度</label>
          <Select
            value={config.height?.toString() || "300"}
            onValueChange={(value) => updateConfig({ height: Number.parseInt(value) })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="200">200px</SelectItem>
              <SelectItem value="300">300px</SelectItem>
              <SelectItem value="400">400px</SelectItem>
              <SelectItem value="500">500px</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-3">
          <div className="flex items-center space-x-2">
            <input
              type="checkbox"
              id="showGrid"
              checked={config.showGrid || false}
              onChange={(e) => updateConfig({ showGrid: e.target.checked })}
            />
            <label htmlFor="showGrid" className="text-sm">
              显示网格
            </label>
          </div>

          <div className="flex items-center space-x-2">
            <input
              type="checkbox"
              id="showTooltip"
              checked={config.showTooltip !== false}
              onChange={(e) => updateConfig({ showTooltip: e.target.checked })}
            />
            <label htmlFor="showTooltip" className="text-sm">
              显示提示
            </label>
          </div>

          <div className="flex items-center space-x-2">
            <input
              type="checkbox"
              id="showLegend"
              checked={config.showLegend || false}
              onChange={(e) => updateConfig({ showLegend: e.target.checked })}
            />
            <label htmlFor="showLegend" className="text-sm">
              显示图例
            </label>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
