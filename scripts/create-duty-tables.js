const Database = require('better-sqlite3');
const path = require('path');

// 数据库路径
const dbPath = path.join(__dirname, '..', 'kaoqin.db');

function createDutyTables() {
  console.log('正在初始化职工值乘工时统计数据表...');
  console.log('数据库路径:', dbPath);
  
  const db = new Database(dbPath);
  
  try {
    // 开启外键约束
    db.pragma('foreign_keys = ON');
    
    console.log('开始创建数据表...\n');
    
    // 1. 创建值乘记录表
    console.log('创建 duty_records 表...');
    db.exec(`
      CREATE TABLE IF NOT EXISTS duty_records (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        employee_id INTEGER NOT NULL,
        attendance_date DATE NOT NULL,
        route_subject VARCHAR(255) NOT NULL,
        matched_route VARCHAR(255),
        route_relation_type VARCHAR(20) NOT NULL,
        base_work_hours DECIMAL(5,2),
        extra_work_hours DECIMAL(5,2),
        total_work_hours DECIMAL(5,2),
        route_ratio DECIMAL(5,4),
        calculation_details TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (employee_id) REFERENCES employees(id),
        UNIQUE(employee_id, attendance_date, route_subject)
      )
    `);
    console.log('✅ duty_records 表创建成功');
    
    // 2. 创建交路工时缓存表
    console.log('创建 route_work_hours_cache 表...');
    db.exec(`
      CREATE TABLE IF NOT EXISTS route_work_hours_cache (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        route_key VARCHAR(255) UNIQUE NOT NULL,
        total_work_hours DECIMAL(5,2) NOT NULL,
        total_running_time INTEGER NOT NULL,
        train_count INTEGER NOT NULL,
        running_days INTEGER NOT NULL,
        calculation_details TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('✅ route_work_hours_cache 表创建成功');
    
    // 3. 创建索引
    console.log('创建索引...');
    
    db.exec(`CREATE INDEX IF NOT EXISTS idx_duty_records_employee_date ON duty_records(employee_id, attendance_date)`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_duty_records_date_range ON duty_records(attendance_date)`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_duty_records_relation_type ON duty_records(route_relation_type)`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_duty_records_route_subject ON duty_records(route_subject)`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_route_cache_key ON route_work_hours_cache(route_key)`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_route_cache_updated ON route_work_hours_cache(updated_at)`);
    
    console.log('✅ 索引创建成功');
    
    // 4. 验证表结构
    console.log('\n验证表结构...');
    
    const dutyRecordsInfo = db.prepare("PRAGMA table_info(duty_records)").all();
    console.log('duty_records 表字段:');
    dutyRecordsInfo.forEach(field => {
      console.log(`  - ${field.name}: ${field.type} ${field.notnull ? 'NOT NULL' : ''} ${field.pk ? 'PRIMARY KEY' : ''}`);
    });
    
    const cacheInfo = db.prepare("PRAGMA table_info(route_work_hours_cache)").all();
    console.log('\nroute_work_hours_cache 表字段:');
    cacheInfo.forEach(field => {
      console.log(`  - ${field.name}: ${field.type} ${field.notnull ? 'NOT NULL' : ''} ${field.pk ? 'PRIMARY KEY' : ''}`);
    });
    
    console.log('\n🎉 职工值乘工时统计数据表初始化完成！');
    console.log('\n创建的表:');
    console.log('  1. duty_records - 值乘记录表');
    console.log('  2. route_work_hours_cache - 交路工时缓存表');
    console.log('\n支持的交路关系类型:');
    console.log('  - exact: 完全匹配');
    console.log('  - subset: 子交路');
    console.log('  - superset: 超集交路');
    console.log('  - intersection: 交集交路');
    console.log('  - none: 无匹配');
    
  } catch (error) {
    console.error('❌ 创建数据表失败:', error);
    throw error;
  } finally {
    db.close();
    console.log('\n数据库连接已关闭');
  }
}

// 运行创建表的函数
createDutyTables();
