import Database from 'better-sqlite3';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

// 获取当前文件的目录
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// 连接到数据库
const db = new Database(join(__dirname, '..', 'kaoqin.db'));

// 创建报表生成记录表
const createReportRecordsTable = `
CREATE TABLE IF NOT EXISTS report_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  report_id TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  format TEXT NOT NULL,
  generated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  generated_by TEXT NOT NULL,
  parameters TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  file_size TEXT,
  file_path TEXT,
  download_count INTEGER DEFAULT 0,
  generation_time INTEGER,
  error_message TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
`;

// 创建索引
const createIndices = `
CREATE INDEX IF NOT EXISTS idx_report_records_status ON report_records(status);
CREATE INDEX IF NOT EXISTS idx_report_records_type ON report_records(type);
CREATE INDEX IF NOT EXISTS idx_report_records_generated_at ON report_records(generated_at);
CREATE INDEX IF NOT EXISTS idx_report_records_generated_by ON report_records(generated_by);
`;

try {
  // 执行创建表
  db.exec(createReportRecordsTable);
  console.log('✅ 报表记录表创建成功');
  
  // 创建索引
  db.exec(createIndices);
  console.log('✅ 索引创建成功');
  
  // 插入一些示例数据
  const insertSampleData = db.prepare(`
    INSERT INTO report_records (
      report_id, name, type, format, generated_at, generated_by, 
      parameters, status, file_size, download_count, generation_time
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  
  const sampleReports = [
    {
      report_id: 'rpt-' + Date.now() + '-001',
      name: '日考勤汇总报表_2024-12-16',
      type: 'daily-summary',
      format: 'excel',
      generated_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
      generated_by: '张管理员',
      parameters: JSON.stringify({ date: '2024-12-16', department: '全部' }),
      status: 'completed',
      file_size: '2.3 MB',
      download_count: 12,
      generation_time: 120
    },
    {
      report_id: 'rpt-' + Date.now() + '-002',
      name: '月考勤汇总报表_2024-11',
      type: 'monthly-summary',
      format: 'pdf',
      generated_at: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
      generated_by: '李管理员',
      parameters: JSON.stringify({ month: '2024-11', department: '京秦车队' }),
      status: 'completed',
      file_size: '5.7 MB',
      download_count: 28,
      generation_time: 300
    },
    {
      report_id: 'rpt-' + Date.now() + '-003',
      name: '异常考勤统计报表_2024-12-15',
      type: 'exception-analysis',
      format: 'excel',
      generated_at: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
      generated_by: '王管理员',
      parameters: JSON.stringify({ date: '2024-12-15', exceptionType: '全部' }),
      status: 'generating',
      file_size: null,
      download_count: 0,
      generation_time: null
    },
    {
      report_id: 'rpt-' + Date.now() + '-004',
      name: '车队效率分析报表_2024-12',
      type: 'team-comparison',
      format: 'pdf',
      generated_at: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
      generated_by: '赵管理员',
      parameters: JSON.stringify({ month: '2024-12', teams: ['京秦车队', '京津车队'] }),
      status: 'failed',
      file_size: null,
      download_count: 0,
      generation_time: null,
      error_message: '数据查询超时'
    }
  ];
  
  // 插入示例数据
  for (const report of sampleReports) {
    insertSampleData.run(
      report.report_id,
      report.name,
      report.type,
      report.format,
      report.generated_at,
      report.generated_by,
      report.parameters,
      report.status,
      report.file_size,
      report.download_count,
      report.generation_time
    );
  }
  
  console.log('✅ 示例数据插入成功');
  
  // 显示表结构
  const tableInfo = db.prepare("PRAGMA table_info(report_records)").all();
  console.log('\n📋 报表记录表结构:');
  console.table(tableInfo);
  
  // 显示示例数据
  const reports = db.prepare("SELECT * FROM report_records ORDER BY generated_at DESC LIMIT 5").all();
  console.log('\n📊 示例报表记录:');
  reports.forEach(report => {
    console.log(`- ${report.name} (${report.status}) - ${report.generated_by}`);
  });
  
} catch (error) {
  console.error('❌ 错误:', error.message);
} finally {
  db.close();
} 