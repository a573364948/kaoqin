"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Checkbox } from "@/components/ui/checkbox"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Slider } from "@/components/ui/slider"
import { Progress } from "@/components/ui/progress"

import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import {
  Settings,
  Bell,
  RefreshCw,
  User,
  ChevronDown,
  Play,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  Download,
  FileText,
  BarChart3,
  Clock,
  Eye,
  ChevronRight,
} from "lucide-react"
import {
  FailureRateComparisonChart,
  TimeSlotHeatmapChart,
  FailureTrendChart,
  FailureReasonPieChart,
  TeamRankingChart,
  PersonnelRankingChart,
} from "@/components/analysis-charts"
import { FilterStatusPanel } from "@/components/filter-status-panel"
import { ChartInteractionGuide } from "@/components/chart-interaction-guide"

export default function AnalysisPage() {
  const [lastUpdated, setLastUpdated] = useState(new Date())
  const [analysisProgress, setAnalysisProgress] = useState(0)
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [alertThreshold, setAlertThreshold] = useState([5])
  const [selectedTimeRange, setSelectedTimeRange] = useState("week")
  const [selectedDimension, setSelectedDimension] = useState("team")
  const [drilldownPath, setDrilldownPath] = useState<string[]>([])
  const [chartFilters, setChartFilters] = useState<{
    department?: string
    team?: string
    employee?: string
    sequence?: number
    timeSlot?: string
    dateRange?: { start: string; end: string }
  }>({})

  const handleRefresh = () => {
    setLastUpdated(new Date())
  }

  const handleStartAnalysis = () => {
    setIsAnalyzing(true)
    setAnalysisProgress(0)

    // 模拟分析进度
    const interval = setInterval(() => {
      setAnalysisProgress((prev) => {
        if (prev >= 100) {
          clearInterval(interval)
          setIsAnalyzing(false)
          return 100
        }
        return prev + 10
      })
    }, 300)
  }

  const alertData = [
    { team: "京津车队", rate: 6.2, status: "warning", trend: "up" },
    { team: "京沪车队", rate: 5.8, status: "warning", trend: "up" },
    { team: "京广车队", rate: 4.8, status: "normal", trend: "down" },
    { team: "京秦车队", rate: 3.2, status: "normal", trend: "down" },
  ]

  const handleDrilldown = (level: string) => {
    setDrilldownPath([...drilldownPath, level])
  }

  const handleBreadcrumbClick = (index: number) => {
    setDrilldownPath(drilldownPath.slice(0, index + 1))
  }

  const handleFilterChange = (newFilters: Partial<typeof chartFilters>) => {
    setChartFilters((prev) => ({
      ...prev,
      ...newFilters,
    }))
  }

  const handleFilterClear = () => {
    setChartFilters({})
  }

  const getFilteredDataCount = () => {
    const totalCount = 2847
    let filteredCount = totalCount

    if (chartFilters.department) filteredCount = Math.floor(filteredCount * 0.2)
    if (chartFilters.team) filteredCount = Math.floor(filteredCount * 0.1)
    if (chartFilters.employee) filteredCount = Math.floor(filteredCount * 0.01)
    if (chartFilters.sequence) filteredCount = Math.floor(filteredCount * 0.33)
    if (chartFilters.timeSlot) filteredCount = Math.floor(filteredCount * 0.15)

    return { filtered: filteredCount, total: totalCount }
  }

  return (
    <div className="w-full">

      <div className="space-y-6">
          {/* 分析条件设置区域 */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <BarChart3 className="w-5 h-5" />
                <span>分析条件设置</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                <div className="space-y-2">
                  <Label>时间范围</Label>
                  <Select value={selectedTimeRange} onValueChange={setSelectedTimeRange}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="day">今日</SelectItem>
                      <SelectItem value="week">本周</SelectItem>
                      <SelectItem value="month">本月</SelectItem>
                      <SelectItem value="quarter">本季度</SelectItem>
                      <SelectItem value="half-year">半年</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>分析维度</Label>
                  <Select value={selectedDimension} onValueChange={setSelectedDimension}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="person">按人员</SelectItem>
                      <SelectItem value="team">按车队</SelectItem>
                      <SelectItem value="group">按班组</SelectItem>
                      <SelectItem value="train">按车次</SelectItem>
                      <SelectItem value="sequence">按考勤序号</SelectItem>
                      <SelectItem value="time">按打卡时间段</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>车队选择</Label>
                  <Select>
                    <SelectTrigger>
                      <SelectValue placeholder="选择车队" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">全部车队</SelectItem>
                      <SelectItem value="jingqin">京秦车队</SelectItem>
                      <SelectItem value="jingjin">京津车队</SelectItem>
                      <SelectItem value="jinghu">京沪车队</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>统计指标</Label>
                  <Select>
                    <SelectTrigger>
                      <SelectValue placeholder="选择指标" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="attendance">出勤率</SelectItem>
                      <SelectItem value="failure">打卡失败率</SelectItem>
                      <SelectItem value="absence">缺勤率</SelectItem>
                      <SelectItem value="abnormal">异常率</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                <div className="space-y-2">
                  <Label>考勤序号</Label>
                  <div className="flex space-x-4">
                    <div className="flex items-center space-x-2">
                      <Checkbox id="seq1" />
                      <Label htmlFor="seq1">出乘</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Checkbox id="seq2" />
                      <Label htmlFor="seq2">途中</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Checkbox id="seq3" />
                      <Label htmlFor="seq3">退乘</Label>
                    </div>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>时段分析</Label>
                  <div className="flex space-x-4">
                    <div className="flex items-center space-x-2">
                      <Checkbox id="morning" />
                      <Label htmlFor="morning">早班</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Checkbox id="afternoon" />
                      <Label htmlFor="afternoon">中班</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Checkbox id="night" />
                      <Label htmlFor="night">晚班</Label>
                    </div>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>对比分析</Label>
                  <Select>
                    <SelectTrigger>
                      <SelectValue placeholder="选择对比方式" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">无对比</SelectItem>
                      <SelectItem value="yoy">同比</SelectItem>
                      <SelectItem value="mom">环比</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex items-center space-x-4">
                <Button onClick={handleStartAnalysis} disabled={isAnalyzing}>
                  <Play className="w-4 h-4 mr-2" />
                  {isAnalyzing ? "分析中..." : "开始分析"}
                </Button>
                <Button variant="outline">
                  <FileText className="w-4 h-4 mr-2" />
                  保存方案
                </Button>
                {isAnalyzing && (
                  <div className="flex items-center space-x-2 flex-1">
                    <Progress value={analysisProgress} className="flex-1" />
                    <span className="text-sm text-gray-600">{analysisProgress}%</span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* 预警监控区域 */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <AlertTriangle className="w-5 h-5 text-orange-500" />
                <span>预警监控</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2">
                  <div className="space-y-3">
                    {alertData.map((alert, index) => (
                      <div
                        key={index}
                        className={`flex items-center justify-between p-4 rounded-lg border ${
                          alert.status === "warning" ? "bg-orange-50 border-orange-200" : "bg-green-50 border-green-200"
                        }`}
                      >
                        <div className="flex items-center space-x-3">
                          <div
                            className={`w-3 h-3 rounded-full ${
                              alert.status === "warning" ? "bg-orange-500" : "bg-green-500"
                            }`}
                          ></div>
                          <div>
                            <div className="font-medium">{alert.team}</div>
                            <div className="text-sm text-gray-600">当日异常率: {alert.rate}%</div>
                          </div>
                        </div>
                        <div className="flex items-center space-x-2">
                          <Badge variant={alert.trend === "up" ? "destructive" : "default"}>
                            {alert.trend === "up" ? (
                              <TrendingUp className="w-3 h-3 mr-1" />
                            ) : (
                              <TrendingDown className="w-3 h-3 mr-1" />
                            )}
                            {alert.trend === "up" ? "上升" : "下降"}
                          </Badge>
                          <Button size="sm" variant="outline">
                            <Eye className="w-3 h-3 mr-1" />
                            查看
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="space-y-4">
                  <div>
                    <Label className="text-sm font-medium">预警阈值设置</Label>
                    <div className="mt-2 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-sm">失败率阈值</span>
                        <span className="text-sm font-medium">{alertThreshold[0]}%</span>
                      </div>
                      <Slider
                        value={alertThreshold}
                        onValueChange={setAlertThreshold}
                        max={10}
                        min={1}
                        step={0.1}
                        className="w-full"
                      />
                    </div>
                  </div>
                  <Button variant="outline" className="w-full">
                    <Settings className="w-4 h-4 mr-2" />
                    预警设置
                  </Button>
                  <Button variant="outline" className="w-full">
                    <Clock className="w-4 h-4 mr-2" />
                    历史预警
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 数据钻取导航 */}
          {drilldownPath.length > 0 && (
            <Card>
              <CardContent className="py-3">
                <div className="flex items-center space-x-2">
                  <span className="text-sm text-gray-600">钻取路径:</span>
                  <div className="flex items-center space-x-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setDrilldownPath([])}
                      className="text-blue-600 hover:text-blue-800"
                    >
                      全部
                    </Button>
                    {drilldownPath.map((path, index) => (
                      <div key={index} className="flex items-center space-x-1">
                        <ChevronRight className="w-4 h-4 text-gray-400" />
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleBreadcrumbClick(index)}
                          className="text-blue-600 hover:text-blue-800"
                        >
                          {path}
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* 图表交互说明 */}
          <ChartInteractionGuide />

          {/* 筛选状态面板 */}
          <FilterStatusPanel
            filters={chartFilters}
            onFilterChange={handleFilterChange}
            onFilterClear={handleFilterClear}
            dataCount={getFilteredDataCount().filtered}
            totalCount={getFilteredDataCount().total}
          />

          {/* 多维度图表展示区域 */}
          <Tabs defaultValue="failure-analysis" className="space-y-6">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="failure-analysis">失败率分析</TabsTrigger>
              <TabsTrigger value="ranking-analysis">TOP分析</TabsTrigger>
              <TabsTrigger value="trend-analysis">趋势分析</TabsTrigger>
              <TabsTrigger value="reason-analysis">原因分析</TabsTrigger>
            </TabsList>

            <TabsContent value="failure-analysis" className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <FailureRateComparisonChart
                  filters={chartFilters}
                  onFilterChange={handleFilterChange}
                  onFilterClear={handleFilterClear}
                />
                <TimeSlotHeatmapChart
                  filters={chartFilters}
                  onFilterChange={handleFilterChange}
                  onFilterClear={handleFilterClear}
                />
              </div>
            </TabsContent>

            <TabsContent value="ranking-analysis" className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <TeamRankingChart
                  filters={chartFilters}
                  onFilterChange={handleFilterChange}
                  onFilterClear={handleFilterClear}
                />
                <PersonnelRankingChart
                  filters={chartFilters}
                  onFilterChange={handleFilterChange}
                  onFilterClear={handleFilterClear}
                />
              </div>
            </TabsContent>

            <TabsContent value="trend-analysis" className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <FailureTrendChart
                  filters={chartFilters}
                  onFilterChange={handleFilterChange}
                  onFilterClear={handleFilterClear}
                />
                <Card>
                  <CardHeader>
                    <CardTitle>关键指标概览</CardTitle>
                    {Object.keys(chartFilters).length > 0 && (
                      <div className="text-sm text-blue-600">* 数据已根据筛选条件调整</div>
                    )}
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="text-center p-4 bg-blue-50 rounded-lg">
                        <div className="text-2xl font-bold text-blue-600">
                          {chartFilters.department ? "98.2%" : "96.8%"}
                        </div>
                        <div className="text-sm text-blue-600">总体出勤率</div>
                      </div>
                      <div className="text-center p-4 bg-red-50 rounded-lg">
                        <div className="text-2xl font-bold text-red-600">
                          {chartFilters.department ? "1.8%" : "3.2%"}
                        </div>
                        <div className="text-sm text-red-600">总体失败率</div>
                      </div>
                      <div className="text-center p-4 bg-yellow-50 rounded-lg">
                        <div className="text-2xl font-bold text-yellow-600">
                          {chartFilters.sequence ? "1.2%" : "2.1%"}
                        </div>
                        <div className="text-sm text-yellow-600">异常时段率</div>
                      </div>
                      <div className="text-center p-4 bg-gray-50 rounded-lg">
                        <div className="text-2xl font-bold text-gray-600">
                          {chartFilters.employee ? "0.6%" : "1.1%"}
                        </div>
                        <div className="text-sm text-gray-600">缺勤率</div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="reason-analysis" className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <FailureReasonPieChart
                  filters={chartFilters}
                  onFilterChange={handleFilterChange}
                  onFilterClear={handleFilterClear}
                />
                <Card>
                  <CardHeader>
                    <CardTitle>改进建议</CardTitle>
                    {Object.keys(chartFilters).length > 0 && (
                      <div className="text-sm text-blue-600">* 建议已根据当前筛选条件调整</div>
                    )}
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {chartFilters.timeSlot && (
                        <div className="p-3 bg-blue-50 rounded-lg">
                          <div className="font-medium text-blue-800">针对 {chartFilters.timeSlot} 时段</div>
                          <div className="text-sm text-blue-600 mt-1">该时段异常率较高，建议加强提醒机制和监督管理</div>
                        </div>
                      )}
                      {chartFilters.department && (
                        <div className="p-3 bg-green-50 rounded-lg">
                          <div className="font-medium text-green-800">针对 {chartFilters.department}</div>
                          <div className="text-sm text-green-600 mt-1">建议对该车队进行专项培训，提高整体考勤质量</div>
                        </div>
                      )}
                      {chartFilters.employee && (
                        <div className="p-3 bg-orange-50 rounded-lg">
                          <div className="font-medium text-orange-800">针对 {chartFilters.employee}</div>
                          <div className="text-sm text-orange-600 mt-1">
                            建议进行一对一辅导，了解具体原因并制定改进计划
                          </div>
                        </div>
                      )}
                      <div className="p-3 bg-purple-50 rounded-lg">
                        <div className="font-medium text-purple-800">系统优化建议</div>
                        <div className="text-sm text-purple-600 mt-1">
                          持续优化打卡系统稳定性，减少技术原因导致的打卡失败
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
          </Tabs>

          {/* 分析报告导出区域 */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Download className="w-5 h-5" />
                <span>分析报告导出</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
                <div className="space-y-2">
                  <Label>报告模板</Label>
                  <Select>
                    <SelectTrigger>
                      <SelectValue placeholder="选择模板" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="summary">简报</SelectItem>
                      <SelectItem value="detailed">详细报告</SelectItem>
                      <SelectItem value="data">数据表</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>报告格式</Label>
                  <Select>
                    <SelectTrigger>
                      <SelectValue placeholder="选择格式" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="excel">Excel</SelectItem>
                      <SelectItem value="pdf">PDF</SelectItem>
                      <SelectItem value="word">Word</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>包含内容</Label>
                  <div className="flex flex-col space-y-1">
                    <div className="flex items-center space-x-2">
                      <Checkbox id="charts" />
                      <Label htmlFor="charts" className="text-sm">
                        图表
                      </Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Checkbox id="tables" />
                      <Label htmlFor="tables" className="text-sm">
                        数据表
                      </Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Checkbox id="conclusions" />
                      <Label htmlFor="conclusions" className="text-sm">
                        分析结论
                      </Label>
                    </div>
                  </div>
                </div>
                <div className="flex items-end">
                  <Button className="w-full">
                    <Download className="w-4 h-4 mr-2" />
                    导出报告
                  </Button>
                </div>
              </div>
              <div className="text-sm text-gray-600">
                <div className="font-medium mb-2">历史导出记录:</div>
                <div className="space-y-1">
                  <div>• 2024-12-16 考勤分析报告.pdf</div>
                  <div>• 2024-12-15 车队对比分析.xlsx</div>
                  <div>• 2024-12-14 失败率趋势分析.pdf</div>
                </div>
              </div>
            </CardContent>
          </Card>
      </div>
    </div>
  )
}
