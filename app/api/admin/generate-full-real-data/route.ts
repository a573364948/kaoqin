import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const db = getDb();
    
    console.log('开始生成完整实际数据...');
    
    // 1. 清空数据库
    db.prepare('DELETE FROM duty_records').run();
    const afterClear = db.prepare('SELECT COUNT(*) as count FROM duty_records').get() as { count: number };
    console.log(`清空后记录数: ${afterClear.count}`);
    
    // 2. 调用生成API生成完整数据
    const baseUrl = 'http://localhost:3000';
    
    console.log('调用生成API生成完整数据...');
    const generateResponse = await fetch(`${baseUrl}/api/duty-records/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        startDate: '2025-07-01',
        endDate: '2025-07-13',
        forceRegenerate: true
      })
    });
    
    const generateResult = await generateResponse.json();
    console.log('生成API返回:', generateResult);
    
    // 3. 等待数据写入完成
    await new Promise(resolve => setTimeout(resolve, 3000));
    
    // 4. 验证结果
    const finalCount = db.prepare('SELECT COUNT(*) as count FROM duty_records').get() as { count: number };
    console.log(`最终数据库记录数: ${finalCount.count}`);
    
    // 5. 获取统计信息
    const statsQuery = `
      SELECT 
        COUNT(*) as total_records,
        COUNT(DISTINCT employee_id) as unique_employees,
        COUNT(DISTINCT route_subject) as unique_routes,
        AVG(total_work_hours) as avg_work_hours,
        SUM(total_work_hours) as total_work_hours,
        MIN(attendance_date) as earliest_date,
        MAX(attendance_date) as latest_date
      FROM duty_records
    `;
    
    const stats = db.prepare(statsQuery).get();
    
    // 6. 获取关系类型分布
    const relationTypeQuery = `
      SELECT 
        route_relation_type,
        COUNT(*) as count,
        ROUND(COUNT(*) * 100.0 / (SELECT COUNT(*) FROM duty_records), 1) as percentage
      FROM duty_records
      GROUP BY route_relation_type
      ORDER BY count DESC
    `;
    
    const relationTypeStats = db.prepare(relationTypeQuery).all();
    
    // 7. 获取预处理效果样本
    const preprocessingSampleQuery = `
      SELECT 
        route_subject,
        calculation_details
      FROM duty_records
      WHERE calculation_details LIKE '%"preprocessed":true%'
      LIMIT 5
    `;
    
    const preprocessingSamples = db.prepare(preprocessingSampleQuery).all();
    
    const preprocessingExamples = preprocessingSamples.map(record => {
      try {
        const details = JSON.parse(record.calculation_details);
        return {
          original: details.originalRouteSubject,
          processed: record.route_subject,
          preprocessed: details.preprocessed
        };
      } catch (e) {
        return null;
      }
    }).filter(Boolean);
    
    // 8. 获取工时分布
    const workHoursDistributionQuery = `
      SELECT 
        CASE 
          WHEN total_work_hours < 10 THEN '< 10h'
          WHEN total_work_hours < 20 THEN '10-20h'
          WHEN total_work_hours < 30 THEN '20-30h'
          WHEN total_work_hours < 40 THEN '30-40h'
          ELSE '≥ 40h'
        END as work_hours_range,
        COUNT(*) as count
      FROM duty_records
      GROUP BY 
        CASE 
          WHEN total_work_hours < 10 THEN '< 10h'
          WHEN total_work_hours < 20 THEN '10-20h'
          WHEN total_work_hours < 30 THEN '20-30h'
          WHEN total_work_hours < 40 THEN '30-40h'
          ELSE '≥ 40h'
        END
      ORDER BY count DESC
    `;
    
    const workHoursDistribution = db.prepare(workHoursDistributionQuery).all();
    
    // 9. 数据一致性检查
    const dataConsistency = generateResult.success && 
      generateResult.data && 
      finalCount.count > 0;
    
    return NextResponse.json({
      success: true,
      message: '完整实际数据生成完成',
      results: {
        generateApiSuccess: generateResult.success,
        generateApiData: generateResult.data,
        finalCount: finalCount.count,
        dataConsistency
      },
      statistics: {
        overview: stats,
        relationTypeStats,
        workHoursDistribution,
        preprocessing: {
          examplesFound: preprocessingExamples.length,
          examples: preprocessingExamples,
          modificationRate: generateResult.data?.preprocessing?.modificationRate || 'N/A'
        }
      },
      validation: {
        hasData: finalCount.count > 0,
        dataIntegrity: dataConsistency,
        preprocessingWorking: preprocessingExamples.length > 0,
        statsComplete: stats && stats.total_records > 0
      },
      conclusion: {
        success: dataConsistency && finalCount.count > 0,
        message: dataConsistency && finalCount.count > 0
          ? `✅ 成功生成 ${finalCount.count} 条完整实际记录，预处理功能正常工作`
          : '❌ 完整数据生成失败或数据不一致'
      }
    });
    
  } catch (error) {
    console.error('❌ 生成完整实际数据失败:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '未知错误'
    }, { status: 500 });
  }
}
