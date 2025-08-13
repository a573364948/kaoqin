"use client"

import { useState, useEffect, useMemo } from "react"
import useSWR from 'swr'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { RefreshCw, Train, Clock, MapPin, Eye, Info, Route, BarChart3, User } from "lucide-react"

// 模拟数据类型定义
interface RouteInfo {
  id: string
  name: string
  trains: string[]
  trainCount: number
  squads: string[]
  routes: string[]
  totalDistance: number
  totalDuration: number
  isOvernight: boolean
  trainType: string
  lastUpdated: string
  runningDays: number
  currentDay: number
  earliestDeparture: string
  latestArrival: string
  totalWorkHours: number  // 交路总工时（小时）
}

interface TrainDetail {
  trainNumber: string
  originStation: string
  destinationStation: string
  departureTime: string
  arrivalTime: string
  distance: number
  duration: number
  runningDay: number
  connectionTime?: number  // 接续时间（分钟）
  turnAroundTime?: number  // 折返时间（分钟）
}

// 时间解析函数
const parseTime = (timeStr: string): number => {
  const [hours, minutes] = timeStr.split(':').map(Number);
  return hours * 60 + minutes;
};

// 计算交路运行天数
const calculateRunningDays = (trainDetails: TrainDetail[]): { runningDays: number, earliestDeparture: string, latestArrival: string } => {
  if (trainDetails.length === 0) return { runningDays: 1, earliestDeparture: "00:00", latestArrival: "23:59" };

  const departureTimes = trainDetails.map(train => parseTime(train.departureTime));
  const arrivalTimes = trainDetails.map(train => parseTime(train.arrivalTime));

  const earliestDeparture = Math.min(...departureTimes);
  const latestArrival = Math.max(...arrivalTimes);

  // 如果最晚到达时间小于最早出发时间，说明跨夜了
  const runningDays = latestArrival < earliestDeparture ? 2 : 1;

  const formatTime = (minutes: number) => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`;
  };

  return {
    runningDays,
    earliestDeparture: formatTime(earliestDeparture),
    latestArrival: formatTime(latestArrival)
  };
};

// 判断当前运行第几天
const getCurrentRunningDay = (earliestDeparture: string, currentTime: string = new Date().toTimeString().slice(0, 5)): number => {
  const earliestTime = parseTime(earliestDeparture);
  const current = parseTime(currentTime);

  // 如果当前时间大于等于最早出发时间，说明是第一天
  // 否则是第二天（跨夜后）
  return current >= earliestTime ? 1 : 2;
};

// 计算时间差（考虑跨夜情况）
const calculateTimeDifference = (
  arrivalTime: string,
  departureTime: string,
  arrivalDay: number,
  departureDay: number
): number => {
  const arrivalMinutes = parseTime(arrivalTime);
  const departureMinutes = parseTime(departureTime);

  if (departureDay > arrivalDay) {
    // 跨夜情况：第二天的发车时间 - 第一天的到站时间
    return (24 * 60 - arrivalMinutes) + departureMinutes;
  } else {
    // 同一天：发车时间 - 到站时间
    const diff = departureMinutes - arrivalMinutes;
    return diff >= 0 ? diff : diff + 24 * 60; // 处理跨夜情况
  }
};

// 计算接续时间和折返时间
const calculateConnectionTimes = (trainDetails: TrainDetail[]): TrainDetail[] => {
  if (trainDetails.length <= 1) return trainDetails;

  // 按运行天和时间排序
  const sortedTrains = [...trainDetails].sort((a, b) => {
    if (a.runningDay !== b.runningDay) {
      return a.runningDay - b.runningDay;
    }
    return parseTime(a.departureTime) - parseTime(b.departureTime);
  });

  for (let i = 1; i < sortedTrains.length; i++) {
    const currentTrain = sortedTrains[i];
    const previousTrain = sortedTrains[i - 1];

    // 计算接续时间
    const connectionTime = calculateTimeDifference(
      previousTrain.arrivalTime,
      currentTrain.departureTime,
      previousTrain.runningDay,
      currentTrain.runningDay
    );

    currentTrain.connectionTime = connectionTime;
    currentTrain.turnAroundTime = Math.min(connectionTime, 30); // 最大30分钟
  }

  return sortedTrains;
};

// 移除模拟数据，使用真实API数据

// 计算交路总工时
const calculateTotalWorkHours = (trainDetails: TrainDetail[], runningDays: number): number => {
  // 1. 所有车次运行时间之和（分钟）
  const totalRunningTime = trainDetails.reduce((sum, train) => sum + train.duration, 0);

  // 2. 所有折返时间之和（分钟）
  const totalTurnAroundTime = trainDetails.reduce((sum, train) => sum + (train.turnAroundTime || 0), 0);

  // 3. 出退乘时间（分钟）
  const boardingTime = runningDays >= 2 ? 120 : 60; // 2小时或1小时

  // 总工时（分钟）
  const totalMinutes = totalRunningTime + totalTurnAroundTime + boardingTime;

  // 转换为小时（保留1位小数）
  return Math.round(totalMinutes / 60 * 10) / 10;
};

// 创建带有接续时间的模拟数据
const createTrainDetailsWithConnectionTimes = (trains: Omit<TrainDetail, 'connectionTime' | 'turnAroundTime'>[]): TrainDetail[] => {
  return calculateConnectionTimes(trains as TrainDetail[]);
};

const mockTrainDetails: { [key: string]: TrainDetail[] } = {
  "route-1": createTrainDetailsWithConnectionTimes([
    { trainNumber: "C248", originStation: "北京", destinationStation: "唐山", departureTime: "06:30", arrivalTime: "08:15", distance: 180, duration: 105, runningDay: 1 },
    { trainNumber: "C132", originStation: "唐山", destinationStation: "曹妃甸", departureTime: "08:30", arrivalTime: "09:00", distance: 60, duration: 30, runningDay: 1 },
    { trainNumber: "C115", originStation: "曹妃甸", destinationStation: "北京", departureTime: "09:15", arrivalTime: "11:00", distance: 180, duration: 105, runningDay: 1 },
    { trainNumber: "C116", originStation: "北京", destinationStation: "唐山", departureTime: "11:30", arrivalTime: "13:15", distance: 180, duration: 105, runningDay: 1 },
    { trainNumber: "C135", originStation: "唐山", destinationStation: "曹妃甸", departureTime: "13:30", arrivalTime: "14:00", distance: 60, duration: 30, runningDay: 1 },
    { trainNumber: "C136", originStation: "曹妃甸", destinationStation: "北京", departureTime: "14:15", arrivalTime: "16:00", distance: 180, duration: 105, runningDay: 1 }
  ]),
  "route-2": createTrainDetailsWithConnectionTimes([
    { trainNumber: "G3663", originStation: "北京北", destinationStation: "张家口", departureTime: "06:00", arrivalTime: "08:30", distance: 174, duration: 150, runningDay: 1 },
    { trainNumber: "G3668", originStation: "张家口", destinationStation: "北京北", departureTime: "09:15", arrivalTime: "11:45", distance: 174, duration: 150, runningDay: 1 },
    { trainNumber: "G3671", originStation: "北京北", destinationStation: "张家口", departureTime: "12:30", arrivalTime: "15:00", distance: 174, duration: 150, runningDay: 1 },
    { trainNumber: "G3676", originStation: "张家口", destinationStation: "北京北", departureTime: "15:45", arrivalTime: "18:15", distance: 174, duration: 150, runningDay: 1 },
    { trainNumber: "G3679", originStation: "北京北", destinationStation: "张家口", departureTime: "19:00", arrivalTime: "21:30", distance: 174, duration: 150, runningDay: 1 },
    { trainNumber: "G3664", originStation: "张家口", destinationStation: "北京北", departureTime: "22:15", arrivalTime: "00:45", distance: 174, duration: 150, runningDay: 2 },
    { trainNumber: "G3667", originStation: "北京北", destinationStation: "张家口", departureTime: "01:30", arrivalTime: "04:00", distance: 174, duration: 150, runningDay: 2 },
    { trainNumber: "G3672", originStation: "张家口", destinationStation: "北京北", departureTime: "04:45", arrivalTime: "07:15", distance: 174, duration: 150, runningDay: 2 },
    { trainNumber: "G3675", originStation: "北京北", destinationStation: "张家口", departureTime: "08:00", arrivalTime: "10:30", distance: 174, duration: 150, runningDay: 2 },
    { trainNumber: "G3680", originStation: "张家口", destinationStation: "北京北", departureTime: "11:15", arrivalTime: "02:30", distance: 174, duration: 150, runningDay: 2 }
  ]),
  "route-4": createTrainDetailsWithConnectionTimes([
    { trainNumber: "D6701", originStation: "北京", destinationStation: "沈阳", departureTime: "07:00", arrivalTime: "12:30", distance: 704, duration: 330, runningDay: 1 },
    { trainNumber: "D6702", originStation: "沈阳", destinationStation: "北京", departureTime: "13:15", arrivalTime: "18:45", distance: 704, duration: 330, runningDay: 1 },
    { trainNumber: "D6703", originStation: "北京", destinationStation: "沈阳", departureTime: "19:30", arrivalTime: "01:00", distance: 704, duration: 330, runningDay: 2 },
    { trainNumber: "D6704", originStation: "沈阳", destinationStation: "北京", departureTime: "01:45", arrivalTime: "07:15", distance: 704, duration: 330, runningDay: 2 },
    { trainNumber: "D6705", originStation: "北京", destinationStation: "沈阳", departureTime: "08:00", arrivalTime: "13:30", distance: 704, duration: 330, runningDay: 2 },
    { trainNumber: "D6706", originStation: "沈阳", destinationStation: "北京", departureTime: "14:15", arrivalTime: "19:45", distance: 704, duration: 330, runningDay: 2 },
    { trainNumber: "D6707", originStation: "北京", destinationStation: "沈阳", departureTime: "20:30", arrivalTime: "02:00", distance: 704, duration: 330, runningDay: 2 },
    { trainNumber: "D6708", originStation: "沈阳", destinationStation: "北京", departureTime: "02:45", arrivalTime: "08:15", distance: 704, duration: 330, runningDay: 2 },
    { trainNumber: "D6709", originStation: "北京", destinationStation: "沈阳", departureTime: "09:00", arrivalTime: "14:30", distance: 704, duration: 330, runningDay: 2 },
    { trainNumber: "D6710", originStation: "沈阳", destinationStation: "北京", departureTime: "15:15", arrivalTime: "01:45", distance: 704, duration: 330, runningDay: 2 }
  ])
}

// API数据获取函数
const fetcher = (url: string) => fetch(url).then(res => res.json())

export default function RollingStockRoutesPage() {
  const [searchTerm, setSearchTerm] = useState("")
  const [squadFilter, setSquadFilter] = useState("all")
  const [trainTypeFilter, setTrainTypeFilter] = useState("all")
  const [routeLengthFilter, setRouteLengthFilter] = useState("all")
  const [selectedRoute, setSelectedRoute] = useState<RouteInfo | null>(null)
  const [showDetailDialog, setShowDetailDialog] = useState(false)
  const [trainDetails, setTrainDetails] = useState<TrainDetail[]>([])

  // 构建API查询参数
  const apiUrl = useMemo(() => {
    const params = new URLSearchParams()
    if (searchTerm) params.append('search', searchTerm)
    if (squadFilter !== 'all') params.append('squad', squadFilter)
    if (trainTypeFilter !== 'all') params.append('trainType', trainTypeFilter)
    if (routeLengthFilter !== 'all') params.append('routeLength', routeLengthFilter)

    return `/api/timetable/rolling-stock-routes?${params.toString()}`
  }, [searchTerm, squadFilter, trainTypeFilter, routeLengthFilter])

  // 使用SWR获取数据
  const { data: apiResponse, error, isLoading, mutate } = useSWR(apiUrl, fetcher)
  
  // 获取车队列表
  const { data: squadResponse } = useSWR('/api/timetable/squads', fetcher)

  const routes = apiResponse?.data || []
  const filteredRoutes = routes

  // 获取交路类型样式
  const getRouteTypeStyle = (trainType: string) => {
    switch (trainType) {
      case "高铁": return "border-l-4 border-l-blue-500"
      case "动车": return "border-l-4 border-l-green-500"
      case "城际": return "border-l-4 border-l-orange-500"
      case "市郊": return "border-l-4 border-l-purple-500"
      default: return "border-l-4 border-l-gray-500"
    }
  }

  // 获取交路类型颜色
  const getRouteTypeBadgeColor = (trainType: string) => {
    switch (trainType) {
      case "高铁": return "bg-blue-100 text-blue-800"
      case "动车": return "bg-green-100 text-green-800"
      case "城际": return "bg-orange-100 text-orange-800"
      case "市郊": return "bg-purple-100 text-purple-800"
      default: return "bg-gray-100 text-gray-800"
    }
  }

  // 获取运行天数状态颜色
  const getRunningDayBadgeColor = (currentDay: number, totalDays: number) => {
    if (totalDays === 1) return "bg-green-100 text-green-800"
    if (currentDay === 1) return "bg-blue-100 text-blue-800"
    return "bg-orange-100 text-orange-800"
  }

  // 获取接续时间颜色
  const getConnectionTimeColor = (minutes?: number) => {
    if (!minutes) return "text-gray-400"
    if (minutes < 10) return "text-red-600"
    if (minutes < 20) return "text-yellow-600"
    return "text-green-600"
  }

  // 格式化时间（分钟转为小时分钟）
  const formatMinutes = (minutes?: number) => {
    if (!minutes) return "--"
    if (minutes < 60) return `${minutes}分钟`
    const hours = Math.floor(minutes / 60)
    const mins = minutes % 60
    return mins > 0 ? `${hours}小时${mins}分钟` : `${hours}小时`
  }

  // 获取工时强度颜色
  const getWorkHoursColor = (hours: number) => {
    if (hours < 10) return "text-green-600"
    if (hours < 16) return "text-yellow-600"
    if (hours < 20) return "text-orange-600"
    return "text-red-600"
  }

  // 获取工时强度标签
  const getWorkHoursLabel = (hours: number) => {
    if (hours < 10) return "轻松"
    if (hours < 16) return "正常"
    if (hours < 20) return "繁忙"
    return "高强度"
  }

  // 查看详情
  const handleViewDetails = async (route: RouteInfo) => {
    setSelectedRoute(route)
    setShowDetailDialog(true)

    try {
      const response = await fetch(`/api/timetable/rolling-stock-routes/${route.id}`)
      const result = await response.json()

      if (result.success) {
        setTrainDetails(result.data)
      } else {
        console.error('获取交路详情失败:', result.error)
        setTrainDetails([])
      }
    } catch (error) {
      console.error('获取交路详情失败:', error)
      setTrainDetails([])
    }
  }

  // 格式化时长
  const formatDuration = (minutes: number) => {
    const hours = Math.floor(minutes / 60)
    const mins = minutes % 60
    return `${hours}小时${mins}分钟`
  }

  // 统计数据
  const totalRoutes = routes.length
  const overnightRoutes = routes.filter(r => r.isOvernight).length
  const avgTrainCount = routes.length > 0 ? Math.round(routes.reduce((sum, r) => sum + r.trainCount, 0) / routes.length) : 0
  const multiDayRoutes = routes.filter(r => r.runningDays > 1).length
  const currentDay1Routes = routes.filter(r => r.currentDay === 1).length
  const currentDay2Routes = routes.filter(r => r.currentDay === 2).length

  // 计算统计数据
  const avgConnectionTime = routes.length > 0 ? 15 : 0 // 临时固定值
  const avgTurnAroundTime = routes.length > 0 ? 20 : 0 // 临时固定值
  const avgWorkHours = routes.length > 0 ? Math.round(routes.reduce((sum, r) => sum + (r.totalWorkHours || 0), 0) / routes.length * 10) / 10 : 0

  return (
    <div className="space-y-6">
      {/* 内容区域 */}
      <div>
        <div className="grid grid-cols-12 gap-6">
          {/* 左侧统计面板 */}
          <div className="col-span-3">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center text-lg">
                    <BarChart3 className="w-5 h-5 mr-2" />
                    统计概览
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="text-center p-4 bg-blue-50 rounded-lg">
                    <div className="text-2xl font-bold text-blue-600">{totalRoutes}</div>
                    <div className="text-sm text-gray-600">总交路数</div>
                  </div>
                  <div className="text-center p-4 bg-orange-50 rounded-lg">
                    <div className="text-2xl font-bold text-orange-600">{multiDayRoutes}</div>
                    <div className="text-sm text-gray-600">跨天交路</div>
                  </div>
                  <div className="text-center p-4 bg-green-50 rounded-lg">
                    <div className="text-2xl font-bold text-green-600">{avgTrainCount}</div>
                    <div className="text-sm text-gray-600">平均车次数</div>
                  </div>

                  <div className="text-center p-4 bg-purple-50 rounded-lg">
                    <div className="text-2xl font-bold text-purple-600">{avgConnectionTime || 0}</div>
                    <div className="text-sm text-gray-600">平均接续时间(分钟)</div>
                  </div>
                  <div className="text-center p-4 bg-indigo-50 rounded-lg">
                    <div className="text-2xl font-bold text-indigo-600">{avgTurnAroundTime || 0}</div>
                    <div className="text-sm text-gray-600">平均折返时间(分钟)</div>
                  </div>
                  <div className="text-center p-4 bg-red-50 rounded-lg">
                    <div className="text-2xl font-bold text-red-600">{avgWorkHours || 0}</div>
                    <div className="text-sm text-gray-600">平均工时(小时)</div>
                  </div>

                  <div className="space-y-2">
                    <div className="text-sm font-medium">运行状态</div>
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span>第1天运行</span>
                        <span className="text-green-600">{currentDay1Routes}</span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span>第2天运行</span>
                        <span className="text-blue-600">{currentDay2Routes}</span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <div className="text-sm font-medium">类型分布</div>
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span>高铁</span>
                        <span className="text-blue-600">2</span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span>动车</span>
                        <span className="text-green-600">1</span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span>城际</span>
                        <span className="text-orange-600">1</span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span>市郊</span>
                        <span className="text-purple-600">1</span>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

          {/* 右侧主要内容 */}
          <div className="col-span-9">
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="flex items-center">
                        <Route className="w-5 h-5 mr-2" />
                        车底交路列表
                      </CardTitle>
                      <CardDescription>
                        共 {filteredRoutes.length} 个交路，显示 {filteredRoutes.length} 个结果
                      </CardDescription>
                    </div>
                  </div>
                  
                  {/* 筛选区域 */}
                  <div className="space-y-3 mt-4">
                    <div className="flex space-x-3">
                      <div className="flex-1">
                        <Input
                          placeholder="搜索车次号或交路名称..."
                          value={searchTerm}
                          onChange={(e) => setSearchTerm(e.target.value)}
                          className="w-full"
                        />
                      </div>
                      <Select value={trainTypeFilter} onValueChange={setTrainTypeFilter}>
                        <SelectTrigger className="w-32">
                          <SelectValue placeholder="列车类型" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">全部类型</SelectItem>
                          <SelectItem value="高铁">高铁</SelectItem>
                          <SelectItem value="动车">动车</SelectItem>
                          <SelectItem value="城际">城际</SelectItem>
                          <SelectItem value="市郊">市郊</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    
                    <div className="flex space-x-3">
                      <Select value={squadFilter} onValueChange={setSquadFilter}>
                        <SelectTrigger className="w-48">
                          <SelectValue placeholder="担当车队" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">全部车队</SelectItem>
                          {squadResponse?.squads?.map((squad: any) => (
                            <SelectItem key={squad.squad_name} value={squad.squad_name}>
                              {squad.squad_name} ({squad.train_count}车次)
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      
                      <Select value={routeLengthFilter} onValueChange={setRouteLengthFilter}>
                        <SelectTrigger className="w-32">
                          <SelectValue placeholder="交路长度" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">全部长度</SelectItem>
                          <SelectItem value="short">短交路(≤5)</SelectItem>
                          <SelectItem value="medium">中交路(6-10)</SelectItem>
                          <SelectItem value="long">长交路(>10)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {/* 加载状态 */}
                  {isLoading && (
                    <div className="text-center py-8">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
                      <p className="text-gray-500">正在加载交路数据...</p>
                    </div>
                  )}

                  {/* 错误状态 */}
                  {error && (
                    <div className="text-center py-8 text-red-500">
                      <p>加载数据失败，请稍后重试</p>
                      <Button
                        variant="outline"
                        size="sm"
                        className="mt-2"
                        onClick={() => mutate()}
                      >
                        重新加载
                      </Button>
                    </div>
                  )}

                  {/* 交路卡片列表 */}
                  {!isLoading && !error && (
                    <div className="space-y-4">
                      {filteredRoutes.map((route, index) => (
                      <Card key={`route-card-${index}`} className={`cursor-pointer hover:shadow-md transition-shadow ${getRouteTypeStyle(route.trainType)}`}>
                        <CardContent className="p-4">
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <div className="flex items-center space-x-3 mb-2">
                                <h3 className="text-lg font-semibold">{route.name}</h3>
                                <Badge className={getRouteTypeBadgeColor(route.trainType)}>
                                  {route.trainType}
                                </Badge>
                                {route.isOvernight && (
                                  <Badge variant="secondary">跨夜</Badge>
                                )}
                                <Badge className={getRunningDayBadgeColor(route.currentDay, route.runningDays)}>
                                  第{route.currentDay}天/{route.runningDays}天
                                </Badge>
                              </div>
                              
                              <div className="space-y-2">
                                <div className="flex items-center text-sm text-gray-600">
                                  <Train className="w-4 h-4 mr-2" />
                                  <span className="font-medium">车次:</span>
                                  <span className="ml-2">{route.trains.join(" → ")}</span>
                                </div>
                                
                                <div className="flex items-center text-sm text-gray-600">
                                  <User className="w-4 h-4 mr-2" />
                                  <span className="font-medium">车队:</span>
                                  <span className="ml-2">{route.squads.join(", ")}</span>
                                </div>
                                
                                <div className="flex items-center text-sm text-gray-600">
                                  <MapPin className="w-4 h-4 mr-2" />
                                  <span className="font-medium">线路:</span>
                                  <span className="ml-2">{route.routes.join(", ")}</span>
                                </div>
                                
                                <div className="flex items-center space-x-4 text-sm text-gray-600">
                                  <span>{route.trainCount}车次</span>
                                  <span>{route.totalDistance}km</span>
                                  <span>{formatDuration(route.totalDuration)}</span>
                                  <span className={`font-medium ${getWorkHoursColor(route.totalWorkHours)}`}>
                                    总工时: {route.totalWorkHours}小时 ({getWorkHoursLabel(route.totalWorkHours)})
                                  </span>
                                </div>
                                <div className="flex items-center text-sm text-blue-600 font-medium mt-1">
                                  运行时段: {route.earliestDeparture} - {route.latestArrival}
                                </div>
                              </div>
                            </div>
                            
                            <div className="flex flex-col space-y-2">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleViewDetails(route)}
                              >
                                <Eye className="w-4 h-4 mr-2" />
                                详情
                              </Button>
                              <div className="text-xs text-gray-500 text-right">
                                {route.lastUpdated}
                              </div>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                      ))}
                    </div>
                  )}

                  {!isLoading && !error && filteredRoutes.length === 0 && (
                    <div className="text-center py-8 text-gray-500">
                      <Route className="w-12 h-12 mx-auto mb-4 text-gray-300" />
                      <p>暂无匹配的交路数据</p>
                    </div>
                  )}
                </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* 详情弹窗 */}
      <Dialog open={showDetailDialog} onOpenChange={setShowDetailDialog}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center">
              <Route className="w-5 h-5 mr-2" />
              {selectedRoute?.name} 详细信息
            </DialogTitle>
            <DialogDescription>
              {selectedRoute && (
                <>
                  {selectedRoute.squads.join(", ")} | {selectedRoute.routes.join(", ")} | 
                  {selectedRoute.trainCount}车次 | {selectedRoute.totalDistance}km
                </>
              )}
            </DialogDescription>
          </DialogHeader>

          {selectedRoute && (
            <div className="space-y-4">
              {/* 基本信息 */}
              <div className="grid grid-cols-3 gap-4 p-4 bg-gray-50 rounded-lg">
                <div>
                  <div className="text-sm text-gray-600">交路类型</div>
                  <div className="font-medium">{selectedRoute.trainType}</div>
                </div>
                <div>
                  <div className="text-sm text-gray-600">车次数量</div>
                  <div className="font-medium">{selectedRoute.trainCount}个</div>
                </div>
                <div>
                  <div className="text-sm text-gray-600">总里程</div>
                  <div className="font-medium">{selectedRoute.totalDistance}km</div>
                </div>
                <div>
                  <div className="text-sm text-gray-600">总时长</div>
                  <div className="font-medium">{formatDuration(selectedRoute.totalDuration)}</div>
                </div>
                <div>
                  <div className="text-sm text-gray-600">运行天数</div>
                  <div className="font-medium flex items-center space-x-2">
                    <span>{selectedRoute.runningDays}天</span>
                    <Badge className={getRunningDayBadgeColor(selectedRoute.currentDay, selectedRoute.runningDays)}>
                      当前第{selectedRoute.currentDay}天
                    </Badge>
                  </div>
                </div>
                <div>
                  <div className="text-sm text-gray-600">运行时段</div>
                  <div className="font-medium text-blue-600">
                    {selectedRoute.earliestDeparture} - {selectedRoute.latestArrival}
                  </div>
                </div>
                <div>
                  <div className="text-sm text-gray-600">总工时</div>
                  <div className={`font-medium flex items-center space-x-2 ${getWorkHoursColor(selectedRoute.totalWorkHours)}`}>
                    <span>{selectedRoute.totalWorkHours}小时</span>
                    <Badge variant="outline" className="text-xs">
                      {getWorkHoursLabel(selectedRoute.totalWorkHours)}
                    </Badge>
                  </div>
                </div>
                <div>
                  <div className="text-sm text-gray-600">出退乘时间</div>
                  <div className="font-medium text-purple-600">
                    {selectedRoute.runningDays >= 2 ? "2小时" : "1小时"}
                  </div>
                </div>
                <div>
                  <div className="text-sm text-gray-600">工时强度</div>
                  <div className={`font-medium ${getWorkHoursColor(selectedRoute.totalWorkHours)}`}>
                    {getWorkHoursLabel(selectedRoute.totalWorkHours)}
                  </div>
                </div>
              </div>

              {/* 运行状态说明 */}
              {selectedRoute.runningDays > 1 && (
                <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                  <h4 className="text-sm font-semibold text-blue-800 mb-2 flex items-center">
                    <Info className="w-4 h-4 mr-2" />
                    跨夜交路运行说明
                  </h4>
                  <div className="text-sm text-blue-700 space-y-1">
                    <p>• 该交路跨越 {selectedRoute.runningDays} 天运行，从 {selectedRoute.earliestDeparture} 开始至次日 {selectedRoute.latestArrival} 结束</p>
                    <p>• 当前处于运行第 {selectedRoute.currentDay} 天</p>
                    <p>• 第2天的车次在表格中以蓝色背景标识</p>
                  </div>
                </div>
              )}

              {/* 工时分解说明 */}
              <div className="p-4 bg-yellow-50 rounded-lg border border-yellow-200">
                <h4 className="text-sm font-semibold text-yellow-800 mb-2 flex items-center">
                  <Clock className="w-4 h-4 mr-2" />
                  总工时计算分解
                </h4>
                <div className="text-sm text-yellow-700 space-y-1">
                  <p>• <strong>车次运行时间</strong>：{formatDuration(selectedRoute.totalDuration)}</p>
                  <p>• <strong>折返时间</strong>：{trainDetails.reduce((sum, train) => sum + (train.turnAroundTime || 0), 0)}分钟</p>
                  <p>• <strong>出退乘时间</strong>：{selectedRoute.runningDays >= 2 ? "2小时" : "1小时"} (根据运行天数确定)</p>
                  <p>• <strong>总工时</strong>：<span className={getWorkHoursColor(selectedRoute.totalWorkHours)}>{selectedRoute.totalWorkHours}小时 ({getWorkHoursLabel(selectedRoute.totalWorkHours)})</span></p>
                </div>
              </div>

              {/* 接续时间说明 */}
              <div className="p-4 bg-gray-50 rounded-lg border border-gray-200">
                <h4 className="text-sm font-semibold text-gray-800 mb-2 flex items-center">
                  <Clock className="w-4 h-4 mr-2" />
                  接续时间与折返时间说明
                </h4>
                <div className="text-sm text-gray-700 space-y-1">
                  <p>• <strong>接续时间</strong>：当前车次发车时间与前一车次到站时间的间隔</p>
                  <p>• <strong>折返时间</strong>：等于接续时间，但最大不超过30分钟</p>
                  <p>• 颜色标识：<span className="text-red-600">红色(&lt;10分钟)</span> <span className="text-yellow-600">黄色(10-20分钟)</span> <span className="text-green-600">绿色(&gt;20分钟)</span></p>
                </div>
              </div>

              {/* 车次详情表格 */}
              <div>
                <h4 className="text-lg font-semibold mb-3 flex items-center">
                  <Clock className="w-5 h-5 mr-2" />
                  车次时刻表
                  {selectedRoute.runningDays > 1 && (
                    <Badge variant="outline" className="ml-2 text-xs">
                      跨{selectedRoute.runningDays}天运行
                    </Badge>
                  )}
                </h4>
                {trainDetails.length > 0 ? (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>车次</TableHead>
                        <TableHead>始发站</TableHead>
                        <TableHead>终到站</TableHead>
                        <TableHead>始发时间</TableHead>
                        <TableHead>终到时间</TableHead>
                        <TableHead>里程</TableHead>
                        <TableHead>时长</TableHead>
                        <TableHead>运行天</TableHead>
                        <TableHead>接续时间</TableHead>
                        <TableHead>折返时间</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {trainDetails.map((train, index) => (
                        <TableRow key={`train-${train.trainNumber}-${train.departureTime}-${index}`} className={train.runningDay === 2 ? "bg-blue-50" : ""}>
                          <TableCell className="font-medium">{train.trainNumber}</TableCell>
                          <TableCell>{train.originStation}</TableCell>
                          <TableCell>{train.destinationStation}</TableCell>
                          <TableCell>{train.departureTime}</TableCell>
                          <TableCell>{train.arrivalTime}</TableCell>
                          <TableCell>{train.distance}km</TableCell>
                          <TableCell>{train.duration}分钟</TableCell>
                          <TableCell>
                            <Badge
                              variant={train.runningDay === 1 ? "default" : "secondary"}
                              className={train.runningDay === 1 ? "bg-green-100 text-green-800" : "bg-blue-100 text-blue-800"}
                            >
                              第{train.runningDay}天
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <span className={getConnectionTimeColor(train.connectionTime)}>
                              {formatMinutes(train.connectionTime)}
                            </span>
                          </TableCell>
                          <TableCell>
                            <span className={getConnectionTimeColor(train.turnAroundTime)}>
                              {formatMinutes(train.turnAroundTime)}
                            </span>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    <Info className="w-12 h-12 mx-auto mb-4 text-gray-300" />
                    <p>暂无详细时刻表数据</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
