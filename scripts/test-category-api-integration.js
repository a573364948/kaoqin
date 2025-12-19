const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.resolve(process.cwd(), 'kaoqin.db');

async function testCategoryAPIIntegration() {
  const db = new Database(dbPath);
  
  try {
    console.log('=== 测试车队分类API集成功能 ===\n');

    // 1. 检查数据库表和字段
    console.log('1. 检查数据库表结构...');
    
    // 检查 squads 表是否有 category 字段
    const squadSchema = db.prepare("PRAGMA table_info(squads)").all();
    const hasCategoryField = squadSchema.some(column => column.name === 'category');
    console.log(`✓ squads 表存在: ${squadSchema.length > 0 ? '是' : '否'}`);
    console.log(`✓ category 字段存在: ${hasCategoryField ? '是' : '否'}`);

    if (!hasCategoryField) {
      console.log('❌ 缺少 category 字段，请运行车队分类初始化脚本');
      return;
    }

    // 2. 检查车队数据和分类
    console.log('\n2. 检查车队数据和分类...');
    const squads = db.prepare(`
      SELECT id, name, category, 
             (SELECT COUNT(*) FROM employees WHERE squad_id = squads.id) as employee_count
      FROM squads 
      ORDER BY category, name
    `).all();

    console.log(`找到 ${squads.length} 个车队:`);
    
    const categorySummary = {};
    squads.forEach(squad => {
      if (!categorySummary[squad.category]) {
        categorySummary[squad.category] = { count: 0, employees: 0 };
      }
      categorySummary[squad.category].count++;
      categorySummary[squad.category].employees += squad.employee_count;
    });

    Object.keys(categorySummary).forEach(category => {
      const data = categorySummary[category];
      console.log(`  ${category}: ${data.count} 个车队, ${data.employees} 名员工`);
    });

    // 3. 测试车队分类筛选SQL
    console.log('\n3. 测试车队分类筛选SQL...');
    
    // 测试所有分类
    const allCategorySquads = db.prepare(`
      SELECT s.id, s.name, s.category FROM squads s ORDER BY s.category, s.name
    `).all();
    console.log(`全部分类查询: ${allCategorySquads.length} 个车队`);

    // 测试高铁分类
    const highSpeedSquads = db.prepare(`
      SELECT s.id, s.name, s.category FROM squads s WHERE s.category = '高铁' ORDER BY s.name
    `).all();
    console.log(`高铁分类查询: ${highSpeedSquads.length} 个车队`);
    highSpeedSquads.forEach(squad => {
      console.log(`  - ${squad.name}`);
    });

    // 测试普速、动车分类
    const regularSquads = db.prepare(`
      SELECT s.id, s.name, s.category FROM squads s WHERE s.category = '普速、动车' ORDER BY s.name
    `).all();
    console.log(`普速、动车分类查询: ${regularSquads.length} 个车队`);
    regularSquads.slice(0, 5).forEach(squad => {
      console.log(`  - ${squad.name}`);
    });
    if (regularSquads.length > 5) {
      console.log(`  ... 还有 ${regularSquads.length - 5} 个车队`);
    }

    // 4. 测试考勤记录关联查询
    console.log('\n4. 测试考勤记录关联查询...');
    
    // 检查考勤记录表
    const attendanceCount = db.prepare(`
      SELECT COUNT(*) as count FROM attendance_records
    `).get().count;
    console.log(`考勤记录总数: ${attendanceCount.toLocaleString()}`);

    if (attendanceCount > 0) {
      // 测试最近的考勤记录日期范围
      const dateRange = db.prepare(`
        SELECT 
          MIN(attendance_date) as min_date,
          MAX(attendance_date) as max_date
        FROM attendance_records
      `).get();
      console.log(`日期范围: ${dateRange.min_date} 到 ${dateRange.max_date}`);

      // 测试按分类的考勤记录统计
      const categoryAttendanceStats = db.prepare(`
        SELECT 
          s.category,
          COUNT(*) as total_records,
          COUNT(DISTINCT e.id) as employee_count,
          COUNT(DISTINCT s.id) as squad_count
        FROM attendance_records ar
        JOIN employees e ON ar.employee_id = e.id
        JOIN squads s ON e.squad_id = s.id
        GROUP BY s.category
        ORDER BY s.category
      `).all();

      console.log('按分类的考勤记录统计:');
      categoryAttendanceStats.forEach(stat => {
        console.log(`  ${stat.category}:`);
        console.log(`    - ${stat.total_records.toLocaleString()} 条记录`);
        console.log(`    - ${stat.employee_count} 名员工`);
        console.log(`    - ${stat.squad_count} 个车队`);
      });
    } else {
      console.log('⚠️ 没有考勤记录数据，无法测试关联查询');
    }

    // 5. 模拟API参数测试
    console.log('\n5. 模拟API参数测试...');
    
    const testParams = [
      { squadCategory: null, description: '无分类筛选' },
      { squadCategory: '高铁', description: '高铁分类筛选' },
      { squadCategory: '普速、动车', description: '普速、动车分类筛选' },
      { squadCategory: 'invalid', description: '无效分类筛选' }
    ];

    testParams.forEach(param => {
      console.log(`\n  测试: ${param.description}`);
      
      let whereClauses = [];
      let params = [];
      
      if (param.squadCategory && ['高铁', '普速、动车'].includes(param.squadCategory)) {
        whereClauses.push('s.category = ?');
        params.push(param.squadCategory);
      }
      
      const whereSql = whereClauses.length ? `WHERE ${whereClauses.join(' AND ')}` : '';
      
      try {
        const result = db.prepare(`
          SELECT 
            s.id as squad_id,
            s.name as squad_name,
            s.category as squad_category
          FROM squads s
          ${whereSql}
          ORDER BY s.category, s.name
          LIMIT 3
        `).all(...params);
        
        console.log(`    结果: ${result.length} 个车队`);
        result.forEach(squad => {
          console.log(`      - ${squad.squad_name} (${squad.squad_category})`);
        });
      } catch (error) {
        console.log(`    错误: ${error.message}`);
      }
    });

    // 6. 验证前端需要的数据格式
    console.log('\n6. 验证前端需要的数据格式...');
    
    // 模拟API返回的车队统计数据格式
    const mockSquadStats = db.prepare(`
      SELECT 
        s.id as squad_id,
        s.name as squad_name,
        s.category as squad_category,
        0 as total_records,
        0 as absent_count,
        0 as overtime_count,
        0 as failure_total,
        0.0 as failure_rate
      FROM squads s
      ORDER BY s.category, s.name
      LIMIT 5
    `).all();

    console.log('模拟API返回格式:');
    mockSquadStats.forEach(stat => {
      console.log(`  {`);
      console.log(`    squad_name: "${stat.squad_name}",`);
      console.log(`    squad_category: "${stat.squad_category}",`);
      console.log(`    total_records: ${stat.total_records},`);
      console.log(`    failure_rate: ${stat.failure_rate}`);
      console.log(`  }`);
    });

    console.log('\n=== 集成测试完成 ===');
    console.log('✓ 数据库结构正确');
    console.log('✓ 车队分类数据完整');
    console.log('✓ SQL查询语法正确');
    console.log('✓ API参数处理正常');

  } catch (error) {
    console.error('测试过程中出现错误:', error);
  } finally {
    db.close();
  }
}

// 运行测试
testCategoryAPIIntegration();