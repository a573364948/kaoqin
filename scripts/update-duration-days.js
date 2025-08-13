const Database = require('better-sqlite3');
const path = require('path');

// 连接数据库
const dbPath = path.join(__dirname, '..', 'kaoqin.db');
const db = new Database(dbPath);

console.log('开始更新现有记录的持续天数...');

// 复制计算持续天数的算法
function calculateRouteDuration(duties) {
  const employeeDuties = new Map();

  // 按职工分组
  duties.forEach(duty => {
    if (!employeeDuties.has(duty.employee_id)) {
      employeeDuties.set(duty.employee_id, []);
    }
    employeeDuties.get(duty.employee_id).push(duty);
  });

  // 为每个职工计算交路持续天数
  employeeDuties.forEach(empDuties => {
    empDuties.sort((a, b) => a.attendance_date.localeCompare(b.attendance_date));

    // 标记已处理的记录
    const processed = new Set();

    for (let i = 0; i < empDuties.length; i++) {
      if (processed.has(i)) continue;

      const currentDuty = empDuties[i];
      let duration = 1;
      const routeGroup = [i]; // 记录同一交路组的索引

      // 查找相同交路的连续天数
      for (let j = i + 1; j < empDuties.length; j++) {
        if (processed.has(j)) continue;

        const nextDuty = empDuties[j];

        // 计算期望的下一个日期（基于上一个记录的日期）
        const lastProcessedIndex = routeGroup[routeGroup.length - 1];
        const lastDate = empDuties[lastProcessedIndex].attendance_date;
        const expectedDate = new Date(lastDate);
        expectedDate.setDate(expectedDate.getDate() + 1);
        const expectedDateStr = expectedDate.toISOString().split('T')[0];

        // 检查是否是连续日期且相同交路
        if (nextDuty.attendance_date === expectedDateStr &&
            nextDuty.route_subject === currentDuty.route_subject) {
          duration++;
          routeGroup.push(j);
        } else if (nextDuty.attendance_date > expectedDateStr) {
          // 日期跳跃，停止查找
          break;
        }
      }

      // 为整个交路组设置持续天数
      routeGroup.forEach(index => {
        empDuties[index].duration_days = duration;
        processed.add(index);
      });
    }
  });

  return duties;
}

try {
  // 获取所有值乘记录
  console.log('获取所有值乘记录...');
  const duties = db.prepare(`
    SELECT id, employee_id, attendance_date, route_subject, duration_days
    FROM duty_records
    ORDER BY employee_id, attendance_date
  `).all();

  console.log(`获取到 ${duties.length} 条记录`);

  // 计算持续天数
  console.log('计算持续天数...');
  const dutiesWithDuration = calculateRouteDuration(duties);

  // 更新数据库
  console.log('更新数据库...');
  const updateStmt = db.prepare('UPDATE duty_records SET duration_days = ? WHERE id = ?');
  
  let updatedCount = 0;
  const transaction = db.transaction(() => {
    dutiesWithDuration.forEach(duty => {
      updateStmt.run(duty.duration_days, duty.id);
      updatedCount++;
    });
  });
  
  transaction();
  
  console.log(`成功更新 ${updatedCount} 条记录的持续天数`);

  // 验证更新结果 - 查看一些多天交路的例子
  console.log('\n验证更新结果:');
  const multiDayRoutes = db.prepare(`
    SELECT employee_id, attendance_date, route_subject, duration_days
    FROM duty_records
    WHERE route_subject = 'G1061/G1072/G211/G202/G1067/G1080'
    ORDER BY employee_id, attendance_date
    LIMIT 10
  `).all();

  multiDayRoutes.forEach(record => {
    console.log(`员工${record.employee_id}: ${record.attendance_date} - ${record.route_subject} - 持续${record.duration_days}天`);
  });

} catch (error) {
  console.error('更新持续天数时出错:', error);
} finally {
  db.close();
  console.log('\n数据库连接已关闭');
}
