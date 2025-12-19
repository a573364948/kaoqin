import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

// 获取车队分类统计
export async function GET() {
  try {
    const db = getDb();

    // 获取分类统计
    const categorySummary = db.prepare(`
      SELECT 
        category,
        COUNT(*) as squad_count,
        COUNT(DISTINCT e.id) as employee_count
      FROM squads s
      LEFT JOIN employees e ON s.id = e.squad_id
      GROUP BY category
      ORDER BY category
    `).all();

    // 获取每个分类的车队详情
    const categoryDetails = db.prepare(`
      SELECT 
        s.id,
        s.name,
        s.category,
        COUNT(DISTINCT e.id) as employee_count
      FROM squads s
      LEFT JOIN employees e ON s.id = e.squad_id
      GROUP BY s.id, s.name, s.category
      ORDER BY s.category, s.name
    `).all();

    // 按分类分组
    const groupedSquads = categoryDetails.reduce((acc: any, squad: any) => {
      if (!acc[squad.category]) {
        acc[squad.category] = [];
      }
      acc[squad.category].push({
        id: squad.id,
        name: squad.name,
        employee_count: squad.employee_count
      });
      return acc;
    }, {});

    return NextResponse.json({
      success: true,
      data: {
        summary: categorySummary,
        details: groupedSquads,
        categories: ['高铁', '普速、动车']
      }
    });

  } catch (error) {
    console.error('Failed to fetch squad categories:', error);
    return NextResponse.json({ 
      success: false, 
      error: 'Failed to fetch squad categories' 
    }, { status: 500 });
  }
}

// 批量更新车队分类
export async function POST(request: Request) {
  try {
    const { updates } = await request.json();

    console.log('收到车队分类更新请求:', updates);

    if (!Array.isArray(updates)) {
      return NextResponse.json({ 
        success: false, 
        error: 'Updates must be an array' 
      }, { status: 400 });
    }

    if (updates.length === 0) {
      return NextResponse.json({ 
        success: false, 
        error: 'No updates provided' 
      }, { status: 400 });
    }

    const db = getDb();
    
    // 验证所有更新数据的格式
    for (const update of updates) {
      const { squadId, category } = update;
      
      if (!squadId || typeof squadId !== 'number') {
        return NextResponse.json({ 
          success: false, 
          error: `Invalid squadId: ${squadId}` 
        }, { status: 400 });
      }
      
      if (!category || !['高铁', '普速、动车'].includes(category)) {
        return NextResponse.json({ 
          success: false, 
          error: `Invalid category: ${category}. Must be "高铁" or "普速、动车"` 
        }, { status: 400 });
      }
    }

    const updateStmt = db.prepare(`
      UPDATE squads SET category = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?
    `);

    const transaction = db.transaction((updates: any[]) => {
      const results = [];
      for (const update of updates) {
        const { squadId, category } = update;
        
        try {
          const result = updateStmt.run(category, squadId);
          results.push({ 
            squadId, 
            category, 
            changed: result.changes > 0,
            success: true
          });
          console.log(`✓ 更新车队 ${squadId} 分类为 ${category}`);
        } catch (error) {
          console.error(`✗ 更新车队 ${squadId} 失败:`, error);
          results.push({ 
            squadId, 
            category, 
            changed: false,
            success: false,
            error: error instanceof Error ? error.message : 'Unknown error'
          });
        }
      }
      return results;
    });

    const results = transaction(updates);
    
    const successCount = results.filter(r => r.success).length;
    const failureCount = results.filter(r => !r.success).length;

    console.log(`更新完成: ${successCount} 成功, ${failureCount} 失败`);

    return NextResponse.json({
      success: failureCount === 0,
      data: results,
      summary: {
        total: results.length,
        success: successCount,
        failed: failureCount
      }
    });

  } catch (error) {
    console.error('Failed to update squad categories:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ 
      success: false, 
      error: 'Failed to update squad categories',
      details: errorMessage
    }, { status: 500 });
  }
}