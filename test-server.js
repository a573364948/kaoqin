const http = require('http');

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>测试服务器</title>
      <meta charset="utf-8">
    </head>
    <body>
      <h1>考勤分析系统 - 测试服务器</h1>
      <p>如果你能看到这个页面，说明Node.js服务器工作正常。</p>
      <p>时间: ${new Date().toLocaleString('zh-CN')}</p>
    </body>
    </html>
  `);
});

const PORT = 3000;
server.listen(PORT, () => {
  console.log(\`测试服务器启动成功，访问 http://localhost:\${PORT}\`);
});

server.on('error', (err) => {
  console.error('服务器启动失败:', err);
});