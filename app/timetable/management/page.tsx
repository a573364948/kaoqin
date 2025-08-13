"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Train, MapPin, Wrench, Plus, Edit, Trash2 } from "lucide-react"

interface TrainType {
  id: number
  type_code: string
  type_name: string
  description: string
}

interface Station {
  id: number
  station_name: string
  station_code: string
  province: string
  city: string
  is_major_station: boolean
}

export default function TimetableManagementPage() {
  const [trainTypes, setTrainTypes] = useState<TrainType[]>([])
  const [stations, setStations] = useState<Station[]>([])
  const [loading, setLoading] = useState(false)

  // 获取车型列表
  const fetchTrainTypes = async () => {
    setLoading(true)
    try {
      const response = await fetch('/api/timetable/train-types')
      if (response.ok) {
        const data = await response.json()
        setTrainTypes(data.trainTypes || [])
      }
    } catch (error) {
      console.error('Error fetching train types:', error)
    } finally {
      setLoading(false)
    }
  }

  // 获取站点列表
  const fetchStations = async () => {
    setLoading(true)
    try {
      const response = await fetch('/api/timetable/stations')
      if (response.ok) {
        const data = await response.json()
        setStations(data.stations || [])
      }
    } catch (error) {
      console.error('Error fetching stations:', error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchTrainTypes()
    fetchStations()
  }, [])

  return (
    <div className="w-full">
          <Tabs defaultValue="train-types" className="w-full">
            <TabsList>
              <TabsTrigger value="train-types">车型管理</TabsTrigger>
              <TabsTrigger value="stations">站点管理</TabsTrigger>
              <TabsTrigger value="statistics">数据统计</TabsTrigger>
            </TabsList>

            {/* 车型管理 */}
            <TabsContent value="train-types">
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="flex items-center">
                        <Train className="w-5 h-5 mr-2" />
                        车型管理
                      </CardTitle>
                      <CardDescription>
                        管理列车车型信息
                      </CardDescription>
                    </div>
                    <Button>
                      <Plus className="w-4 h-4 mr-2" />
                      添加车型
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  {loading ? (
                    <div className="text-center py-8">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                      <p className="mt-2 text-gray-600">加载中...</p>
                    </div>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>车型代码</TableHead>
                          <TableHead>车型名称</TableHead>
                          <TableHead>描述</TableHead>
                          <TableHead>操作</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {trainTypes.map((trainType) => (
                          <TableRow key={trainType.id}>
                            <TableCell className="font-medium">
                              {trainType.type_code}
                            </TableCell>
                            <TableCell>{trainType.type_name}</TableCell>
                            <TableCell>{trainType.description || '-'}</TableCell>
                            <TableCell>
                              <div className="flex space-x-2">
                                <Button variant="outline" size="sm">
                                  <Edit className="w-4 h-4" />
                                </Button>
                                <Button variant="outline" size="sm">
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                  
                  {trainTypes.length === 0 && !loading && (
                    <div className="text-center py-8 text-gray-500">
                      暂无车型数据
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* 站点管理 */}
            <TabsContent value="stations">
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="flex items-center">
                        <MapPin className="w-5 h-5 mr-2" />
                        站点管理
                      </CardTitle>
                      <CardDescription>
                        管理铁路站点信息
                      </CardDescription>
                    </div>
                    <Button>
                      <Plus className="w-4 h-4 mr-2" />
                      添加站点
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  {loading ? (
                    <div className="text-center py-8">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                      <p className="mt-2 text-gray-600">加载中...</p>
                    </div>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>站点名称</TableHead>
                          <TableHead>站点代码</TableHead>
                          <TableHead>省份</TableHead>
                          <TableHead>城市</TableHead>
                          <TableHead>重要站点</TableHead>
                          <TableHead>操作</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {stations.map((station) => (
                          <TableRow key={station.id}>
                            <TableCell className="font-medium">
                              {station.station_name}
                            </TableCell>
                            <TableCell>{station.station_code || '-'}</TableCell>
                            <TableCell>{station.province || '-'}</TableCell>
                            <TableCell>{station.city || '-'}</TableCell>
                            <TableCell>
                              <Badge variant={station.is_major_station ? "default" : "secondary"}>
                                {station.is_major_station ? '是' : '否'}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <div className="flex space-x-2">
                                <Button variant="outline" size="sm">
                                  <Edit className="w-4 h-4" />
                                </Button>
                                <Button variant="outline" size="sm">
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                  
                  {stations.length === 0 && !loading && (
                    <div className="text-center py-8 text-gray-500">
                      暂无站点数据
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* 数据统计 */}
            <TabsContent value="statistics">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">
                      总列车数
                    </CardTitle>
                    <Train className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">0</div>
                    <p className="text-xs text-muted-foreground">
                      已导入的列车计划
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">
                      车型种类
                    </CardTitle>
                    <Wrench className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{trainTypes.length}</div>
                    <p className="text-xs text-muted-foreground">
                      不同的车型
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">
                      站点数量
                    </CardTitle>
                    <MapPin className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{stations.length}</div>
                    <p className="text-xs text-muted-foreground">
                      铁路站点
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">
                      重要站点
                    </CardTitle>
                    <MapPin className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">
                      {stations.filter(s => s.is_major_station).length}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      主要枢纽站
                    </p>
                  </CardContent>
                </Card>
              </div>

              <Card className="mt-6">
                <CardHeader>
                  <CardTitle>数据概览</CardTitle>
                  <CardDescription>
                    系统中的时刻表数据统计信息
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between p-4 border rounded-lg">
                      <div>
                        <h4 className="font-medium">最近导入</h4>
                        <p className="text-sm text-gray-600">暂无导入记录</p>
                      </div>
                      <Badge variant="outline">待导入</Badge>
                    </div>
                    
                    <div className="flex items-center justify-between p-4 border rounded-lg">
                      <div>
                        <h4 className="font-medium">数据完整性</h4>
                        <p className="text-sm text-gray-600">检查数据的完整性和一致性</p>
                      </div>
                      <Button variant="outline" size="sm">
                        检查数据
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
    </div>
  )
}
