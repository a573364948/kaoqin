const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.resolve(process.cwd(), 'kaoqin.db');

async function testFailureAnalysisCategories() {
  const db = new Database(dbPath);
  
  try {
    console.log('=== 测试打卡失败分析车队分类功能 ===\n');

    // 1. 测试总体数据
    console.log('1. 测试总体数据统计...');
    const totalStats = db.prepare(`
      SELECT 
        COUNT(*) as total_records,
        COUNT(CASE WHEN ar.result = '缺勤' THEN 1 END) as absent_count,
        COUNT(CASE WHEN ar.result = '异常时段打卡' THEN 1 END) as overtime_count
      FROM attendance_records ar
      JOIN employees e ON ar.employee_id = e.id
      JOIN squads s ON e.squad_id = s.id
      WHERE ar.attendance_date >= '2024-01-01' AND ar.attendance_date <= '2024-12-31'
    `).get();

    const totalFailureCount = totalStats.absent_count + totalStats.overtime_count;
    const totalFailureRate = totalStats.total_records > 0 ? (totalFailureCount / totalStats.total_records * 100) : 0;

    console.log(`总体统计:`);
    console.log(`  - 总记录数: ${totalStats.total_records.toLocaleString()}`);
    console.log(`  - 缺勤次数: ${totalStats.absent_count}`);
    console.log(`  - 超时次数: ${totalStats.overtime_count}`);
    console.log(`  - 失败总数: ${totalFailureCount}`);
    console.log(`  - 失败率: ${totalFailureRate.toFixed(2)}%`);

    // 2. 测试按分类统计
    console.log('\n2. 测试按车队分类统计...');
    const categoryStats = db.prepare(`
      SELECT 
        s.category,
        COUNT(DISTINCT s.id) as squad_count,
        COUNT(*) as total_records,
        COUNT(CASE WHEN ar.result = '缺勤' THEN 1 END) as absent_count,
        COUNT(CASE WHEN ar.result = '异常时段打卡' THEN 1 END) as overtime_count
      FROM attendance_records ar
      JOIN employees e ON ar.employee_id = e.id
      JOIN squads s ON e.squad_id = s.id
      WHERE ar.attendance_date >= '2024-01-01' AND ar.attendance_date <= '2024-12-31'
      GROUP BY s.category
      ORDER BY s.category
    `).all();

    categoryStats.forEach(category => {
      const failureCount = category.absent_count + category.overtime_count;
      const failureRate = category.total_records > 0 ? (failureCount / category.total_records * 100) : 0;
      
      console.log(`\n${category.category}:`);
      console.log(`  - 车队数量: ${category.squad_count}`);
      console.log(`  - 总记录数: ${category.total_records.toLocaleString()}`);
      console.log(`  - 缺勤次数: ${category.absent_count}`);
      console.log(`  - 超时次数: ${category.overtime_count}`);
      console.log(`  - 失败总数: ${failureCount}`);
      console.log(`  - 失败率: ${failureRate.toFixed(2)}%`);
    });

    // 3. 测试高铁车队详细统计
    console.log('\n3. 测试高铁车队详细统计...');
    const highSpeedSquads = db.prepare(`
      SELECT 
        s.name as squad_name,
        s.category as squad_category,
        COUNT(*) as total_records,
        COUNT(CASE WHEN ar.result = '缺勤' THEN 1 END) as absent_count,
        COUNT(CASE WHEN ar.result = '异常时段打卡' THEN 1 END) as overtime_count
      FROM attendance_records ar
      JOIN employees e ON ar.employee_id = e.id
      JOIN squads s ON e.squad_id = s.id
      WHERE ar.attendance_date >= '2024-01-01' AND ar.attendance_date <= '2024-12-31'
        AND s.category = '高铁'
      GROUP BY s.id, s.name, s.category
      HAVING COUNT(*) >= 1
      ORDER BY (COUNT(CASE WHEN ar.result IN ('缺勤', '异常时段打卡') THEN 1 END) * 1.0 / COUNT(*)) DESC
    `).all();

    console.log(`高铁车队排名 (${highSpeedSquads.length}个):`);
    highSpeedSquads.forEach((squad, index) => {
      const failureCount = squad.absent_count + squad.overtime_count;
      const failureRate = squad.total_records > 0 ? (failureCount / squad.total_records * 100) : 0;
      
      console.log(`  ${index + 1}. ${squad.squad_name}`);
      console.log(`     总记录: ${squad.total_records}, 失败率: ${failureRate.toFixed(2)}%`);
    });

    // 4. 测试普速、动车车队详细统计
    console.log('\n4. 测试普速、动车车队详细统计...');
    const regularSquads = db.prepare(`
      SELECT 
        s.name as squad_name,
        s.category as squad_category,
        COUNT(*) as total_records,
        COUNT(CASE WHEN ar.result = '缺勤' THEN 1 END) as absent_count,
        COUNT(CASE WHEN ar.result = '异常时段打卡' THEN 1 END) as overtime_count
      FROM attendance_records ar
      JOIN employees e ON ar.employee_id = e.id
      JOIN squads s ON e.squad_id = s.id
      WHERE ar.attendance_date >= '2024-01-01' AND ar.attendance_date <= '2024-12-31'
        AND s.category = '普速、动车'
      GROUP BY s.id, s.name, s.category
      HAVING COUNT(*) >= 1
      ORDER BY (COUNT(CASE WHEN ar.result IN ('缺勤', '异常时段打卡') THEN 1 END) * 1.0 / COUNT(*)) DESC
      LIMIT 5
    `).all();

    console.log(`普速、动车车队排名 (前5名):`);
    regularSquads.forEach((squad, index) => {
      const failureCount = squad.absent_count + squad.overtime_count;
      const failureRate = squad.total_records > 0 ? (failureCount / squad.total_records * 100) : 0;
      
      console.log(`  ${index + 1}. ${squad.squad_name}`);
      console.log(`     总记录: ${squad.total_records}, 失败率: ${failureRate.toFixed(2)}%`);
    });

    // 5. 验证分类筛选查询
    console.log('\n5. 验证分类筛选查询...');
    
    // 模拟API查询：高铁分类
    const highSpeedQuery = db.prepare(`
      SELECT 
        COUNT(*) as total_records,
        COUNT(CASE WHEN ar.result = '缺勤' THEN 1 END) as absent_count,
        COUNT(CASE WHEN ar.result = '异常时段打卡' THEN 1 END) as overtime_count
      FROM attendance_records ar
      JOIN employees e ON ar.employee_id = e.id
      JOIN squads s ON e.squad_id = s.id
      WHERE ar.attendance_date >= '2024-01-01' AND ar.attendance_date <= '2024-12-31'
        AND s.category = '高铁'
    `).get();

    // 模拟API查询：普速、动车分类
    const regularQuery = db.prepare(`
      SELECT 
        COUNT(*) as total_records,
        COUNT(CASE WHEN ar.result = '缺勤' THEN 1 END) as absent_count,
        COUNT(CASE WHEN ar.result = '异常时段打卡' THEN 1 END) as overtime_count
      FROM attendance_records ar
      JOIN employees e ON ar.employee_id = e.id
      JOIN squads s ON e.squad_id = s.id
      WHERE ar.attendance_date >= '2024-01-01' AND ar.attendance_date <= '2024-12-31'
        AND s.category = '普速、动车'
    `).get();

    const highSpeedFailureRate = highSpeedQuery.total_records > 0 ? 
      ((highSpeedQuery.absent_count + highSpeedQuery.overtime_count) / highSpeedQuery.total_records * 100) : 0;
    const regularFailureRate = regularQuery.total_records > 0 ? 
      ((regularQuery.absent_count + regularQuery.overtime_count) / regularQuery.total_records * 100) : 0;

    console.log(`筛选查询验证:`);
    console.log(`  高铁筛选结果: ${highSpeedQuery.total_records.toLocaleString()} 条记录，失败率 ${highSpeedFailureRate.toFixed(2)}%`);
    console.log(`  普速、动车筛选结果: ${regularQuery.total_records.toLocaleString()} 条记录，失败率 ${regularFailureRate.toFixed(2)}%`);

    // 6. 数据一致性验证
    console.log('\n6. 数据一致性验证...');
    const sumCheck = highSpeedQuery.total_records + regularQuery.total_records;
    const isConsistent = sumCheck === totalStats.total_records;
    
    console.log(`总记录数验证: ${totalStats.total_records.toLocaleString()} = ${highSpeedQuery.total_records.toLocaleString()} + ${regularQuery.total_records.toLocaleString()}`);
    console.log(`数据一致性: ${isConsistent ? '✓ 一致' : '✗ 不一致'}`);

    console.log('\n=== 车队分类功能测试完成 ===');
    console.log(`功能状态: ${isConsistent ? '✓ 正常' : '✗ 异常'}`);

  } catch (error) {
    console.error('测试过程中出现错误:', error);
  } finally {
    db.close();
  }
}

// 运行测试
testFailureAnalysisCategories();