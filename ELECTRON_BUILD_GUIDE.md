# 考勤分析系统 - Windows 离线打包指南

## 项目概述
这是一个基于 Next.js + Electron 的考勤分析系统，支持打包成 Windows 离线可执行程序。

## 打包前准备

### 1. 安装 Node.js 依赖
由于网络问题，你需要手动安装以下依赖：

```bash
# 安装 Electron 核心依赖
npm install electron@^28.0.0 --save-dev

# 安装构建工具
npm install electron-builder@^24.6.4 --save-dev

# 安装辅助工具
npm install concurrently@^8.2.0 wait-on@^7.0.1 --save-dev
```

### 2. 文件结构检查
确保以下文件已创建：
- ✅ `main.js` - Electron 主进程文件
- ✅ `electron-dev.js` - 开发环境启动脚本
- ✅ `next.config.mjs` - Next.js 配置（支持静态导出）
- ✅ `package.json` - 已配置 Electron 脚本和构建选项

## 开发和测试

### 开发模式运行
```bash
# 方式1：并发启动（推荐）
npm run electron-dev

# 方式2：分步启动
npm run dev          # 启动 Next.js 开发服务器
npm run electron     # 另一个终端启动 Electron
```

### 生产模式测试
```bash
# 构建 Next.js 静态文件
npm run build

# 启动 Electron（使用构建后的文件）
NODE_ENV=production npm run electron
```

## Windows 打包部署

### 打包命令
```bash
# 构建并打包（一步完成）
npm run build-electron

# 或者分步执行
npm run build        # 构建 Next.js
npm run electron-pack # 打包 Electron
```

### 打包输出
打包完成后会在 `dist/` 目录生成：
- `考勤分析系统 Setup 0.1.0.exe` - Windows 安装程序
- `win-unpacked/` - 免安装版本

## 部署要求

### 系统要求
- Windows 7 或更高版本
- 无需额外安装 Node.js 或浏览器
- 数据库文件（kaoqin.db）会自动包含在安装包中

### 离线运行特性
- ✅ 完全离线运行，无需互联网连接
- ✅ 自包含所有运行时依赖
- ✅ SQLite 数据库随程序一起分发
- ✅ 支持 Windows 原生菜单和快捷键
- ✅ 自动创建桌面快捷方式

## 故障排除

### 常见问题
1. **打包失败**：确保所有依赖已正确安装
2. **数据库路径问题**：数据库文件会自动复制到应用目录
3. **图标缺失**：确保 `app/favicon.ico` 文件存在

### 依赖安装问题
如果 npm 安装缓慢，可以：
```bash
# 使用淘宝镜像
npm config set registry https://registry.npmmirror.com

# 或使用 cnpm
npm install -g cnpm
cnpm install
```

## 最终部署
1. 运行 `npm run build-electron`
2. 在 `dist/` 目录找到生成的安装程序
3. 将安装程序分发给最终用户
4. 用户双击安装即可使用

---

**注意**：首次打包可能需要下载 Electron 二进制文件，请确保网络连接稳定。