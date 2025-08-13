import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const db = getDb();
    
    console.log('开始简单实际数据测试...');
    
    // 1. 清空数据库
    db.prepare('DELETE FROM duty_records').run();
    const afterClear = db.prepare('SELECT COUNT(*) as count FROM duty_records').get() as { count: number };
    console.log(`清空后记录数: ${afterClear.count}`);
    
    // 2. 直接调用生成API，但只处理一天的数据
    const baseUrl = 'http://localhost:3000';
    
    console.log('调用生成API...');
    const generateResponse = await fetch(`${baseUrl}/api/duty-records/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        startDate: '2025-07-01',
        endDate: '2025-07-01', // 只处理一天的数据
        forceRegenerate: true
      })
    });
    
    const generateResult = await generateResponse.json();
    console.log('生成API返回:', generateResult);
    
    // 3. 等待一下
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // 4. 检查数据库状态
    const finalCount = db.prepare('SELECT COUNT(*) as count FROM duty_records').get() as { count: number };
    console.log(`最终数据库记录数: ${finalCount.count}`);
    
    // 5. 如果有数据，获取一些样本
    let sampleRecords = [];
    if (finalCount.count > 0) {
      sampleRecords = db.prepare(`
        SELECT 
          dr.route_subject,
          dr.matched_route,
          dr.route_relation_type,
          dr.total_work_hours,
          dr.calculation_details
        FROM duty_records dr
        LIMIT 3
      `).all();
    }
    
    // 6. 分析结果
    const dataConsistency = generateResult.success && 
      generateResult.data && 
      finalCount.count === (generateResult.data.createdCount || 0);
    
    return NextResponse.json({
      success: true,
      message: '简单实际数据测试完成',
      results: {
        generateApiSuccess: generateResult.success,
        generateApiData: generateResult.data,
        generateApiError: generateResult.error,
        finalCount: finalCount.count,
        dataConsistency,
        sampleRecords
      },
      analysis: {
        apiWorking: generateResult.success,
        dataInserting: finalCount.count > 0,
        consistencyCheck: dataConsistency
      },
      conclusion: {
        success: dataConsistency,
        message: dataConsistency 
          ? `✅ 成功生成 ${finalCount.count} 条实际记录` 
          : `❌ 数据不一致: API说创建${generateResult.data?.createdCount || 0}条，实际${finalCount.count}条`
      }
    });
    
  } catch (error) {
    console.error('❌ 简单实际数据测试失败:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '未知错误'
    }, { status: 500 });
  }
}
