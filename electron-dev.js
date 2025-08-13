const { spawn } = require('child_process');
const path = require('path');

// 设置环境变量
process.env.NODE_ENV = 'development';

// 启动 Next.js 开发服务器
const nextProcess = spawn('npm', ['run', 'dev'], {
  stdio: 'inherit',
  shell: true
});

// 等待服务器启动后启动 Electron
setTimeout(() => {
  const electronProcess = spawn('npx', ['electron', '.'], {
    stdio: 'inherit',
    shell: true
  });

  // 当任一进程退出时，关闭另一个
  nextProcess.on('exit', () => {
    electronProcess.kill();
  });

  electronProcess.on('exit', () => {
    nextProcess.kill();
  });
}, 3000); // 等待3秒让Next.js启动