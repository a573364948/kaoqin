const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.resolve(process.cwd(), 'kaoqin.db');
const db = new Database(dbPath);

async function testSquadCategoriesAPI() {
  try {
    console.log('=== 测试车队分类API ===\n');

    // 1. 测试获取分类数据
    console.log('1. 测试获取车队分类统计...');
    const squads = db.prepare(`
      SELECT 
        s.id,
        s.name,
        s.category,
        COUNT(DISTINCT e.id) as employee_count
      FROM squads s
      LEFT JOIN employees e ON s.id = e.squad_id
      GROUP BY s.id, s.name, s.category
      ORDER BY s.category, s.name
    `).all();

    console.log(`找到 ${squads.length} 个车队:`);
    
    const categorySummary = {};
    squads.forEach(squad => {
      if (!categorySummary[squad.category]) {
        categorySummary[squad.category] = { count: 0, employees: 0, squads: [] };
      }
      categorySummary[squad.category].count++;
      categorySummary[squad.category].employees += squad.employee_count;
      categorySummary[squad.category].squads.push(squad.name);
    });

    Object.keys(categorySummary).forEach(category => {
      const data = categorySummary[category];
      console.log(`\n${category}:`);
      console.log(`  - 车队数量: ${data.count}`);
      console.log(`  - 员工总数: ${data.employees}`);
      console.log(`  - 车队名单: ${data.squads.join(', ')}`);
    });

    // 2. 测试分类查询
    console.log('\n2. 测试按分类查询车队...');
    const highSpeedSquads = db.prepare(`
      SELECT id, name, category FROM squads WHERE category = '高铁' ORDER BY name
    `).all();
    
    const regularSquads = db.prepare(`
      SELECT id, name, category FROM squads WHERE category = '普速、动车' ORDER BY name
    `).all();

    console.log(`高铁车队 (${highSpeedSquads.length}个):`);
    highSpeedSquads.forEach(squad => {
      console.log(`  - ${squad.name}`);
    });

    console.log(`\n普速、动车车队 (${regularSquads.length}个):`);
    regularSquads.forEach(squad => {
      console.log(`  - ${squad.name}`);
    });

    // 3. 验证数据完整性
    console.log('\n3. 验证数据完整性...');
    const totalSquads = db.prepare('SELECT COUNT(*) as count FROM squads').get().count;
    const categorizedSquads = highSpeedSquads.length + regularSquads.length;
    
    console.log(`总车队数: ${totalSquads}`);
    console.log(`已分类车队数: ${categorizedSquads}`);
    console.log(`分类完整性: ${totalSquads === categorizedSquads ? '✓ 完整' : '✗ 不完整'}`);

    // 4. 测试更新分类
    console.log('\n4. 测试车队分类更新功能...');
    
    // 备份一个车队的原始分类
    const testSquad = squads[0];
    const originalCategory = testSquad.category;
    const newCategory = originalCategory === '高铁' ? '普速、动车' : '高铁';
    
    console.log(`测试车队: ${testSquad.name}`);
    console.log(`原始分类: ${originalCategory}`);
    console.log(`临时更改为: ${newCategory}`);
    
    // 更新分类
    const updateResult = db.prepare('UPDATE squads SET category = ? WHERE id = ?')
      .run(newCategory, testSquad.id);
    
    if (updateResult.changes > 0) {
      console.log('✓ 分类更新成功');
      
      // 恢复原始分类
      db.prepare('UPDATE squads SET category = ? WHERE id = ?')
        .run(originalCategory, testSquad.id);
      console.log('✓ 已恢复原始分类');
    } else {
      console.log('✗ 分类更新失败');
    }

    console.log('\n=== 车队分类API测试完成 ===');

  } catch (error) {
    console.error('测试过程中出现错误:', error);
  } finally {
    db.close();
  }
}

// 运行测试
testSquadCategoriesAPI();