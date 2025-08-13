const Database = require('better-sqlite3');
const path = require('path');

try {
  console.log('测试数据库连接...');
  
  // 测试两个数据库文件
  const dbPaths = [
    path.join(__dirname, '..', 'attendance.db'),
    path.join(__dirname, '..', 'kaoqin.db')
  ];

  for (const dbPath of dbPaths) {
    console.log('\n测试数据库:', dbPath);
    try {
      const db = new Database(dbPath);
  
  // 查看所有表
  const tablesQuery = `
    SELECT name FROM sqlite_master
    WHERE type='table'
  `;

  const tables = db.prepare(tablesQuery).all();
  console.log('数据库中的表:');
  tables.forEach(table => {
    console.log(`- ${table.name}`);

    // 查看表结构
    try {
      const schemaQuery = `PRAGMA table_info(${table.name})`;
      const columns = db.prepare(schemaQuery).all();
      console.log(`  表 ${table.name} 的列:`);
      columns.forEach(col => {
        console.log(`    - ${col.name} (${col.type})`);
      });
    } catch (e) {
      console.log(`  无法获取表 ${table.name} 的结构`);
    }
  });

  // 如果有trains表，测试查询
  if (tables.some(t => t.name === 'trains')) {
    const countQuery = `
      SELECT COUNT(*) as count
      FROM trains
      WHERE rolling_stock_route IS NOT NULL
        AND rolling_stock_route != ''
    `;

    const result = db.prepare(countQuery).get();
    console.log('有车底交路的列车数量:', result.count);
  } else {
    console.log('未找到trains表');
  }
  
      db.close();
      console.log('数据库连接测试成功！');

    } catch (error) {
      console.error('数据库连接测试失败:', error);
    }
  }
} catch (error) {
  console.error('整体测试失败:', error);
}
