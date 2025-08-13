import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  try {
    console.log('开始测试值乘记录API...');
    
    const baseUrl = 'http://localhost:3000';
    
    // 测试结果收集
    const testResults = [];
    
    // 1. 测试生成值乘记录API
    console.log('\n1. 测试生成值乘记录API...');
    try {
      const generateResponse = await fetch(`${baseUrl}/api/duty-records/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          startDate: '2025-07-01',
          endDate: '2025-07-13',
          forceRegenerate: true
        })
      });
      
      const generateResult = await generateResponse.json();
      
      testResults.push({
        test: '生成值乘记录',
        success: generateResult.success,
        data: generateResult.data,
        message: generateResult.message
      });
      
      console.log('生成结果:', generateResult.data);
      
    } catch (error) {
      testResults.push({
        test: '生成值乘记录',
        success: false,
        error: error instanceof Error ? error.message : '请求失败'
      });
    }
    
    // 2. 测试获取值乘记录列表API
    console.log('\n2. 测试获取值乘记录列表API...');
    try {
      const listResponse = await fetch(`${baseUrl}/api/duty-records?page=1&limit=10&startDate=2025-07-01&endDate=2025-07-13`);
      const listResult = await listResponse.json();
      
      testResults.push({
        test: '获取值乘记录列表',
        success: listResult.success,
        recordCount: listResult.data?.records?.length || 0,
        pagination: listResult.data?.pagination,
        sampleRecord: listResult.data?.records?.[0] || null
      });
      
      console.log(`获取到 ${listResult.data?.records?.length || 0} 条记录`);
      
    } catch (error) {
      testResults.push({
        test: '获取值乘记录列表',
        success: false,
        error: error instanceof Error ? error.message : '请求失败'
      });
    }
    
    // 3. 测试统计API
    console.log('\n3. 测试统计API...');
    try {
      const statsResponse = await fetch(`${baseUrl}/api/duty-records/stats?startDate=2025-07-01&endDate=2025-07-13`);
      const statsResult = await statsResponse.json();
      
      testResults.push({
        test: '获取统计数据',
        success: statsResult.success,
        overview: statsResult.data?.overview,
        relationTypeStats: statsResult.data?.relationTypeStats,
        squadStatsCount: statsResult.data?.squadStats?.length || 0,
        employeeRankingCount: statsResult.data?.employeeRanking?.length || 0
      });
      
      console.log('统计概览:', statsResult.data?.overview);
      
    } catch (error) {
      testResults.push({
        test: '获取统计数据',
        success: false,
        error: error instanceof Error ? error.message : '请求失败'
      });
    }
    
    // 4. 测试创建单条记录API
    console.log('\n4. 测试创建单条记录API...');
    try {
      const createResponse = await fetch(`${baseUrl}/api/duty-records`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          employee_id: 1,
          attendance_date: '2025-07-14',
          route_subject: 'TEST001/TEST002',
          matched_route: null,
          route_relation_type: 'none',
          base_work_hours: 0,
          extra_work_hours: 8.5,
          total_work_hours: 8.5,
          route_ratio: 0,
          calculation_details: {
            calculationMethod: '测试记录',
            dutyTrains: ['TEST001', 'TEST002'],
            baseTrains: [],
            extraTrains: ['TEST001', 'TEST002']
          }
        })
      });
      
      const createResult = await createResponse.json();
      
      testResults.push({
        test: '创建单条记录',
        success: createResult.success,
        createdRecord: createResult.data,
        message: createResult.message
      });
      
      console.log('创建结果:', createResult.success ? '成功' : '失败');
      
      // 如果创建成功，测试删除
      if (createResult.success && createResult.data?.id) {
        console.log('\n5. 测试删除记录API...');
        try {
          const deleteResponse = await fetch(`${baseUrl}/api/duty-records?ids=${createResult.data.id}`, {
            method: 'DELETE'
          });
          
          const deleteResult = await deleteResponse.json();
          
          testResults.push({
            test: '删除记录',
            success: deleteResult.success,
            deletedCount: deleteResult.data?.deletedCount || 0,
            message: deleteResult.message
          });
          
          console.log('删除结果:', deleteResult.success ? '成功' : '失败');
          
        } catch (error) {
          testResults.push({
            test: '删除记录',
            success: false,
            error: error instanceof Error ? error.message : '请求失败'
          });
        }
      }
      
    } catch (error) {
      testResults.push({
        test: '创建单条记录',
        success: false,
        error: error instanceof Error ? error.message : '请求失败'
      });
    }
    
    // 6. 测试筛选功能
    console.log('\n6. 测试筛选功能...');
    try {
      const filterTests = [
        { name: '按关系类型筛选', params: 'relationType=exact' },
        { name: '按额外工时筛选', params: 'hasExtraHours=true' },
        { name: '组合筛选', params: 'relationType=subset&hasExtraHours=false' }
      ];
      
      const filterResults = [];
      
      for (const filterTest of filterTests) {
        const filterResponse = await fetch(`${baseUrl}/api/duty-records?${filterTest.params}&startDate=2025-07-01&endDate=2025-07-13`);
        const filterResult = await filterResponse.json();
        
        filterResults.push({
          name: filterTest.name,
          success: filterResult.success,
          recordCount: filterResult.data?.records?.length || 0,
          params: filterTest.params
        });
      }
      
      testResults.push({
        test: '筛选功能测试',
        success: true,
        filterResults
      });
      
    } catch (error) {
      testResults.push({
        test: '筛选功能测试',
        success: false,
        error: error instanceof Error ? error.message : '请求失败'
      });
    }
    
    // 计算测试通过率
    const successfulTests = testResults.filter(t => t.success).length;
    const totalTests = testResults.length;
    const passRate = Math.round((successfulTests / totalTests) * 100);
    
    console.log(`\n测试完成: ${successfulTests}/${totalTests} 通过 (${passRate}%)`);
    
    return NextResponse.json({
      success: true,
      message: '值乘记录API测试完成',
      testSummary: {
        totalTests,
        successfulTests,
        failedTests: totalTests - successfulTests,
        passRate: `${passRate}%`
      },
      testResults,
      apiEndpoints: [
        'POST /api/duty-records/generate - 生成值乘记录',
        'GET /api/duty-records - 获取值乘记录列表',
        'POST /api/duty-records - 创建单条记录',
        'DELETE /api/duty-records - 删除记录',
        'GET /api/duty-records/stats - 获取统计数据'
      ]
    });
    
  } catch (error) {
    console.error('❌ 测试值乘记录API失败:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '未知错误'
    }, { status: 500 });
  }
}
