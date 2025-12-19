const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.resolve(process.cwd(), 'kaoqin.db');
const db = new Database(dbPath);

try {
  // 查看 squads 表结构
  console.log('=== squads 表结构 ===');
  const schema = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='squads'").get();
  console.log(schema?.sql || '表不存在');

  // 查看 squads 表的示例数据
  console.log('\n=== squads 表示例数据 ===');
  const squads = db.prepare('SELECT * FROM squads LIMIT 10').all();
  console.log(squads);

  // 查看所有车队名称
  console.log('\n=== 所有车队名称 ===');
  const squadNames = db.prepare('SELECT id, name FROM squads ORDER BY name').all();
  console.log(squadNames);

} catch (error) {
  console.error('Error:', error);
} finally {
  db.close();
}