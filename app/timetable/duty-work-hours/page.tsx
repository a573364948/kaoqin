'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import DutyWorkHoursChart from '@/components/duty-work-hours-chart';
import { Calendar, Clock, Users, TrendingUp, Download, RefreshCw, ChevronLeft, ChevronRight, FileDown, BarChart3, Info } from 'lucide-react';

interface DutyRecord {
  id: number;
  employee_name: string;
  employee_number: string;
  squad_name: string;
  attendance_date: string;
  route_subject: string;
  matched_route: string | null;
  route_relation_type: string;
  base_work_hours: number;
  extra_work_hours: number;
  total_work_hours: number;
  route_ratio: number;
  calculation_details: any;
}

interface OverviewData {
  totalDutyCount: number;
  activeEmployeeCount: number;
  totalWorkHours: number;
  totalBaseWorkHours: number;
  totalExtraWorkHours: number;
  averageWorkHours: number;
}

interface RelationTypeStat {
  route_relation_type: string;
  count: number;
  total_hours: number;
  avg_hours: number;
}

export default function DutyWorkHoursPage() {
  const [loading, setLoading] = useState(false);
  const [records, setRecords] = useState<DutyRecord[]>([]);
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [relationTypeStats, setRelationTypeStats] = useState<RelationTypeStat[]>([]);
  const [squadStats, setSquadStats] = useState<any[]>([]);
  const [employeeRanking, setEmployeeRanking] = useState<any[]>([]);
  const [exporting, setExporting] = useState(false);

  // 统一筛选条件 - 默认显示7月数据（有数据的月份）
  const [filters, setFilters] = useState(() => {
    // 使用2025年7月作为默认值，因为数据库中有这个月的数据
    const startDate = '2025-07-01';
    const endDate = '2025-07-31';

    return {
      startDate,
      endDate,
      squadId: '',
      employeeId: '',
      employeeName: '',
      employeeNumbers: '', // 新增：工号列表筛选
      departmentName: 'ALL', // 新增：部门筛选
      relationType: 'all',
      hasExtraHours: false
    };
  });
  
  // 分页
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0
  });

  // 获取数据
  const fetchData = async () => {
    setLoading(true);
    try {
      // 获取记录列表（仅支持基础筛选参数）
      const recordsParams = new URLSearchParams({
        page: pagination.page.toString(),
        limit: pagination.limit.toString(),
        startDate: filters.startDate,
        endDate: filters.endDate,
        ...(filters.squadId && { squadId: filters.squadId }),
        ...(filters.employeeId && { employeeId: filters.employeeId }),
        ...(filters.employeeName && { employeeName: filters.employeeName }),
        ...(filters.relationType !== 'all' && { relationType: filters.relationType }),
        ...(filters.hasExtraHours && { hasExtraHours: 'true' })
      });
      
      const recordsResponse = await fetch(`/api/duty-records?${recordsParams}`);
      const recordsData = await recordsResponse.json();
      
      if (recordsData.success) {
        setRecords(recordsData.data.records);
        setPagination(recordsData.data.pagination);
      }
      
      // 获取统计数据（仅支持基础筛选参数）
      const statsParams = new URLSearchParams({
        startDate: filters.startDate,
        endDate: filters.endDate,
        ...(filters.squadId && { squadId: filters.squadId }),
        ...(filters.employeeId && { employeeId: filters.employeeId })
      });
      
      const statsResponse = await fetch(`/api/duty-records/stats?${statsParams}`);
      const statsData = await statsResponse.json();
      
      if (statsData.success) {
        setOverview(statsData.data.overview);
        setRelationTypeStats(statsData.data.relationTypeStats);
        setSquadStats(statsData.data.squadStats);
        setEmployeeRanking(statsData.data.employeeRanking);
      }
      
    } catch (error) {
      console.error('获取数据失败:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [pagination.page, filters]);

  // 批量汇总（新）
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [employeeSummaries, setEmployeeSummaries] = useState<any[]>([]);
  const [summaryTotals, setSummaryTotals] = useState<any | null>(null);
  const [summaryPage, setSummaryPage] = useState(1);
  const [summaryLimit, setSummaryLimit] = useState(20);
  const [summaryTotalPages, setSummaryTotalPages] = useState(0);
  const [summarySort, setSummarySort] = useState('totalHours_desc');
  const [departmentList, setDepartmentList] = useState<any[]>([]);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<any | null>(null);
  const [employeeDetail, setEmployeeDetail] = useState<{ overview: any; relationTypeStats: any[]; dateTrend: any[]; routeStats: any[] } | null>(null);

  const fetchSummaries = async () => {
    setSummaryLoading(true);
    try {
      const params = new URLSearchParams({
        startDate: filters.startDate,
        endDate: filters.endDate,
        page: String(summaryPage),
        limit: String(summaryLimit),
        sort: summarySort,
      });
      if (filters.employeeNumbers.trim()) params.append('employeeNumbers', filters.employeeNumbers.trim());
      if (filters.squadId) params.append('squadId', filters.squadId);
      if (filters.departmentName && filters.departmentName !== 'ALL') params.append('departmentName', filters.departmentName);
      if (filters.relationType !== 'all') params.append('relationType', filters.relationType);
      if (filters.hasExtraHours) params.append('hasExtraHours', 'true');
      const res = await fetch(`/api/duty-records/employee-summaries?${params.toString()}`);
      const data = await res.json();
      if (data.success) {
        setEmployeeSummaries(data.data.records || []);
        setSummaryTotals(data.data.totals || null);
        setSummaryTotalPages(data.data.pagination?.totalPages || 0);
      }
    } catch (e) {
      console.error('fetchSummaries error', e);
    } finally {
      setSummaryLoading(false);
    }
  };

  // 页面加载即预取汇总，且筛选变化时刷新（保证切换到汇总时已有数据）
  useEffect(() => {
    fetchSummaries();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    fetchSummaries();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.startDate, filters.endDate, filters.squadId, filters.relationType, filters.hasExtraHours, filters.employeeNumbers, filters.departmentName]);

  // 部门列表
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/departments');
        const data = await res.json();
        if (data?.success) setDepartmentList(data.data || []);
      } catch {}
    })();
  }, []);

  const exportSummaries = async (format: 'xlsx' = 'xlsx') => {
    const params = new URLSearchParams({
      startDate: filters.startDate,
      endDate: filters.endDate,
      format,
      page: String(summaryPage),
      limit: String(summaryLimit),
      sort: summarySort,
    });
    if (filters.employeeNumbers.trim()) params.append('employeeNumbers', filters.employeeNumbers.trim());
    if (filters.squadId) params.append('squadId', filters.squadId);
    if (filters.departmentName && filters.departmentName !== 'ALL') params.append('departmentName', filters.departmentName);
    if (filters.relationType !== 'all') params.append('relationType', filters.relationType);
    if (filters.hasExtraHours) params.append('hasExtraHours', 'true');
    const res = await fetch(`/api/duty-records/employee-summaries/export?${params.toString()}`);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `employee-summaries-${filters.startDate}-${filters.endDate}.xlsx`;
    document.body.appendChild(a);
    a.click();
    URL.revokeObjectURL(url);
    document.body.removeChild(a);
  };

  const openEmployeeDetail = async (row: any) => {
    setSelectedEmployee(row);
    setDetailOpen(true);
    setDetailLoading(true);
    try {
      const params = new URLSearchParams({
        startDate: filters.startDate,
        endDate: filters.endDate,
        employeeId: String(row.employee_id),
      });
      const res = await fetch(`/api/duty-records/stats?${params.toString()}`);
      const data = await res.json();
      if (data?.success) {
        setEmployeeDetail({
          overview: data.data.overview,
          relationTypeStats: data.data.relationTypeStats || [],
          dateTrend: data.data.dateTrend || [],
          routeStats: data.data.routeStats || [],
        });
      } else {
        setEmployeeDetail(null);
      }
    } catch (e) {
      console.error('load employee detail error', e);
      setEmployeeDetail(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const gotoEmployeeList = () => {
    if (!selectedEmployee) return;
    // 切换到列表视图并锁定该员工
    setActiveTab('list');
    setFilters(prev => ({ ...prev, employeeId: String(selectedEmployee.employee_id), employeeName: '' }));
    setDetailOpen(false);
  };

  // 导出数据
  const handleExport = async (type: 'records' | 'stats', format: 'csv' | 'json' = 'csv') => {
    setExporting(true);
    try {
      const params = new URLSearchParams({
        startDate: filters.startDate,
        endDate: filters.endDate,
        format,
        ...(filters.squadId && { squadId: filters.squadId }),
        ...(filters.employeeId && { employeeId: filters.employeeId }),
        ...(filters.relationType !== 'all' && { relationType: filters.relationType }),
        ...(filters.hasExtraHours && { hasExtraHours: 'true' })
      });

      const endpoint = type === 'records' ? '/api/duty-records/export' : '/api/duty-records/export-stats';
      const response = await fetch(`${endpoint}?${params}`);

      if (!response.ok) {
        throw new Error('导出失败');
      }

      // 获取文件名
      const contentDisposition = response.headers.get('Content-Disposition');
      const filename = contentDisposition?.match(/filename="(.+)"/)?.[1] ||
        `duty-${type}-${filters.startDate}-${filters.endDate}.${format}`;

      // 下载文件
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

    } catch (error) {
      console.error('导出失败:', error);
      alert('导出失败，请重试');
    } finally {
      setExporting(false);
    }
  };

  // 关系类型显示
  const getRelationTypeBadge = (type: string) => {
    const configs = {
      exact: { variant: "default" as const, label: "完全匹配", color: "bg-green-100 text-green-800" },
      subset: { variant: "secondary" as const, label: "子交路", color: "bg-blue-100 text-blue-800" },
      superset: { variant: "destructive" as const, label: "超集", color: "bg-orange-100 text-orange-800" },
      intersection: { variant: "outline" as const, label: "交集", color: "bg-purple-100 text-purple-800" },
      none: { variant: "outline" as const, label: "独立", color: "bg-gray-100 text-gray-800" }
    };
    
    const config = configs[type as keyof typeof configs] || configs.none;
    return <Badge variant={config.variant}>{config.label}</Badge>;
  };

  // 工时详情弹窗组件
  const WorkHoursDetailDialog = ({ record }: { record: DutyRecord }) => {
    const formatHours = (hours: number) => Number(hours.toFixed(1));

    const getCalculationDetails = () => {
      let calculationDetails = null;
      try {
        calculationDetails = typeof record.calculation_details === 'string'
          ? JSON.parse(record.calculation_details)
          : record.calculation_details;
      } catch (e) {
        // 忽略解析错误
      }

      const baseHours = formatHours(record.base_work_hours);
      const extraHours = formatHours(record.extra_work_hours);
      const totalHours = formatHours(record.total_work_hours);
      const ratio = record.route_ratio;

      switch (record.route_relation_type) {
        case 'exact':
          return {
            title: '完全匹配工时计算',
            steps: [
              '1. 值乘交路与车底交路完全一致',
              `2. 值乘交路: ${record.route_subject}`,
              `3. 匹配交路: ${record.matched_route}`,
              '4. 计算方式: 直接使用车底交路的标准工时',
              `5. 最终工时: ${totalHours}小时`
            ],
            formula: `工时 = 车底交路标准工时 = ${totalHours}h`,
            preprocessing: calculationDetails?.preprocessed ? {
              original: calculationDetails.originalRouteSubject,
              processed: record.route_subject
            } : null
          };

        case 'subset':
          return {
            title: '子交路工时计算',
            steps: [
              '1. 值乘交路是车底交路的子集',
              `2. 值乘交路: ${record.route_subject}`,
              `3. 匹配交路: ${record.matched_route}`,
              `4. 交路覆盖比例: ${(ratio * 100).toFixed(1)}%`,
              '5. 计算方式: 按比例分配车底交路工时',
              `6. 基础工时: ${baseHours}小时`,
              `7. 按比例计算: ${baseHours} × ${(ratio * 100).toFixed(1)}% = ${totalHours}小时`
            ],
            formula: `工时 = 基础工时 × 覆盖比例 = ${baseHours}h × ${(ratio * 100).toFixed(1)}% = ${totalHours}h`,
            preprocessing: calculationDetails?.preprocessed ? {
              original: calculationDetails.originalRouteSubject,
              processed: record.route_subject
            } : null
          };

        case 'superset':
          return {
            title: '超集工时计算',
            steps: [
              '1. 值乘交路包含车底交路，还有额外车次',
              `2. 值乘交路: ${record.route_subject}`,
              `3. 匹配交路: ${record.matched_route}`,
              '4. 计算方式: 基础工时 + 额外车次工时',
              `5. 基础工时: ${baseHours}小时 (来自匹配的车底交路)`,
              `6. 额外工时: ${extraHours}小时 (额外车次按标准工时计算)`,
              `7. 总工时: ${baseHours} + ${extraHours} = ${totalHours}小时`
            ],
            formula: `工时 = 基础工时 + 额外工时 = ${baseHours}h + ${extraHours}h = ${totalHours}h`,
            preprocessing: calculationDetails?.preprocessed ? {
              original: calculationDetails.originalRouteSubject,
              processed: record.route_subject
            } : null
          };

        case 'intersection':
          return {
            title: '交集工时计算',
            steps: [
              '1. 值乘交路与车底交路有部分重叠',
              `2. 值乘交路: ${record.route_subject}`,
              `3. 匹配交路: ${record.matched_route}`,
              '4. 计算方式: 基于重叠部分独立计算工时',
              `5. 计算工时: ${totalHours}小时`
            ],
            formula: `工时 = 独立计算 = ${totalHours}h`,
            preprocessing: calculationDetails?.preprocessed ? {
              original: calculationDetails.originalRouteSubject,
              processed: record.route_subject
            } : null
          };

        default:
          return {
            title: '独立工时计算',
            steps: [
              '1. 值乘交路无法匹配任何车底交路',
              `2. 值乘交路: ${record.route_subject}`,
              '3. 计算方式: 按车次数量独立计算工时',
              `4. 独立工时: ${totalHours}小时`
            ],
            formula: `工时 = 独立计算 = ${totalHours}h`,
            preprocessing: calculationDetails?.preprocessed ? {
              original: calculationDetails.originalRouteSubject,
              processed: record.route_subject
            } : null
          };
      }
    };

    const details = getCalculationDetails();

    return (
      <Dialog>
        <DialogTrigger asChild>
          <Button variant="ghost" size="sm" className="h-6 w-6 p-0">
            <Info className="h-3 w-3" />
          </Button>
        </DialogTrigger>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{details.title}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {/* 预处理信息 */}
            {details.preprocessing && (
              <div className="bg-blue-50 p-3 rounded-lg">
                <h4 className="font-semibold text-sm mb-2">📝 数据预处理</h4>
                <div className="text-sm space-y-1">
                  <div><span className="font-medium">原始交路:</span> {details.preprocessing.original}</div>
                  <div><span className="font-medium">处理后:</span> {details.preprocessing.processed}</div>
                  <div className="text-xs text-muted-foreground">连续重复的车次已被自动去除</div>
                </div>
              </div>
            )}

            {/* 计算步骤 */}
            <div>
              <h4 className="font-semibold mb-2">🔢 计算步骤</h4>
              <ol className="space-y-1">
                {details.steps.map((step, index) => (
                  <li key={index} className="text-sm">{step}</li>
                ))}
              </ol>
            </div>

            {/* 计算公式 */}
            <div className="bg-gray-50 p-3 rounded-lg">
              <h4 className="font-semibold text-sm mb-2">📐 计算公式</h4>
              <code className="text-sm font-mono">{details.formula}</code>
            </div>

            {/* 员工信息 */}
            <div className="bg-green-50 p-3 rounded-lg">
              <h4 className="font-semibold text-sm mb-2">👤 员工信息</h4>
              <div className="text-sm space-y-1">
                <div><span className="font-medium">姓名:</span> {record.employee_name}</div>
                <div><span className="font-medium">工号:</span> {record.employee_number}</div>
                <div><span className="font-medium">车队:</span> {record.squad_name}</div>
                <div><span className="font-medium">日期:</span> {record.attendance_date}</div>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    );
  };

  // 工时显示组件
  const WorkHoursDisplay = ({ record }: { record: DutyRecord }) => {
    const formatHours = (hours: number) => Number(hours.toFixed(1));

    switch (record.route_relation_type) {
      case 'exact':
        return (
          <div className="text-right">
            <div className="flex items-center justify-end gap-1">
              <span className="font-semibold">{formatHours(record.total_work_hours)}h</span>
              <WorkHoursDetailDialog record={record} />
            </div>
            <div className="text-xs text-muted-foreground">完全匹配</div>
          </div>
        );

      case 'subset':
        return (
          <div className="text-right">
            <div className="flex items-center justify-end gap-1">
              <span className="font-semibold">{formatHours(record.total_work_hours)}h</span>
              <WorkHoursDetailDialog record={record} />
            </div>
            <div className="text-xs text-muted-foreground">
              ({(record.route_ratio * 100).toFixed(1)}%)
            </div>
          </div>
        );

      case 'superset':
        return (
          <div className="text-right">
            <div className="flex items-center justify-end gap-1">
              <span className="font-semibold">{formatHours(record.total_work_hours)}h</span>
              <WorkHoursDetailDialog record={record} />
            </div>
            <div className="text-xs text-muted-foreground">
              基础: {formatHours(record.base_work_hours)}h + 额外: {formatHours(record.extra_work_hours)}h
            </div>
          </div>
        );

      default:
        return (
          <div className="text-right">
            <div className="flex items-center justify-end gap-1">
              <span className="font-semibold">{formatHours(record.total_work_hours)}h</span>
              <WorkHoursDetailDialog record={record} />
            </div>
            <div className="text-xs text-muted-foreground">独立计算</div>
          </div>
        );
    }
  };

  const [activeTab, setActiveTab] = useState<'list' | 'stats' | 'summary'>('list');

  // 当分页/排序/筛选变化且当前在汇总页签时，自动刷新
  useEffect(() => {
    if (activeTab === 'summary') {
      fetchSummaries();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, summaryPage, summaryLimit, summarySort]);

  return (
    <div className="space-y-6">
      {/* 页面标题 */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">职工值乘工时统计</h1>
          <p className="text-muted-foreground">统计和分析职工值乘工时，支持多种交路关系类型</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={fetchData} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            刷新
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" disabled={exporting}>
                <Download className="h-4 w-4 mr-2" />
                {exporting ? '导出中...' : '导出'}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => handleExport('records', 'csv')}>
                <FileDown className="h-4 w-4 mr-2" />
                导出记录列表 (CSV)
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleExport('records', 'json')}>
                <FileDown className="h-4 w-4 mr-2" />
                导出记录列表 (JSON)
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => handleExport('stats', 'csv')}>
                <BarChart3 className="h-4 w-4 mr-2" />
                导出统计数据 (CSV)
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleExport('stats', 'json')}>
                <BarChart3 className="h-4 w-4 mr-2" />
                导出统计数据 (JSON)
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* 筛选区域 */}
      <Card>
        <CardHeader>
          <CardTitle>筛选条件</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 items-end">
            {/* 第一行：基础筛选 */}
            <div>
              <Label>时间范围</Label>
              <div className="flex gap-2">
                <Input
                  type="date"
                  value={filters.startDate}
                  onChange={(e) => setFilters(prev => ({ ...prev, startDate: e.target.value }))}
                />
                <Input
                  type="date"
                  value={filters.endDate}
                  onChange={(e) => setFilters(prev => ({ ...prev, endDate: e.target.value }))}
                />
              </div>
            </div>

            <div>
              <Label>员工搜索</Label>
              <Input
                placeholder="姓名或工号"
                value={filters.employeeName}
                onChange={(e) => setFilters(prev => ({ ...prev, employeeName: e.target.value }))}
              />
            </div>

            <div>
              <Label>部门（车队）{activeTab !== 'summary' && <span className="text-xs text-muted-foreground ml-1">（仅汇总页签生效）</span>}</Label>
              <Select 
                value={filters.departmentName} 
                onValueChange={(value) => setFilters(prev => ({ ...prev, departmentName: value }))}
                disabled={activeTab !== 'summary'}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">全部</SelectItem>
                  {departmentList.map((d) => (
                    <SelectItem key={d.name} value={d.name}>{d.name}（{d.employee_count}）</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label>关系类型</Label>
              <Select value={filters.relationType} onValueChange={(value) => setFilters(prev => ({ ...prev, relationType: value }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全部类型</SelectItem>
                  <SelectItem value="exact">完全匹配</SelectItem>
                  <SelectItem value="subset">子交路</SelectItem>
                  <SelectItem value="superset">超集</SelectItem>
                  <SelectItem value="intersection">交集</SelectItem>
                  <SelectItem value="none">无匹配</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* 第二行：工号批量搜索 */}
            <div className="lg:col-span-4">
              <Label>工号列表（逗号/空格分隔，模糊匹配）{activeTab !== 'summary' && <span className="text-xs text-muted-foreground ml-1">（仅汇总页签生效）</span>}</Label>
              <Input
                placeholder="如：5509, 5510 5511（批量查询）"
                value={filters.employeeNumbers}
                onChange={(e) => setFilters(prev => ({ ...prev, employeeNumbers: e.target.value }))}
                disabled={activeTab !== 'summary'}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 统计概览 */}
      {overview && (
        <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center">
                <Users className="h-4 w-4 mr-2" />
                总值乘次数
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{overview.totalDutyCount.toLocaleString()}</div>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center">
                <Clock className="h-4 w-4 mr-2" />
                总工时
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{Number(overview.totalWorkHours.toFixed(1)).toLocaleString()}h</div>
              <div className="text-xs text-muted-foreground">
                基础: {Number(overview.totalBaseWorkHours.toFixed(1)).toLocaleString()}h | 额外: {Number(overview.totalExtraWorkHours.toFixed(1)).toLocaleString()}h
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center">
                <TrendingUp className="h-4 w-4 mr-2" />
                平均工时
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{Number(overview.averageWorkHours.toFixed(1))}h</div>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center">
                <Users className="h-4 w-4 mr-2" />
                活跃员工
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{overview.activeEmployeeCount}</div>
            </CardContent>
          </Card>
          
          <Card className="md:col-span-2">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">关系类型分布</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-1 text-xs">
                {relationTypeStats.slice(0, 3).map((stat) => (
                  <div key={stat.route_relation_type} className="flex justify-between">
                    <span>{getRelationTypeBadge(stat.route_relation_type)}</span>
                    <span className="font-semibold">{stat.count} ({((stat.count / overview.totalDutyCount) * 100).toFixed(1)}%)</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* 主要内容区域 */}
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)} className="space-y-4">
        <TabsList>
          <TabsTrigger value="list">列表视图</TabsTrigger>
          <TabsTrigger value="stats">统计分析</TabsTrigger>
          <TabsTrigger value="summary">汇总</TabsTrigger>
        </TabsList>
        
        <TabsContent value="list" className="space-y-4">
          {/* 值乘记录表格 */}
          <Card>
            <CardHeader>
              <CardTitle>值乘记录列表</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>员工信息</TableHead>
                    <TableHead>日期</TableHead>
                    <TableHead>值乘交路</TableHead>
                    <TableHead>关系类型</TableHead>
                    <TableHead className="text-right">工时详情</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {records.map((record) => (
                    <TableRow key={record.id}>
                      <TableCell>
                        <div>
                          <div className="font-medium">{record.employee_name}</div>
                          <div className="text-sm text-muted-foreground">
                            {record.employee_number} - {record.squad_name}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>{record.attendance_date}</TableCell>
                      <TableCell>
                        <div className="max-w-[200px]">
                          <div className="font-mono text-sm">{record.route_subject}</div>
                          {record.matched_route && (
                            <div className="text-xs text-muted-foreground">
                              匹配: {record.matched_route}
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {getRelationTypeBadge(record.route_relation_type)}
                      </TableCell>
                      <TableCell>
                        <WorkHoursDisplay record={record} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {/* 分页控件 */}
              <div className="flex items-center justify-between mt-4">
                <div className="text-sm text-muted-foreground">
                  显示 {((pagination.page - 1) * pagination.limit) + 1} 到 {Math.min(pagination.page * pagination.limit, pagination.total)} 条，共 {pagination.total} 条记录
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPagination(prev => ({ ...prev, page: prev.page - 1 }))}
                    disabled={!pagination.hasPrev}
                  >
                    <ChevronLeft className="h-4 w-4" />
                    上一页
                  </Button>
                  <span className="text-sm">
                    第 {pagination.page} 页，共 {pagination.totalPages} 页
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPagination(prev => ({ ...prev, page: prev.page + 1 }))}
                    disabled={!pagination.hasNext}
                  >
                    下一页
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        
        <TabsContent value="stats" className="space-y-4">
          {/* 数据可视化图表 */}
          <DutyWorkHoursChart
            relationTypeStats={relationTypeStats}
            squadStats={squadStats}
            overview={overview}
          />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 关系类型统计 */}
            <Card>
              <CardHeader>
                <CardTitle>关系类型分布</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {relationTypeStats.map((stat) => (
                    <div key={stat.route_relation_type} className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {getRelationTypeBadge(stat.route_relation_type)}
                        <span className="text-sm">{stat.count}次</span>
                      </div>
                      <div className="text-right">
                        <div className="font-semibold">{Number(stat.total_hours.toFixed(1))}h</div>
                        <div className="text-xs text-muted-foreground">平均 {Number(stat.avg_hours.toFixed(1))}h</div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* 车队统计 */}
            <Card>
              <CardHeader>
                <CardTitle>车队工时排行</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {squadStats.slice(0, 10).map((squad, index) => (
                    <div key={squad.squad_name} className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-xs font-semibold">
                          {index + 1}
                        </div>
                        <span className="font-medium">{squad.squad_name}</span>
                      </div>
                      <div className="text-right">
                        <div className="font-semibold">{Number(squad.total_hours.toFixed(1))}h</div>
                        <div className="text-xs text-muted-foreground">
                          {squad.employee_count}人 · 平均{Number(squad.avg_hours.toFixed(1))}h
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* 员工排行 */}
            <Card>
              <CardHeader>
                <CardTitle>员工工时排行</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {employeeRanking.slice(0, 10).map((employee, index) => (
                    <div key={employee.employee_number} className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-secondary/10 flex items-center justify-center text-xs font-semibold">
                          {index + 1}
                        </div>
                        <div>
                          <div className="font-medium">{employee.employee_name}</div>
                          <div className="text-xs text-muted-foreground">
                            {employee.employee_number} - {employee.squad_name}
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-semibold">{Number(employee.total_hours.toFixed(1))}h</div>
                        <div className="text-xs text-muted-foreground">
                          {employee.duty_count}次 · 平均{Number(employee.avg_hours.toFixed(1))}h
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* 工时分布分析 */}
            <Card>
              <CardHeader>
                <CardTitle>工时分布分析</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="text-center p-4 bg-green-50 rounded-lg">
                      <div className="text-2xl font-bold text-green-600">
                        {overview ? Number(overview.totalBaseWorkHours.toFixed(1)).toLocaleString() : 0}h
                      </div>
                      <div className="text-sm text-green-600">基础工时</div>
                      <div className="text-xs text-muted-foreground">
                        {overview ? ((overview.totalBaseWorkHours / overview.totalWorkHours) * 100).toFixed(1) : 0}%
                      </div>
                    </div>
                    <div className="text-center p-4 bg-orange-50 rounded-lg">
                      <div className="text-2xl font-bold text-orange-600">
                        {overview ? Number(overview.totalExtraWorkHours.toFixed(1)).toLocaleString() : 0}h
                      </div>
                      <div className="text-sm text-orange-600">额外工时</div>
                      <div className="text-xs text-muted-foreground">
                        {overview ? ((overview.totalExtraWorkHours / overview.totalWorkHours) * 100).toFixed(1) : 0}%
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 border-t">
                    <div className="text-sm text-muted-foreground mb-2">工时效率指标</div>
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span>人均工时:</span>
                        <span className="font-semibold">
                          {overview ? (overview.totalWorkHours / overview.activeEmployeeCount).toFixed(1) : 0}h
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>次均工时:</span>
                        <span className="font-semibold">
                          {overview ? Number(overview.averageWorkHours.toFixed(1)) : 0}h
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>人均值乘次数:</span>
                        <span className="font-semibold">
                          {overview ? (overview.totalDutyCount / overview.activeEmployeeCount).toFixed(1) : 0}次
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* 汇总页签 */}
        <TabsContent value="summary" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>批量汇总</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex gap-2">
                <div className="text-sm text-muted-foreground">汇总数据自动更新</div>
                <Select value={summarySort} onValueChange={setSummarySort}>
                  <SelectTrigger className="w-40">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="totalHours_desc">总工时 ↓</SelectItem>
                    <SelectItem value="totalHours_asc">总工时 ↑</SelectItem>
                    <SelectItem value="avgHours_desc">平均工时 ↓</SelectItem>
                    <SelectItem value="avgHours_asc">平均工时 ↑</SelectItem>
                    <SelectItem value="dutyCount_desc">值乘次数 ↓</SelectItem>
                    <SelectItem value="dutyCount_asc">值乘次数 ↑</SelectItem>
                    <SelectItem value="employee_desc">工号 ↓</SelectItem>
                    <SelectItem value="employee_asc">工号 ↑</SelectItem>
                  </SelectContent>
                </Select>
                <Button variant="outline" onClick={() => exportSummaries('xlsx')}>导出Excel</Button>
              </div>
            </CardContent>
          </Card>

          {summaryTotals && (
            <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
              <Card><CardHeader className="pb-2"><CardTitle className="text-sm">覆盖人数</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold">{summaryTotals.employeeCount}</div></CardContent></Card>
              <Card><CardHeader className="pb-2"><CardTitle className="text-sm">总值乘次数</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold">{summaryTotals.dutyCount}</div></CardContent></Card>
              <Card><CardHeader className="pb-2"><CardTitle className="text-sm">总工时</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold">{summaryTotals.totalHours}h</div></CardContent></Card>
              <Card><CardHeader className="pb-2"><CardTitle className="text-sm">基础工时</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold">{summaryTotals.baseHours}h</div></CardContent></Card>
              <Card><CardHeader className="pb-2"><CardTitle className="text-sm">额外工时</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold">{summaryTotals.extraHours}h</div></CardContent></Card>
              <Card><CardHeader className="pb-2"><CardTitle className="text-sm">人均工时</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold">{summaryTotals.avgHoursPerEmployee}h</div></CardContent></Card>
            </div>
          )}

          <Card>
            <CardHeader>
              <CardTitle>员工工时汇总</CardTitle>
            </CardHeader>
            <CardContent>
              {employeeSummaries.length === 0 && !summaryLoading && (
                <div className="text-center text-sm text-muted-foreground py-6">暂无汇总数据，请输入工号或调整筛选后查询</div>
              )}
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>工号</TableHead>
                    <TableHead>姓名</TableHead>
                    <TableHead>车队</TableHead>
                    <TableHead className="text-right">值乘次数</TableHead>
                    <TableHead className="text-right">总工时</TableHead>
                    <TableHead className="text-right">基础/额外</TableHead>
                    <TableHead className="text-right">平均工时</TableHead>
                    <TableHead className="text-right">关系分布</TableHead>
                    <TableHead className="text-right">操作</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {employeeSummaries.map((r) => (
                    <TableRow key={r.employee_id}>
                      <TableCell className="font-mono">{r.employee_number}</TableCell>
                      <TableCell>{r.employee_name}</TableCell>
                      <TableCell>{r.squad_name || '-'}</TableCell>
                      <TableCell className="text-right">{r.duty_count}</TableCell>
                      <TableCell className="text-right">{r.total_hours}h</TableCell>
                      <TableCell className="text-right">{r.base_hours}h / {r.extra_hours}h</TableCell>
                      <TableCell className="text-right">{r.avg_hours}h</TableCell>
                      <TableCell className="text-right text-xs">E{r.exact_count} S{r.subset_count} U{r.superset_count} I{r.intersection_count} N{r.none_count}</TableCell>
                      <TableCell className="text-right">
                        <Button variant="outline" size="sm" onClick={() => openEmployeeDetail(r)}>组成</Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              <div className="flex items-center justify-between mt-4">
                <div className="text-sm text-muted-foreground">
                  第 {summaryPage} / {summaryTotalPages} 页
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => setSummaryPage(p => Math.max(1, p - 1))} disabled={summaryPage <= 1}>上一页</Button>
                  <Button variant="outline" size="sm" onClick={() => setSummaryPage(p => p + 1)} disabled={summaryPage >= summaryTotalPages}>下一页</Button>
                </div>
              </div>
            </CardContent>
          </Card>
          {/* 员工汇总组成详情弹窗 */}
          <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
            <DialogContent className="max-w-4xl">
              <DialogHeader>
                <DialogTitle>
                  {selectedEmployee ? `${selectedEmployee.employee_number} ${selectedEmployee.employee_name} 汇总组成` : '汇总组成'}
                </DialogTitle>
              </DialogHeader>
              {detailLoading ? (
                <div className="py-8 text-center text-sm text-muted-foreground">加载中...</div>
              ) : employeeDetail ? (
                <div className="space-y-6">
                  <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
                    <Card><CardHeader className="pb-2"><CardTitle className="text-sm">总工时</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold">{employeeDetail.overview.totalWorkHours}h</div></CardContent></Card>
                    <Card><CardHeader className="pb-2"><CardTitle className="text-sm">基础工时</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold">{employeeDetail.overview.totalBaseWorkHours}h</div></CardContent></Card>
                    <Card><CardHeader className="pb-2"><CardTitle className="text-sm">额外工时</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold">{employeeDetail.overview.totalExtraWorkHours}h</div></CardContent></Card>
                    <Card><CardHeader className="pb-2"><CardTitle className="text-sm">值乘次数</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold">{employeeDetail.overview.totalDutyCount}</div></CardContent></Card>
                    <Card><CardHeader className="pb-2"><CardTitle className="text-sm">平均工时</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold">{Number(employeeDetail.overview.averageWorkHours).toFixed(1)}h</div></CardContent></Card>
                    <Card><CardHeader className="pb-2"><CardTitle className="text-sm">时间范围</CardTitle></CardHeader><CardContent><div className="text-sm">{filters.startDate} ~ {filters.endDate}</div></CardContent></Card>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <Card>
                      <CardHeader><CardTitle className="text-sm">关系类型分布</CardTitle></CardHeader>
                      <CardContent>
                        <div className="space-y-2 text-sm">
                          {employeeDetail.relationTypeStats.map((s: any) => (
                            <div key={s.route_relation_type} className="flex justify-between">
                              <span>{getRelationTypeBadge(s.route_relation_type)} </span>
                              <span>{s.count} 次 · {Number(s.total_hours).toFixed(1)}h</span>
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardHeader><CardTitle className="text-sm">日期分布</CardTitle></CardHeader>
                      <CardContent>
                        <div className="space-y-1 text-xs max-h-60 overflow-auto">
                          {employeeDetail.dateTrend.map((d: any) => (
                            <div key={d.attendance_date} className="flex justify-between">
                              <span>{d.attendance_date}</span>
                              <span>{d.duty_count} 次 · {Number(d.total_hours).toFixed(1)}h</span>
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  </div>

                  <Card>
                    <CardHeader><CardTitle className="text-sm">主要交路</CardTitle></CardHeader>
                    <CardContent>
                      <div className="space-y-2 text-sm max-h-64 overflow-auto">
                        {employeeDetail.routeStats.slice(0, 20).map((r: any, idx: number) => (
                          <div key={`${r.route_subject}-${idx}`} className="flex items-center justify-between">
                            <div className="truncate mr-2">
                              <span className="font-mono">{r.route_subject}</span>
                              {r.matched_route && <span className="text-xs text-muted-foreground ml-2">匹配: {r.matched_route}</span>}
                            </div>
                            <div className="text-xs text-muted-foreground">{getRelationTypeBadge(r.route_relation_type)} · {r.count} 次 · {Number(r.total_hours).toFixed(1)}h</div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>

                  <div className="flex justify-end gap-2">
                    <Button variant="outline" onClick={gotoEmployeeList}>查看明细（列表）</Button>
                  </div>
                </div>
              ) : (
                <div className="py-8 text-center text-sm text-muted-foreground">暂无数据</div>
              )}
            </DialogContent>
          </Dialog>
        </TabsContent>
      </Tabs>
    </div>
  );
}
