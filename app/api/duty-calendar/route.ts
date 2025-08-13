import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

// 类型定义
interface DutyRecord {
  id: number;
  employee_id: number;
  attendance_date: string;
  route_subject: string;
  matched_route: string | null;
  total_work_hours: number;
  route_relation_type: string;
  duration_days: number;
}

interface EmployeeInfo {
  employee_id: number;
  employee_name: string;
  employee_number: string;
  latest_squad: string;
  latest_department: string;
  latest_date: string;
  total_work_hours: number;
  duty_count: number;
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

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const startDate = searchParams.get('startDate') || '2025-07-01';
    const endDate = searchParams.get('endDate') || '2025-07-31';
    const department = searchParams.get('department');
    const employeeName = searchParams.get('employeeName');

    console.log('API调用参数:', { startDate, endDate, department, employeeName });
    
    const db = getDb();
    
    // 1. 获取职工最新部门信息和总工时
    const employeesQuery = `
      SELECT
        dr.employee_id,
        e.name as employee_name,
        e.employee_id as employee_number,
        s.name as latest_squad,
        s.name as latest_department,
        MAX(dr.attendance_date) as latest_date,
        SUM(dr.total_work_hours) as total_work_hours,
        COUNT(*) as duty_count
      FROM duty_records dr
      JOIN employees e ON dr.employee_id = e.id
      JOIN squads s ON e.squad_id = s.id
      WHERE dr.attendance_date BETWEEN ? AND ?
      ${department ? 'AND s.name = ?' : ''}
      ${employeeName ? 'AND (e.name LIKE ? OR e.employee_id LIKE ?)' : ''}
      GROUP BY dr.employee_id, e.name, s.name
      ORDER BY s.name, SUM(dr.total_work_hours) DESC
    `;
    
    const employeeParams: any[] = [startDate, endDate];
    if (department) {
      employeeParams.push(department);
    }
    if (employeeName) {
      employeeParams.push(`%${employeeName}%`, `%${employeeName}%`);
    }
    
    const employees = db.prepare(employeesQuery).all(...employeeParams) as EmployeeInfo[];
    
    // 2. 获取所有值乘记录
    let duties: DutyRecord[] = [];

    if (employees.length > 0) {
      const dutiesQuery = `
        SELECT
          dr.id,
          dr.employee_id,
          dr.attendance_date,
          dr.route_subject,
          dr.matched_route,
          dr.total_work_hours,
          dr.route_relation_type,
          dr.duration_days
        FROM duty_records dr
        WHERE dr.attendance_date BETWEEN ? AND ?
        AND dr.employee_id IN (${employees.map(() => '?').join(',')})
        ORDER BY dr.employee_id, dr.attendance_date
      `;

      const dutyParams = [startDate, endDate, ...employees.map(e => e.employee_id)];
      duties = db.prepare(dutiesQuery).all(...dutyParams) as DutyRecord[];
    }
    
    // 3. 使用数据库中已计算的持续天数
    const dutiesWithDuration = duties;
    
    // 4. 按部门分组并构建数据结构
    const departmentGroups = groupByDepartment(employees, dutiesWithDuration);
    
    // 5. 生成日期范围
    const dateRange = generateDateRange(startDate, endDate);
    
    // 6. 计算总统计
    const totalEmployees = employees.length;
    const totalWorkHours = employees.reduce((sum, emp) => sum + emp.total_work_hours, 0);
    
    return NextResponse.json({
      success: true,
      data: {
        dateRange,
        departments: departmentGroups,
        totalEmployees,
        totalWorkHours
      }
    });
    
  } catch (error) {
    console.error('获取日历数据失败:', error);
    return NextResponse.json({
      success: false,
      error: '获取日历数据失败'
    }, { status: 500 });
  }
}

// 计算交路持续天数
function calculateRouteDuration(duties: DutyRecord[]): DutyRecord[] {
  const employeeDuties = new Map<number, DutyRecord[]>();

  // 按职工分组
  duties.forEach(duty => {
    if (!employeeDuties.has(duty.employee_id)) {
      employeeDuties.set(duty.employee_id, []);
    }
    employeeDuties.get(duty.employee_id)!.push(duty);
  });

  // 为每个职工计算交路持续天数
  employeeDuties.forEach(empDuties => {
    empDuties.sort((a, b) => a.attendance_date.localeCompare(b.attendance_date));

    // 标记已处理的记录
    const processed = new Set<number>();

    for (let i = 0; i < empDuties.length; i++) {
      if (processed.has(i)) continue;

      const currentDuty = empDuties[i];
      let duration = 1;
      const routeGroup = [i]; // 记录同一交路组的索引

      // 查找相同交路的连续天数
      for (let j = i + 1; j < empDuties.length; j++) {
        if (processed.has(j)) continue;

        const nextDuty = empDuties[j];

        // 计算期望的下一个日期（基于上一个记录的日期）
        const lastProcessedIndex = routeGroup[routeGroup.length - 1];
        const lastDate = empDuties[lastProcessedIndex].attendance_date;
        const expectedDate = new Date(lastDate);
        expectedDate.setDate(expectedDate.getDate() + 1);
        const expectedDateStr = expectedDate.toISOString().split('T')[0];

        // 检查是否是连续日期且相同交路
        if (nextDuty.attendance_date === expectedDateStr &&
            nextDuty.route_subject === currentDuty.route_subject) {
          duration++;
          routeGroup.push(j);
        } else if (nextDuty.attendance_date > expectedDateStr) {
          // 日期跳跃，停止查找
          break;
        }
      }

      // 为整个交路组设置持续天数
      routeGroup.forEach(index => {
        empDuties[index].duration_days = duration;
        processed.add(index);
      });
    }
  });

  return duties;
}

// 按部门分组
function groupByDepartment(employees: EmployeeInfo[], duties: DutyRecord[]): DepartmentGroup[] {
  const departmentMap = new Map<string, DepartmentGroup>();
  const dutyMap = new Map<number, DutyRecord[]>();
  
  // 按职工ID分组值乘记录
  duties.forEach(duty => {
    if (!dutyMap.has(duty.employee_id)) {
      dutyMap.set(duty.employee_id, []);
    }
    dutyMap.get(duty.employee_id)!.push(duty);
  });
  
  // 按部门分组职工
  employees.forEach(emp => {
    const deptKey = emp.latest_department || emp.latest_squad;
    
    if (!departmentMap.has(deptKey)) {
      departmentMap.set(deptKey, {
        department: emp.latest_department || '',
        squad: emp.latest_squad,
        employees: [],
        totalEmployees: 0,
        totalWorkHours: 0
      });
    }
    
    const dept = departmentMap.get(deptKey)!;
    const employeeDuties = dutyMap.get(emp.employee_id) || [];
    
    dept.employees.push({
      id: emp.employee_id,
      name: emp.employee_name,
      number: emp.employee_number,
      latestDepartment: emp.latest_department || '',
      latestSquad: emp.latest_squad,
      totalWorkHours: emp.total_work_hours,
      duties: employeeDuties
    });
    
    dept.totalEmployees++;
    dept.totalWorkHours += emp.total_work_hours;
  });
  
  // 转换为数组并排序
  return Array.from(departmentMap.values()).sort((a, b) => {
    // 按部门名称排序
    return (a.department || a.squad).localeCompare(b.department || b.squad);
  });
}

// 生成日期范围
function generateDateRange(startDate: string, endDate: string): string[] {
  const dates: string[] = [];
  const start = new Date(startDate);
  const end = new Date(endDate);
  
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    dates.push(d.toISOString().split('T')[0]);
  }
  
  return dates;
}
