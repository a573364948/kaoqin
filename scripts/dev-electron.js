const { spawn } = require('child_process');
const net = require('net');

let nextProcess = null;
let electronProcess = null;

function findAvailablePort(startPort) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.listen(startPort, () => {
      const port = server.address().port;
      server.close(() => {
        resolve(port);
      });
    });
    server.on('error', () => {
      resolve(findAvailablePort(startPort + 1));
    });
  });
}

async function startDev() {
  try {
    // 找到可用端口
    const port = await findAvailablePort(3000);
    console.log(`Using port ${port}`);

    // 启动 Next.js 开发服务器
    nextProcess = spawn('npx', ['next', 'dev', '-p', port.toString()], {
      stdio: 'inherit',
      shell: true
    });

    // 等待服务器启动
    setTimeout(() => {
      startElectron(port);
    }, 5000);

    nextProcess.on('exit', () => {
      if (electronProcess) {
        electronProcess.kill();
      }
      process.exit();
    });

  } catch (error) {
    console.error('Error starting development server:', error);
    process.exit(1);
  }
}

function startElectron(port) {
  // 设置环境变量
  const env = Object.create(process.env);
  env.NODE_ENV = 'development';
  env.NEXT_DEV_PORT = port.toString();
  
  electronProcess = spawn('npx', ['electron', '.'], {
    env: env,
    stdio: 'inherit',
    shell: true
  });

  electronProcess.on('close', () => {
    if (nextProcess) {
      nextProcess.kill();
    }
    process.exit();
  });
}

process.on('SIGINT', () => {
  if (electronProcess) {
    electronProcess.kill();
  }
  if (nextProcess) {
    nextProcess.kill();
  }
  process.exit();
});

// 启动开发环境
startDev();