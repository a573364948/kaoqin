import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

// 获取导入历史记录
export async function GET() {
  try {
    const db = getDb();
    const history = db.prepare(`
      SELECT
        id,
        file_name,
        created_at as importTime,
        total_records,
        success_records,
        error_records,
        warning_records,
        status
      FROM import_batches
      ORDER BY created_at DESC
      LIMIT 50
    `).all();
    
    return NextResponse.json({ success: true, data: history });
  } catch (error) {
    console.error('Failed to fetch import history:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ success: false, error: 'Failed to fetch import history', details: errorMessage }, { status: 500 });
  }
}

// 删除导入批次及其相关的考勤记录
export async function DELETE(request: Request) {
  const db = getDb();

  try {
    const { searchParams } = new URL(request.url);
    const batchId = searchParams.get('id');

    if (!batchId) {
      return NextResponse.json({ error: 'Batch ID is required' }, { status: 400 });
    }

    // 开始事务
    db.exec('BEGIN TRANSACTION');

    // 获取批次信息（用于返回）
    const batch = db.prepare(
      'SELECT * FROM import_batches WHERE id = ?'
    ).get(batchId);

    if (!batch) {
      db.exec('ROLLBACK');
      return NextResponse.json({ error: 'Import batch not found' }, { status: 404 });
    }

    // 删除导入批次记录（会自动级联删除相关的attendance_records和import_errors）
    const deleteResult = db.prepare(
      'DELETE FROM import_batches WHERE id = ?'
    ).run(batchId);

    // 提交事务
    db.exec('COMMIT');

    return NextResponse.json({
      success: true,
      message: 'Import batch and related records deleted successfully',
      deletedBatch: batch,
      deletedCount: deleteResult.changes
    });

  } catch (error) {
    // 回滚事务
    db.exec('ROLLBACK');
    console.error('Failed to delete import batch:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({
      success: false,
      error: 'Failed to delete import batch',
      details: errorMessage
    }, { status: 500 });
  }
}

// 添加dynamic配置以支持动态路由
export const dynamic = 'force-dynamic';