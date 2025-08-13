import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  try {
    console.log('开始简单生成值乘记录...');
    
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
    
    return NextResponse.json({
      success: generateResult.success,
      message: generateResult.message,
      data: generateResult.data,
      error: generateResult.error
    });
    
  } catch (error) {
    console.error('❌ 简单生成失败:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '未知错误'
    }, { status: 500 });
  }
}
