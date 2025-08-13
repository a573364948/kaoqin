import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

// 删除指定的导入批次及其相关数据
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const batchId = parseInt(params.id);
    
    if (isNaN(batchId)) {
      return NextResponse.json(
        { success: false, error: 'Invalid batch ID' },
        { status: 400 }
      );
    }

    const db = getDb();

    // 开始事务
    const transaction = db.transaction(() => {
      // 首先检查批次是否存在
      const batch = db.prepare(`
        SELECT id, file_name, created_at
        FROM timetable_import_batches
        WHERE id = ?
      `).get(batchId);

      if (!batch) {
        throw new Error('Import batch not found');
      }

      // 获取该批次导入的列车ID列表
      // 这里我们需要根据导入时间来识别哪些数据是这个批次导入的
      // 由于我们没有在trains表中存储batch_id，我们使用时间范围来识别
      const batchTime = new Date(batch.created_at + ' UTC'); // 确保正确解析时间
      const timeWindow = 1800000; // 30分钟的时间窗口（更宽松，考虑到导入可能需要时间）
      const startTime = new Date(batchTime.getTime() - timeWindow).toISOString().slice(0, 19).replace('T', ' ');
      const endTime = new Date(batchTime.getTime() + timeWindow).toISOString().slice(0, 19).replace('T', ' ');

      // 获取在该时间窗口内创建的列车记录
      const trainsToDelete = db.prepare(`
        SELECT id FROM trains
        WHERE created_at BETWEEN ? AND ?
      `).all(startTime, endTime);

      console.log(`Found ${trainsToDelete.length} trains to delete for batch ${batchId}`);

      // 删除相关的站点数据
      const deleteStationsStmt = db.prepare('DELETE FROM train_stations WHERE train_id = ?');
      for (const train of trainsToDelete) {
        deleteStationsStmt.run(train.id);
      }

      // 删除列车数据
      const deleteResult = db.prepare(`
        DELETE FROM trains
        WHERE created_at BETWEEN ? AND ?
      `).run(startTime, endTime);

      // 删除导入批次记录
      db.prepare(`
        DELETE FROM timetable_import_batches WHERE id = ?
      `).run(batchId);

      console.log(`Successfully deleted batch ${batchId}, removed ${deleteResult.changes} trains`);

      return {
        success: true,
        message: 'Import batch and related data deleted successfully',
        deletedTrains: deleteResult.changes,
        batchInfo: {
          id: batch.id,
          fileName: batch.file_name,
          createdAt: batch.created_at
        }
      };
    });

    const result = transaction();
    return NextResponse.json(result);

  } catch (error) {
    console.error('Error deleting import batch:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json(
      { success: false, error: 'Failed to delete import batch', details: errorMessage },
      { status: 500 }
    );
  }
}

// 获取指定导入批次的详细信息
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const batchId = parseInt(params.id);
    
    if (isNaN(batchId)) {
      return NextResponse.json(
        { success: false, error: 'Invalid batch ID' },
        { status: 400 }
      );
    }

    const db = getDb();

    // 获取批次信息
    const batch = db.prepare(`
      SELECT * FROM timetable_import_batches WHERE id = ?
    `).get(batchId);

    if (!batch) {
      return NextResponse.json(
        { success: false, error: 'Import batch not found' },
        { status: 404 }
      );
    }

    // 获取该批次相关的列车数量（估算）
    const batchTime = new Date(batch.created_at + ' UTC'); // 确保正确解析时间
    const timeWindow = 1800000; // 30分钟的时间窗口
    const startTime = new Date(batchTime.getTime() - timeWindow).toISOString().slice(0, 19).replace('T', ' ');
    const endTime = new Date(batchTime.getTime() + timeWindow).toISOString().slice(0, 19).replace('T', ' ');

    const trainCount = db.prepare(`
      SELECT COUNT(*) as count FROM trains
      WHERE created_at BETWEEN ? AND ?
    `).get(startTime, endTime);

    const stationCount = db.prepare(`
      SELECT COUNT(*) as count FROM train_stations ts
      JOIN trains t ON ts.train_id = t.id
      WHERE t.created_at BETWEEN ? AND ?
    `).get(startTime, endTime);

    return NextResponse.json({
      success: true,
      batch: {
        ...batch,
        relatedTrains: trainCount.count,
        relatedStations: stationCount.count
      }
    });

  } catch (error) {
    console.error('Error fetching import batch details:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json(
      { success: false, error: 'Failed to fetch import batch details', details: errorMessage },
      { status: 500 }
    );
  }
}

// 添加dynamic配置以支持动态路由
export const dynamic = 'force-dynamic';
