import fetch from 'node-fetch';

async function testDeleteAPI() {
  try {
    console.log('Testing delete API...');
    
    // 首先获取导入历史
    const historyResponse = await fetch('http://localhost:3000/api/timetable/import/history');
    if (!historyResponse.ok) {
      console.error('Failed to fetch import history');
      return;
    }
    
    const historyData = await historyResponse.json();
    console.log('Import history:', historyData);
    
    if (!historyData.history || historyData.history.length === 0) {
      console.log('No import batches found');
      return;
    }
    
    // 选择第一个批次进行测试（通常是最新的）
    const batchToDelete = historyData.history[0];
    console.log(`\nTesting deletion of batch: ${batchToDelete.id} (${batchToDelete.file_name})`);
    
    // 先获取批次详情
    const detailResponse = await fetch(`http://localhost:3000/api/timetable/import/${batchToDelete.id}`);
    if (detailResponse.ok) {
      const detailData = await detailResponse.json();
      console.log('Batch details:', detailData);
    }
    
    // 测试删除（注意：这会真的删除数据！）
    console.log('\n⚠️  WARNING: This will actually delete data!');
    console.log('Proceeding with deletion in 3 seconds...');
    
    // 等待3秒
    await new Promise(resolve => setTimeout(resolve, 3000));
    
    const deleteResponse = await fetch(`http://localhost:3000/api/timetable/import/${batchToDelete.id}`, {
      method: 'DELETE'
    });
    
    const deleteResult = await deleteResponse.json();
    console.log('\nDelete response status:', deleteResponse.status);
    console.log('Delete result:', deleteResult);
    
    if (deleteResponse.ok) {
      console.log('✅ Delete successful!');
      
      // 验证删除结果
      const newHistoryResponse = await fetch('http://localhost:3000/api/timetable/import/history');
      if (newHistoryResponse.ok) {
        const newHistoryData = await newHistoryResponse.json();
        console.log(`\nBatches before: ${historyData.history.length}`);
        console.log(`Batches after: ${newHistoryData.history.length}`);
      }
    } else {
      console.log('❌ Delete failed:', deleteResult);
    }
    
  } catch (error) {
    console.error('❌ Error testing delete API:', error);
  }
}

// 询问用户确认
console.log('⚠️  This script will test the delete API and will actually delete import data!');
console.log('Make sure you have a backup if needed.');
console.log('Press Ctrl+C to cancel, or wait 5 seconds to proceed...');

setTimeout(() => {
  testDeleteAPI();
}, 5000);
