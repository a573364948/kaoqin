const Database = require('better-sqlite3');
const path = require('path');

// 连接数据库
const dbPath = path.join(__dirname, '..', 'attendance.db');
const db = new Database(dbPath);

// 首先检查数据库中有哪些表
console.log('检查数据库中的表...\n');
const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
console.log('数据库中的表:');
tables.forEach(table => {
  console.log(`- ${table.name}`);
});

console.log('\n查询包含G1061或G1072的交路记录...\n');

// 查询包含G1061或G1072的记录
const records = db.prepare(`
  SELECT employee_id, attendance_date, route_subject
  FROM duty_records
  WHERE route_subject LIKE '%G1061%' OR route_subject LIKE '%G1072%'
  ORDER BY employee_id, attendance_date
  LIMIT 20
`).all();

console.log('找到的记录:');
records.forEach(record => {
  console.log(`员工ID: ${record.employee_id}, 日期: ${record.attendance_date}, 交路: ${record.route_subject}`);
});

console.log(`\n总共找到 ${records.length} 条记录`);

// 查询特定交路的连续记录
console.log('\n查询完整交路 "G1061/G1072/G211/G202/G1067/G1080" 的记录...\n');

const fullRouteRecords = db.prepare(`
  SELECT employee_id, attendance_date, route_subject 
  FROM duty_records 
  WHERE route_subject = 'G1061/G1072/G211/G202/G1067/G1080'
  ORDER BY employee_id, attendance_date 
  LIMIT 20
`).all();

console.log('完整交路记录:');
fullRouteRecords.forEach(record => {
  console.log(`员工ID: ${record.employee_id}, 日期: ${record.attendance_date}, 交路: ${record.route_subject}`);
});

console.log(`\n完整交路总共找到 ${fullRouteRecords.length} 条记录`);

// 分析连续性
if (fullRouteRecords.length > 0) {
  console.log('\n分析连续性:');
  const employeeGroups = {};
  
  fullRouteRecords.forEach(record => {
    if (!employeeGroups[record.employee_id]) {
      employeeGroups[record.employee_id] = [];
    }
    employeeGroups[record.employee_id].push(record.attendance_date);
  });
  
  Object.entries(employeeGroups).forEach(([employeeId, dates]) => {
    console.log(`员工 ${employeeId}: ${dates.join(', ')}`);
    
    // 检查连续性
    dates.sort();
    for (let i = 1; i < dates.length; i++) {
      const prevDate = new Date(dates[i-1]);
      const currDate = new Date(dates[i]);
      const diffDays = (currDate - prevDate) / (1000 * 60 * 60 * 24);
      
      if (diffDays === 1) {
        console.log(`  -> ${dates[i-1]} 到 ${dates[i]} 连续`);
      } else {
        console.log(`  -> ${dates[i-1]} 到 ${dates[i]} 不连续 (间隔${diffDays}天)`);
      }
    }
  });
}

db.close();
