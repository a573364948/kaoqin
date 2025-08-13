const Database = require('better-sqlite3');
const path = require('path');

// 连接数据库
const dbPath = path.join(__dirname, '..', 'kaoqin.db');
const db = new Database(dbPath);

console.log('开始添加 duration_days 列到 duty_records 表...');

try {
  // 检查列是否已存在
  const tableInfo = db.prepare("PRAGMA table_info(duty_records)").all();
  const hasColumn = tableInfo.some(col => col.name === 'duration_days');
  
  if (hasColumn) {
    console.log('duration_days 列已存在，无需添加');
  } else {
    // 添加 duration_days 列，默认值为 1
    db.prepare("ALTER TABLE duty_records ADD COLUMN duration_days INTEGER DEFAULT 1").run();
    console.log('成功添加 duration_days 列');
    
    // 验证列是否添加成功
    const newTableInfo = db.prepare("PRAGMA table_info(duty_records)").all();
    const newHasColumn = newTableInfo.some(col => col.name === 'duration_days');
    
    if (newHasColumn) {
      console.log('验证成功：duration_days 列已添加到表中');
      
      // 显示表结构
      console.log('\n当前 duty_records 表结构:');
      newTableInfo.forEach(col => {
        console.log(`- ${col.name} (${col.type}) ${col.notnull ? 'NOT NULL' : ''} ${col.dflt_value ? `DEFAULT ${col.dflt_value}` : ''}`);
      });
    } else {
      console.log('验证失败：列添加不成功');
    }
  }
  
} catch (error) {
  console.error('添加列时出错:', error);
} finally {
  db.close();
  console.log('数据库连接已关闭');
}
