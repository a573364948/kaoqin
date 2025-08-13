import { NextResponse, NextRequest } from 'next/server';
import { getDb } from '@/lib/db';

// 获取导入错误记录
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const batchId = searchParams.get('batchId');
  
  try {
    const db = getDb();

    let query = `
      SELECT
        ie.*,
        ib.file_name,
        ib.created_at as batch_created_at
      FROM import_errors ie
      JOIN import_batches ib ON ie.import_batch_id = ib.id
    `;

    const params: any[] = [];

    if (batchId) {
      query += ' WHERE ie.import_batch_id = ?';
      params.push(batchId);
    }

    query += ' ORDER BY ie.row_number ASC';

    const errors = db.prepare(query).all(params);
    
    // 解析JSON字段
    const formattedErrors = errors.map(error => ({
      ...error,
      original_row_data: error.original_row_data ? JSON.parse(error.original_row_data) : null
    }));
    
    return NextResponse.json({
      errors: formattedErrors,
      total: formattedErrors.length
    });
    
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: 'Failed to fetch import errors', details: errorMessage }, { status: 500 });
  }
}

// 添加dynamic配置以支持动态路由
export const dynamic = 'force-dynamic';