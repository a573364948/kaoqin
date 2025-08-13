const http = require('http');

function testFrontend() {
  const options = {
    hostname: 'localhost',
    port: 3000,
    path: '/timetable/query',
    method: 'GET',
    headers: {
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
    }
  };

  const req = http.request(options, (res) => {
    console.log(`Status: ${res.statusCode}`);
    console.log(`Headers:`, res.headers);
    
    let data = '';
    res.on('data', (chunk) => {
      data += chunk;
    });
    
    res.on('end', () => {
      console.log(`Response length: ${data.length} bytes`);
      
      // 检查关键内容
      const checks = [
        { name: '列车时刻表', found: data.includes('列车时刻表') },
        { name: 'React hydration', found: data.includes('__NEXT_DATA__') },
        { name: 'API call script', found: data.includes('fetchTrains') || data.includes('/api/timetable/trains') },
        { name: 'No 308 redirect', found: !data.includes('308') }
      ];
      
      console.log('\nContent checks:');
      checks.forEach(check => {
        console.log(`  ${check.name}: ${check.found ? '✓' : '✗'}`);
      });
      
      // 检查是否有错误信息
      if (data.includes('Error') || data.includes('error')) {
        console.log('\n⚠ Found error mentions in response');
      } else {
        console.log('\n✓ No obvious errors in response');
      }
    });
  });

  req.on('error', (e) => {
    console.error(`Request error: ${e.message}`);
  });

  req.end();
}

console.log('Testing frontend page...');
testFrontend();
