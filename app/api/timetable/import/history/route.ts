import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

// 获取时刻表导入历史记录
export async function GET() {
  try {
    const db = getDb();
    const history = db.prepare(`
      SELECT
        id,
        file_name,
        created_at,
        total_records,
        success_records,
        error_records,
        warning_records,
        status,
        error_details
      FROM timetable_import_batches
      ORDER BY created_at DESC
      LIMIT 50
    `).all();
    
    return NextResponse.json({ success: true, history });
  } catch (error) {
    console.error('Failed to fetch timetable import history:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json(
      { success: false, error: 'Failed to fetch import history', details: errorMessage },
      { status: 500 }
    );
  }
}
