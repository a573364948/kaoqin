import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import fs from 'fs';
import path from 'path';

// 禁用缓存
export const dynamic = 'force-dynamic';
export const revalidate = 0;

// 创建数据备份
export async function POST(request: NextRequest) {
  try {
    const { backupType = 'full' } = await request.json();
    
    const db = getDb();
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupFileName = `backup_${timestamp}.json`;
    const backupPath = path.join(process.cwd(), 'backups', backupFileName);
    
    // 确保备份目录存在
    const backupDir = path.dirname(backupPath);
    if (!fs.existsSync(backupDir)) {
      fs.mkdirSync(backupDir, { recursive: true });
    }

    const backup: any = {
      metadata: {
        version: '1.0',
        created_at: new Date().toISOString(),
        backup_type: backupType,
        database_version: '1.0'
      },
      data: {}
    };

    // 定义需要备份的表和优先级
    const tablesToBackup = [
      // 核心业务数据
      { name: 'squads', priority: 1 },
      { name: 'teams', priority: 1 },
      { name: 'employees', priority: 1 },
      { name: 'attendance_records', priority: 1 },
      { name: 'import_batches', priority: 1 },
      
      // 列车时刻表数据
      { name: 'trains', priority: 2 },
      { name: 'train_stations', priority: 2 },
      { name: 'stations', priority: 2 },
      { name: 'train_types', priority: 2 },
      { name: 'timetable_import_batches', priority: 2 },
      
      // 系统数据
      { name: 'users', priority: 3 },
      { name: 'app_settings', priority: 3 },
      { name: 'report_records', priority: 3 },
      { name: 'import_errors', priority: 3 }
    ];

    let totalRecords = 0;
    const tableStats: any = {};

    // 备份每个表的数据
    for (const table of tablesToBackup) {
      try {
        // 获取表结构
        const tableInfo = db.prepare(`PRAGMA table_info(${table.name})`).all();
        
        // 获取数据
        const data = db.prepare(`SELECT * FROM ${table.name}`).all();
        
        backup.data[table.name] = {
          schema: tableInfo,
          records: data,
          count: data.length
        };
        
        totalRecords += data.length;
        tableStats[table.name] = {
          count: data.length,
          priority: table.priority
        };
        
        console.log(`✓ 备份表 ${table.name}: ${data.length} 条记录`);
      } catch (error) {
        console.error(`✗ 备份表 ${table.name} 失败:`, error);
        backup.data[table.name] = {
          error: error instanceof Error ? error.message : 'Unknown error',
          count: 0
        };
      }
    }

    // 添加统计信息
    backup.metadata.total_records = totalRecords;
    backup.metadata.table_stats = tableStats;
    backup.metadata.file_size = JSON.stringify(backup).length;

    // 写入备份文件
    fs.writeFileSync(backupPath, JSON.stringify(backup, null, 2), 'utf8');
    
    const fileStats = fs.statSync(backupPath);
    const fileSizeKB = Math.round(fileStats.size / 1024);

    const response = NextResponse.json({
      success: true,
      backup: {
        filename: backupFileName,
        path: backupPath,
        size: `${fileSizeKB} KB`,
        total_records: totalRecords,
        tables_backed_up: Object.keys(backup.data).length,
        created_at: backup.metadata.created_at,
        table_stats: tableStats
      }
    });

    // 设置下载响应头
    response.headers.set('Content-Disposition', `attachment; filename="${backupFileName}"`);
    response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    
    return response;

  } catch (error) {
    console.error('Backup creation failed:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json(
      { success: false, error: 'Failed to create backup', details: errorMessage },
      { status: 500 }
    );
  }
}

// 获取备份历史
export async function GET() {
  try {
    const backupDir = path.join(process.cwd(), 'backups');
    
    if (!fs.existsSync(backupDir)) {
      return NextResponse.json({
        success: true,
        backups: []
      });
    }

    const files = fs.readdirSync(backupDir)
      .filter(file => file.endsWith('.json') && file.startsWith('backup_'))
      .map(file => {
        const filePath = path.join(backupDir, file);
        const stats = fs.statSync(filePath);
        const sizeKB = Math.round(stats.size / 1024);
        
        return {
          filename: file,
          size: `${sizeKB} KB`,
          created_at: stats.birthtime.toISOString(),
          modified_at: stats.mtime.toISOString()
        };
      })
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    const response = NextResponse.json({
      success: true,
      backups: files
    });

    response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    return response;

  } catch (error) {
    console.error('Failed to get backup history:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json(
      { success: false, error: 'Failed to get backup history', details: errorMessage },
      { status: 500 }
    );
  }
}
