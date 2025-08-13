import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  try {
    console.log('开始强制重新生成值乘记录（带预处理）...');
    
    const baseUrl = 'http://localhost:3000';
    
    // 强制重新生成值乘记录
    const generateResponse = await fetch(`${baseUrl}/api/duty-records/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        startDate: '2025-07-01',
        endDate: '2025-07-13',
        forceRegenerate: true // 强制重新生成
      })
    });
    
    const generateResult = await generateResponse.json();
    
    if (!generateResult.success) {
      throw new Error(generateResult.error || '生成失败');
    }
    
    console.log('生成结果:', generateResult.data);
    
    // 等待一秒确保数据写入完成
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // 检查生成后的数据
    const checkResponse = await fetch(`${baseUrl}/api/admin/check-duty-records-data`);
    const checkResult = await checkResponse.json();
    
    // 获取一些样本记录验证
    const recordsResponse = await fetch(`${baseUrl}/api/duty-records?page=1&limit=5&startDate=2025-07-01&endDate=2025-07-13`);
    const recordsResult = await recordsResponse.json();
    
    let sampleRecords = [];
    if (recordsResult.success && recordsResult.data?.records) {
      sampleRecords = recordsResult.data.records.map((record: any) => ({
        employee_name: record.employee_name,
        route_subject: record.route_subject,
        matched_route: record.matched_route,
        relation_type: record.route_relation_type,
        total_work_hours: record.total_work_hours
      }));
    }
    
    return NextResponse.json({
      success: true,
      message: '强制重新生成值乘记录完成',
      generateResult: generateResult.data,
      dataCheck: checkResult.success ? checkResult.analysis : null,
      sampleRecords,
      summary: {
        totalRecords: generateResult.data?.processedCount || 0,
        preprocessing: generateResult.data?.preprocessing || null,
        dataIntegrity: checkResult.success ? checkResult.recommendations?.dataIntegrity : 'unknown'
      }
    });
    
  } catch (error) {
    console.error('❌ 强制重新生成值乘记录失败:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '未知错误'
    }, { status: 500 });
  }
}
