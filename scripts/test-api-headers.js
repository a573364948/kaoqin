const http = require('http');

function testAPIWithHeaders() {
  const options = {
    hostname: 'localhost',
    port: 3000,
    path: '/api/timetable/trains?page=1&limit=20',
    method: 'GET',
    headers: {
      'Accept': 'application/json',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
      'Accept-Language': 'en-US,en;q=0.9',
      'Accept-Encoding': 'gzip, deflate, br',
      'Connection': 'keep-alive',
      'Upgrade-Insecure-Requests': '1'
    }
  };

  console.log('Testing API with browser-like headers...');
  console.log('Request URL:', `http://${options.hostname}:${options.port}${options.path}`);
  console.log('Request headers:', options.headers);
  console.log('');

  const req = http.request(options, (res) => {
    console.log(`Status: ${res.statusCode} ${res.statusMessage}`);
    console.log('Response headers:');
    Object.keys(res.headers).forEach(key => {
      console.log(`  ${key}: ${res.headers[key]}`);
    });
    
    let data = '';
    res.on('data', (chunk) => {
      data += chunk;
    });
    
    res.on('end', () => {
      console.log(`\nResponse body length: ${data.length} bytes`);
      if (res.statusCode >= 300 && res.statusCode < 400) {
        console.log('REDIRECT DETECTED!');
        console.log('Location header:', res.headers.location);
        console.log('Response body:', data.substring(0, 500));
      } else if (res.statusCode === 200) {
        console.log('SUCCESS - API working normally');
        try {
          const parsed = JSON.parse(data);
          console.log('Response contains trains:', parsed.trains ? parsed.trains.length : 'none');
        } catch (e) {
          console.log('Failed to parse JSON response');
        }
      } else {
        console.log('ERROR - Unexpected status code');
        console.log('Response body:', data.substring(0, 500));
      }
    });
  });

  req.on('error', (e) => {
    console.error(`Request error: ${e.message}`);
  });

  req.end();
}

testAPIWithHeaders();
