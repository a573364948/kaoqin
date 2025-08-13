"use client"

import { useState, useEffect, useRef } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Calculator, Search, Clock, Train, Info, Plus, X } from "lucide-react"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"

interface TrainRoute {
  id: string
  name: string
  trainNumbers: string[]
  totalWorkHours: number
  description?: string
}

interface WorkHoursDetail {
  trainNumber: string
  departureTime: string
  arrivalTime: string
  runningTime: number
  turnoverTime: number
  workHours: number
}

interface CalculationResult {
  route: TrainRoute
  details: WorkHoursDetail[]
  totalWorkHours: number
  totalRunningTime: number
  totalTurnoverTime: number
  onDutyTime: number
  offDutyTime: number
}

export default function RouteWorkHoursCalculatorPage() {
  const [searchMode, setSearchMode] = useState<'existing' | 'custom'>('existing')
  const [searchQuery, setSearchQuery] = useState('')
  const [customTrains, setCustomTrains] = useState<string[]>([''])
  const [searchResults, setSearchResults] = useState<TrainRoute[]>([])
  const [selectedRoute, setSelectedRoute] = useState<TrainRoute | null>(null)
  const [calculationResult, setCalculationResult] = useState<CalculationResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // 车次联想推荐相关状态
  const [activeSuggestionIndex, setActiveSuggestionIndex] = useState<number | null>(null)
  const [suggestionsByIndex, setSuggestionsByIndex] = useState<Record<number, string[]>>({})
  const suggestionTimersRef = useRef<Record<number, any>>({})

  // 粘贴解析
  const [pastedText, setPastedText] = useState("")

  // 子交路选择
  const [selectedSet, setSelectedSet] = useState<Set<string>>(new Set())

  // 格式化时间显示 - 将4位数字格式转换为HH:MM格式
  const formatTime = (timeStr: string) => {
    if (!timeStr) return '--'

    // 如果已经是HH:MM格式，直接返回
    if (timeStr.includes(':')) return timeStr

    // 处理4位数字格式（如1535 -> 15:35）
    const timeNum = parseInt(timeStr)
    if (isNaN(timeNum)) return timeStr

    const hours = Math.floor(timeNum / 100)
    const minutes = timeNum % 100

    // 验证时间有效性
    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
      return timeStr
    }

    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`
  }

  // 搜索现有交路
  const handleSearchExisting = async (query: string) => {
    if (!query.trim()) {
      setSearchResults([])
      return
    }

    setLoading(true)
    setError(null)

    try {
      const response = await fetch(`/api/timetable/route-search?q=${encodeURIComponent(query)}&limit=10`)
      const result = await response.json()

      if (result.success) {
        setSearchResults(result.data)
      } else {
        setError(result.error || '搜索失败')
        setSearchResults([])
      }
    } catch (err) {
      setError('搜索失败，请重试')
      setSearchResults([])
    } finally {
      setLoading(false)
    }
  }

  // 实时搜索防抖
  useEffect(() => {
    if (searchMode !== 'existing') return

    const timeoutId = setTimeout(() => {
      handleSearchExisting(searchQuery)
    }, 300) // 300ms 防抖延迟

    return () => clearTimeout(timeoutId)
  }, [searchQuery, searchMode])

  // 添加自定义车次
  const addCustomTrain = () => {
    setCustomTrains([...customTrains, ''])
  }

  // 删除自定义车次
  const removeCustomTrain = (index: number) => {
    if (customTrains.length > 1) {
      setCustomTrains(customTrains.filter((_, i) => i !== index))
    }
  }

  // 验证车次格式
  const validateTrainNumber = (trainNumber: string): boolean => {
    if (!trainNumber.trim()) return false
    // 基本格式验证：字母开头，后跟数字
    const pattern = /^[A-Za-z]\d+$/
    return pattern.test(trainNumber.trim())
  }

  const normalizeTrainNumber = (raw: string): string => {
    if (!raw) return raw
    let s = String(raw).toUpperCase().trim()
    // 去掉前导 0（如 0D6676 -> D6676）
    if (s.startsWith('0')) s = s.slice(1)
    return s
  }

  const parsePastedTrains = (text: string): string[] => {
    const tokens = text
      .replace(/\u3000/g, ' ') // 全角空格
      .replace(/[\t\n\r\/\\,;]+/g, ' ') // 常见分隔符
      .split(/\s+/)
      .filter(Boolean)
      .map(normalizeTrainNumber)
    // 去重，保持顺序
    const seen = new Set<string>()
    const result: string[] = []
    for (const t of tokens) {
      if (!seen.has(t) && validateTrainNumber(t)) {
        seen.add(t)
        result.push(t)
      }
    }
    return result
  }

  // 更新自定义车次
  const updateCustomTrain = (index: number, value: string) => {
    const updated = [...customTrains]
    updated[index] = value.toUpperCase() // 自动转换为大写
    setCustomTrains(updated)

    // 输入变更时，触发联想推荐（防抖）
    triggerSuggestionsFetch(index, updated[index])
  }

  // 触发获取建议（带防抖）
  const triggerSuggestionsFetch = (index: number, query: string) => {
    // 清理之前的计时器
    if (suggestionTimersRef.current[index]) {
      clearTimeout(suggestionTimersRef.current[index])
    }
    suggestionTimersRef.current[index] = setTimeout(() => {
      fetchTrainSuggestions(index, query)
    }, 250)
  }

  // 获取列车号联想建议
  const fetchTrainSuggestions = async (index: number, query: string) => {
    const text = (query || '').trim()
    if (!text) {
      setSuggestionsByIndex(prev => ({ ...prev, [index]: [] }))
      return
    }
    try {
      const params = new URLSearchParams()
      params.append('search', text)
      params.append('limit', '10')
      params.append('page', '1')
      const res = await fetch(`/api/timetable/trains?${params.toString()}`)
      if (!res.ok) {
        setSuggestionsByIndex(prev => ({ ...prev, [index]: [] }))
        return
      }
      const data = await res.json()
      const trains: Array<{ train_number: string }> = data?.trains || []
      // 去重并仅保留包含关系（子串匹配，忽略大小写）
      const inputUpper = text.toUpperCase()
      const numbers = Array.from(new Set(
        trains
          .map(t => (t?.train_number || '').toUpperCase())
          .filter(n => n && n.includes(inputUpper))
      ))
      setSuggestionsByIndex(prev => ({ ...prev, [index]: numbers.slice(0, 10) }))
    } catch {
      setSuggestionsByIndex(prev => ({ ...prev, [index]: [] }))
    }
  }

  // 选中建议项
  const handleSelectSuggestion = (index: number, value: string) => {
    const updated = [...customTrains]
    updated[index] = value
    setCustomTrains(updated)
    setSuggestionsByIndex(prev => ({ ...prev, [index]: [] }))
    setActiveSuggestionIndex(null)
  }

  const calculateFromTrainNumbers = async (trainNumbers: string[], routeName: string, routeId?: string, route?: TrainRoute) => {
    setLoading(true)
    setError(null)

    try {
      if (trainNumbers.length === 0) {
        setError('请输入至少一个车次')
        return
      }

      // 调用工时计算API
      const response = await fetch('/api/timetable/calculate-work-hours', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          trainNumbers,
          routeName,
          routeId
        })
      })

      const result = await response.json()

      if (result.success) {
        const data = result.data

        // 转换API返回的数据格式
        const details: WorkHoursDetail[] = data.details.map((detail: any) => ({
          trainNumber: detail.trainNumber,
          departureTime: detail.departureTime,
          arrivalTime: detail.arrivalTime,
          runningTime: detail.runningTime / 60, // 转换为小时
          turnoverTime: detail.turnoverTime / 60, // 转换为小时
          workHours: detail.workHours
        }))

        const payload: CalculationResult = {
          route: route || {
            id: 'custom',
            name: routeName,
            trainNumbers,
            totalWorkHours: data.summary.totalWorkHours
          },
          details,
          totalWorkHours: data.summary.totalWorkHours,
          totalRunningTime: data.summary.totalRunningTime / 60, // 转换为小时
          totalTurnoverTime: data.summary.totalTurnoverTime / 60, // 转换为小时
          onDutyTime: data.summary.onDutyTime / 60, // 转换为小时
          offDutyTime: data.summary.onDutyTime / 60 // 使用相同值
        }
        setCalculationResult(payload)
        // 默认选择全部车次
        setSelectedSet(new Set(payload.route.trainNumbers))
      } else {
        setError(result.error || '计算失败')
      }
    } catch (err) {
      setError('计算失败，请重试')
    } finally {
      setLoading(false)
    }
  }

  // 计算工时（现有入口保持兼容）
  const calculateWorkHours = async (route?: TrainRoute) => {
    if (searchMode === 'existing' && route) {
      setSelectedRoute(route)
      return calculateFromTrainNumbers(route.trainNumbers, route.name, route.id, route)
    }
    const trains = customTrains.filter(t => t.trim()).map(normalizeTrainNumber)
    const invalid = trains.filter(t => !validateTrainNumber(t))
    if (invalid.length > 0) {
      setError(`车次格式不正确: ${invalid.join(', ')}`)
      return
    }
    setSelectedRoute({ id: 'custom', name: '自定义交路', trainNumbers: trains, totalWorkHours: 0 })
    return calculateFromTrainNumbers(trains, '自定义交路')
  }

  const handleParseAndCalculate = async () => {
    const parsed = parsePastedTrains(pastedText)
    if (parsed.length === 0) {
      setError('未解析到有效车次，请检查格式')
      return
    }
    setCustomTrains(parsed)
    setSelectedRoute({ id: 'custom', name: '自定义交路', trainNumbers: parsed, totalWorkHours: 0 })
    await calculateFromTrainNumbers(parsed, '自定义交路')
  }

  const handleSubsetRecalculate = async () => {
    if (!calculationResult) return
    const baseOrder = calculationResult.route.trainNumbers
    const subset = baseOrder.filter(t => selectedSet.has(t))
    if (subset.length === 0) {
      setError('请选择至少一个车次用于子交路计算')
      return
    }
    try {
      setLoading(true)
      const res = await fetch('/api/timetable/calculate-subset-work-hours', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ baseTrainNumbers: baseOrder, subsetTrainNumbers: subset })
      })
      const json = await res.json()
      if (!json?.success) {
        setError(json?.error || '子交路计算失败')
        return
      }
      // 仅更新“总工时”等汇总，不丢失原明细与路由，以便对比
      setCalculationResult(prev => prev ? {
        ...prev,
        route: { ...prev.route, name: '子交路', trainNumbers: baseOrder },
        totalWorkHours: json.data.totalWorkHours,
        // 其他项保持不变，避免把未选车次的明细删除
      } : prev)
    } catch (e) {
      setError('子交路计算失败')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* 页面标题 */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">交路工时查询器</h1>
          <p className="text-muted-foreground">
            搜索已有交路或自定义车次组合，自动计算工时
          </p>
        </div>
        <Calculator className="h-8 w-8 text-muted-foreground" />
      </div>

      {/* 查询模式选择 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Search className="h-5 w-5" />
            查询模式
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4 mb-4">
            <Button
              variant={searchMode === 'existing' ? 'default' : 'outline'}
              onClick={() => setSearchMode('existing')}
              className="flex items-center gap-2"
            >
              <Train className="h-4 w-4" />
              搜索现有交路
            </Button>
            <Button
              variant={searchMode === 'custom' ? 'default' : 'outline'}
              onClick={() => setSearchMode('custom')}
              className="flex items-center gap-2"
            >
              <Plus className="h-4 w-4" />
              自定义车次
            </Button>
          </div>

          {searchMode === 'existing' ? (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>搜索交路</Label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="输入交路名称或车次号，实时搜索..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10"
                  />
                  {loading && (
                    <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                      <div className="animate-spin h-4 w-4 border-2 border-primary border-t-transparent rounded-full"></div>
                    </div>
                  )}
                </div>
                {searchQuery.trim() && !loading && searchResults.length === 0 && (
                  <p className="text-sm text-muted-foreground">未找到匹配的交路</p>
                )}
              </div>

              {searchResults.length > 0 && (
                <div className="space-y-2">
                  <Label>搜索结果 ({searchResults.length})</Label>
                  {searchResults.map((route) => (
                    <Card key={route.id} className="cursor-pointer hover:bg-muted/50 transition-colors" onClick={() => calculateWorkHours(route)}>
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <h4 className="font-medium">{route.name}</h4>
                            <p className="text-sm text-muted-foreground">{route.description}</p>
                            <div className="flex gap-1 mt-2">
                              {route.trainNumbers.map((train) => (
                                <Badge key={train} variant="secondary">{train}</Badge>
                              ))}
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-lg font-bold">{route.totalWorkHours}h</div>
                            <div className="text-sm text-muted-foreground">预估工时</div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <Label>粘贴车次列表</Label>
                <p className="text-sm text-muted-foreground mt-1">支持空格/换行/制表符/斜杠分隔；会自动去重并规范化（去前导0、转大写）</p>
                <Textarea
                  value={pastedText}
                  onChange={(e) => setPastedText(e.target.value)}
                  placeholder="如：0D6676\tD6676 G487\tG488 G491 G492 G489 G490 G8825 G8826"
                  className="mt-2 min-h-[100px]"
                />
                <div className="mt-2 flex gap-2">
                  <Button variant="outline" onClick={handleParseAndCalculate} disabled={loading}>
                    {loading ? '解析中...' : '解析并计算'}
                  </Button>
                </div>
              </div>

              <Separator />

              <div>
                <Label>自定义车次组合（逐个输入，可选）</Label>
                <p className="text-sm text-muted-foreground mt-1">请输入车次号，如：G1、D123、C456等</p>
              </div>
              {customTrains.map((train, index) => (
                <div key={index} className="flex gap-2">
                  <div className="flex-1 relative">
                    <Input
                      placeholder={`车次 ${index + 1} (如: G1)`}
                      value={train}
                      onChange={(e) => updateCustomTrain(index, e.target.value)}
                      onFocus={() => {
                        setActiveSuggestionIndex(index)
                        triggerSuggestionsFetch(index, train)
                      }}
                      onBlur={() => {
                        // 延迟隐藏以保证点击建议项生效
                        setTimeout(() => {
                          setActiveSuggestionIndex(prev => (prev === index ? null : prev))
                        }, 150)
                      }}
                      className={train.trim() && !validateTrainNumber(train) ? 'border-red-500' : ''}
                    />
                    {activeSuggestionIndex === index && (suggestionsByIndex[index]?.length || 0) > 0 && (
                      <div className="absolute z-50 left-0 right-0 mt-1 max-h-60 overflow-auto rounded-md border bg-white shadow">
                        {suggestionsByIndex[index]!.map((s) => (
                          <button
                            key={`${index}-${s}`}
                            type="button"
                            className="w-full text-left px-3 py-2 hover:bg-gray-100"
                            onMouseDown={(e) => {
                              e.preventDefault()
                              handleSelectSuggestion(index, s)
                            }}
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                    )}
                    {train.trim() && !validateTrainNumber(train) && (
                      <p className="text-sm text-red-500 mt-1">
                        车次格式不正确，应为字母+数字格式
                      </p>
                    )}
                  </div>
                  {customTrains.length > 1 && (
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => removeCustomTrain(index)}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              ))}
              <div className="flex gap-2">
                <Button variant="outline" onClick={addCustomTrain}>
                  <Plus className="h-4 w-4 mr-2" />
                  添加车次
                </Button>
                <Button onClick={() => calculateWorkHours()} disabled={loading}>
                  {loading ? '计算中...' : '计算工时'}
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 错误提示 */}
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* 计算结果 */}
      {calculationResult && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5" />
              工时计算结果
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              {/* 交路信息 */}
              <div>
                <h4 className="font-medium mb-2">{calculationResult.route.name}</h4>
                <div className="flex gap-1">
                  {calculationResult.route.trainNumbers.map((train) => (
                    <Badge key={train} variant="secondary">{train}</Badge>
                  ))}
                </div>
              </div>

              <Separator />

              {/* 工时汇总 */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="text-center">
                  <div className="text-2xl font-bold text-blue-600">{calculationResult.totalWorkHours.toFixed(1)}h</div>
                  <div className="text-sm text-muted-foreground">总工时</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-green-600">{calculationResult.totalRunningTime.toFixed(1)}h</div>
                  <div className="text-sm text-muted-foreground">运行时间</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-orange-600">{calculationResult.totalTurnoverTime.toFixed(1)}h</div>
                  <div className="text-sm text-muted-foreground">折返时间</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-purple-600">{calculationResult.onDutyTime.toFixed(1)}h</div>
                  <div className="text-sm text-muted-foreground">出退乘时间</div>
                </div>
              </div>

              <Separator />

              {/* 子交路选择与重算 */}
              <div className="space-y-2">
                <h4 className="font-medium">选择子交路</h4>
                <div className="flex flex-wrap gap-3">
                  {calculationResult.route.trainNumbers.map((t) => (
                    <label key={`sel-${t}`} className="flex items-center gap-2 border rounded px-2 py-1">
                      <Checkbox
                        checked={selectedSet.has(t)}
                        onCheckedChange={(v) => {
                          const next = new Set(selectedSet)
                          if (v) next.add(t); else next.delete(t)
                          setSelectedSet(next)
                        }}
                      />
                      <span className="text-sm">{t}</span>
                    </label>
                  ))}
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" onClick={() => setSelectedSet(new Set(calculationResult.route.trainNumbers))}>全选</Button>
                  <Button variant="outline" onClick={() => setSelectedSet(new Set())}>全不选</Button>
                  <Button onClick={handleSubsetRecalculate}>按子交路重算</Button>
                </div>
              </div>

              {/* 详细计算过程 */}
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h4 className="font-medium">详细计算过程</h4>
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button variant="outline" size="sm">
                        <Info className="h-4 w-4 mr-2" />
                        查看详情
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-4xl">
                      <DialogHeader>
                        <DialogTitle>工时计算详情</DialogTitle>
                      </DialogHeader>
                      <div className="space-y-4">
                        <div className="overflow-x-auto">
                          <table className="w-full border-collapse border border-gray-300">
                            <thead>
                              <tr className="bg-muted">
                                <th className="border border-gray-300 p-2 text-left">车次</th>
                                <th className="border border-gray-300 p-2 text-left">发车时间</th>
                                <th className="border border-gray-300 p-2 text-left">到达时间</th>
                                <th className="border border-gray-300 p-2 text-left">运行时间</th>
                                <th className="border border-gray-300 p-2 text-left">折返时间</th>
                                <th className="border border-gray-300 p-2 text-left">小计工时</th>
                              </tr>
                            </thead>
                            <tbody>
                              {calculationResult.details.map((detail, index) => (
                                <tr key={index}>
                                  <td className="border border-gray-300 p-2">{detail.trainNumber}</td>
                                  <td className="border border-gray-300 p-2">{formatTime(detail.departureTime)}</td>
                                  <td className="border border-gray-300 p-2">{formatTime(detail.arrivalTime)}</td>
                                  <td className="border border-gray-300 p-2">{(detail.runningTime || 0).toFixed(1)}h</td>
                                  <td className="border border-gray-300 p-2">{(detail.turnoverTime || 0).toFixed(1)}h</td>
                                  <td className="border border-gray-300 p-2">{(detail.workHours || 0).toFixed(1)}h</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        <div className="bg-muted p-4 rounded-lg">
                          <h5 className="font-medium mb-2">计算说明</h5>
                          <ul className="text-sm space-y-1">
                            <li>• 总工时 = 运行时间 + 折返时间 + 出退乘时间</li>
                            <li>• 折返时间：相邻车次间的接续时间，最大30分钟</li>
                            <li>• 出退乘时间：单日交路1小时，多日交路2小时</li>
                            <li>• 运行时间：根据列车时刻表计算的实际运行时间</li>
                          </ul>
                        </div>
                      </div>
                    </DialogContent>
                  </Dialog>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {calculationResult.details.map((detail, index) => (
                    <Card key={index}>
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between mb-2">
                          <Badge variant="outline">{detail.trainNumber}</Badge>
                          <span className="font-bold">{(detail.workHours || 0).toFixed(1)}h</span>
                        </div>
                        <div className="text-sm space-y-1">
                          <div className="flex justify-between">
                            <span>发车:</span>
                            <span>{formatTime(detail.departureTime)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>到达:</span>
                            <span>{formatTime(detail.arrivalTime)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>运行:</span>
                            <span>{(detail.runningTime || 0).toFixed(1)}h</span>
                          </div>
                          {(detail.turnoverTime || 0) > 0 && (
                            <div className="flex justify-between">
                              <span>折返:</span>
                              <span>{(detail.turnoverTime || 0).toFixed(1)}h</span>
                            </div>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
