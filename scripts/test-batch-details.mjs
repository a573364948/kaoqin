import fetch from 'node-fetch';

async function testBatchDetails() {
  try {
    console.log('Testing batch details API...');
    
    // 获取导入历史
    const historyResponse = await fetch('http://localhost:3000/api/timetable/import/history');
    if (!historyResponse.ok) {
      console.error('Failed to fetch import history');
      return;
    }
    
    const historyData = await historyResponse.json();
    console.log('Available batches:');
    historyData.history.forEach(batch => {
      console.log(`  ID: ${batch.id}, File: ${batch.file_name}, Time: ${batch.created_at}`);
    });
    
    if (!historyData.history || historyData.history.length === 0) {
      console.log('No import batches found');
      return;
    }
    
    // 测试获取第一个批次的详情
    const batchId = historyData.history[0].id;
    console.log(`\nTesting details for batch ID: ${batchId}`);
    
    const detailResponse = await fetch(`http://localhost:3000/api/timetable/import/${batchId}`);
    const detailResult = await detailResponse.json();
    
    console.log('Detail response status:', detailResponse.status);
    console.log('Detail result:', JSON.stringify(detailResult, null, 2));
    
    if (detailResponse.ok) {
      console.log('✅ Batch details API working correctly!');
      
      const batch = detailResult.batch;
      console.log(`\nBatch Summary:`);
      console.log(`  File: ${batch.file_name}`);
      console.log(`  Created: ${batch.created_at}`);
      console.log(`  Total Records: ${batch.total_records}`);
      console.log(`  Success Records: ${batch.success_records}`);
      console.log(`  Related Trains: ${batch.relatedTrains}`);
      console.log(`  Related Stations: ${batch.relatedStations}`);
    } else {
      console.log('❌ Batch details API failed:', detailResult);
    }
    
  } catch (error) {
    console.error('❌ Error testing batch details API:', error);
  }
}

testBatchDetails();
