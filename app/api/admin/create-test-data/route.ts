import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { preprocessRouteSubject } from '@/lib/route-preprocessing';

export async function GET(request: NextRequest) {
  try {
    const db = getDb();
    
    console.log('开始创建测试数据...');
    
    // 1. 清空现有数据
    db.prepare('DELETE FROM duty_records').run();
    
    // 2. 准备测试数据（包含连续重复车次）
    const testData = [
      {
        employee_id: 1,
        attendance_date: '2025-07-01',
        original_route: 'K411/K411/K412/K412',
        employee_name: '张三'
      },
      {
        employee_id: 2,
        attendance_date: '2025-07-01',
        original_route: 'T109/T109/T110/T110',
        employee_name: '李四'
      },
      {
        employee_id: 3,
        attendance_date: '2025-07-01',
        original_route: 'K105/K105/K105/K106/K106',
        employee_name: '王五'
      },
      {
        employee_id: 4,
        attendance_date: '2025-07-01',
        original_route: 'Z159/Z159/Z160/Z160/T5685/T5686',
        employee_name: '赵六'
      },
      {
        employee_id: 5,
        attendance_date: '2025-07-01',
        original_route: 'G127/G160', // 无重复，作为对比
        employee_name: '钱七'
      }
    ];
    
    // 3. 应用预处理并插入数据
    const insertStmt = db.prepare(`
      INSERT INTO duty_records (
        employee_id, attendance_date, route_subject, matched_route,
        route_relation_type, base_work_hours, extra_work_hours,
        total_work_hours, route_ratio, calculation_details,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    const results = [];
    
    for (const data of testData) {
      const processedRoute = preprocessRouteSubject(data.original_route);
      const changed = data.original_route !== processedRoute;
      
      // 根据预处理结果设置不同的工时和关系类型
      let baseWorkHours = 10.0;
      let extraWorkHours = 0.0;
      let relationType = 'exact';
      
      if (changed) {
        // 如果有预处理，模拟超集关系
        baseWorkHours = 20.0;
        extraWorkHours = 11.5;
        relationType = 'superset';
      }
      
      const totalWorkHours = baseWorkHours + extraWorkHours;
      
      const calculationDetails = {
        originalRouteSubject: data.original_route,
        preprocessed: changed,
        calculationMethod: '测试数据',
        preprocessingEffect: changed ? `"${data.original_route}" -> "${processedRoute}"` : '无变化'
      };
      
      try {
        const result = insertStmt.run(
          data.employee_id,
          data.attendance_date,
          processedRoute, // 使用预处理后的交路
          processedRoute, // 匹配交路
          relationType,
          baseWorkHours,
          extraWorkHours,
          totalWorkHours,
          1.0,
          JSON.stringify(calculationDetails),
          new Date().toISOString(),
          new Date().toISOString()
        );
        
        results.push({
          employee_name: data.employee_name,
          original_route: data.original_route,
          processed_route: processedRoute,
          changed,
          relation_type: relationType,
          total_work_hours: totalWorkHours,
          insert_result: result
        });
        
        console.log(`插入 ${data.employee_name}: "${data.original_route}" -> "${processedRoute}"`);
        
      } catch (error) {
        console.error(`插入失败 ${data.employee_name}:`, error);
        results.push({
          employee_name: data.employee_name,
          original_route: data.original_route,
          processed_route: processedRoute,
          changed,
          error: error instanceof Error ? error.message : error
        });
      }
    }
    
    // 4. 验证结果
    const finalCount = db.prepare('SELECT COUNT(*) as count FROM duty_records').get() as { count: number };
    
    // 5. 获取插入的记录
    const insertedRecords = db.prepare(`
      SELECT 
        dr.route_subject,
        dr.matched_route,
        dr.route_relation_type,
        dr.total_work_hours,
        dr.calculation_details
      FROM duty_records dr
      ORDER BY dr.id
    `).all();
    
    // 6. 分析预处理效果
    const preprocessedCount = results.filter(r => r.changed).length;
    const totalCount = results.length;
    
    return NextResponse.json({
      success: true,
      message: '测试数据创建完成',
      summary: {
        totalRecords: totalCount,
        preprocessedRecords: preprocessedCount,
        preprocessingRate: `${((preprocessedCount / totalCount) * 100).toFixed(1)}%`,
        finalCount: finalCount.count,
        dataIntegrity: finalCount.count === results.filter(r => !r.error).length
      },
      results,
      insertedRecords,
      examples: {
        beforePreprocessing: testData.map(d => d.original_route),
        afterPreprocessing: results.map(r => r.processed_route),
        changes: results.filter(r => r.changed).map(r => ({
          original: r.original_route,
          processed: r.processed_route,
          employee: r.employee_name
        }))
      }
    });
    
  } catch (error) {
    console.error('❌ 创建测试数据失败:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '未知错误'
    }, { status: 500 });
  }
}
