import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

// 获取所有用户 (简化版，未来应移除密码哈希)
export async function GET() {
  try {
    const db = getDb();
    // WARNING: In a real application, never send password hashes to the client.
    // This is a simplified example for administrative purposes.
    const users = db.prepare('SELECT id, username, full_name, role, email, last_login_at, created_at FROM users').all();
    return NextResponse.json({
      success: true,
      data: users
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: 'Failed to fetch users', details: errorMessage }, { status: 500 });
  }
}

// 后续可以添加 POST, PUT, DELETE 方法来管理用户 