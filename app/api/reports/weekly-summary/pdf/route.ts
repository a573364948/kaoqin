import { NextResponse, NextRequest } from 'next/server';

export async function POST(request: NextRequest) {
  try {
    const { html, css } = await request.json();
    
    // 这里返回成功响应，实际的PDF生成将在客户端完成
    // 因为需要渲染图表，最好在客户端使用html2canvas和jspdf
    return NextResponse.json({ 
      success: true,
      message: 'PDF generation initiated on client side'
    });
    
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ 
      error: 'Failed to process PDF request', 
      details: errorMessage 
    }, { status: 500 });
  }
} 