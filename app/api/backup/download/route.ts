import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

// 禁用缓存
export const dynamic = 'force-dynamic';
export const revalidate = 0;

// 下载备份文件
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const filename = searchParams.get('filename');
    
    if (!filename) {
      return NextResponse.json(
        { success: false, error: 'Filename is required' },
        { status: 400 }
      );
    }

    // 验证文件名安全性
    if (!filename.match(/^backup_[\d\-T]+\.json$/)) {
      return NextResponse.json(
        { success: false, error: 'Invalid filename format' },
        { status: 400 }
      );
    }

    const backupPath = path.join(process.cwd(), 'backups', filename);
    
    if (!fs.existsSync(backupPath)) {
      return NextResponse.json(
        { success: false, error: 'Backup file not found' },
        { status: 404 }
      );
    }

    const fileContent = fs.readFileSync(backupPath);
    
    return new NextResponse(fileContent, {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Length': fileContent.length.toString(),
        'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0'
      }
    });

  } catch (error) {
    console.error('Download backup failed:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json(
      { success: false, error: 'Failed to download backup', details: errorMessage },
      { status: 500 }
    );
  }
}
