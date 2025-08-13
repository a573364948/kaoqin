import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

// 禁用缓存
export const dynamic = 'force-dynamic';
export const revalidate = 0;

// 获取担当车队列表
export async function GET() {
  try {
    const db = getDb();

    // 获取所有不同的担当车队，并统计列车数量
    const squads = db.prepare(`
      SELECT 
        squad_names,
        COUNT(*) as train_count,
        SUM(CASE WHEN is_overnight_train = 1 THEN 1 ELSE 0 END) as overnight_count
      FROM trains 
      WHERE squad_names IS NOT NULL AND squad_names != ''
      GROUP BY squad_names
      ORDER BY train_count DESC
    `).all();

    // 处理包含多个车队的情况（用逗号分隔）
    const squadMap = new Map();
    
    squads.forEach(item => {
      const squadNames = item.squad_names.split(',').map(name => name.trim());
      
      squadNames.forEach(squadName => {
        if (squadMap.has(squadName)) {
          const existing = squadMap.get(squadName);
          existing.train_count += item.train_count;
          existing.overnight_count += item.overnight_count;
        } else {
          squadMap.set(squadName, {
            squad_name: squadName,
            train_count: item.train_count,
            overnight_count: item.overnight_count
          });
        }
      });
    });

    // 转换为数组并排序
    const processedSquads = Array.from(squadMap.values())
      .sort((a, b) => b.train_count - a.train_count);

    const response = NextResponse.json({
      success: true,
      squads: processedSquads,
      total: processedSquads.length
    });

    // 添加缓存控制头，防止浏览器缓存
    response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    response.headers.set('Pragma', 'no-cache');
    response.headers.set('Expires', '0');
    
    return response;

  } catch (error) {
    console.error('Failed to get squads:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json(
      { success: false, error: 'Failed to get squads', details: errorMessage },
      { status: 500 }
    );
  }
}
