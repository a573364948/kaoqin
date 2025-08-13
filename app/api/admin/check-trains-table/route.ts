import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const db = getDb();
    
    // 检查trains表结构
    const tableInfo = db.prepare("PRAGMA table_info(trains)").all();
    
    // 获取一些样本数据
    const sampleData = db.prepare("SELECT * FROM trains LIMIT 5").all();
    
    // 检查有多少条记录有rolling_stock_route
    const routeCount = db.prepare(`
      SELECT COUNT(*) as count 
      FROM trains 
      WHERE rolling_stock_route IS NOT NULL 
        AND rolling_stock_route != ''
    `).get() as { count: number };
    
    // 获取一些rolling_stock_route样本
    const routeSamples = db.prepare(`
      SELECT DISTINCT rolling_stock_route, COUNT(*) as count
      FROM trains 
      WHERE rolling_stock_route IS NOT NULL 
        AND rolling_stock_route != ''
      GROUP BY rolling_stock_route
      ORDER BY count DESC
      LIMIT 10
    `).all();
    
    return NextResponse.json({
      success: true,
      message: 'trains表结构检查完成',
      tableInfo,
      sampleData,
      routeCount: routeCount.count,
      routeSamples,
      columns: tableInfo.map((col: any) => col.name)
    });
    
  } catch (error) {
    console.error('检查trains表结构失败:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '检查失败'
    }, { status: 500 });
  }
}
