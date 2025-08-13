import fetch from 'node-fetch';

async function testDeleteTestBatch() {
  try {
    console.log('Testing deletion of test batch...');
    
    // 获取导入历史，找到测试批次
    const historyResponse = await fetch('http://localhost:3000/api/timetable/import/history');
    if (!historyResponse.ok) {
      console.error('Failed to fetch import history');
      return;
    }
    
    const historyData = await historyResponse.json();
    console.log('Available batches:');
    historyData.history.forEach(batch => {
      console.log(`  ID: ${batch.id}, File: ${batch.file_name}, Records: ${batch.success_records}`);
    });
    
    // 找到测试批次（文件名包含test-delete）
    const testBatch = historyData.history.find(batch => 
      batch.file_name.includes('test-delete') || batch.file_name.includes('TEST001')
    );
    
    if (!testBatch) {
      console.log('❌ Test batch not found');
      return;
    }
    
    console.log(`\n🎯 Found test batch: ID ${testBatch.id} (${testBatch.file_name})`);
    
    // 获取删除前的数据统计
    const beforeStats = await getDataStats();
    console.log('\n📊 Data before deletion:');
    console.log(`  Total trains: ${beforeStats.trains}`);
    console.log(`  Total stations: ${beforeStats.stations}`);
    
    // 获取批次详情
    const detailResponse = await fetch(`http://localhost:3000/api/timetable/import/${testBatch.id}`);
    if (detailResponse.ok) {
      const detailData = await detailResponse.json();
      console.log(`\n📋 Batch details:`);
      console.log(`  Related trains: ${detailData.batch.relatedTrains}`);
      console.log(`  Related stations: ${detailData.batch.relatedStations}`);
    }
    
    // 执行删除
    console.log(`\n🗑️  Deleting batch ${testBatch.id}...`);
    const deleteResponse = await fetch(`http://localhost:3000/api/timetable/import/${testBatch.id}`, {
      method: 'DELETE'
    });
    
    const deleteResult = await deleteResponse.json();
    console.log('Delete response status:', deleteResponse.status);
    console.log('Delete result:', JSON.stringify(deleteResult, null, 2));
    
    if (deleteResponse.ok) {
      console.log('\n✅ Delete successful!');
      
      // 获取删除后的数据统计
      const afterStats = await getDataStats();
      console.log('\n📊 Data after deletion:');
      console.log(`  Total trains: ${afterStats.trains} (was ${beforeStats.trains})`);
      console.log(`  Total stations: ${afterStats.stations} (was ${beforeStats.stations})`);
      console.log(`  Trains deleted: ${beforeStats.trains - afterStats.trains}`);
      console.log(`  Stations deleted: ${beforeStats.stations - afterStats.stations}`);
      
      // 验证批次记录也被删除
      const newHistoryResponse = await fetch('http://localhost:3000/api/timetable/import/history');
      if (newHistoryResponse.ok) {
        const newHistoryData = await newHistoryResponse.json();
        const batchStillExists = newHistoryData.history.find(batch => batch.id === testBatch.id);
        if (batchStillExists) {
          console.log('❌ Batch record still exists!');
        } else {
          console.log('✅ Batch record successfully deleted');
        }
      }
    } else {
      console.log('❌ Delete failed:', deleteResult);
    }
    
  } catch (error) {
    console.error('❌ Error testing delete:', error);
  }
}

async function getDataStats() {
  try {
    const response = await fetch('http://localhost:3000/api/timetable/trains?limit=1');
    if (response.ok) {
      const data = await response.json();
      return {
        trains: data.total || 0,
        stations: 0 // We'll get this separately if needed
      };
    }
  } catch (error) {
    console.error('Error getting stats:', error);
  }
  return { trains: 0, stations: 0 };
}

testDeleteTestBatch();
