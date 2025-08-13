import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    
    // 获取筛选参数
    const startDate = searchParams.get('startDate') || '';
    const endDate = searchParams.get('endDate') || '';
    const squadId = searchParams.get('squadId');
    const employeeId = searchParams.get('employeeId');
    const format = searchParams.get('format') || 'csv';
    
    if (!startDate || !endDate) {
      return NextResponse.json({
        success: false,
        error: '请提供开始日期和结束日期'
      }, { status: 400 });
    }
    
    const db = getDb();
    
    // 构建查询条件
    const conditions = ['dr.attendance_date BETWEEN ? AND ?'];
    const params = [startDate, endDate];
    
    if (squadId) {
      conditions.push('e.squad_id = ?');
      params.push(squadId);
    }
    
    if (employeeId) {
      conditions.push('dr.employee_id = ?');
      params.push(employeeId);
    }
    
    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    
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
    
    // 3. 车队统计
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
    
    const squadStats = db.prepare(squadStatsQuery).all(...params);
    
    // 4. 员工排行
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
      LIMIT 50
    `;
    
    const employeeRanking = db.prepare(employeeRankingQuery).all(...params);
    
    console.log(`导出统计数据: ${startDate} 到 ${endDate}`);
    
    if (format === 'csv') {
      // 生成多个CSV表格的内容
      const csvSections = [];
      
      // 1. 基础统计
      csvSections.push('基础统计');
      csvSections.push('指标,数值');
      csvSections.push(`总值乘次数,${basicStats.total_duty_count}`);
      csvSections.push(`活跃员工数,${basicStats.active_employee_count}`);
      csvSections.push(`总工时,${basicStats.total_work_hours}`);
      csvSections.push(`基础工时,${basicStats.total_base_work_hours}`);
      csvSections.push(`额外工时,${basicStats.total_extra_work_hours}`);
      csvSections.push(`平均工时,${basicStats.average_work_hours}`);
      csvSections.push('');
      
      // 2. 关系类型统计
      csvSections.push('关系类型统计');
      csvSections.push('关系类型,次数,总工时,平均工时');
      
      const relationTypeMap: { [key: string]: string } = {
        'exact': '完全匹配',
        'subset': '子交路',
        'superset': '超集',
        'intersection': '交集',
        'none': '无匹配'
      };
      
      relationTypeStats.forEach((stat: any) => {
        const typeName = relationTypeMap[stat.route_relation_type] || stat.route_relation_type;
        csvSections.push(`${typeName},${stat.count},${stat.total_hours},${stat.avg_hours}`);
      });
      csvSections.push('');
      
      // 3. 车队统计
      csvSections.push('车队统计');
      csvSections.push('车队名称,值乘次数,员工数,总工时,平均工时');
      squadStats.forEach((squad: any) => {
        csvSections.push(`${squad.squad_name || '未知车队'},${squad.duty_count},${squad.employee_count},${squad.total_hours},${squad.avg_hours}`);
      });
      csvSections.push('');
      
      // 4. 员工排行
      csvSections.push('员工工时排行');
      csvSections.push('员工姓名,员工工号,车队,值乘次数,总工时,平均工时,额外工时次数');
      employeeRanking.forEach((employee: any) => {
        csvSections.push(`${employee.employee_name},${employee.employee_number},${employee.squad_name || '未知车队'},${employee.duty_count},${employee.total_hours},${employee.avg_hours},${employee.extra_hours_count}`);
      });
      
      const csvContent = csvSections.join('\n');
      
      // 添加BOM以支持中文
      const bom = '\uFEFF';
      const csvWithBom = bom + csvContent;
      
      return new NextResponse(csvWithBom, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="duty-stats-${startDate}-${endDate}.csv"`,
          'Cache-Control': 'no-cache'
        }
      });
      
    } else if (format === 'json') {
      // 生成JSON格式
      const exportData = {
        exportInfo: {
          exportTime: new Date().toISOString(),
          dateRange: { startDate, endDate },
          filters: { squadId, employeeId },
          type: 'statistics'
        },
        basicStats,
        relationTypeStats,
        squadStats,
        employeeRanking
      };
      
      return NextResponse.json(exportData, {
        headers: {
          'Content-Disposition': `attachment; filename="duty-stats-${startDate}-${endDate}.json"`
        }
      });
      
    } else {
      return NextResponse.json({
        success: false,
        error: '不支持的导出格式'
      }, { status: 400 });
    }
    
  } catch (error) {
    console.error('导出统计数据失败:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '导出统计数据失败'
    }, { status: 500 });
  }
}
