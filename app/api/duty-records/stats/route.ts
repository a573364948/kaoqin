import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const startDate = searchParams.get('startDate');
    const endDate = searchParams.get('endDate');
    const squadId = searchParams.get('squadId');
    const employeeId = searchParams.get('employeeId');
    
    const db = getDb();
    
    // 构建查询条件
    let whereConditions = [];
    let params: any[] = [];
    
    if (startDate) {
      whereConditions.push('dr.attendance_date >= ?');
      params.push(startDate);
    }
    
    if (endDate) {
      whereConditions.push('dr.attendance_date <= ?');
      params.push(endDate);
    }
    
    if (squadId) {
      whereConditions.push('e.squad_id = ?');
      params.push(parseInt(squadId));
    }
    
    if (employeeId) {
      whereConditions.push('dr.employee_id = ?');
      params.push(parseInt(employeeId));
    }
    
    const whereClause = whereConditions.length > 0 
      ? 'WHERE ' + whereConditions.join(' AND ')
      : '';
    
    // 1. 基础统计
    const basicStatsQuery = `
      SELECT
        COUNT(*) as total_duty_count,
        COUNT(DISTINCT dr.employee_id) as active_employee_count,
        ROUND(SUM(dr.total_work_hours), 1) as total_work_hours,
        ROUND(SUM(dr.base_work_hours), 1) as total_base_work_hours,
        ROUND(SUM(dr.extra_work_hours), 1) as total_extra_work_hours,
        ROUND(AVG(dr.total_work_hours), 1) as average_work_hours
      FROM duty_records dr
      LEFT JOIN employees e ON dr.employee_id = e.id
      LEFT JOIN squads s ON e.squad_id = s.id
      ${whereClause}
    `;
    
    const basicStats = db.prepare(basicStatsQuery).get(...params) as any;
    
    // 2. 关系类型统计
    const relationTypeStatsQuery = `
      SELECT
        route_relation_type,
        COUNT(*) as count,
        ROUND(SUM(total_work_hours), 1) as total_hours,
        ROUND(AVG(total_work_hours), 1) as avg_hours
      FROM duty_records dr
      LEFT JOIN employees e ON dr.employee_id = e.id
      LEFT JOIN squads s ON e.squad_id = s.id
      ${whereClause}
      GROUP BY route_relation_type
      ORDER BY count DESC
    `;
    
    const relationTypeStats = db.prepare(relationTypeStatsQuery).all(...params);
    
    // 3. 车队统计（如果没有指定特定车队）
    let squadStats = [];
    if (!squadId) {
      const squadStatsQuery = `
        SELECT
          s.name as squad_name,
          COUNT(*) as duty_count,
          COUNT(DISTINCT dr.employee_id) as employee_count,
          ROUND(SUM(dr.total_work_hours), 1) as total_hours,
          ROUND(AVG(dr.total_work_hours), 1) as avg_hours
        FROM duty_records dr
        LEFT JOIN employees e ON dr.employee_id = e.id
        LEFT JOIN squads s ON e.squad_id = s.id
        ${whereClause}
        GROUP BY s.name
        ORDER BY total_hours DESC
      `;

      squadStats = db.prepare(squadStatsQuery).all(...params);
    }
    
    // 4. 员工排行（如果没有指定特定员工）
    let employeeRanking = [];
    if (!employeeId) {
      const employeeRankingQuery = `
        SELECT
          e.name as employee_name,
          e.employee_id as employee_number,
          s.name as squad_name,
          COUNT(*) as duty_count,
          ROUND(SUM(dr.total_work_hours), 1) as total_hours,
          ROUND(AVG(dr.total_work_hours), 1) as avg_hours,
          SUM(CASE WHEN dr.extra_work_hours > 0 THEN 1 ELSE 0 END) as extra_hours_count
        FROM duty_records dr
        LEFT JOIN employees e ON dr.employee_id = e.id
        LEFT JOIN squads s ON e.squad_id = s.id
        ${whereClause}
        GROUP BY dr.employee_id, e.name, e.employee_id, s.name
        ORDER BY total_hours DESC
        LIMIT 20
      `;

      employeeRanking = db.prepare(employeeRankingQuery).all(...params);
    }
    
    // 5. 日期趋势统计
    const dateTrendQuery = `
      SELECT
        attendance_date,
        COUNT(*) as duty_count,
        ROUND(SUM(total_work_hours), 1) as total_hours,
        COUNT(DISTINCT dr.employee_id) as employee_count
      FROM duty_records dr
      LEFT JOIN employees e ON dr.employee_id = e.id
      LEFT JOIN squads s ON e.squad_id = s.id
      ${whereClause}
      GROUP BY attendance_date
      ORDER BY attendance_date DESC
      LIMIT 30
    `;
    
    const dateTrend = db.prepare(dateTrendQuery).all(...params);
    
    // 6. 交路统计
    const routeStatsQuery = `
      SELECT
        route_subject,
        matched_route,
        route_relation_type,
        COUNT(*) as count,
        ROUND(SUM(total_work_hours), 1) as total_hours,
        ROUND(AVG(total_work_hours), 1) as avg_hours
      FROM duty_records dr
      LEFT JOIN employees e ON dr.employee_id = e.id
      LEFT JOIN squads s ON e.squad_id = s.id
      ${whereClause}
      GROUP BY route_subject, matched_route, route_relation_type
      ORDER BY count DESC
      LIMIT 20
    `;
    
    const routeStats = db.prepare(routeStatsQuery).all(...params);
    
    // 7. 月度统计（如果时间范围跨月）
    const monthlyStatsQuery = `
      SELECT
        strftime('%Y-%m', attendance_date) as month,
        COUNT(*) as duty_count,
        COUNT(DISTINCT dr.employee_id) as employee_count,
        ROUND(SUM(total_work_hours), 1) as total_hours,
        ROUND(AVG(total_work_hours), 1) as avg_hours
      FROM duty_records dr
      LEFT JOIN employees e ON dr.employee_id = e.id
      LEFT JOIN squads s ON e.squad_id = s.id
      ${whereClause}
      GROUP BY strftime('%Y-%m', attendance_date)
      ORDER BY month DESC
    `;
    
    const monthlyStats = db.prepare(monthlyStatsQuery).all(...params);
    
    // 处理关系类型统计，确保所有类型都有数据
    const allRelationTypes = ['exact', 'subset', 'superset', 'intersection', 'none'];
    const relationTypeMap = new Map(relationTypeStats.map((item: any) => [item.route_relation_type, item]));
    
    const completeRelationTypeStats = allRelationTypes.map(type => {
      const existing = relationTypeMap.get(type);
      return existing || {
        route_relation_type: type,
        count: 0,
        total_hours: 0,
        avg_hours: 0
      };
    });
    
    return NextResponse.json({
      success: true,
      data: {
        overview: {
          totalDutyCount: basicStats.total_duty_count || 0,
          activeEmployeeCount: basicStats.active_employee_count || 0,
          totalWorkHours: basicStats.total_work_hours || 0,
          totalBaseWorkHours: basicStats.total_base_work_hours || 0,
          totalExtraWorkHours: basicStats.total_extra_work_hours || 0,
          averageWorkHours: basicStats.average_work_hours || 0
        },
        relationTypeStats: completeRelationTypeStats,
        squadStats,
        employeeRanking,
        dateTrend,
        routeStats,
        monthlyStats,
        filters: {
          startDate,
          endDate,
          squadId,
          employeeId
        }
      }
    });
    
  } catch (error) {
    console.error('获取值乘统计失败:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '获取值乘统计失败'
    }, { status: 500 });
  }
}
