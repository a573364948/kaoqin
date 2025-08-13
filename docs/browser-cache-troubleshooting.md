# 浏览器缓存问题排查指南

## 常见问题

当遇到以下错误时，通常与浏览器缓存有关：
- `ERR_TOO_MANY_REDIRECTS`
- API请求失败但直接测试API正常
- 页面显示旧版本内容
- 开发环境下修改不生效

## 解决方案

### 1. 清理浏览器缓存

#### Chrome/Edge
1. 按 `Ctrl+Shift+Delete` (Windows) 或 `Cmd+Shift+Delete` (Mac)
2. 选择"全部时间"
3. 勾选"缓存的图片和文件"
4. 点击"清除数据"

#### 或者使用开发者工具
1. 按 `F12` 打开开发者工具
2. 右键点击刷新按钮
3. 选择"清空缓存并硬性重新加载"

### 2. 禁用缓存（开发环境）

在开发者工具中：
1. 打开 Network 标签页
2. 勾选 "Disable cache"
3. 保持开发者工具打开状态

### 3. 使用无痕模式

使用浏览器的无痕/隐私模式测试，这样不会使用缓存。

### 4. 检查Service Worker

1. 在开发者工具中打开 Application 标签页
2. 查看 Service Workers 部分
3. 如果有注册的Service Worker，点击"Unregister"

## 预防措施

项目已经添加了以下缓存控制措施：

### API路由缓存控制
```javascript
// 在API路由中添加
export const dynamic = 'force-dynamic';
export const revalidate = 0;

// 响应头设置
response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
response.headers.set('Pragma', 'no-cache');
response.headers.set('Expires', '0');
```

### 中间件配置
```javascript
// middleware.ts 中排除API路由
export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico).*)',
  ],
}
```

## 开发建议

1. **开发时始终打开开发者工具并禁用缓存**
2. **定期清理浏览器缓存**
3. **使用多个浏览器测试**
4. **遇到奇怪问题时首先尝试无痕模式**

## 生产环境注意事项

在生产环境中，适当的缓存是有益的，但对于API数据，我们已经设置了不缓存策略以确保数据的实时性。
