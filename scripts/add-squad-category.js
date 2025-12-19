const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.resolve(process.cwd(), 'kaoqin.db');
const db = new Database(dbPath);

try {
  console.log('开始为车队表添加分类字段...');

  // 1. 添加 category 字段
  db.exec(`
    ALTER TABLE squads ADD COLUMN category VARCHAR(50) DEFAULT '普速、动车'
  `);

  console.log('✓ 成功添加 category 字段');

  // 2. 根据车队名称自动分类
  const highSpeedTrains = [
    '京哈高铁车队',
    '京广高铁车队', 
    '京张高铁车队',
    '高铁一队',
    '高铁二队'
  ];

  // 更新高铁车队
  const updateHighSpeed = db.prepare(`
    UPDATE squads SET category = '高铁' WHERE name = ?
  `);

  let highSpeedCount = 0;
  for (const squadName of highSpeedTrains) {
    const result = updateHighSpeed.run(squadName);
    if (result.changes > 0) {
      console.log(`✓ 设置 "${squadName}" 为高铁`);
      highSpeedCount++;
    }
  }

  // 3. 验证结果
  console.log('\n=== 分类结果 ===');
  const squads = db.prepare(`
    SELECT id, name, category 
    FROM squads 
    ORDER BY category, name
  `).all();

  const categorySummary = {};
  squads.forEach(squad => {
    if (!categorySummary[squad.category]) {
      categorySummary[squad.category] = [];
    }
    categorySummary[squad.category].push(squad.name);
  });

  Object.keys(categorySummary).forEach(category => {
    console.log(`\n${category}类车队 (${categorySummary[category].length}个):`);
    categorySummary[category].forEach(name => {
      console.log(`  - ${name}`);
    });
  });

  console.log(`\n✓ 成功完成车队分类，共处理 ${squads.length} 个车队`);
  console.log(`  - 高铁: ${categorySummary['高铁']?.length || 0} 个`);
  console.log(`  - 普速、动车: ${categorySummary['普速、动车']?.length || 0} 个`);

} catch (error) {
  console.error('Error:', error);
  console.log('\n如果字段已存在，可以忽略上述错误');
  
  // 即使添加字段失败，也尝试更新分类
  try {
    console.log('\n尝试更新现有分类...');
    const highSpeedTrains = [
      '京哈高铁车队',
      '京广高铁车队', 
      '京张高铁车队',
      '高铁一队',
      '高铁二队'
    ];

    const updateHighSpeed = db.prepare(`
      UPDATE squads SET category = '高铁' WHERE name = ?
    `);

    for (const squadName of highSpeedTrains) {
      updateHighSpeed.run(squadName);
    }

    console.log('✓ 分类更新完成');
  } catch (updateError) {
    console.error('更新分类失败:', updateError);
  }
} finally {
  db.close();
}