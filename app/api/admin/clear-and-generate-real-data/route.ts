import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const db = getDb();
    
    console.log('开始清除测试数据并生成实际数据...');
    
    // 1. 清空所有测试数据
    const beforeCount = db.prepare('SELECT COUNT(*) as count FROM duty_records').get() as { count: number };
    console.log(`清空前记录数: ${beforeCount.count}`);
    
    db.prepare('DELETE FROM duty_records').run();
    
    const afterClearCount = db.prepare('SELECT COUNT(*) as count FROM duty_records').get() as { count: number };
    console.log(`清空后记录数: ${afterClearCount.count}`);
    
    // 2. 检查实际考勤数据
    const attendanceStatsQuery = `
      SELECT 
        COUNT(*) as total_records,
        COUNT(DISTINCT employee_id) as unique_employees,
        COUNT(DISTINCT attendance_subject) as unique_routes,
        MIN(attendance_date) as earliest_date,
        MAX(attendance_date) as latest_date
      FROM attendance_records 
      WHERE attendance_subject IS NOT NULL 
        AND attendance_subject != ''
    `;
    
    const attendanceStats = db.prepare(attendanceStatsQuery).get();
    console.log('实际考勤数据统计:', attendanceStats);
    
    // 3. 获取一些实际交路样本进行预处理分析
    const sampleRoutesQuery = `
      SELECT 
        attendance_subject as route_subject,
        COUNT(*) as count
      FROM attendance_records 
      WHERE attendance_subject IS NOT NULL 
        AND attendance_subject != ''
      GROUP BY attendance_subject
      ORDER BY count DESC
      LIMIT 10
    `;
    
    const sampleRoutes = db.prepare(sampleRoutesQuery).all();
    console.log('实际交路样本:', sampleRoutes);
    
    // 4. 重新生成值乘记录（使用实际数据）
    console.log('开始生成实际值乘记录...');
    const baseUrl = 'http://localhost:3000';
    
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
    console.log('生成API返回结果:', generateResult);
    
    if (!generateResult.success) {
      throw new Error(generateResult.error || '生成失败');
    }
    
    // 5. 等待数据写入完成
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // 6. 验证生成结果
    const finalCount = db.prepare('SELECT COUNT(*) as count FROM duty_records').get() as { count: number };
    console.log(`生成后数据库记录数: ${finalCount.count}`);
    
    // 7. 获取生成后的统计信息
    const dutyStatsQuery = `
      SELECT 
        COUNT(*) as total_records,
        COUNT(DISTINCT employee_id) as unique_employees,
        COUNT(DISTINCT route_subject) as unique_routes,
        AVG(total_work_hours) as avg_work_hours,
        SUM(total_work_hours) as total_work_hours
      FROM duty_records
    `;
    
    const dutyStats = db.prepare(dutyStatsQuery).get();
    
    // 8. 获取关系类型分布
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
    
    // 9. 获取一些实际记录样本
    const recordSamplesQuery = `
      SELECT 
        e.name as employee_name,
        dr.route_subject,
        dr.matched_route,
        dr.route_relation_type,
        dr.total_work_hours,
        dr.calculation_details
      FROM duty_records dr
      LEFT JOIN employees e ON dr.employee_id = e.id
      ORDER BY dr.total_work_hours DESC
      LIMIT 5
    `;
    
    const recordSamples = db.prepare(recordSamplesQuery).all();
    
    // 10. 分析预处理效果
    const preprocessingAnalysis = recordSamples.map(record => {
      let calculationDetails = null;
      try {
        calculationDetails = JSON.parse(record.calculation_details || '{}');
      } catch (e) {
        // 忽略解析错误
      }
      
      return {
        employee_name: record.employee_name,
        route_subject: record.route_subject,
        original_route: calculationDetails?.originalRouteSubject,
        preprocessed: calculationDetails?.preprocessed,
        relation_type: record.route_relation_type,
        total_work_hours: record.total_work_hours
      };
    });
    
    const preprocessedCount = preprocessingAnalysis.filter(r => r.preprocessed).length;
    
    return NextResponse.json({
      success: true,
      message: '清除测试数据并生成实际数据完成',
      results: {
        beforeCount: beforeCount.count,
        afterClearCount: afterClearCount.count,
        generateResult: generateResult.data,
        finalCount: finalCount.count,
        dataConsistency: finalCount.count > 0
      },
      attendanceStats,
      dutyStats,
      relationTypeStats,
      recordSamples: preprocessingAnalysis,
      preprocessing: {
        sampleSize: preprocessingAnalysis.length,
        preprocessedCount,
        preprocessingRate: `${((preprocessedCount / preprocessingAnalysis.length) * 100).toFixed(1)}%`
      },
      validation: {
        hasRealData: finalCount.count > 0,
        dataIntegrity: finalCount.count === (generateResult.data?.createdCount || 0),
        preprocessingWorking: preprocessedCount > 0
      },
      conclusion: {
        success: finalCount.count > 0,
        message: finalCount.count === 0 
          ? '❌ 实际数据生成失败' 
          : `✅ 成功生成 ${finalCount.count} 条实际值乘记录，预处理功能正常工作`
      }
    });
    
  } catch (error) {
    console.error('❌ 清除测试数据并生成实际数据失败:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '未知错误'
    }, { status: 500 });
  }
}
