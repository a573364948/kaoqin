const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.resolve(process.cwd(), 'kaoqin.db');

async function testCategorySaveFunction() {
  const db = new Database(dbPath);
  
  try {
    console.log('=== 测试车队分类保存功能 ===\n');

    // 1. 获取当前所有车队数据
    console.log('1. 获取当前车队数据...');
    const squads = db.prepare(`
      SELECT id, name, category FROM squads ORDER BY id
    `).all();

    console.log(`找到 ${squads.length} 个车队:`);
    squads.forEach(squad => {
      console.log(`  - ${squad.name} (ID: ${squad.id}) - ${squad.category}`);
    });

    // 2. 选择两个车队进行测试
    if (squads.length < 2) {
      console.log('❌ 车队数量不足，无法进行测试');
      return;
    }

    const testSquads = squads.slice(0, 2);
    console.log(`\n2. 选择测试车队:`);
    testSquads.forEach(squad => {
      console.log(`  - ${squad.name}: ${squad.category}`);
    });

    // 3. 模拟分类更改
    const updates = testSquads.map(squad => ({
      squadId: squad.id,
      category: squad.category === '高铁' ? '普速、动车' : '高铁'
    }));

    console.log(`\n3. 计划的更改:`);
    updates.forEach(update => {
      const originalSquad = testSquads.find(s => s.id === update.squadId);
      console.log(`  - ${originalSquad.name}: ${originalSquad.category} → ${update.category}`);
    });

    // 4. 执行更新（模拟API逻辑）
    console.log(`\n4. 执行更新...`);
    const updateStmt = db.prepare(`
      UPDATE squads SET category = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?
    `);

    const transaction = db.transaction((updates) => {
      const results = [];
      for (const update of updates) {
        const { squadId, category } = update;
        
        try {
          const result = updateStmt.run(category, squadId);
          results.push({ 
            squadId, 
            category, 
            changed: result.changes > 0,
            success: true
          });
          console.log(`  ✓ 更新车队 ${squadId} 分类为 ${category}`);
        } catch (error) {
          console.error(`  ✗ 更新车队 ${squadId} 失败:`, error);
          results.push({ 
            squadId, 
            category, 
            changed: false,
            success: false,
            error: error.message
          });
        }
      }
      return results;
    });

    const results = transaction(updates);
    
    const successCount = results.filter(r => r.success).length;
    const failureCount = results.filter(r => !r.success).length;

    console.log(`\n更新结果: ${successCount} 成功, ${failureCount} 失败`);

    // 5. 验证更新结果
    console.log(`\n5. 验证更新结果...`);
    const updatedSquads = db.prepare(`
      SELECT id, name, category FROM squads WHERE id IN (${testSquads.map(s => s.id).join(',')})
    `).all();

    let allCorrect = true;
    updatedSquads.forEach(squad => {
      const expectedUpdate = updates.find(u => u.squadId === squad.id);
      const isCorrect = squad.category === expectedUpdate.category;
      
      console.log(`  - ${squad.name}: ${squad.category} ${isCorrect ? '✓' : '✗'}`);
      if (!isCorrect) {
        allCorrect = false;
        console.log(`    期望: ${expectedUpdate.category}, 实际: ${squad.category}`);
      }
    });

    // 6. 恢复原始状态
    console.log(`\n6. 恢复原始状态...`);
    const restoreUpdates = testSquads.map(squad => ({
      squadId: squad.id,
      category: squad.category
    }));

    const restoreResults = transaction(restoreUpdates);
    const restoreSuccessCount = restoreResults.filter(r => r.success).length;
    console.log(`恢复完成: ${restoreSuccessCount} 个车队已恢复到原始分类`);

    // 7. 最终验证
    console.log(`\n7. 最终验证...`);
    const finalSquads = db.prepare(`
      SELECT id, name, category FROM squads WHERE id IN (${testSquads.map(s => s.id).join(',')})
    `).all();

    let allRestored = true;
    finalSquads.forEach(squad => {
      const originalSquad = testSquads.find(s => s.id === squad.id);
      const isRestored = squad.category === originalSquad.category;
      
      console.log(`  - ${squad.name}: ${squad.category} ${isRestored ? '✓' : '✗'}`);
      if (!isRestored) {
        allRestored = false;
      }
    });

    console.log(`\n=== 测试结果 ===`);
    console.log(`分类更新: ${allCorrect ? '✓ 正常' : '✗ 异常'}`);
    console.log(`状态恢复: ${allRestored ? '✓ 正常' : '✗ 异常'}`);
    console.log(`保存功能: ${allCorrect && allRestored ? '✓ 工作正常' : '✗ 存在问题'}`);

  } catch (error) {
    console.error('测试过程中出现错误:', error);
  } finally {
    db.close();
  }
}

// 运行测试
testCategorySaveFunction();