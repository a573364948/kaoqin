import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

// 禁用缓存
export const dynamic = 'force-dynamic';
export const revalidate = 0;

// 恢复备份数据
export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;
    
    if (!file) {
      return NextResponse.json(
        { success: false, error: 'No backup file provided' },
        { status: 400 }
      );
    }

    // 验证文件类型
    if (!file.name.endsWith('.json')) {
      return NextResponse.json(
        { success: false, error: 'Invalid file type. Only JSON backup files are supported.' },
        { status: 400 }
      );
    }

    const fileContent = await file.text();
    let backupData;
    
    try {
      backupData = JSON.parse(fileContent);
    } catch (parseError) {
      return NextResponse.json(
        { success: false, error: 'Invalid JSON format in backup file' },
        { status: 400 }
      );
    }

    // 验证备份文件格式
    if (!backupData.metadata || !backupData.data) {
      return NextResponse.json(
        { success: false, error: 'Invalid backup file format' },
        { status: 400 }
      );
    }

    const db = getDb();
    
    // 开始事务
    const transaction = db.transaction(() => {
      let restoredTables = 0;
      let restoredRecords = 0;
      const errors: string[] = [];

      // 定义表的恢复顺序（考虑外键依赖）
      const restoreOrder = [
        'users',
        'app_settings',
        'squads',
        'teams',
        'employees',
        'import_batches',
        'attendance_records',
        'import_errors',
        'train_types',
        'stations',
        'trains',
        'train_stations',
        'timetable_import_batches',
        'report_records'
      ];

      for (const tableName of restoreOrder) {
        if (!backupData.data[tableName]) {
          continue; // 跳过备份中不存在的表
        }

        const tableData = backupData.data[tableName];
        
        if (tableData.error) {
          errors.push(`Table ${tableName}: ${tableData.error}`);
          continue;
        }

        try {
          // 清空现有数据（除了关键系统表）
          if (!['users'].includes(tableName)) {
            db.prepare(`DELETE FROM ${tableName}`).run();
          }

          // 恢复数据
          if (tableData.records && tableData.records.length > 0) {
            const firstRecord = tableData.records[0];
            const columns = Object.keys(firstRecord);
            const placeholders = columns.map(() => '?').join(', ');
            
            const insertStmt = db.prepare(
              `INSERT OR REPLACE INTO ${tableName} (${columns.join(', ')}) VALUES (${placeholders})`
            );

            for (const record of tableData.records) {
              const values = columns.map(col => record[col]);
              insertStmt.run(values);
            }

            restoredRecords += tableData.records.length;
          }

          restoredTables++;
          console.log(`✓ 恢复表 ${tableName}: ${tableData.records?.length || 0} 条记录`);

        } catch (error) {
          const errorMsg = `Failed to restore table ${tableName}: ${error instanceof Error ? error.message : 'Unknown error'}`;
          errors.push(errorMsg);
          console.error(`✗ ${errorMsg}`);
        }
      }

      return { restoredTables, restoredRecords, errors };
    });

    const result = transaction();

    const response = NextResponse.json({
      success: true,
      restore: {
        restored_tables: result.restoredTables,
        restored_records: result.restoredRecords,
        backup_metadata: backupData.metadata,
        errors: result.errors,
        restored_at: new Date().toISOString()
      }
    });

    response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    return response;

  } catch (error) {
    console.error('Backup restore failed:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json(
      { success: false, error: 'Failed to restore backup', details: errorMessage },
      { status: 500 }
    );
  }
}
