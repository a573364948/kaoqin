import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const db = getDb();
    
    // 检查duty_records表中的数据
    const sampleQuery = `
      SELECT 
        id,
        employee_id,
        route_subject,
        matched_route,
        route_relation_type,
        calculation_details
      FROM duty_records 
      WHERE route_subject LIKE '%/%'
      LIMIT 10
    `;
    
    const sampleRecords = db.prepare(sampleQuery).all();
    
    // 解析calculation_details中的原始交路信息
    const analysisResults = sampleRecords.map((record: any) => {
      let calculationDetails = null;
      let originalRouteSubject = null;
      let preprocessed = false;
      
      try {
        if (record.calculation_details) {
          calculationDetails = JSON.parse(record.calculation_details);
          originalRouteSubject = calculationDetails.originalRouteSubject;
          preprocessed = calculationDetails.preprocessed;
        }
      } catch (e) {
        // 忽略解析错误
      }
      
      return {
        id: record.id,
        employee_id: record.employee_id,
        current_route_subject: record.route_subject,
        original_route_subject: originalRouteSubject,
        matched_route: record.matched_route,
        relation_type: record.route_relation_type,
        preprocessed: preprocessed,
        has_original_data: !!originalRouteSubject
      };
    });
    
    // 统计分析
    const totalRecords = db.prepare('SELECT COUNT(*) as count FROM duty_records').get() as { count: number };
    const recordsWithOriginal = analysisResults.filter(r => r.has_original_data).length;
    const preprocessedRecords = analysisResults.filter(r => r.preprocessed).length;
    
    return NextResponse.json({
      success: true,
      message: '值乘记录数据检查完成',
      analysis: {
        totalRecords: totalRecords.count,
        sampleSize: sampleRecords.length,
        recordsWithOriginalData: recordsWithOriginal,
        preprocessedRecords: preprocessedRecords,
        hasOriginalDataRate: `${((recordsWithOriginal / sampleRecords.length) * 100).toFixed(1)}%`,
        preprocessedRate: `${((preprocessedRecords / sampleRecords.length) * 100).toFixed(1)}%`
      },
      sampleData: analysisResults,
      recommendations: {
        shouldShowProcessed: true,
        dataIntegrity: recordsWithOriginal > 0 ? 'good' : 'missing_original_data',
        frontendAction: recordsWithOriginal > 0 
          ? 'Can show both original and processed routes' 
          : 'Only processed routes available'
      }
    });
    
  } catch (error) {
    console.error('检查值乘记录数据失败:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '检查失败'
    }, { status: 500 });
  }
}
