import Database from 'better-sqlite3';
import path from 'path';

// 声明一个全局变量来缓存数据库连接
let db: Database.Database | null = null;

export function getDb() {
  if (db) {
    return db;
  }

  // 使用基于文件的数据库
  const dbPath = path.resolve(process.cwd(), 'kaoqin.db');

  db = new Database(dbPath);

  // 启用外键约束
  db.exec('PRAGMA foreign_keys = ON;');

  // 设置编码为UTF-8
  db.exec('PRAGMA encoding = "UTF-8";');

  console.log('Database connection established');
  return db;
}

// 为了兼容性，添加openDb函数
export async function openDb() {
  return getDb();
}