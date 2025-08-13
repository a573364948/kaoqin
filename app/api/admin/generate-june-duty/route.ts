import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  try {
    // 为6月份生成值乘记录
    const generateResponse = await fetch('http://localhost:3000/api/duty-records/generate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        startDate: '2025-06-01',
        endDate: '2025-06-30',
        forceRegenerate: false
      })
    });

    const generateData = await generateResponse.json();

    return NextResponse.json({
      success: true,
      message: '6月份值乘记录生成完成',
      data: generateData
    });

  } catch (error) {
    console.error('生成6月份值乘记录失败:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '生成6月份值乘记录失败'
    }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  return NextResponse.json({
    success: true,
    message: '请使用POST方法生成6月份值乘记录',
    instructions: {
      method: 'POST',
      description: '生成2025年6月份的值乘记录'
    }
  });
}
