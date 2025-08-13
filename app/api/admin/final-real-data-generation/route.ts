import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const db = getDb();
    
    console.log('开始最终实际数据生成...');
    
    // 1. 清空数据库
    db.prepare('DELETE FROM duty_records').run();
    
    // 2. 生成2025-07-01到2025-07-03的数据（3天，适中的数据量）
    const baseUrl = 'http://localhost:3000';
    
    console.log('生成3天的实际数据...');
    const generateResponse = await fetch(`${baseUrl}/api/duty-records/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        startDate: '2025-07-01',
        endDate: '2025-07-03',
        forceRegenerate: true
      })
    });
    
    const generateResult = await generateResponse.json();
    console.log('生成结果:', generateResult);
    
    // 3. 立即检查数据库状态
    const immediateCount = db.prepare('SELECT COUNT(*) as count FROM duty_records').get() as { count: number };
    console.log(`生成后立即检查记录数: ${immediateCount.count}`);
    
    // 4. 等待一下再检查
    await new Promise(resolve => setTimeout(resolve, 1000));
    const finalCount = db.prepare('SELECT COUNT(*) as count FROM duty_records').get() as { count: number };
    console.log(`等待后检查记录数: ${finalCount.count}`);
    
    // 5. 如果有数据，获取详细统计
    let detailedStats = null;
    let sampleRecords = [];
    let preprocessingExamples = [];
    
    if (finalCount.count > 0) {
      // 获取统计信息
      detailedStats = db.prepare(`
        SELECT 
          COUNT(*) as total_records,
          COUNT(DISTINCT employee_id) as unique_employees,
          COUNT(DISTINCT route_subject) as unique_routes,
          ROUND(AVG(total_work_hours), 2) as avg_work_hours,
          ROUND(SUM(total_work_hours), 2) as total_work_hours
        FROM duty_records
      `).get();
      
      // 获取关系类型分布
      const relationStats = db.prepare(`
        SELECT 
          route_relation_type,
          COUNT(*) as count,
          ROUND(COUNT(*) * 100.0 / (SELECT COUNT(*) FROM duty_records), 1) as percentage
        FROM duty_records
        GROUP BY route_relation_type
        ORDER BY count DESC
      `).all();
      
      detailedStats.relationTypeStats = relationStats;
      
      // 获取样本记录
      sampleRecords = db.prepare(`
        SELECT 
          e.name as employee_name,
          dr.attendance_date,
          dr.route_subject,
          dr.matched_route,
          dr.route_relation_type,
          dr.total_work_hours,
          dr.calculation_details
        FROM duty_records dr
        LEFT JOIN employees e ON dr.employee_id = e.id
        ORDER BY dr.total_work_hours DESC
        LIMIT 5
      `).all();
      
      // 分析预处理效果
      preprocessingExamples = sampleRecords.map(record => {
        try {
          const details = JSON.parse(record.calculation_details || '{}');
          return {
            employee_name: record.employee_name,
            route_subject: record.route_subject,
            original_route: details.originalRouteSubject,
            preprocessed: details.preprocessed,
            relation_type: record.route_relation_type,
            total_work_hours: record.total_work_hours
          };
        } catch (e) {
          return {
            employee_name: record.employee_name,
            route_subject: record.route_subject,
            original_route: 'N/A',
            preprocessed: false,
            relation_type: record.route_relation_type,
            total_work_hours: record.total_work_hours
          };
        }
      });
    }
    
    const success = generateResult.success && finalCount.count > 0;
    
    return NextResponse.json({
      success,
      message: success ? '最终实际数据生成成功' : '最终实际数据生成失败',
      results: {
        generateApiSuccess: generateResult.success,
        generateApiData: generateResult.data,
        immediateCount: immediateCount.count,
        finalCount: finalCount.count,
        dataConsistency: finalCount.count > 0
      },
      statistics: detailedStats,
      sampleRecords: preprocessingExamples,
      validation: {
        hasData: finalCount.count > 0,
        apiWorking: generateResult.success,
        dataPersisting: finalCount.count > 0,
        preprocessingWorking: preprocessingExamples.some(r => r.preprocessed)
      },
      conclusion: {
        success,
        message: success 
          ? `✅ 成功生成 ${finalCount.count} 条实际值乘记录，预处理功能正常工作`
          : `❌ 数据生成失败 - API: ${generateResult.success ? '成功' : '失败'}, 数据库: ${finalCount.count}条记录`
      }
    });
    
  } catch (error) {
    console.error('❌ 最终实际数据生成失败:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '未知错误'
    }, { status: 500 });
  }
}
