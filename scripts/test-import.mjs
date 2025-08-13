import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function testImport() {
  try {
    const filePath = path.resolve(path.dirname(__dirname), '基本计划.xls');
    
    if (!fs.existsSync(filePath)) {
      console.error('File not found:', filePath);
      return;
    }

    const formData = new FormData();
    const fileBuffer = fs.readFileSync(filePath);
    const file = new File([fileBuffer], '基本计划.xls', {
      type: 'application/vnd.ms-excel'
    });
    
    formData.append('file', file);

    console.log('Uploading file to http://localhost:3001/api/timetable/import...');
    
    const response = await fetch('http://localhost:3001/api/timetable/import', {
      method: 'POST',
      body: formData,
    });

    const result = await response.json();
    console.log('Import result:', result);

  } catch (error) {
    console.error('Error testing import:', error);
  }
}

testImport();
