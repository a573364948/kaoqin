import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

// 获取车型列表
export async function GET() {
  try {
    const db = getDb();
    const trainTypes = db.prepare(`
      SELECT id, type_code, type_name, description, created_at, updated_at
      FROM train_types
      ORDER BY type_code
    `).all();

    return NextResponse.json({
      success: true,
      trainTypes
    });

  } catch (error) {
    console.error('Error fetching train types:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json(
      { success: false, error: 'Failed to fetch train types', details: errorMessage },
      { status: 500 }
    );
  }
}

// 创建新车型
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { type_code, type_name, description } = body;

    if (!type_code || !type_name) {
      return NextResponse.json(
        { success: false, error: 'type_code and type_name are required' },
        { status: 400 }
      );
    }

    const db = getDb();

    // 检查车型代码是否已存在
    const existing = db.prepare(`
      SELECT id FROM train_types WHERE type_code = ?
    `).get(type_code);

    if (existing) {
      return NextResponse.json(
        { success: false, error: 'Train type code already exists' },
        { status: 400 }
      );
    }

    const result = db.prepare(`
      INSERT INTO train_types (type_code, type_name, description)
      VALUES (?, ?, ?)
    `).run([type_code, type_name, description]);

    return NextResponse.json({
      success: true,
      trainTypeId: result.lastInsertRowid,
      message: 'Train type created successfully'
    });

  } catch (error) {
    console.error('Error creating train type:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json(
      { success: false, error: 'Failed to create train type', details: errorMessage },
      { status: 500 }
    );
  }
}
