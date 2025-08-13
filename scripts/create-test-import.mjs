import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import FormData from 'form-data';
import fetch from 'node-fetch';
import * as XLSX from 'xlsx';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function createAndImportTestData() {
  try {
    console.log('Creating test data for deletion testing...');
    
    // 创建测试数据
    const testData = [
      {
        '序号': 1,
        '车次': 'TEST001',
        '担当开始日期': '2024-01-01',
        '担当结束日期': '2024-12-31',
        '担当车队': '测试车队',
        '始发站': '测试始发站',
        '终到站': '测试终到站',
        '始发时间': 800,
        '终到时间': 1200,
        '车型': 'TEST',
        '编组数': 8,
        '供电': 'AC',
        '集便': '真空',
        '动/普': '普速',
        '速度等级': '测试',
        '开行规律': '日常线',
        '停运': '',
        '班组定员': 4,
        '里程(公里)': 100,
        '时间(分钟)': 240,
        '径由线路': '测试线',
        '车底交路': '测试交路',
        '出库地点': '测试始发站',
        '入库地点': '测试终到站',
        '站序': 1,
        '站名': '测试始发站',
        '站车次': 'TEST001',
        '到站时刻': '',
        '发车时刻': 800,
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
        '站名': '测试中间站',
        '站车次': 'TEST001',
        '到站时刻': 1000,
        '发车时刻': 1002,
        '运行天数': 0,
        '距离(公里)': 50,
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
        '站名': '测试终到站',
        '站车次': 'TEST001',
        '到站时刻': 1200,
        '发车时刻': '',
        '运行天数': 0,
        '距离(公里)': 100,
        '是否过夜站': '否'
      }
    ];

    // 创建工作簿
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(testData);
    XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');

    // 保存文件
    const testFilePath = path.resolve(path.dirname(__dirname), 'test-delete.xlsx');
    XLSX.writeFile(wb, testFilePath);
    
    console.log('Test file created:', testFilePath);

    // 导入测试数据
    const formData = new FormData();
    const fileStream = fs.createReadStream(testFilePath);
    formData.append('file', fileStream, {
      filename: 'test-delete.xlsx',
      contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });

    console.log('Importing test data...');
    
    const response = await fetch('http://localhost:3000/api/timetable/import', {
      method: 'POST',
      body: formData,
      headers: formData.getHeaders()
    });

    const result = await response.json();
    
    console.log('Import response status:', response.status);
    console.log('Import result:', JSON.stringify(result, null, 2));

    if (result.success) {
      console.log('\n✅ Test data imported successfully!');
      console.log(`📊 Total records: ${result.totalRecords}`);
      console.log(`✅ Success records: ${result.successRecords}`);
      console.log(`❌ Error records: ${result.errorRecords}`);
      
      // 获取新的导入批次ID
      const historyResponse = await fetch('http://localhost:3000/api/timetable/import/history');
      if (historyResponse.ok) {
        const historyData = await historyResponse.json();
        const latestBatch = historyData.history[0]; // 最新的批次
        console.log(`\n📋 Latest batch ID: ${latestBatch.id} (${latestBatch.file_name})`);
        console.log('You can now test the delete functionality with this batch ID.');
      }
    } else {
      console.log('\n❌ Import failed:', result.error);
    }

    // 清理测试文件
    fs.unlinkSync(testFilePath);
    console.log('\nTest file cleaned up');

  } catch (error) {
    console.error('❌ Error creating test import:', error);
  }
}

createAndImportTestData();
