const fs = require('fs');
const path = require('path');

console.log('Creating release package...');

const sourceDir = path.join(__dirname, '..', 'dist', 'win-unpacked');
const targetDir = path.join(__dirname, '..', 'release');

// 检查源目录是否存在
if (!fs.existsSync(sourceDir)) {
  console.error('Build not found. Please run: npm run pack-portable');
  process.exit(1);
}

// 创建发布目录
if (!fs.existsSync(targetDir)) {
  fs.mkdirSync(targetDir, { recursive: true });
}

// 复制文件
const { execSync } = require('child_process');
try {
  // 在Windows环境下复制文件
  if (process.platform === 'win32') {
    execSync(`xcopy "${sourceDir}" "${targetDir}\\考勤分析系统" /E /I /Y`, { stdio: 'inherit' });
  } else {
    execSync(`cp -r "${sourceDir}" "${targetDir}/考勤分析系统"`, { stdio: 'inherit' });
  }
  
  console.log('✅ Release package created successfully!');
  console.log(`📁 Location: ${targetDir}\\考勤分析系统`);
  console.log('🚀 You can now distribute this folder to end users');
  console.log('💡 Users just need to double-click "考勤分析系统.exe" to run');
  
} catch (error) {
  console.error('Error creating release package:', error.message);
  process.exit(1);
}

// 创建说明文件
const readmeContent = `# 考勤分析系统 - Windows 版本

## 系统要求
- Windows 7 或更高版本
- 无需安装额外软件

## 使用方法
1. 双击 "考勤分析系统.exe" 启动程序
2. 首次启动可能需要等待几秒钟
3. 程序会自动创建数据库并启动服务

## 功能特点
- 完全离线运行，无需互联网连接
- 自带数据库，数据安全存储
- 支持考勤数据导入和分析
- 提供多种报表和统计功能

## 注意事项
- 请不要删除程序文件夹中的任何文件
- 数据库文件位于 resources/kaoqin.db
- 如需备份数据，请复制整个程序文件夹

## 技术支持
- 版本：1.0.0
- 构建时间：${new Date().toLocaleString('zh-CN')}
- 技术支持：GAC
`;

fs.writeFileSync(path.join(targetDir, '使用说明.txt'), readmeContent, 'utf8');
console.log('📝 Created usage instructions: 使用说明.txt');