"use client"

import { useState, useEffect } from "react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Settings, Bell, RefreshCw, User, ChevronDown, Search, Train, Clock, MapPin, Eye, Info } from "lucide-react"

interface TrainInfo {
  id: number
  train_number: string
  start_date: string
  end_date: string
  squad_names: string
  origin_station: string
  destination_station: string
  departure_time: string
  arrival_time: string
  train_type_code: string
  speed_level: string
  operation_pattern: string
  distance_km: number
  duration_minutes: number
  is_overnight_train: boolean
}

interface Squad {
  squad_name: string
  train_count: number
  overnight_count: number
}

interface TrainStation {
  id: number
  station_sequence: number
  station_name: string
  arrival_time: string
  departure_time: string
  distance_km: number
  is_overnight_station: boolean
}

export default function TimetableQueryPage() {
  const [trains, setTrains] = useState<TrainInfo[]>([])
  const [selectedTrain, setSelectedTrain] = useState<TrainInfo | null>(null)
  const [trainStations, setTrainStations] = useState<TrainStation[]>([])
  const [squads, setSquads] = useState<Squad[]>([])
  const [loading, setLoading] = useState(false)
  const [searchTerm, setSearchTerm] = useState("")
  const [speedFilter, setSpeedFilter] = useState("all")
  const [squadFilter, setSquadFilter] = useState("all")
  const [overnightFilter, setOvernightFilter] = useState("all")
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [totalTrains, setTotalTrains] = useState(0)
  const [dialogOpen, setDialogOpen] = useState(false)
  const pageSize = 20

  // 获取担当车队列表
  const fetchSquads = async () => {
    try {
      const response = await fetch('/api/timetable/squads')
      if (response.ok) {
        const data = await response.json()
        setSquads(data.squads || [])
      }
    } catch (error) {
      console.error('Error fetching squads:', error)
    }
  }

  // 获取列车列表
  const fetchTrains = async (page = 1) => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (searchTerm) params.append('search', searchTerm)
      if (speedFilter !== 'all') params.append('speed_level', speedFilter)
      if (squadFilter !== 'all') params.append('squad_name', squadFilter)
      if (overnightFilter !== 'all') params.append('is_overnight', overnightFilter)
      params.append('page', page.toString())
      params.append('limit', pageSize.toString())

      const response = await fetch(`/api/timetable/trains?${params.toString()}`)
      if (response.ok) {
        const data = await response.json()
        setTrains(data.trains || [])
        setTotalTrains(data.pagination?.total || 0)
        setTotalPages(data.pagination?.totalPages || 1)
        setCurrentPage(page)
      }
    } catch (error) {
      console.error('Error fetching trains:', error)
    } finally {
      setLoading(false)
    }
  }

  // 获取列车站点信息
  const fetchTrainStations = async (trainId: number) => {
    try {
      const response = await fetch(`/api/timetable/trains/${trainId}/stations`)
      if (response.ok) {
        const data = await response.json()
        setTrainStations(data.stations || [])
      }
    } catch (error) {
      console.error('Error fetching train stations:', error)
    }
  }

  // 处理查看详情
  const handleViewDetails = async (train: TrainInfo) => {
    setSelectedTrain(train)
    await fetchTrainStations(train.id)
    setDialogOpen(true)
  }

  // 格式化时间显示
  const formatTime = (timeStr: string) => {
    if (!timeStr) return '--'
    const time = parseFloat(timeStr)
    const hours = Math.floor(time / 100)
    const minutes = time % 100
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`
  }

  // 格式化持续时间
  const formatDuration = (minutes: number) => {
    const hours = Math.floor(minutes / 60)
    const mins = minutes % 60
    return `${hours}小时${mins}分钟`
  }

  useEffect(() => {
    fetchSquads()
  }, [])

  useEffect(() => {
    fetchTrains(1)
    setCurrentPage(1)
    // 设置初始时间戳，避免hydration错误
    if (!lastUpdated) {
      setLastUpdated(new Date())
    }
  }, [searchTerm, speedFilter, squadFilter, overnightFilter])

  const handleRefresh = () => {
    fetchTrains(currentPage)
    setLastUpdated(new Date())
  }

  return (
    <div className="w-full">


          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center">
                    <Train className="w-5 h-5 mr-2" />
                    列车时刻表
                  </CardTitle>
                  <CardDescription>
                    共 {totalTrains} 个列车计划，当前第 {currentPage} 页，共 {totalPages} 页
                  </CardDescription>
                </div>
                <div className="text-sm text-gray-500">
                  最后更新：{lastUpdated ? lastUpdated.toLocaleString() : '--'}
                </div>
              </div>
              
              {/* 搜索和筛选 */}
              <div className="space-y-3 mt-4">
                <div className="flex space-x-3">
                  <div className="flex-1">
                    <Input
                      placeholder="搜索车次、始发站、终到站..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="w-full"
                    />
                  </div>
                  <Select value={speedFilter} onValueChange={setSpeedFilter}>
                    <SelectTrigger className="w-32">
                      <SelectValue placeholder="速度等级" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">全部</SelectItem>
                      <SelectItem value="高速">高速</SelectItem>
                      <SelectItem value="动车组">动车组</SelectItem>
                      <SelectItem value="城际">城际</SelectItem>
                      <SelectItem value="特快">特快</SelectItem>
                      <SelectItem value="快速">快速</SelectItem>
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
                      {squads.map((squad) => (
                        <SelectItem key={squad.squad_name} value={squad.squad_name}>
                          {squad.squad_name} ({squad.train_count}列车)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Select value={overnightFilter} onValueChange={setOvernightFilter}>
                    <SelectTrigger className="w-32">
                      <SelectValue placeholder="跨夜车" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">全部</SelectItem>
                      <SelectItem value="true">跨夜车</SelectItem>
                      <SelectItem value="false">普通车</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="text-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                  <p className="mt-2 text-gray-600">加载中...</p>
                </div>
              ) : (
                <div>
                  {/* 列车表格 */}
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>车次</TableHead>
                        <TableHead>始发站</TableHead>
                        <TableHead>终到站</TableHead>
                        <TableHead>始发时间</TableHead>
                        <TableHead>终到时间</TableHead>
                        <TableHead>速度等级</TableHead>
                        <TableHead>担当车队</TableHead>
                        <TableHead>操作</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {trains.map((train) => (
                        <TableRow key={train.id}>
                          <TableCell className="font-medium">
                            <div className="flex items-center space-x-2">
                              <span>{train.train_number}</span>
                              {train.is_overnight_train && (
                                <Badge variant="secondary" className="text-xs">
                                  跨夜
                                </Badge>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>{train.origin_station}</TableCell>
                          <TableCell>{train.destination_station}</TableCell>
                          <TableCell>{formatTime(train.departure_time)}</TableCell>
                          <TableCell>{formatTime(train.arrival_time)}</TableCell>
                          <TableCell>
                            <Badge variant="outline">
                              {train.speed_level || '未知'}
                            </Badge>
                          </TableCell>
                          <TableCell>{train.squad_names}</TableCell>
                          <TableCell>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleViewDetails(train)}
                            >
                              <Eye className="w-4 h-4 mr-1" />
                              详情
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  
                  {/* 分页控件 */}
                  {totalPages > 1 && (
                    <div className="flex items-center justify-between mt-4">
                      <div className="text-sm text-gray-600">
                        显示第 {(currentPage - 1) * pageSize + 1} - {Math.min(currentPage * pageSize, totalTrains)} 条，共 {totalTrains} 条
                      </div>
                      <div className="flex items-center space-x-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => fetchTrains(currentPage - 1)}
                          disabled={currentPage <= 1}
                        >
                          上一页
                        </Button>
                        <span className="text-sm">
                          第 {currentPage} 页，共 {totalPages} 页
                        </span>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => fetchTrains(currentPage + 1)}
                          disabled={currentPage >= totalPages}
                        >
                          下一页
                        </Button>
                      </div>
                    </div>
                  )}
                  
                  {trains.length === 0 && (
                    <div className="text-center py-8 text-gray-500">
                      <Train className="w-12 h-12 mx-auto mb-4 text-gray-300" />
                      <p>暂无列车数据</p>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* 详情弹窗 */}
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle className="flex items-center">
                  <Train className="w-5 h-5 mr-2" />
                  {selectedTrain?.train_number} 详细时刻表
                </DialogTitle>
                <DialogDescription>
                  {selectedTrain && (
                    <>
                      {selectedTrain.origin_station} → {selectedTrain.destination_station} |
                      {formatDuration(selectedTrain.duration_minutes)} |
                      {selectedTrain.distance_km}公里
                    </>
                  )}
                </DialogDescription>
              </DialogHeader>

              {selectedTrain && (
                <div className="space-y-4">
                  {/* 基本信息 */}
                  <div className="grid grid-cols-2 gap-4 p-4 bg-gray-50 rounded-lg">
                    <div>
                      <div className="text-sm text-gray-600">车型</div>
                      <div className="font-medium">{selectedTrain.train_type_code}</div>
                    </div>
                    <div>
                      <div className="text-sm text-gray-600">开行规律</div>
                      <div className="font-medium">{selectedTrain.operation_pattern}</div>
                    </div>
                    <div>
                      <div className="text-sm text-gray-600">担当车队</div>
                      <div className="font-medium">{selectedTrain.squad_names || '未指定'}</div>
                    </div>
                    <div>
                      <div className="text-sm text-gray-600">运行日期</div>
                      <div className="font-medium text-sm">
                        {selectedTrain.start_date} 至 {selectedTrain.end_date}
                      </div>
                    </div>
                  </div>

                  {/* 停靠站时刻表 */}
                  <div>
                    <h4 className="font-semibold mb-3 flex items-center">
                      <MapPin className="w-4 h-4 mr-2" />
                      停靠站时刻 ({trainStations.length} 个站点)
                    </h4>
                    {trainStations.length === 0 ? (
                      <div className="text-center py-8 text-gray-500">
                        <MapPin className="w-12 h-12 mx-auto mb-4 text-gray-300" />
                        <p>暂无站点数据</p>
                        <p className="text-sm mt-2">该列车可能没有导入详细的停靠站信息</p>
                      </div>
                    ) : (
                      <div className="max-h-64 overflow-y-auto">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>站序</TableHead>
                              <TableHead>站名</TableHead>
                              <TableHead>到站</TableHead>
                              <TableHead>发车</TableHead>
                              <TableHead>里程</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {trainStations.map((station) => (
                              <TableRow key={station.id}>
                                <TableCell>{station.station_sequence}</TableCell>
                                <TableCell className="font-medium">
                                  {station.station_name}
                                  {!!station.is_overnight_station && (
                                    <Badge variant="outline" className="ml-2 text-xs">过夜</Badge>
                                  )}
                                </TableCell>
                                <TableCell>{formatTime(station.arrival_time)}</TableCell>
                                <TableCell>{formatTime(station.departure_time)}</TableCell>
                                <TableCell>{station.distance_km}km</TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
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
