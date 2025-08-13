const { app, BrowserWindow, Menu, shell, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;

let nextServer = null;

// 启动内嵌的Next.js服务器
async function startNextServer() {
  if (nextServer) return nextServer.port;

  try {
    const next = require('next');
    const { createServer } = require('http');
    const { parse } = require('url');

    const nextApp = next({
      dev: false, // 使用生产模式
      dir: __dirname,
      quiet: true
    });

    const handle = nextApp.getRequestHandler();
    await nextApp.prepare();

    const server = createServer(async (req, res) => {
      try {
        const parsedUrl = parse(req.url, true);
        await handle(req, res, parsedUrl);
      } catch (error) {
        console.error('Server error:', error);
        res.statusCode = 500;
        res.end('Internal Server Error');
      }
    });

    // 找到可用端口
    const port = await findAvailablePort(3000);
    server.listen(port);

    nextServer = { server, port };
    console.log(`Next.js server started on port ${port}`);

    return port;
  } catch (error) {
    console.error('Failed to start Next.js server:', error);
    // 如果无法启动服务器，返回错误页面
    return null;
  }
}

// 查找可用端口
function findAvailablePort(startPort) {
  return new Promise((resolve) => {
    const net = require('net');
    const server = net.createServer();
    
    server.listen(startPort, () => {
      const port = server.address().port;
      server.close(() => resolve(port));
    });
    
    server.on('error', () => {
      resolve(findAvailablePort(startPort + 1));
    });
  });
}

// 保持主窗口的全局引用
let mainWindow;

async function createWindow() {
  // 创建主窗口
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    icon: path.join(__dirname, 'app/favicon.ico'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: true,
      allowRunningInsecureContent: false
    },
    show: false, // 先隐藏，加载完成后再显示
    titleBarStyle: 'default'
  });

  // 设置应用标题
  mainWindow.setTitle('考勤分析系统');

  // 加载应用
  let startUrl;
  if (isDev) {
    const port = process.env.NEXT_DEV_PORT || '3000';
    startUrl = `http://localhost:${port}`;
  } else {
    // 生产环境，启动内嵌的Next.js服务器
    const port = await startNextServer();
    if (port) {
      startUrl = `http://localhost:${port}`;
    } else {
      startUrl = `data:text/html;charset=utf-8,<h1>服务器启动失败</h1><p>请检查应用配置</p>`;
    }
  }
  
  console.log('Loading URL:', startUrl);
  mainWindow.loadURL(startUrl);

  // 窗口准备好后显示
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    
    // 开发模式下自动打开DevTools
    if (isDev) {
      mainWindow.webContents.openDevTools();
    }
  });

  // 当窗口关闭时触发
  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // 阻止新窗口打开，改为在默认浏览器中打开
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  // 创建菜单
  createMenu();
}

function createMenu() {
  const template = [
    {
      label: '文件',
      submenu: [
        {
          label: '退出',
          accelerator: process.platform === 'darwin' ? 'Cmd+Q' : 'Ctrl+Q',
          click: () => {
            app.quit();
          }
        }
      ]
    },
    {
      label: '编辑',
      submenu: [
        { role: 'undo', label: '撤销' },
        { role: 'redo', label: '重做' },
        { type: 'separator' },
        { role: 'cut', label: '剪切' },
        { role: 'copy', label: '复制' },
        { role: 'paste', label: '粘贴' },
        { role: 'selectall', label: '全选' }
      ]
    },
    {
      label: '视图',
      submenu: [
        { role: 'reload', label: '重新加载' },
        { role: 'forceReload', label: '强制重新加载' },
        { role: 'toggleDevTools', label: '切换开发者工具' },
        { type: 'separator' },
        { role: 'resetZoom', label: '重置缩放' },
        { role: 'zoomIn', label: '放大' },
        { role: 'zoomOut', label: '缩小' },
        { type: 'separator' },
        { role: 'togglefullscreen', label: '切换全屏' }
      ]
    },
    {
      label: '帮助',
      submenu: [
        {
          label: '关于',
          click: () => {
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: '关于考勤分析系统',
              message: '考勤分析系统',
              detail: '版本 1.0.0\n基于 Next.js 和 Electron 构建'
            });
          }
        }
      ]
    }
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

// 当 Electron 完成初始化并准备创建浏览器窗口时调用此方法
app.whenReady().then(async () => {
  await createWindow();

  app.on('activate', async () => {
    // 在 macOS 上，当点击 dock 图标并且没有其他窗口打开时，
    // 通常在应用程序中重新创建一个窗口
    if (BrowserWindow.getAllWindows().length === 0) {
      await createWindow();
    }
  });
});

// 当所有窗口关闭时退出应用
app.on('window-all-closed', () => {
  // 在 macOS 上，应用程序和其菜单栏通常保持活动状态，
  // 直到用户使用 Cmd + Q 明确退出
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// 设置应用程序的用户数据目录
app.setPath('userData', path.join(app.getPath('userData'), 'kaoqin-system'));

// 在开发环境中，可能需要忽略证书错误
if (isDev) {
  app.commandLine.appendSwitch('--ignore-certificate-errors');
  app.commandLine.appendSwitch('--ignore-ssl-errors');
}