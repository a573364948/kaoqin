'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Calendar, Users, Clock, Filter } from 'lucide-react';

// 类型定义
interface DutyRecord {
  id: number;
  attendance_date: string;
  route_subject: string;
  matched_route: string | null;
  total_work_hours: number;
  route_relation_type: string;
  duration_days: number; // 交路持续天数
}

interface CalendarEmployee {
  id: number;
  name: string;
  number: string;
  latestDepartment: string;
  latestSquad: string;
  totalWorkHours: number;
  duties: DutyRecord[];
}

interface DepartmentGroup {
  department: string;
  squad: string;
  employees: CalendarEmployee[];
  totalEmployees: number;
  totalWorkHours: number;
}

interface CalendarData {
  dateRange: string[];
  departments: DepartmentGroup[];
  totalEmployees: number;
  totalWorkHours: number;
}

export default function DutyCalendarPage() {
  const [calendarData, setCalendarData] = useState<CalendarData | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedDuty, setSelectedDuty] = useState<DutyRecord | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [expandedDepartments, setExpandedDepartments] = useState<Set<string>>(new Set());
  const [employeesPerDept, setEmployeesPerDept] = useState(10); // 每个部门显示的职工数
  const [departments, setDepartments] = useState<string[]>([]);
  const [employeeSuggestions, setEmployeeSuggestions] = useState<{id: number, name: string, number: string}[]>([]);
  const [showEmployeeSuggestions, setShowEmployeeSuggestions] = useState(false);
  
  // 筛选条件
  const [filters, setFilters] = useState(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const startDate = `${year}-${month.toString().padStart(2, '0')}-01`;
    const endDate = `${year}-${month.toString().padStart(2, '0')}-${new Date(year, month, 0).getDate().toString().padStart(2, '0')}`;
    
    return {
      startDate,
      endDate,
      department: 'all',
      employeeName: '',
      viewType: 'month' as 'month' | 'week' | 'custom'
    };
  });

  // 获取部门列表
  const fetchDepartments = async () => {
    try {
      const response = await fetch('/api/departments');
      const data = await response.json();
      if (data.success) {
        setDepartments(data.data.map((dept: any) => dept.name));
      }
    } catch (error) {
      console.error('获取部门列表失败:', error);
    }
  };

  // 获取员工建议
  const fetchEmployeeSuggestions = async (query: string) => {
    if (!query || query.length < 2) {
      setEmployeeSuggestions([]);
      setShowEmployeeSuggestions(false);
      return;
    }

    try {
      const response = await fetch(`/api/employees/search?q=${encodeURIComponent(query)}`);
      const data = await response.json();
      if (data.success) {
        setEmployeeSuggestions(data.data);
        setShowEmployeeSuggestions(true);
      }
    } catch (error) {
      console.error('获取员工建议失败:', error);
    }
  };

  // 获取日历数据
  const fetchCalendarData = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        startDate: filters.startDate,
        endDate: filters.endDate,
        ...(filters.department && filters.department !== 'all' && { department: filters.department }),
        ...(filters.employeeName && { employeeName: filters.employeeName })
      });

      const response = await fetch(`/api/duty-calendar?${params}`);
      const data = await response.json();

      if (data.success) {
        setCalendarData(data.data);
      } else {
        console.error('获取日历数据失败:', data.error);
      }
    } catch (error) {
      console.error('获取日历数据错误:', error);
    } finally {
      setLoading(false);
    }
  };

  // 统一的数据获取防抖
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      fetchCalendarData();
    }, 500); // 统一使用500ms防抖

    return () => clearTimeout(timeoutId);
  }, [filters.startDate, filters.endDate, filters.department, filters.employeeName]);

  // 员工搜索建议防抖（独立处理）
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      fetchEmployeeSuggestions(filters.employeeName);
    }, 300);

    return () => clearTimeout(timeoutId);
  }, [filters.employeeName]);

  // 初始加载数据（只执行一次）
  useEffect(() => {
    fetchDepartments();
    fetchCalendarData();
  }, []);



  // 生成日期范围
  const generateDateRange = (start: string, end: string): string[] => {
    const dates: string[] = [];
    const startDate = new Date(start);
    const endDate = new Date(end);
    
    for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
      dates.push(d.toISOString().split('T')[0]);
    }
    
    return dates;
  };

  // 格式化日期显示
  const formatDateHeader = (dateStr: string) => {
    const date = new Date(dateStr);
    const day = date.getDate();
    const weekday = ['日', '一', '二', '三', '四', '五', '六'][date.getDay()];
    return { day, weekday };
  };

  // 快速设置日期范围
  const setQuickDateRange = (type: 'thisMonth' | 'lastMonth' | 'thisWeek') => {
    const now = new Date();
    let startDate: string, endDate: string;
    
    switch (type) {
      case 'thisMonth':
        startDate = `${now.getFullYear()}-${(now.getMonth() + 1).toString().padStart(2, '0')}-01`;
        endDate = `${now.getFullYear()}-${(now.getMonth() + 1).toString().padStart(2, '0')}-${new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate().toString().padStart(2, '0')}`;
        break;
      case 'lastMonth':
        const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        startDate = `${lastMonth.getFullYear()}-${(lastMonth.getMonth() + 1).toString().padStart(2, '0')}-01`;
        endDate = `${lastMonth.getFullYear()}-${(lastMonth.getMonth() + 1).toString().padStart(2, '0')}-${new Date(lastMonth.getFullYear(), lastMonth.getMonth() + 1, 0).getDate().toString().padStart(2, '0')}`;
        break;
      case 'thisWeek':
        const startOfWeek = new Date(now);
        startOfWeek.setDate(now.getDate() - now.getDay() + 1); // 周一
        const endOfWeek = new Date(startOfWeek);
        endOfWeek.setDate(startOfWeek.getDate() + 6); // 周日
        startDate = startOfWeek.toISOString().split('T')[0];
        endDate = endOfWeek.toISOString().split('T')[0];
        break;
    }
    
    setFilters(prev => ({ ...prev, startDate, endDate }));
  };

  return (
    <div className="duty-calendar-page space-y-6">
      {/* 页面信息 */}
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground">
          查看职工值乘交路安排和工时统计
        </p>
        <div className="flex items-center space-x-2">
          <Calendar className="h-5 w-5" />
          <span className="text-sm text-muted-foreground">
            {filters.startDate} 至 {filters.endDate}
          </span>
        </div>
      </div>

      {/* 筛选控件 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Filter className="h-5 w-5" />
            <span>筛选条件</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* 开始日期 */}
            <div className="space-y-2">
              <Label htmlFor="startDate">开始日期</Label>
              <Input
                id="startDate"
                type="date"
                value={filters.startDate}
                onChange={(e) => setFilters(prev => ({ ...prev, startDate: e.target.value }))}
              />
            </div>

            {/* 结束日期 */}
            <div className="space-y-2">
              <Label htmlFor="endDate">结束日期</Label>
              <Input
                id="endDate"
                type="date"
                value={filters.endDate}
                onChange={(e) => setFilters(prev => ({ ...prev, endDate: e.target.value }))}
              />
            </div>

            {/* 部门筛选 */}
            <div className="space-y-2">
              <Label htmlFor="department">部门筛选</Label>
              <Select value={filters.department} onValueChange={(value) => setFilters(prev => ({ ...prev, department: value }))}>
                <SelectTrigger>
                  <SelectValue placeholder="选择部门" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全部部门</SelectItem>
                  {departments.map(dept => (
                    <SelectItem key={dept} value={dept}>
                      {dept}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* 职工搜索 */}
            <div className="space-y-2 relative">
              <Label htmlFor="employeeName">职工搜索</Label>
              <Input
                id="employeeName"
                placeholder="姓名或工号"
                value={filters.employeeName}
                onChange={(e) => setFilters(prev => ({ ...prev, employeeName: e.target.value }))}
                onFocus={() => {
                  if (employeeSuggestions.length > 0) {
                    setShowEmployeeSuggestions(true);
                  }
                }}
                onBlur={() => {
                  // 延迟隐藏，允许点击建议项
                  setTimeout(() => setShowEmployeeSuggestions(false), 200);
                }}
              />
              {/* 员工搜索建议 */}
              {showEmployeeSuggestions && employeeSuggestions.length > 0 && (
                <div className="absolute top-full left-0 right-0 z-50 bg-white border border-gray-200 rounded-md shadow-lg max-h-60 overflow-y-auto">
                  {employeeSuggestions.map(emp => (
                    <div
                      key={emp.id}
                      className="px-3 py-2 hover:bg-gray-100 cursor-pointer text-sm"
                      onClick={() => {
                        setFilters(prev => ({ ...prev, employeeName: emp.name }));
                        setShowEmployeeSuggestions(false);
                      }}
                    >
                      <div className="font-medium">{emp.name}</div>
                      <div className="text-gray-500 text-xs">工号: {emp.number}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* 快速选择按钮和显示控制 */}
          <div className="flex items-center justify-between mt-4">
            <div className="flex space-x-2">
              <Button variant="outline" size="sm" onClick={() => setQuickDateRange('thisMonth')}>
                本月
              </Button>
              <Button variant="outline" size="sm" onClick={() => setQuickDateRange('lastMonth')}>
                上月
              </Button>
              <Button variant="outline" size="sm" onClick={() => setQuickDateRange('thisWeek')}>
                本周
              </Button>
            </div>

            <div className="flex items-center space-x-2">
              <Label htmlFor="employeesPerDept" className="text-sm">每部门显示:</Label>
              <Select value={employeesPerDept.toString()} onValueChange={(value) => setEmployeesPerDept(parseInt(value))}>
                <SelectTrigger className="w-20">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="5">5人</SelectItem>
                  <SelectItem value="10">10人</SelectItem>
                  <SelectItem value="20">20人</SelectItem>
                  <SelectItem value="50">50人</SelectItem>
                  <SelectItem value="999">全部</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 统计信息 */}
      {calendarData && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center space-x-2">
                <Users className="h-5 w-5 text-blue-500" />
                <div>
                  <p className="text-sm font-medium text-muted-foreground">总职工数</p>
                  <p className="text-2xl font-bold">{calendarData.totalEmployees}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center space-x-2">
                <Clock className="h-5 w-5 text-green-500" />
                <div>
                  <p className="text-sm font-medium text-muted-foreground">总工时</p>
                  <p className="text-2xl font-bold">{Math.round(calendarData.totalWorkHours * 10) / 10}h</p>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center space-x-2">
                <Calendar className="h-5 w-5 text-purple-500" />
                <div>
                  <p className="text-sm font-medium text-muted-foreground">日期范围</p>
                  <p className="text-2xl font-bold">{calendarData.dateRange.length}天</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* 日历表格 */}
      {loading ? (
        <Card>
          <CardContent className="p-6">
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900 mx-auto"></div>
              <p className="mt-2 text-muted-foreground">加载中...</p>
            </div>
          </CardContent>
        </Card>
      ) : calendarData ? (
        <CalendarTable
          data={calendarData}
          onDutyClick={(duty) => {
            setSelectedDuty(duty);
            setShowDetailModal(true);
          }}
          expandedDepartments={expandedDepartments}
          onToggleDepartment={(deptKey) => {
            setExpandedDepartments(prev => {
              const newSet = new Set(prev);
              if (newSet.has(deptKey)) {
                newSet.delete(deptKey);
              } else {
                newSet.add(deptKey);
              }
              return newSet;
            });
          }}
          employeesPerDept={employeesPerDept}
        />
      ) : (
        <Card>
          <CardContent className="p-6">
            <div className="text-center text-muted-foreground">
              <Calendar className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>暂无数据</p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 详情模态框 */}
      {showDetailModal && selectedDuty && (
        <DutyDetailModal
          duty={selectedDuty}
          onClose={() => {
            setShowDetailModal(false);
            setSelectedDuty(null);
          }}
        />
      )}
    </div>
  );
}

// 日历表格组件
function CalendarTable({ data, onDutyClick, expandedDepartments, onToggleDepartment, employeesPerDept }: {
  data: CalendarData;
  onDutyClick: (duty: DutyRecord) => void;
  expandedDepartments: Set<string>;
  onToggleDepartment: (deptKey: string) => void;
  employeesPerDept: number;
}) {
  return (
    <div className="w-full">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>值乘日历</span>
            <Badge variant="outline">
              {data.departments.length} 个部门 · {data.totalEmployees} 名职工
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div
            className="overflow-x-auto overflow-y-visible relative border-t"
            style={{
              width: '100%',
              maxWidth: '100%',
              overflowX: 'auto',
              overflowY: 'visible'
            }}
          >
            <table
              className="border-collapse border border-gray-200"
              style={{
                width: 'auto',
                minWidth: 'max-content',
                tableLayout: 'auto'
              }}
            >
              {/* 表头：日期列 */}
              <CalendarHeader dateRange={data.dateRange} />

              {/* 表体：按部门分组显示职工 */}
              <tbody>
                {data.departments.map(dept => (
                  <DepartmentSection
                    key={dept.squad}
                    department={dept}
                    dateRange={data.dateRange}
                    onDutyClick={onDutyClick}
                    isExpanded={expandedDepartments.has(dept.squad)}
                    onToggle={() => onToggleDepartment(dept.squad)}
                    employeesPerDept={employeesPerDept}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// 日历表头组件
function CalendarHeader({ dateRange }: { dateRange: string[] }) {
  const formatDateHeader = (dateStr: string) => {
    const date = new Date(dateStr);
    const day = date.getDate();
    const weekday = ['日', '一', '二', '三', '四', '五', '六'][date.getDay()];
    return { day, weekday };
  };

  return (
    <thead>
      <tr className="bg-gray-50">
        <th className="border border-gray-200 p-2 text-left font-medium min-w-[200px] sticky left-0 bg-gray-50 z-20 shadow-sm">
          职工信息
        </th>
        {dateRange.map(date => {
          const { day, weekday } = formatDateHeader(date);
          const isWeekend = weekday === '六' || weekday === '日';
          return (
            <th
              key={date}
              className={`border border-gray-200 p-1 text-center font-medium min-w-[80px] ${
                isWeekend ? 'bg-red-50 text-red-700' : 'bg-gray-50'
              }`}
            >
              <div className="text-xs">{weekday}</div>
              <div className="text-sm font-bold">{day}</div>
            </th>
          );
        })}
      </tr>
    </thead>
  );
}

// 部门分组组件
function DepartmentSection({ department, dateRange, onDutyClick, isExpanded, onToggle, employeesPerDept }: {
  department: DepartmentGroup;
  dateRange: string[];
  onDutyClick: (duty: DutyRecord) => void;
  isExpanded: boolean;
  onToggle: () => void;
  employeesPerDept: number;
}) {
  return (
    <>
      {/* 部门标题行 */}
      <tr className="bg-blue-50 hover:bg-blue-100 cursor-pointer h-16" onClick={onToggle}>
        <td className="border border-gray-200 p-3 font-medium text-blue-800 sticky left-0 bg-blue-50 hover:bg-blue-100 z-10 shadow-sm">
          <div className="flex items-center space-x-2">
            <span className="text-lg">
              {isExpanded ? '📂' : '📁'}
            </span>
            <span className="text-lg">🚂</span>
            <div>
              <div className="font-bold flex items-center space-x-2">
                <span>{department.squad}</span>
                <span className="text-xs">
                  {isExpanded ? '▼' : '▶'}
                </span>
              </div>
              <div className="text-sm text-blue-600">
                {department.totalEmployees}人 · {Math.round(department.totalWorkHours * 10) / 10}h
                {!isExpanded && employeesPerDept < department.totalEmployees && (
                  <span className="ml-1">(显示前{employeesPerDept}人)</span>
                )}
              </div>
            </div>
          </div>
        </td>
        {dateRange.map(date => (
          <td key={date} className="border border-gray-200 bg-blue-50 hover:bg-blue-100 align-middle"></td>
        ))}
      </tr>

      {/* 职工值乘行 */}
      {isExpanded ? (
        // 展开状态：显示所有职工
        department.employees.map(employee => (
          <EmployeeRow
            key={employee.id}
            employee={employee}
            dateRange={dateRange}
            onDutyClick={onDutyClick}
          />
        ))
      ) : (
        // 收起状态：只显示指定数量的职工
        <>
          {department.employees.slice(0, employeesPerDept).map(employee => (
            <EmployeeRow
              key={employee.id}
              employee={employee}
              dateRange={dateRange}
              onDutyClick={onDutyClick}
            />
          ))}

          {department.employees.length > employeesPerDept && (
            <tr className="bg-gray-50 hover:bg-gray-100 cursor-pointer" onClick={onToggle}>
              <td className="border border-gray-200 p-2 text-center text-muted-foreground sticky left-0 bg-gray-50 hover:bg-gray-100 z-10 shadow-sm">
                <div className="flex items-center justify-center space-x-2">
                  <span>还有 {department.employees.length - employeesPerDept} 名职工</span>
                  <span className="text-blue-500">点击展开 ▼</span>
                </div>
              </td>
              {dateRange.map(date => (
                <td key={date} className="border border-gray-200 bg-gray-50 hover:bg-gray-100"></td>
              ))}
            </tr>
          )}
        </>
      )}
    </>
  );
}

// 职工行组件
function EmployeeRow({ employee, dateRange, onDutyClick }: {
  employee: CalendarEmployee;
  dateRange: string[];
  onDutyClick: (duty: DutyRecord) => void;
}) {
  // 创建日期到值乘记录的映射
  const dutyMap = new Map<string, DutyRecord>();
  employee.duties.forEach(duty => {
    dutyMap.set(duty.attendance_date, duty);
  });

  // 计算跨列显示的单元格
  const renderCells = () => {
    const cells: JSX.Element[] = [];
    const processedDates = new Set<string>();

    dateRange.forEach((date, index) => {
      if (processedDates.has(date)) {
        return; // 跳过已处理的日期
      }

      const duty = dutyMap.get(date);

      if (duty && duty.duration_days > 1) {
        // 多天交路：计算跨列数
        let colspan = 1;
        let currentDate = new Date(date);

        // 计算实际跨越的列数
        for (let i = 1; i < duty.duration_days; i++) {
          currentDate.setDate(currentDate.getDate() + 1);
          const nextDateStr = currentDate.toISOString().split('T')[0];
          const nextIndex = dateRange.indexOf(nextDateStr);

          if (nextIndex !== -1 && nextIndex < dateRange.length) {
            colspan++;
            processedDates.add(nextDateStr);
          } else {
            break; // 超出日期范围
          }
        }

        cells.push(
          <td
            key={date}
            className="border border-gray-200 p-1 text-center relative align-middle"
            colSpan={colspan}
          >
            <DutyCell duty={duty} isMultiDay={true} duration={colspan} onClick={() => onDutyClick(duty)} />
          </td>
        );

        processedDates.add(date);
      } else if (duty) {
        // 单天交路
        cells.push(
          <td key={date} className="border border-gray-200 p-1 text-center align-middle">
            <DutyCell duty={duty} isMultiDay={false} duration={1} onClick={() => onDutyClick(duty)} />
          </td>
        );
        processedDates.add(date);
      } else {
        // 无值乘
        cells.push(
          <td key={date} className="border border-gray-200 p-1 text-center align-middle">
            <div className="h-12"></div>
          </td>
        );
        processedDates.add(date);
      }
    });

    return cells;
  };

  return (
    <tr className="hover:bg-gray-50 h-16">
      <td className="border border-gray-200 p-2 sticky left-0 bg-white hover:bg-gray-50 z-10 shadow-sm">
        <div className="flex items-center space-x-2">
          <div>
            <div className="font-medium text-sm">{employee.name}</div>
            <div className="text-xs text-muted-foreground">
              {employee.number} · {Math.round(employee.totalWorkHours * 10) / 10}h
            </div>
          </div>
        </div>
      </td>
      {renderCells()}
    </tr>
  );
}

// 值乘单元格组件
function DutyCell({ duty, isMultiDay, duration, onClick }: {
  duty: DutyRecord;
  isMultiDay: boolean;
  duration: number;
  onClick: () => void;
}) {
  const getRouteColor = (route: string) => {
    // 根据交路类型返回不同颜色
    if (route.startsWith('D')) return 'bg-blue-100 text-blue-800 border-blue-200';
    if (route.startsWith('G')) return 'bg-green-100 text-green-800 border-green-200';
    if (route.startsWith('K')) return 'bg-orange-100 text-orange-800 border-orange-200';
    if (route.startsWith('T')) return 'bg-purple-100 text-purple-800 border-purple-200';
    if (route.startsWith('Z')) return 'bg-red-100 text-red-800 border-red-200';
    return 'bg-gray-100 text-gray-800 border-gray-200';
  };

  const routeColor = getRouteColor(duty.route_subject);

  // 根据是否多天和宽度调整显示内容
  const getDisplayContent = () => {
    if (isMultiDay && duration > 1) {
      // 多天交路：显示完整信息
      return {
        route: duty.route_subject.length > 20 ?
          duty.route_subject.substring(0, 20) + '...' :
          duty.route_subject,
        showDuration: true
      };
    } else {
      // 单天交路：显示简化信息
      return {
        route: duty.route_subject.length > 8 ?
          duty.route_subject.substring(0, 8) + '...' :
          duty.route_subject,
        showDuration: false
      };
    }
  };

  const { route, showDuration } = getDisplayContent();

  return (
    <div
      className={`text-xs p-1 rounded border ${routeColor} cursor-pointer hover:shadow-md hover:scale-105 transition-all h-12 flex flex-col justify-center`}
      title={`${duty.route_subject}\n工时: ${Math.round(duty.total_work_hours * 10) / 10}h\n类型: ${duty.route_relation_type}${
        isMultiDay ? `\n持续: ${duration}天` : ''
      }\n点击查看详情`}
      onClick={onClick}
    >
      <div className="font-medium text-center">
        {route}
      </div>
      <div className="text-[10px] opacity-75 flex items-center justify-center space-x-1">
        <span>{Math.round(duty.total_work_hours * 10) / 10}h</span>
        {showDuration && duration > 1 && (
          <span className="bg-white bg-opacity-50 px-1 rounded">
            {duration}天
          </span>
        )}
      </div>
    </div>
  );
}

// 详情模态框组件
function DutyDetailModal({ duty, onClose }: {
  duty: DutyRecord;
  onClose: () => void;
}) {
  const getRouteTypeText = (type: string) => {
    switch (type) {
      case 'single': return '单程';
      case 'round': return '往返';
      case 'multi': return '多程';
      default: return type;
    }
  };

  const getRouteColor = (route: string) => {
    if (route.startsWith('D')) return 'text-blue-600';
    if (route.startsWith('G')) return 'text-green-600';
    if (route.startsWith('K')) return 'text-orange-600';
    if (route.startsWith('T')) return 'text-purple-600';
    if (route.startsWith('Z')) return 'text-red-600';
    return 'text-gray-600';
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4 max-h-[80vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold">值乘详情</h3>
          <Button variant="ghost" size="sm" onClick={onClose}>
            ✕
          </Button>
        </div>

        <div className="space-y-4">
          {/* 交路信息 */}
          <div className="bg-gray-50 p-4 rounded-lg">
            <h4 className="font-medium mb-2">交路信息</h4>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">交路名称:</span>
                <span className={`font-medium ${getRouteColor(duty.route_subject)}`}>
                  {duty.route_subject}
                </span>
              </div>
              {duty.matched_route && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">匹配交路:</span>
                  <span className="font-medium">{duty.matched_route}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-muted-foreground">交路类型:</span>
                <span className="font-medium">{getRouteTypeText(duty.route_relation_type)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">持续天数:</span>
                <span className="font-medium">{duty.duration_days}天</span>
              </div>
            </div>
          </div>

          {/* 工时信息 */}
          <div className="bg-blue-50 p-4 rounded-lg">
            <h4 className="font-medium mb-2 text-blue-800">工时信息</h4>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-blue-600">值乘日期:</span>
                <span className="font-medium">{duty.attendance_date}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-blue-600">总工时:</span>
                <span className="font-bold text-lg text-blue-800">{Math.round(duty.total_work_hours * 10) / 10}小时</span>
              </div>
            </div>
          </div>

          {/* 操作按钮 */}
          <div className="flex space-x-2 pt-4">
            <Button variant="outline" className="flex-1" onClick={onClose}>
              关闭
            </Button>
            <Button className="flex-1" onClick={() => {
              // 这里可以添加更多操作，比如编辑、查看历史等
              console.log('查看更多详情:', duty);
            }}>
              查看更多
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
