import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const db = getDb();
    
    // 获取所有表名
    const tables = db.prepare(`
      SELECT name FROM sqlite_master 
      WHERE type='table' 
      ORDER BY name
    `).all();
    
    console.log('数据库中的表:', tables);
    
    // 检查每个表的记录数
    const tableInfo = [];
    for (const table of tables) {
      try {
        const count = db.prepare(`SELECT COUNT(*) as count FROM ${table.name}`).get() as { count: number };
        tableInfo.push({
          name: table.name,
          count: count.count
        });
      } catch (error) {
        tableInfo.push({
          name: table.name,
          error: error instanceof Error ? error.message : 'unknown error'
        });
      }
    }
    
    return NextResponse.json({
      success: true,
      message: '数据库表检查完成',
      tables: tableInfo
    });
    
  } catch (error) {
    console.error('检查数据库表失败:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '检查失败'
    }, { status: 500 });
  }
}
