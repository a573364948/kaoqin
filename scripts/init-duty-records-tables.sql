-- 初始化职工值乘工时统计相关数据表
-- 创建 duty_records 表和 route_work_hours_cache 表

-- 1. 创建值乘记录表
CREATE TABLE IF NOT EXISTS duty_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  employee_id INTEGER NOT NULL,
  attendance_date DATE NOT NULL,
  route_subject VARCHAR(255) NOT NULL,     -- 职工值乘的交路
  matched_route VARCHAR(255),             -- 匹配的车底交路
  route_relation_type VARCHAR(20) NOT NULL, -- 关系类型: exact/subset/superset/intersection/none
  base_work_hours DECIMAL(5,2),          -- 基础工时（来自车底交路）
  extra_work_hours DECIMAL(5,2),         -- 额外工时（超出部分）
  total_work_hours DECIMAL(5,2),         -- 总工时
  route_ratio DECIMAL(5,4),              -- 分劈比例（仅子交路适用）
  calculation_details TEXT,               -- 计算详情（JSON格式）
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (employee_id) REFERENCES employees(id),
  UNIQUE(employee_id, attendance_date, route_subject)
);

-- 2. 创建交路工时缓存表
CREATE TABLE IF NOT EXISTS route_work_hours_cache (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  route_key VARCHAR(255) UNIQUE NOT NULL,
  total_work_hours DECIMAL(5,2) NOT NULL,
  total_running_time INTEGER NOT NULL,   -- 总运行时间（分钟）
  train_count INTEGER NOT NULL,
  running_days INTEGER NOT NULL,         -- 运行天数
  calculation_details TEXT,              -- 详细计算信息（JSON格式）
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. 创建索引以提高查询性能

-- duty_records 表索引
CREATE INDEX IF NOT EXISTS idx_duty_records_employee_date 
ON duty_records(employee_id, attendance_date);

CREATE INDEX IF NOT EXISTS idx_duty_records_date_range 
ON duty_records(attendance_date);

CREATE INDEX IF NOT EXISTS idx_duty_records_relation_type 
ON duty_records(route_relation_type);

CREATE INDEX IF NOT EXISTS idx_duty_records_route_subject 
ON duty_records(route_subject);

-- route_work_hours_cache 表索引
CREATE INDEX IF NOT EXISTS idx_route_cache_key 
ON route_work_hours_cache(route_key);

CREATE INDEX IF NOT EXISTS idx_route_cache_updated 
ON route_work_hours_cache(updated_at);
