"use client"

import { useState, useMemo, useEffect, useCallback } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu"
import {
  Search,
  Download,
  Edit,
  Trash2,
  Eye,
  Calendar,
  ChevronDown,
  ChevronUp,
  X,
  Save,
  RotateCcw,
  Settings,
  Grid3X3,
  TableIcon,
  Users,
  Train,
  Plus,
  FileText,
  Clock,
  CheckCircle,
  MoreHorizontal,
  ArrowUpDown,
  SlidersHorizontal,
  Bookmark,
  History,
} from "lucide-react"
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog"

import { CalendarView } from "@/components/calendar-view"

// 定义考勤记录和分页的类型
interface AttendanceRecord {
  id: number;
  employee_name: string;
  employee_id: string;
  squad_name: string;
  team_name: string;
  squad_id?: string | number;  // 添加车队ID
  team_id?: string | number;   // 添加班组ID
  attendance_date: string;
  attendance_subject: string;
  sequence: number;
  time_range: string;
  result: string;
  clock_in_time: string | null;
  status: string;
  [key: string]: any; // 允许其他属性
}

interface PaginationState {
  page: number;
  limit: number;
  totalRecords: number;
  totalPages: number;
}

// 筛选条件类型
interface FilterConditions {
  dateRange: { start: string; end: string }
  squadId: string;
  teamId: string;
  employeeName: string
  employeeId: string
  attendanceSubject: string  // 添加考勤主体
  sequences: number[]        // 考勤序号
  results: string[]
}

export function DataManagement() {
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [pagination, setPagination] = useState<PaginationState>({
    page: 1,
    limit: 20,
    totalRecords: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const [selectedRows, setSelectedRows] = useState<number[]>([])
  const [viewMode, setViewMode] = useState("table")
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const [sortField, setSortField] = useState("")
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc")
  const [showAdvancedFilter, setShowAdvancedFilter] = useState(false)
  const [selectedRecord, setSelectedRecord] = useState<any>(null)
  const [showDetailSheet, setShowDetailSheet] = useState(false)
  const [showEditDialog, setShowEditDialog] = useState(false)
  const [editingRecord, setEditingRecord] = useState<any>(null)
  const [visibleColumns, setVisibleColumns] = useState({
    squad_name: true,      // 车队
    team_name: true,       // 班组
    employee_name: true,   // 考勤人员
    employee_id: true,     // 工号
    attendance_date: true, // 考勤日期
    attendance_subject: true, // 考勤主体（车次）
    sequence: true,        // 考勤序号
    time_range: true,      // 考勤时间范围
    attendance_type: true, // 考勤类型
    attendance_count: true, // 考勤次数
    result: true,          // 考勤结果
    clock_in_time: true,   // 打卡时间
  })

  // 筛选条件状态
  const [filters, setFilters] = useState<FilterConditions>({
    dateRange: { start: "2024-01-01", end: new Date().toISOString().split('T')[0] },
    squadId: "",
    teamId: "",
    employeeName: "",
    employeeId: "",
    attendanceSubject: "",
    sequences: [],
    results: [],
  })

  // 筛选标签
  const [filterTags, setFilterTags] = useState<Array<{ id: string; label: string; value: any }>>([])

  // Add a new state for the confirmation dialog
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [recordToDelete, setRecordToDelete] = useState<number | null>(null);

  // 新增：车队和班组数据
  const [squads, setSquads] = useState<Array<{ id: string; name: string; code: string }>>([]);
  const [teams, setTeams] = useState<Array<{ id: string; name: string; code: string; squad_id: string }>>([]);
  const [filteredTeams, setFilteredTeams] = useState<Array<{ id: string; name: string; code: string; squad_id: string }>>([]);

  // Debounce a function
  const debounce = (func: (...args: any[]) => void, delay: number) => {
    let timeoutId: NodeJS.Timeout;
    return (...args: any[]) => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => func(...args), delay);
    };
  };

  const fetchRecords = useCallback(async (currentFilters: FilterConditions, page: number, limit: number) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        startDate: currentFilters.dateRange.start,
        endDate: currentFilters.dateRange.end,
      });

      if (currentFilters.squadId) params.append('squadId', currentFilters.squadId);
      if (currentFilters.teamId) params.append('teamId', currentFilters.teamId);
      if (currentFilters.employeeName) params.append('employeeName', currentFilters.employeeName);
      if (currentFilters.employeeId) params.append('employeeId', currentFilters.employeeId);
      if (currentFilters.attendanceSubject) params.append('attendanceSubject', currentFilters.attendanceSubject);
      currentFilters.sequences.forEach(s => params.append('sequences', s.toString()));
      currentFilters.results.forEach(r => params.append('results', r));

      const response = await fetch(`/api/attendance-records?${params.toString()}`);
      if (!response.ok) {
        throw new Error(`Failed to fetch data: ${response.statusText}`);
      }
      const data = await response.json();
      setRecords(data.data || []);
      setPagination(data.pagination || { page: 1, limit: 20, totalRecords: 0, totalPages: 1 });
      setCurrentPage(data.pagination.page || 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "An unknown error occurred");
      setRecords([]);
    } finally {
      setLoading(false);
    }
  }, []);
  
  // 使用 debounce 版本的 fetchRecords
  const debouncedFetchRecords = useCallback(debounce(fetchRecords, 500), [fetchRecords]);

  // 加载车队数据
  const fetchSquads = async () => {
    try {
      const response = await fetch('/api/squads');
      const result = await response.json();
      if (result.success) {
        setSquads(result.data);
      }
    } catch (error) {
      console.error('Failed to fetch squads:', error);
    }
  };

  // 加载班组数据
  const fetchTeams = async (squadId?: string) => {
    try {
      const url = squadId ? `/api/teams?squadId=${squadId}` : '/api/teams';
      const response = await fetch(url);
      const result = await response.json();
      if (result.success) {
        if (squadId) {
          setFilteredTeams(result.data);
        } else {
          setTeams(result.data);
          setFilteredTeams(result.data);
        }
      }
    } catch (error) {
      console.error('Failed to fetch teams:', error);
    }
  };

  // 初始化加载车队和班组数据
  useEffect(() => {
    fetchSquads();
    fetchTeams();
  }, []);

  // 当选择车队时，更新班组列表
  useEffect(() => {
    if (filters.squadId) {
      fetchTeams(filters.squadId);
    } else {
      setFilteredTeams(teams);
    }
  }, [filters.squadId, teams]);

  useEffect(() => {
    debouncedFetchRecords(filters, currentPage, pageSize);
  }, [filters, currentPage, pageSize, debouncedFetchRecords]);

  const handleSelectAll = (checked: boolean | string) => {
    if (checked) {
      setSelectedRows(records.map((item) => item.id));
    } else {
      setSelectedRows([]);
    }
  };

  const handleSelectRow = (id: number, checked: boolean) => {
    if (checked) {
      setSelectedRows([...selectedRows, id]);
    } else {
      setSelectedRows(selectedRows.filter((rowId) => rowId !== id));
    }
  };

  const getStatusBadge = (result: string, status: string) => {
    switch (status) {
      case "normal":
        return <Badge className="bg-green-100 text-green-800">{result}</Badge>
      case "abnormal":
        return <Badge className="bg-yellow-100 text-yellow-800">{result}</Badge>
      case "absent":
        return <Badge className="bg-red-100 text-red-800">{result}</Badge>
      default:
        return <Badge variant="outline">{result}</Badge>
    }
  }

  const getSequenceBadge = (sequence: number) => {
    const labels = { 1: "出乘", 2: "途中", 3: "退乘" }
    const colors = {
      1: "bg-blue-100 text-blue-800",
      2: "bg-yellow-100 text-yellow-800",
      3: "bg-green-100 text-green-800",
    }
    return <Badge className={colors[sequence as keyof typeof colors]}>{labels[sequence as keyof typeof labels]}</Badge>
  }

  const getRowClassName = (status: string) => {
    switch (status) {
      case "normal":
        return "bg-green-50/30"
      case "abnormal":
        return "bg-yellow-50/30"
      case "absent":
        return "bg-red-50/30"
      default:
        return ""
    }
  }

  const handleViewRecord = (record: any) => {
    setSelectedRecord(record)
    setShowDetailSheet(true)
  }

  const handleEditRecord = (record: any) => {
    setEditingRecord({ ...record })
    setShowEditDialog(true)
  }

  const handleSaveEdit = async () => {
    if (!editingRecord) return;
    setLoading(true);
    try {
        const response = await fetch(`/api/attendance-records/${editingRecord.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(editingRecord),
        });
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || 'Failed to save record');
        }
        setShowEditDialog(false);
        setEditingRecord(null);
        fetchRecords(filters, currentPage, pageSize); // Refresh
    } catch (error) {
        console.error("Save error:", error);
        setError(error instanceof Error ? error.message : "Save failed");
    } finally {
        setLoading(false);
    }
  };

  const addFilterTag = (id: string, label: string, value: any) => {
    const existingTag = filterTags.find((tag) => tag.id === id)
    if (!existingTag) {
      setFilterTags([...filterTags, { id, label, value }])
    }
  }

  const removeFilterTag = (id: string) => {
    setFilterTags(filterTags.filter((tag) => tag.id !== id))
    // 同时清除对应的筛选条件
    // 这里需要根据id来清除对应的filters字段
  }

  const resetFilters = () => {
    setFilters({
      dateRange: { start: "2024-01-01", end: new Date().toISOString().split('T')[0] },
      squadId: "",
      teamId: "",
      employeeName: "",
      employeeId: "",
      attendanceSubject: "",
      sequences: [],
      results: [],
    })
    setFilterTags([])
  }

  const openDeleteConfirm = (id: number) => {
    setRecordToDelete(id);
    setShowDeleteConfirm(true);
  };

  const handleDeleteRecord = async () => {
    if (recordToDelete === null) return;
    setLoading(true);
    try {
        const response = await fetch(`/api/attendance-records/${recordToDelete}`, {
            method: 'DELETE',
        });
        if (!response.ok && response.status !== 204) {
            const errorData = await response.json();
            throw new Error(errorData.error || 'Failed to delete record');
        }
        setShowDeleteConfirm(false);
        setRecordToDelete(null);
        // Optimistic update: remove from state before refetching
        setRecords(prev => prev.filter(r => r.id !== recordToDelete));
        // Or refetch
        fetchRecords(filters, currentPage, pageSize);
    } catch (error) {
        console.error("Delete error:", error);
        setError(error instanceof Error ? error.message : "Delete failed");
    } finally {
        setShowDeleteConfirm(false);
        setLoading(false);
    }
  };

  // 列名映射
  const columnLabels: { [key: string]: string } = {
    squad_name: "车队",
    team_name: "班组",
    employee_name: "考勤人员",
    employee_id: "工号",
    attendance_date: "考勤日期",
    attendance_subject: "考勤主体",
    sequence: "考勤序号",
    time_range: "考勤时间范围",
    attendance_type: "考勤类型",
    attendance_count: "考勤次数",
    result: "考勤结果",
    clock_in_time: "打卡时间",
  }

  return (
    <div className="space-y-6">
      {/* 搜索筛选区域 */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>搜索筛选</CardTitle>
            <div className="flex items-center space-x-2">
              <Button variant="outline" size="sm">
                <Bookmark className="w-4 h-4 mr-2" />
                保存筛选方案
              </Button>
              <Button variant="outline" size="sm" onClick={() => setShowAdvancedFilter(!showAdvancedFilter)}>
                <SlidersHorizontal className="w-4 h-4 mr-2" />
                高级筛选
                {showAdvancedFilter ? <ChevronUp className="w-4 h-4 ml-2" /> : <ChevronDown className="w-4 h-4 ml-2" />}
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {/* 基础筛选条件 */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 mb-4">
            <div className="space-y-2">
              <Label>日期范围</Label>
              <div className="flex space-x-2">
                <Input
                  type="date"
                  value={filters.dateRange.start}
                  onChange={(e) =>
                    setFilters({ ...filters, dateRange: { ...filters.dateRange, start: e.target.value } })
                  }
                />
                <Input
                  type="date"
                  value={filters.dateRange.end}
                  onChange={(e) => setFilters({ ...filters, dateRange: { ...filters.dateRange, end: e.target.value } })}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>车队</Label>
              <Select 
                value={filters.squadId || "all"} 
                onValueChange={(value) => {
                  const newSquadId = value === "all" ? "" : value;
                  setFilters({ ...filters, squadId: newSquadId, teamId: "" }); // 切换车队时重置班组
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="选择车队" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全部车队</SelectItem>
                  {squads.map((squad) => (
                    <SelectItem key={squad.id} value={squad.id}>
                      {squad.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>班组</Label>
              <Select 
                value={filters.teamId || "all"} 
                onValueChange={(value) => setFilters({ ...filters, teamId: value === "all" ? "" : value })}
                disabled={!filters.squadId && filteredTeams.length === 0}
              >
                <SelectTrigger>
                  <SelectValue placeholder={filters.squadId ? "选择班组" : "请先选择车队"} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全部班组</SelectItem>
                  {filteredTeams.map((team) => (
                    <SelectItem key={team.id} value={team.id}>
                      {team.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>考勤人员/工号</Label>
              <Input
                placeholder="姓名或工号"
                value={filters.employeeName || filters.employeeId}
                onChange={(e) => {
                  const value = e.target.value;
                  // 如果输入的是数字，认为是工号
                  if (/^\d+$/.test(value)) {
                    setFilters({ ...filters, employeeId: value, employeeName: "" });
                  } else {
                    setFilters({ ...filters, employeeName: value, employeeId: "" });
                  }
                }}
              />
            </div>
            <div className="space-y-2">
              <Label>考勤主体（车次）</Label>
              <Input
                placeholder="车次号"
                value={filters.attendanceSubject}
                onChange={(e) => setFilters({ ...filters, attendanceSubject: e.target.value })}
              />
            </div>
          </div>

          {/* 高级筛选面板 */}
          <Collapsible open={showAdvancedFilter} onOpenChange={setShowAdvancedFilter}>
            <CollapsibleContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-gray-50 rounded-lg">
                <div className="space-y-2">
                  <Label>考勤序号</Label>
                  <div className="flex space-x-4">
                    <div className="flex items-center space-x-2">
                      <Checkbox 
                        id="seq1" 
                        checked={filters.sequences.includes(1)}
                        onCheckedChange={(checked) => {
                          if (checked) {
                            setFilters({ ...filters, sequences: [...filters.sequences, 1] });
                          } else {
                            setFilters({ ...filters, sequences: filters.sequences.filter(s => s !== 1) });
                          }
                        }}
                      />
                      <Label htmlFor="seq1">出乘</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Checkbox 
                        id="seq2"
                        checked={filters.sequences.includes(2)}
                        onCheckedChange={(checked) => {
                          if (checked) {
                            setFilters({ ...filters, sequences: [...filters.sequences, 2] });
                          } else {
                            setFilters({ ...filters, sequences: filters.sequences.filter(s => s !== 2) });
                          }
                        }}
                      />
                      <Label htmlFor="seq2">途中</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Checkbox 
                        id="seq3"
                        checked={filters.sequences.includes(3)}
                        onCheckedChange={(checked) => {
                          if (checked) {
                            setFilters({ ...filters, sequences: [...filters.sequences, 3] });
                          } else {
                            setFilters({ ...filters, sequences: filters.sequences.filter(s => s !== 3) });
                          }
                        }}
                      />
                      <Label htmlFor="seq3">退乘</Label>
                    </div>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>考勤结果</Label>
                  <div className="flex flex-col space-y-1">
                    <div className="flex items-center space-x-2">
                      <Checkbox 
                        id="normal"
                        checked={filters.results.includes("正常")}
                        onCheckedChange={(checked) => {
                          if (checked) {
                            setFilters({ ...filters, results: [...filters.results, "正常"] });
                          } else {
                            setFilters({ ...filters, results: filters.results.filter(r => r !== "正常") });
                          }
                        }}
                      />
                      <Label htmlFor="normal">正常</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Checkbox 
                        id="abnormal"
                        checked={filters.results.includes("异常时段打卡")}
                        onCheckedChange={(checked) => {
                          if (checked) {
                            setFilters({ ...filters, results: [...filters.results, "异常时段打卡"] });
                          } else {
                            setFilters({ ...filters, results: filters.results.filter(r => r !== "异常时段打卡") });
                          }
                        }}
                      />
                      <Label htmlFor="abnormal">异常时段打卡</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Checkbox 
                        id="absent"
                        checked={filters.results.includes("缺勤")}
                        onCheckedChange={(checked) => {
                          if (checked) {
                            setFilters({ ...filters, results: [...filters.results, "缺勤"] });
                          } else {
                            setFilters({ ...filters, results: filters.results.filter(r => r !== "缺勤") });
                          }
                        }}
                      />
                      <Label htmlFor="absent">缺勤</Label>
                    </div>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>数据完整性</Label>
                  <Select>
                    <SelectTrigger>
                      <SelectValue placeholder="选择完整性" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="complete">完整</SelectItem>
                      <SelectItem value="incomplete">不完整</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CollapsibleContent>
          </Collapsible>

          {/* 筛选标签 */}
          {filterTags.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-4">
              {filterTags.map((tag) => (
                <Badge key={tag.id} variant="secondary" className="flex items-center gap-1">
                  {tag.label}
                  <X className="w-3 h-3 cursor-pointer" onClick={() => removeFilterTag(tag.id)} />
                </Badge>
              ))}
            </div>
          )}

          {/* 操作按钮 */}
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <Button variant="outline" onClick={resetFilters}>
                <RotateCcw className="w-4 h-4 mr-2" />
                重置筛选
              </Button>
              <div className="text-sm text-muted-foreground">
                找到 {pagination.totalRecords} 条匹配记录
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 视图切换和工具栏 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <Tabs value={viewMode} onValueChange={setViewMode}>
            <TabsList>
              <TabsTrigger value="table">
                <TableIcon className="w-4 h-4 mr-2" />
                表格视图
              </TabsTrigger>
              <TabsTrigger value="card">
                <Grid3X3 className="w-4 h-4 mr-2" />
                卡片视图
              </TabsTrigger>
              <TabsTrigger value="calendar">
                <Calendar className="w-4 h-4 mr-2" />
                日历视图
              </TabsTrigger>
              <TabsTrigger value="person">
                <Users className="w-4 h-4 mr-2" />
                人员分组
              </TabsTrigger>
              <TabsTrigger value="train">
                <Train className="w-4 h-4 mr-2" />
                车次分组
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <Select value={pageSize.toString()} onValueChange={(value) => setPageSize(Number(value))}>
            <SelectTrigger className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="10">10条/页</SelectItem>
              <SelectItem value="20">20条/页</SelectItem>
              <SelectItem value="50">50条/页</SelectItem>
              <SelectItem value="100">100条/页</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center space-x-2">
          {selectedRows.length > 0 && (
            <div className="flex items-center space-x-2">
              <Badge variant="secondary">已选择 {selectedRows.length} 项</Badge>
              <Button size="sm" variant="outline">
                <Download className="w-4 h-4 mr-2" />
                批量导出
              </Button>
              <Button size="sm" variant="outline">
                <Edit className="w-4 h-4 mr-2" />
                批量编辑
              </Button>
              <Button size="sm" variant="destructive">
                <Trash2 className="w-4 h-4 mr-2" />
                批量删除
              </Button>
            </div>
          )}

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm">
                <Settings className="w-4 h-4 mr-2" />
                列设置
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-56">
              {Object.entries(visibleColumns).map(([key, visible]) => (
                <DropdownMenuCheckboxItem
                  key={key}
                  checked={visible}
                  onCheckedChange={(checked) => setVisibleColumns({ ...visibleColumns, [key]: checked })}
                >
                  {columnLabels[key] || key}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <Button variant="outline" size="sm">
            <Download className="w-4 h-4 mr-2" />
            导出
          </Button>
        </div>
      </div>

      {/* 数据展示区域 */}
      <Card>
        <CardHeader>
          <CardTitle>考勤数据</CardTitle>
          <CardDescription>共 {pagination.totalRecords} 条记录</CardDescription>
        </CardHeader>
        <CardContent>
          {viewMode === "table" && (
            <div className="space-y-4">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12">
                        <Checkbox
                          checked={selectedRows.length === records.length && records.length > 0}
                          onCheckedChange={handleSelectAll}
                        />
                      </TableHead>
                      {Object.entries(visibleColumns).map(([key, value]) => {
                        if (!value) return null;
                        // 考勤主体列表头特殊处理
                        if (key === 'attendance_subject') {
                          return <TableHead key={key} className="max-w-[200px]">{columnLabels[key] || key}</TableHead>;
                        }
                        return <TableHead key={key}>{columnLabels[key] || key}</TableHead>;
                      })}
                      <TableHead>操作</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading && (
                      <TableRow>
                        <TableCell colSpan={Object.keys(visibleColumns).length + 1}>
                          Loading...
                        </TableCell>
                      </TableRow>
                    )}
                    {error && (
                      <TableRow>
                        <TableCell colSpan={Object.keys(visibleColumns).length + 1} className="text-red-500">
                          Error: {error}
                        </TableCell>
                      </TableRow>
                    )}
                    {!loading && !error && records.map((item) => (
                      <TableRow key={item.id} className={getRowClassName(item.status)}>
                        <TableCell>
                          <Checkbox
                            checked={selectedRows.includes(item.id)}
                            onCheckedChange={(checked) => handleSelectRow(item.id, checked as boolean)}
                          />
                        </TableCell>
                        {Object.entries(visibleColumns).map(([key, value]) => {
                          if (!value) return null;
                          
                          // 特殊处理某些字段的显示
                          if (key === 'sequence') {
                            return <TableCell key={key}>{getSequenceBadge(item.sequence)}</TableCell>;
                          }
                          if (key === 'result') {
                            return <TableCell key={key}>{getStatusBadge(item.result, item.status)}</TableCell>;
                          }
                          if (key === 'attendance_subject') {
                            // 考勤主体列特殊处理，允许换行
                            return (
                              <TableCell key={key} className="max-w-[200px]">
                                <div className="whitespace-pre-wrap break-all">
                                  {item[key as keyof AttendanceRecord] || 'N/A'}
                                </div>
                              </TableCell>
                            );
                          }
                          
                          // 默认显示
                          return <TableCell key={key}>{item[key as keyof AttendanceRecord] || 'N/A'}</TableCell>;
                        })}
                        <TableCell>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" className="h-8 w-8 p-0">
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => handleViewRecord(item)}>
                                <Eye className="mr-2 h-4 w-4" />
                                查看详情
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => handleEditRecord(item)}>
                                <Edit className="mr-2 h-4 w-4" />
                                编辑
                              </DropdownMenuItem>
                              <DropdownMenuItem className="text-red-600" onClick={() => openDeleteConfirm(item.id)}>
                                <Trash2 className="mr-2 h-4 w-4" />
                                删除
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* 分页控件 */}
              <div className="flex items-center justify-between">
                <div className="text-sm text-muted-foreground">
                  显示第 {(currentPage - 1) * pageSize + 1} - {Math.min(currentPage * pageSize, pagination.totalRecords)}{" "}
                  条，共 {pagination.totalRecords} 条记录
                </div>
                <div className="flex items-center space-x-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage(currentPage - 1)}
                  >
                    上一页
                  </Button>
                  <span className="text-sm">
                    第 {currentPage} 页，共 {pagination.totalPages} 页
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={currentPage === pagination.totalPages}
                    onClick={() => setCurrentPage(currentPage + 1)}
                  >
                    下一页
                  </Button>
                </div>
              </div>
            </div>
          )}

          {viewMode === "card" && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {records.map((item) => (
                <Card key={item.id} className={`p-4 ${getRowClassName(item.status)}`}>
                  <div className="flex items-center justify-between mb-2">
                    <div className="font-medium">{item.employee_name}</div>
                    {getStatusBadge(item.result, item.status)}
                  </div>
                  <div className="space-y-1 text-sm text-muted-foreground">
                    <div>
                      {item.squad_name} - {item.team_name}
                    </div>
                    <div>工号: {item.employee_id}</div>
                    <div>车次: {item.attendance_subject}</div>
                    <div>日期: {item.attendance_date}</div>
                    <div>序号: {getSequenceBadge(item.sequence)}</div>
                    <div>打卡时间: {item.clock_in_time || "N/A"}</div>
                  </div>
                  <div className="flex space-x-2 mt-3">
                    <Button size="sm" variant="outline" onClick={() => handleViewRecord(item)}>
                      查看
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => handleEditRecord(item)}>
                      编辑
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}

          {viewMode === "calendar" && <CalendarView data={records} />}

          {viewMode === "person" && (
            <div className="text-center py-12 text-muted-foreground">
              <Users className="mx-auto h-12 w-12 mb-4" />
              <div>人员分组视图开发中...</div>
            </div>
          )}

          {viewMode === "train" && (
            <div className="text-center py-12 text-muted-foreground">
              <Train className="mx-auto h-12 w-12 mb-4" />
              <div>车次分组视图开发中...</div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 数据详情侧边栏 */}
      <Sheet open={showDetailSheet} onOpenChange={setShowDetailSheet}>
        <SheetContent className="w-[600px] sm:w-[600px]">
          <SheetHeader>
            <SheetTitle>考勤记录详情</SheetTitle>
            <SheetDescription>查看完整的考勤记录信息和相关数据</SheetDescription>
          </SheetHeader>
          {selectedRecord && (
            <div className="mt-6 space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-sm font-medium text-muted-foreground">考勤人员</Label>
                  <div className="mt-1 font-medium">{selectedRecord.employee_name}</div>
                </div>
                <div>
                  <Label className="text-sm font-medium text-muted-foreground">工号</Label>
                  <div className="mt-1">{selectedRecord.employee_id}</div>
                </div>
                <div>
                  <Label className="text-sm font-medium text-muted-foreground">车队</Label>
                  <div className="mt-1">{selectedRecord.squad_name}</div>
                </div>
                <div>
                  <Label className="text-sm font-medium text-muted-foreground">班组</Label>
                  <div className="mt-1">{selectedRecord.team_name}</div>
                </div>
                <div>
                  <Label className="text-sm font-medium text-muted-foreground">考勤日期</Label>
                  <div className="mt-1">{selectedRecord.attendance_date}</div>
                </div>
                <div>
                  <Label className="text-sm font-medium text-muted-foreground">考勤主体</Label>
                  <div className="mt-1">{selectedRecord.attendance_subject}</div>
                </div>
                <div>
                  <Label className="text-sm font-medium text-muted-foreground">考勤序号</Label>
                  <div className="mt-1">{getSequenceBadge(selectedRecord.sequence)}</div>
                </div>
                <div>
                  <Label className="text-sm font-medium text-muted-foreground">考勤结果</Label>
                  <div className="mt-1">{getStatusBadge(selectedRecord.result, selectedRecord.status)}</div>
                </div>
              </div>

              <div>
                <Label className="text-sm font-medium text-muted-foreground">时间范围</Label>
                <div className="mt-1">{selectedRecord.time_range}</div>
              </div>

              <div>
                <Label className="text-sm font-medium text-muted-foreground">打卡时间</Label>
                <div className="mt-1">{selectedRecord.clock_in_time || "N/A"}</div>
              </div>

              <div className="space-y-4">
                <Label className="text-sm font-medium">相关操作</Label>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline">
                    <Edit className="w-4 h-4 mr-2" />
                    编辑记录
                  </Button>
                  <Button size="sm" variant="outline">
                    <History className="w-4 h-4 mr-2" />
                    查看历史
                  </Button>
                  <Button size="sm" variant="outline">
                    <Plus className="w-4 h-4 mr-2" />
                    添加备注
                  </Button>
                  <Button size="sm" variant="outline">
                    <FileText className="w-4 h-4 mr-2" />
                    生成报告
                  </Button>
                </div>
              </div>

              <div>
                <Label className="text-sm font-medium text-muted-foreground">三次打卡记录</Label>
                <div className="mt-2 space-y-2">
                  <div className="flex items-center justify-between p-2 bg-gray-50 rounded">
                    <span>出乘打卡</span>
                    <Badge className="bg-green-100 text-green-800">
                      <CheckCircle className="w-3 h-3 mr-1" />
                      已完成
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between p-2 bg-gray-50 rounded">
                    <span>途中打卡</span>
                    <Badge className="bg-yellow-100 text-yellow-800">
                      <Clock className="w-3 h-3 mr-1" />
                      异常时段
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between p-2 bg-gray-50 rounded">
                    <span>退乘打卡</span>
                    <Badge className="bg-green-100 text-green-800">
                      <CheckCircle className="w-3 h-3 mr-1" />
                      已完成
                    </Badge>
                  </div>
                </div>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* 数据编辑弹窗 */}
      <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>编辑考勤记录</DialogTitle>
            <DialogDescription>修改考勤记录信息，请确保数据准确性</DialogDescription>
          </DialogHeader>
          {editingRecord && (
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="employee">考勤人员</Label>
                  <Input
                    id="employee"
                    value={editingRecord.employee_name}
                    onChange={(e) => setEditingRecord({ ...editingRecord, employee_name: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="employeeId">工号</Label>
                  <Input
                    id="employeeId"
                    value={editingRecord.employee_id}
                    onChange={(e) => setEditingRecord({ ...editingRecord, employee_id: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="department">车队</Label>
                  <Select
                    value={String(editingRecord.squad_id || "")}
                    onValueChange={(value) => {
                      // 更新车队ID和名称
                      const selectedSquad = squads.find(s => s.id === value);
                      setEditingRecord({ 
                        ...editingRecord, 
                        squad_id: value,
                        squad_name: selectedSquad?.name || ""
                      });
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {squads.map((squad) => (
                        <SelectItem key={squad.id} value={squad.id}>
                          {squad.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="team">班组</Label>
                  <Select
                    value={String(editingRecord.team_id || "")}
                    onValueChange={(value) => {
                      // 更新班组ID和名称
                      const selectedTeam = teams.find(t => t.id === value);
                      setEditingRecord({ 
                        ...editingRecord, 
                        team_id: value,
                        team_name: selectedTeam?.name || ""
                      });
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {teams.filter(team => !editingRecord.squad_id || team.squad_id === editingRecord.squad_id).map((team) => (
                        <SelectItem key={team.id} value={team.id}>
                          {team.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="date">考勤日期</Label>
                  <Input
                    id="date"
                    type="date"
                    value={editingRecord.attendance_date}
                    onChange={(e) => setEditingRecord({ ...editingRecord, attendance_date: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="trainNumber">考勤主体</Label>
                  <Input
                    id="trainNumber"
                    value={editingRecord.attendance_subject}
                    onChange={(e) => setEditingRecord({ ...editingRecord, attendance_subject: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="result">考勤结果</Label>
                  <Select
                    value={editingRecord.result}
                    onValueChange={(value) => setEditingRecord({ ...editingRecord, result: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="正常">正常</SelectItem>
                      <SelectItem value="异常时段打卡">异常时段打卡</SelectItem>
                      <SelectItem value="缺勤">缺勤</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="checkTime">打卡时间</Label>
                  <Input
                    id="checkTime"
                    value={editingRecord.clock_in_time}
                    onChange={(e) => setEditingRecord({ ...editingRecord, clock_in_time: e.target.value })}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="reason">修改原因</Label>
                <Textarea id="reason" placeholder="请输入修改原因..." className="min-h-[80px]" />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEditDialog(false)}>
              取消
            </Button>
            <Button onClick={handleSaveEdit} disabled={loading}>
              {loading ? "保存中..." : "保存"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>您确定要删除吗?</AlertDialogTitle>
            <AlertDialogDescription>
              此操作无法撤销。这将永久删除该条考勤记录。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteRecord} disabled={loading}>
               {loading ? "删除中..." : "继续"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
