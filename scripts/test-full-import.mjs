import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import FormData from 'form-data';
import fetch from 'node-fetch';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function testFullImport() {
  try {
    const filePath = path.resolve(path.dirname(__dirname), '基本计划.xls');
    
    if (!fs.existsSync(filePath)) {
      console.error('File not found:', filePath);
      return;
    }

    console.log('Testing full import...');
    console.log('File path:', filePath);
    
    // 创建FormData
    const formData = new FormData();
    const fileStream = fs.createReadStream(filePath);
    formData.append('file', fileStream, {
      filename: '基本计划.xls',
      contentType: 'application/vnd.ms-excel'
    });

    console.log('Uploading file to http://localhost:3000/api/timetable/import...');
    
    const startTime = Date.now();
    const response = await fetch('http://localhost:3000/api/timetable/import', {
      method: 'POST',
      body: formData,
      headers: formData.getHeaders()
    });

    const result = await response.json();
    const endTime = Date.now();
    
    console.log('Response status:', response.status);
    console.log('Processing time:', (endTime - startTime) / 1000, 'seconds');
    console.log('Import result:', JSON.stringify(result, null, 2));

    if (result.success) {
      console.log('\n✅ Import successful!');
      console.log(`📊 Total records: ${result.totalRecords}`);
      console.log(`✅ Success records: ${result.successRecords}`);
      console.log(`❌ Error records: ${result.errorRecords}`);
      
      if (result.errors && result.errors.length > 0) {
        console.log('\n🔍 First 10 errors:');
        result.errors.forEach((error, index) => {
          console.log(`  ${index + 1}. ${error}`);
        });
      }
      
      // 计算成功率
      const successRate = ((result.successRecords / result.totalRecords) * 100).toFixed(2);
      console.log(`\n📈 Success rate: ${successRate}%`);
      
    } else {
      console.log('\n❌ Import failed:', result.error);
      if (result.details) {
        console.log('Details:', result.details);
      }
    }

  } catch (error) {
    console.error('❌ Error testing import:', error);
  }
}

testFullImport();
