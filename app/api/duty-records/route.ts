import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

// 获取值乘记录列表
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '50');
    const startDate = searchParams.get('startDate');
    const endDate = searchParams.get('endDate');
    const employeeId = searchParams.get('employeeId');
    const employeeName = searchParams.get('employeeName'); // 新增员工姓名搜索
    const squadId = searchParams.get('squadId');
    const relationType = searchParams.get('relationType');
    const hasExtraHours = searchParams.get('hasExtraHours');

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

    if (employeeId) {
      whereConditions.push('dr.employee_id = ?');
      params.push(parseInt(employeeId));
    }

    // 新增：支持按员工姓名或工号搜索
    if (employeeName) {
      // 如果输入的是纯数字，按工号搜索；否则按姓名搜索
      if (/^\d+$/.test(employeeName)) {
        whereConditions.push('e.employee_id LIKE ?');
        params.push(`%${employeeName}%`);
      } else {
        whereConditions.push('e.name LIKE ?');
        params.push(`%${employeeName}%`);
      }
    }

    if (squadId) {
      whereConditions.push('e.squad_id = ?');
      params.push(parseInt(squadId));
    }

    if (relationType && relationType !== 'all') {
      whereConditions.push('dr.route_relation_type = ?');
      params.push(relationType);
    }

    if (hasExtraHours === 'true') {
      whereConditions.push('dr.extra_work_hours > 0');
    }
    
    const whereClause = whereConditions.length > 0 
      ? 'WHERE ' + whereConditions.join(' AND ')
      : '';
    
    // 查询总数
    const countQuery = `
      SELECT COUNT(*) as total
      FROM duty_records dr
      LEFT JOIN employees e ON dr.employee_id = e.id
      LEFT JOIN squads s ON e.squad_id = s.id
      ${whereClause}
    `;
    
    const countResult = db.prepare(countQuery).get(...params) as { total: number };
    const total = countResult.total;
    
    // 查询数据
    const offset = (page - 1) * limit;
    const dataQuery = `
      SELECT
        dr.*,
        e.name as employee_name,
        e.employee_id as employee_number,
        s.name as squad_name
      FROM duty_records dr
      LEFT JOIN employees e ON dr.employee_id = e.id
      LEFT JOIN squads s ON e.squad_id = s.id
      ${whereClause}
      ORDER BY dr.attendance_date DESC, dr.created_at DESC
      LIMIT ? OFFSET ?
    `;
    
    const records = db.prepare(dataQuery).all(...params, limit, offset);
    
    // 处理计算详情JSON
    const processedRecords = records.map((record: any) => ({
      ...record,
      calculation_details: record.calculation_details 
        ? JSON.parse(record.calculation_details)
        : null
    }));
    
    return NextResponse.json({
      success: true,
      data: {
        records: processedRecords,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
          hasNext: page * limit < total,
          hasPrev: page > 1
        }
      }
    });
    
  } catch (error) {
    console.error('获取值乘记录失败:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '获取值乘记录失败'
    }, { status: 500 });
  }
}

// 创建值乘记录
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      employee_id,
      attendance_date,
      route_subject,
      matched_route,
      route_relation_type,
      base_work_hours,
      extra_work_hours,
      total_work_hours,
      route_ratio,
      calculation_details
    } = body;
    
    // 验证必填字段
    if (!employee_id || !attendance_date || !route_subject || !route_relation_type) {
      return NextResponse.json({
        success: false,
        error: '缺少必填字段'
      }, { status: 400 });
    }
    
    const db = getDb();
    
    // 检查是否已存在相同记录
    const existingRecord = db.prepare(`
      SELECT id FROM duty_records 
      WHERE employee_id = ? AND attendance_date = ? AND route_subject = ?
    `).get(employee_id, attendance_date, route_subject);
    
    if (existingRecord) {
      return NextResponse.json({
        success: false,
        error: '该员工在此日期的值乘记录已存在'
      }, { status: 409 });
    }
    
    // 插入新记录
    const insertQuery = `
      INSERT INTO duty_records (
        employee_id, attendance_date, route_subject, matched_route,
        route_relation_type, base_work_hours, extra_work_hours, 
        total_work_hours, route_ratio, calculation_details
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    
    const result = db.prepare(insertQuery).run(
      employee_id,
      attendance_date,
      route_subject,
      matched_route,
      route_relation_type,
      base_work_hours || 0,
      extra_work_hours || 0,
      total_work_hours || 0,
      route_ratio || 0,
      calculation_details ? JSON.stringify(calculation_details) : null
    );
    
    // 获取创建的记录
    const newRecord = db.prepare(`
      SELECT
        dr.*,
        e.name as employee_name,
        e.employee_id as employee_number,
        s.name as squad_name
      FROM duty_records dr
      LEFT JOIN employees e ON dr.employee_id = e.id
      LEFT JOIN squads s ON e.squad_id = s.id
      WHERE dr.id = ?
    `).get(result.lastInsertRowid) as any;
    
    return NextResponse.json({
      success: true,
      message: '值乘记录创建成功',
      data: {
        ...newRecord,
        calculation_details: newRecord.calculation_details 
          ? JSON.parse(newRecord.calculation_details)
          : null
      }
    });
    
  } catch (error) {
    console.error('创建值乘记录失败:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '创建值乘记录失败'
    }, { status: 500 });
  }
}

// 批量删除值乘记录
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const ids = searchParams.get('ids');
    
    if (!ids) {
      return NextResponse.json({
        success: false,
        error: '请提供要删除的记录ID'
      }, { status: 400 });
    }
    
    const idArray = ids.split(',').map(id => parseInt(id.trim())).filter(id => !isNaN(id));
    
    if (idArray.length === 0) {
      return NextResponse.json({
        success: false,
        error: '无效的记录ID'
      }, { status: 400 });
    }
    
    const db = getDb();
    
    // 构建删除查询
    const placeholders = idArray.map(() => '?').join(',');
    const deleteQuery = `DELETE FROM duty_records WHERE id IN (${placeholders})`;
    
    const result = db.prepare(deleteQuery).run(...idArray);
    
    return NextResponse.json({
      success: true,
      message: `成功删除 ${result.changes} 条值乘记录`,
      data: {
        deletedCount: result.changes,
        deletedIds: idArray
      }
    });
    
  } catch (error) {
    console.error('删除值乘记录失败:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '删除值乘记录失败'
    }, { status: 500 });
  }
}
