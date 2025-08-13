import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const db = getDb();
    
    // 检查employees表结构
    const tableInfo = db.prepare("PRAGMA table_info(employees)").all();
    
    // 检查是否有数据
    const sampleData = db.prepare("SELECT * FROM employees LIMIT 5").all();
    
    // 检查总数
    const count = db.prepare("SELECT COUNT(*) as total FROM employees").get() as { total: number };
    
    return NextResponse.json({
      success: true,
      tableStructure: tableInfo,
      sampleData,
      totalCount: count.total
    });
    
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '检查失败'
    }, { status: 500 });
  }
}
