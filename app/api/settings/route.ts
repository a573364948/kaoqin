import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

// 获取所有设置
export async function GET() {
  try {
    const db = getDb();
    const settings = db.prepare('SELECT key, value, description FROM app_settings').all();
    
    // 将键值对数组转换为更易于前端使用的对象
    const settingsObject = settings.reduce((acc, setting) => {
      acc[setting.key] = {
        value: setting.value,
        description: setting.description
      };
      return acc;
    }, {} as Record<string, { value: any, description: string }>);

    return NextResponse.json({
      success: true,
      data: settingsObject
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: 'Failed to fetch settings', details: errorMessage }, { status: 500 });
  }
}

// 创建或更新设置
export async function POST(request: Request) {
  try {
    const { key, value, description } = await request.json();

    if (!key || value === undefined) {
      return NextResponse.json({ error: 'Key and value are required' }, { status: 400 });
    }

    const db = await getDb();
    const valueString = typeof value === 'object' ? JSON.stringify(value) : String(value);

    // 使用 INSERT OR REPLACE (UPSERT) 逻辑
    await db.run(
      `INSERT INTO app_settings (key, value, description) 
       VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET 
         value = excluded.value, 
         description = excluded.description,
         updated_at = CURRENT_TIMESTAMP`,
      [key, valueString, description]
    );

    return NextResponse.json({ message: `Setting '${key}' saved successfully.` }, { status: 201 });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: 'Failed to save setting', details: errorMessage }, { status: 500 });
  }
} 