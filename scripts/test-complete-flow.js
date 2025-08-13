const http = require('http');

function makeRequest(path, description) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'localhost',
      port: 3000,
      path: path,
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      }
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        resolve({
          description,
          status: res.statusCode,
          success: res.statusCode === 200,
          dataLength: data.length,
          hasData: data.length > 0
        });
      });
    });

    req.on('error', (e) => {
      reject({ description, error: e.message });
    });

    req.end();
  });
}

async function testCompleteFlow() {
  console.log('Testing complete application flow...\n');
  
  const tests = [
    { path: '/api/timetable/trains?page=1&limit=5', desc: 'API: Get trains list' },
    { path: '/api/timetable/trains/1303/stations', desc: 'API: Get train stations' },
    { path: '/timetable/query', desc: 'Frontend: Timetable query page' }
  ];

  for (const test of tests) {
    try {
      const result = await makeRequest(test.path, test.desc);
      console.log(`${result.success ? '✓' : '✗'} ${result.description}`);
      console.log(`  Status: ${result.status}, Data: ${result.dataLength} bytes`);
      
      if (!result.success) {
        console.log(`  ⚠ Failed with status ${result.status}`);
      }
    } catch (error) {
      console.log(`✗ ${error.description}`);
      console.log(`  Error: ${error.error}`);
    }
    console.log('');
  }
  
  console.log('Test completed!');
}

testCompleteFlow();
