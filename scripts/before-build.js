// 构建前处理脚本
console.log('Preparing build...');

// 确保数据库文件存在
const fs = require('fs');
const path = require('path');

const dbPath = path.join(__dirname, '..', 'kaoqin.db');
if (!fs.existsSync(dbPath)) {
  console.log('Database file not found, creating empty database...');
  // 这里可以创建一个空的数据库文件或者复制模板
}

console.log('Build preparation completed.');