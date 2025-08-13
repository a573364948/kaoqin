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
    const relationType = searchParams.get('relationType');
    const hasExtraHours = searchParams.get('hasExtraHours') === 'true';
    const format = searchParams.get('format') || 'csv'; // csv, excel
    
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
    
    if (relationType && relationType !== 'all') {
      conditions.push('dr.route_relation_type = ?');
      params.push(relationType);
    }
    
    if (hasExtraHours) {
      conditions.push('dr.extra_work_hours > 0');
    }
    
    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    
    // 查询数据
    const query = `
      SELECT 
        dr.id,
        e.name as employee_name,
        e.employee_id as employee_number,
        s.name as squad_name,
        dr.attendance_date,
        dr.route_subject,
        dr.matched_route,
        dr.route_relation_type,
        dr.base_work_hours,
        dr.extra_work_hours,
        dr.total_work_hours,
        dr.route_ratio,
        dr.calculation_details,
        dr.created_at,
        dr.updated_at
      FROM duty_records dr
      LEFT JOIN employees e ON dr.employee_id = e.id
      LEFT JOIN squads s ON e.squad_id = s.id
      ${whereClause}
      ORDER BY dr.attendance_date DESC, dr.created_at DESC
    `;
    
    const records = db.prepare(query).all(...params);
    
    console.log(`导出 ${records.length} 条值乘记录`);
    
    if (format === 'csv') {
      // 生成CSV格式
      const csvHeaders = [
        '序号',
        '员工姓名',
        '员工工号',
        '车队',
        '值乘日期',
        '值乘交路',
        '匹配交路',
        '关系类型',
        '基础工时',
        '额外工时',
        '总工时',
        '交路比例',
        '创建时间'
      ];
      
      const csvRows = records.map((record: any, index: number) => {
        const relationTypeMap: { [key: string]: string } = {
          'exact': '完全匹配',
          'subset': '子交路',
          'superset': '超集',
          'intersection': '交集',
          'none': '无匹配'
        };
        
        return [
          index + 1,
          record.employee_name || '',
          record.employee_number || '',
          record.squad_name || '',
          record.attendance_date || '',
          record.route_subject || '',
          record.matched_route || '',
          relationTypeMap[record.route_relation_type] || record.route_relation_type,
          record.base_work_hours || 0,
          record.extra_work_hours || 0,
          record.total_work_hours || 0,
          record.route_ratio || 0,
          record.created_at || ''
        ].map(field => {
          // CSV字段处理：包含逗号或引号的字段需要用引号包围
          const str = String(field);
          if (str.includes(',') || str.includes('"') || str.includes('\n')) {
            return `"${str.replace(/"/g, '""')}"`;
          }
          return str;
        }).join(',');
      });
      
      const csvContent = [csvHeaders.join(','), ...csvRows].join('\n');
      
      // 添加BOM以支持中文
      const bom = '\uFEFF';
      const csvWithBom = bom + csvContent;
      
      return new NextResponse(csvWithBom, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="duty-records-${startDate}-${endDate}.csv"`,
          'Cache-Control': 'no-cache'
        }
      });
      
    } else if (format === 'json') {
      // 生成JSON格式
      const exportData = {
        exportInfo: {
          exportTime: new Date().toISOString(),
          dateRange: { startDate, endDate },
          filters: {
            squadId,
            employeeId,
            relationType,
            hasExtraHours
          },
          totalRecords: records.length
        },
        records: records.map((record: any) => ({
          ...record,
          calculation_details: typeof record.calculation_details === 'string' 
            ? JSON.parse(record.calculation_details) 
            : record.calculation_details
        }))
      };
      
      return NextResponse.json(exportData, {
        headers: {
          'Content-Disposition': `attachment; filename="duty-records-${startDate}-${endDate}.json"`
        }
      });
      
    } else {
      return NextResponse.json({
        success: false,
        error: '不支持的导出格式'
      }, { status: 400 });
    }
    
  } catch (error) {
    console.error('导出数据失败:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '导出数据失败'
    }, { status: 500 });
  }
}
