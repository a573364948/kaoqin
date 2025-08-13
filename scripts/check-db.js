const sqlite3 = require('sqlite3');
const { open } = require('sqlite');
const path = require('path');

async function checkDatabase() {
  try {
    const dbPath = path.resolve(process.cwd(), 'kaoqin.db');
    console.log('Database path:', dbPath);
    
    const db = await open({
      filename: dbPath,
      driver: sqlite3.Database,
    });

    // 检查表是否存在
    const tables = await db.all(`
      SELECT name FROM sqlite_master 
      WHERE type='table' 
      ORDER BY name;
    `);
    
    console.log('Available tables:');
    tables.forEach(table => {
      console.log('  -', table.name);
    });

    // 检查trains表结构
    if (tables.some(t => t.name === 'trains')) {
      console.log('\nTrains table schema:');
      const schema = await db.all(`PRAGMA table_info(trains)`);
      schema.forEach(col => {
        console.log(`  ${col.name}: ${col.type} ${col.notnull ? 'NOT NULL' : ''} ${col.pk ? 'PRIMARY KEY' : ''}`);
      });

      // 检查trains表数据
      const count = await db.get('SELECT COUNT(*) as count FROM trains');
      console.log(`\nTrains table has ${count.count} records`);

      if (count.count > 0) {
        const sample = await db.all('SELECT * FROM trains LIMIT 3');
        console.log('\nSample data:');
        sample.forEach((row, i) => {
          console.log(`Record ${i + 1}:`, JSON.stringify(row, null, 2));
        });
      }
    } else {
      console.log('\nTrains table does not exist!');
    }

    await db.close();
  } catch (error) {
    console.error('Error checking database:', error);
  }
}

checkDatabase();
