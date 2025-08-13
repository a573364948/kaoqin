import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import FormData from 'form-data';
import fetch from 'node-fetch';
import * as XLSX from 'xlsx';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function createTestExcel() {
  // 创建测试数据
  const testData = [
    {
      '序号': 1,
      '车次': 'K5267',
      '担当开始日期': '2024-01-01',
      '担当结束日期': '2024-12-31',
      '担当车队': '联运车队',
      '始发站': '北京西',
      '终到站': '石家庄',
      '始发时间': 1242,
      '终到时间': 1530,
      '车型': '25G',
      '编组数': 18,
      '供电': 'AC',
      '集便': '真空',
      '动/普': '普速',
      '速度等级': '快速',
      '开行规律': '日常线',
      '停运': '',
      '班组定员': 8,
      '里程(公里)': 277,
      '时间(分钟)': 168,
      '径由线路': '京广线',
      '车底交路': '北京西-石家庄',
      '出库地点': '北京西',
      '入库地点': '石家庄',
      '站序': 1,
      '站名': '北京西',
      '站车次': 'K5267',
      '到站时刻': '',
      '发车时刻': 1242,
      '运行天数': 0,
      '距离(公里)': 0,
      '是否过夜站': '否'
    },
    {
      '序号': '',
      '车次': '',
      '担当开始日期': '',
      '担当结束日期': '',
      '担当车队': '',
      '始发站': '',
      '终到站': '',
      '始发时间': '',
      '终到时间': '',
      '车型': '',
      '编组数': '',
      '供电': '',
      '集便': '',
      '动/普': '',
      '速度等级': '',
      '开行规律': '',
      '停运': '',
      '班组定员': '',
      '里程(公里)': '',
      '时间(分钟)': '',
      '径由线路': '',
      '车底交路': '',
      '出库地点': '',
      '入库地点': '',
      '站序': 2,
      '站名': '保定',
      '站车次': 'K5267',
      '到站时刻': 1345,
      '发车时刻': 1347,
      '运行天数': 0,
      '距离(公里)': 140,
      '是否过夜站': '否'
    },
    {
      '序号': '',
      '车次': '',
      '担当开始日期': '',
      '担当结束日期': '',
      '担当车队': '',
      '始发站': '',
      '终到站': '',
      '始发时间': '',
      '终到时间': '',
      '车型': '',
      '编组数': '',
      '供电': '',
      '集便': '',
      '动/普': '',
      '速度等级': '',
      '开行规律': '',
      '停运': '',
      '班组定员': '',
      '里程(公里)': '',
      '时间(分钟)': '',
      '径由线路': '',
      '车底交路': '',
      '出库地点': '',
      '入库地点': '',
      '站序': 3,
      '站名': '石家庄',
      '站车次': 'K5267',
      '到站时刻': 1530,
      '发车时刻': '',
      '运行天数': 0,
      '距离(公里)': 277,
      '是否过夜站': '否'
    }
  ];

  // 创建工作簿
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(testData);
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');

  // 保存文件
  const testFilePath = path.resolve(path.dirname(__dirname), 'test-timetable.xlsx');
  XLSX.writeFile(wb, testFilePath);
  
  return testFilePath;
}

async function testImport() {
  try {
    console.log('Creating test Excel file...');
    const testFilePath = await createTestExcel();
    console.log('Test file created:', testFilePath);

    // 创建FormData
    const formData = new FormData();
    const fileStream = fs.createReadStream(testFilePath);
    formData.append('file', fileStream, {
      filename: 'test-timetable.xlsx',
      contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });

    console.log('Uploading test file to http://localhost:3000/api/timetable/import...');
    
    const response = await fetch('http://localhost:3000/api/timetable/import', {
      method: 'POST',
      body: formData,
      headers: formData.getHeaders()
    });

    const result = await response.json();
    
    console.log('Response status:', response.status);
    console.log('Import result:', JSON.stringify(result, null, 2));

    if (result.success) {
      console.log('\n✅ Import successful!');
      console.log(`📊 Total records: ${result.totalRecords}`);
      console.log(`✅ Success records: ${result.successRecords}`);
      console.log(`❌ Error records: ${result.errorRecords}`);
      
      if (result.errors && result.errors.length > 0) {
        console.log('\n🔍 Errors:');
        result.errors.forEach((error, index) => {
          console.log(`  ${index + 1}. ${error}`);
        });
      }
    } else {
      console.log('\n❌ Import failed:', result.error);
      if (result.details) {
        console.log('Details:', result.details);
      }
    }

    // 清理测试文件
    fs.unlinkSync(testFilePath);
    console.log('\nTest file cleaned up');

  } catch (error) {
    console.error('❌ Error testing import:', error);
  }
}

testImport();
