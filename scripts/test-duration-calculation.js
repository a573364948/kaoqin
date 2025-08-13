// 测试交路持续天数计算算法

// 模拟数据
const testData = [
  // 员工459的数据
  { employee_id: 459, attendance_date: '2025-06-09', route_subject: 'G1061/G1072/G211/G202/G1067/G1080' },
  { employee_id: 459, attendance_date: '2025-06-10', route_subject: 'G1061/G1072/G211/G202/G1067/G1080' },
  { employee_id: 459, attendance_date: '2025-06-15', route_subject: 'G1061/G1072/G211/G202/G1067/G1080' },
  { employee_id: 459, attendance_date: '2025-06-16', route_subject: 'G1061/G1072/G211/G202/G1067/G1080' },
  
  // 员工460的数据
  { employee_id: 460, attendance_date: '2025-06-18', route_subject: 'G1061/G1072/G211/G202/G1067/G1080' },
  { employee_id: 460, attendance_date: '2025-06-19', route_subject: 'G1061/G1072/G211/G202/G1067/G1080' },
  { employee_id: 460, attendance_date: '2025-06-24', route_subject: 'G1061/G1072/G211/G202/G1067/G1080' },
  { employee_id: 460, attendance_date: '2025-06-25', route_subject: 'G1061/G1072/G211/G202/G1067/G1080' },
];

// 复制修复后的算法
function calculateRouteDuration(duties) {
  const employeeDuties = new Map();

  // 按职工分组
  duties.forEach(duty => {
    if (!employeeDuties.has(duty.employee_id)) {
      employeeDuties.set(duty.employee_id, []);
    }
    employeeDuties.get(duty.employee_id).push({...duty, duration_days: 1});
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

  // 返回所有记录
  const result = [];
  employeeDuties.forEach(empDuties => {
    result.push(...empDuties);
  });
  
  return result;
}

// 测试算法
console.log('测试交路持续天数计算算法...\n');

const result = calculateRouteDuration(testData);

console.log('计算结果:');
result.forEach(record => {
  console.log(`员工${record.employee_id}: ${record.attendance_date} - ${record.route_subject} - 持续${record.duration_days}天`);
});

// 验证结果
console.log('\n验证结果:');
const employee459Records = result.filter(r => r.employee_id === 459);
const employee460Records = result.filter(r => r.employee_id === 460);

console.log('员工459:');
console.log(`  6月9日记录持续天数: ${employee459Records.find(r => r.attendance_date === '2025-06-09')?.duration_days} (期望: 2)`);
console.log(`  6月10日记录持续天数: ${employee459Records.find(r => r.attendance_date === '2025-06-10')?.duration_days} (期望: 2)`);
console.log(`  6月15日记录持续天数: ${employee459Records.find(r => r.attendance_date === '2025-06-15')?.duration_days} (期望: 2)`);
console.log(`  6月16日记录持续天数: ${employee459Records.find(r => r.attendance_date === '2025-06-16')?.duration_days} (期望: 2)`);

console.log('员工460:');
console.log(`  6月18日记录持续天数: ${employee460Records.find(r => r.attendance_date === '2025-06-18')?.duration_days} (期望: 2)`);
console.log(`  6月19日记录持续天数: ${employee460Records.find(r => r.attendance_date === '2025-06-19')?.duration_days} (期望: 2)`);
console.log(`  6月24日记录持续天数: ${employee460Records.find(r => r.attendance_date === '2025-06-24')?.duration_days} (期望: 2)`);
console.log(`  6月25日记录持续天数: ${employee460Records.find(r => r.attendance_date === '2025-06-25')?.duration_days} (期望: 2)`);
