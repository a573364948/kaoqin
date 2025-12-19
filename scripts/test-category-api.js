const fetch = require('node-fetch');

async function testCategoryAPI() {
  try {
    console.log('=== 测试车队分类API ===\n');

    // 1. 测试获取分类数据
    console.log('1. 测试 GET /api/squads/categories');
    const getResponse = await fetch('http://localhost:3000/api/squads/categories');
    const getData = await getResponse.json();
    
    if (getData.success) {
      console.log('✓ 获取分类数据成功');
      console.log('分类汇总:', getData.data.summary);
      console.log('可用分类:', getData.data.categories);
    } else {
      console.log('✗ 获取分类数据失败:', getData.error);
      return;
    }

    // 2. 测试更新分类（找一个车队进行测试）
    const allSquads = Object.values(getData.data.details).flat();
    if (allSquads.length === 0) {
      console.log('✗ 没有找到车队数据');
      return;
    }

    const testSquad = allSquads[0];
    const originalCategory = testSquad.category || '普速、动车';
    const newCategory = originalCategory === '高铁' ? '普速、动车' : '高铁';

    console.log(`\n2. 测试 POST /api/squads/categories`);
    console.log(`测试车队: ${testSquad.name} (ID: ${testSquad.id})`);
    console.log(`原分类: ${originalCategory}`);
    console.log(`新分类: ${newCategory}`);

    const updatePayload = {
      updates: [
        {
          squadId: testSquad.id,
          category: newCategory
        }
      ]
    };

    const postResponse = await fetch('http://localhost:3000/api/squads/categories', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(updatePayload),
    });

    const postData = await postResponse.json();

    if (postData.success) {
      console.log('✓ 更新分类成功');
      console.log('更新结果:', postData.data);

      // 3. 验证更新结果
      console.log(`\n3. 验证更新结果`);
      const verifyResponse = await fetch('http://localhost:3000/api/squads/categories');
      const verifyData = await verifyResponse.json();

      if (verifyData.success) {
        const updatedSquads = Object.values(verifyData.data.details).flat();
        const updatedSquad = updatedSquads.find(s => s.id === testSquad.id);
        
        if (updatedSquad && updatedSquad.category === newCategory) {
          console.log('✓ 分类更新验证成功');
          console.log(`当前分类: ${updatedSquad.category}`);
        } else {
          console.log('✗ 分类更新验证失败');
          console.log('期望分类:', newCategory);
          console.log('实际分类:', updatedSquad ? updatedSquad.category : '未找到');
        }
      }

      // 4. 恢复原分类
      console.log(`\n4. 恢复原分类`);
      const restorePayload = {
        updates: [
          {
            squadId: testSquad.id,
            category: originalCategory
          }
        ]
      };

      const restoreResponse = await fetch('http://localhost:3000/api/squads/categories', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(restorePayload),
      });

      const restoreData = await restoreResponse.json();
      if (restoreData.success) {
        console.log('✓ 原分类恢复成功');
      } else {
        console.log('✗ 原分类恢复失败:', restoreData.error);
      }

    } else {
      console.log('✗ 更新分类失败:', postData.error);
    }

    console.log('\n=== API测试完成 ===');

  } catch (error) {
    console.error('测试过程中出现错误:', error.message);
    
    if (error.code === 'ECONNREFUSED') {
      console.log('\n请确保开发服务器正在运行 (npm run dev)');
    }
  }
}

// 运行测试
testCategoryAPI();