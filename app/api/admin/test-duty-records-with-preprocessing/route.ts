import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  try {
    console.log('开始测试带预处理的值乘记录生成...');
    
    const baseUrl = 'http://localhost:3000';
    
    // 测试结果收集
    const testResults = [];
    
    // 1. 测试生成值乘记录API（带预处理）
    console.log('\n1. 测试生成值乘记录API（带预处理）...');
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
        test: '生成值乘记录（带预处理）',
        success: generateResult.success,
        data: generateResult.data,
        message: generateResult.message
      });
      
      console.log('生成结果:', generateResult.data);
      
      // 检查预处理效果
      if (generateResult.data?.preprocessing) {
        console.log('预处理效果:', generateResult.data.preprocessing);
      }
      
    } catch (error) {
      testResults.push({
        test: '生成值乘记录（带预处理）',
        success: false,
        error: error instanceof Error ? error.message : '请求失败'
      });
    }
    
    // 2. 获取一些处理后的记录样本
    console.log('\n2. 获取处理后的记录样本...');
    try {
      const recordsResponse = await fetch(`${baseUrl}/api/duty-records?page=1&limit=10&startDate=2025-07-01&endDate=2025-07-13`);
      const recordsResult = await recordsResponse.json();
      
      if (recordsResult.success && recordsResult.data?.records) {
        const sampleRecords = recordsResult.data.records.slice(0, 5);
        
        // 分析记录中的预处理信息
        const preprocessingInfo = sampleRecords.map((record: any) => {
          let calculationDetails = null;
          try {
            calculationDetails = typeof record.calculation_details === 'string' 
              ? JSON.parse(record.calculation_details) 
              : record.calculation_details;
          } catch (e) {
            // 忽略解析错误
          }
          
          return {
            employee_name: record.employee_name,
            route_subject: record.route_subject,
            matched_route: record.matched_route,
            relation_type: record.route_relation_type,
            total_work_hours: record.total_work_hours,
            original_route: calculationDetails?.originalRouteSubject,
            preprocessed: calculationDetails?.preprocessed,
            calculation_method: calculationDetails?.calculationMethod
          };
        });
        
        testResults.push({
          test: '获取处理后的记录样本',
          success: true,
          sampleCount: sampleRecords.length,
          preprocessingInfo
        });
        
        console.log('样本记录预处理信息:');
        preprocessingInfo.forEach((info, index) => {
          console.log(`${index + 1}. ${info.employee_name}: ${info.route_subject} (${info.relation_type})`);
          if (info.preprocessed) {
            console.log(`   原始: ${info.original_route} -> 处理后: ${info.route_subject}`);
          }
        });
        
      } else {
        testResults.push({
          test: '获取处理后的记录样本',
          success: false,
          error: '无法获取记录数据'
        });
      }
      
    } catch (error) {
      testResults.push({
        test: '获取处理后的记录样本',
        success: false,
        error: error instanceof Error ? error.message : '请求失败'
      });
    }
    
    // 3. 测试统计数据
    console.log('\n3. 测试统计数据...');
    try {
      const statsResponse = await fetch(`${baseUrl}/api/duty-records/stats?startDate=2025-07-01&endDate=2025-07-13`);
      const statsResult = await statsResponse.json();
      
      if (statsResult.success) {
        testResults.push({
          test: '获取统计数据',
          success: true,
          overview: statsResult.data?.overview,
          relationTypeStats: statsResult.data?.relationTypeStats?.slice(0, 3) // 只取前3个
        });
        
        console.log('统计概览:', statsResult.data?.overview);
        
      } else {
        testResults.push({
          test: '获取统计数据',
          success: false,
          error: '统计数据获取失败'
        });
      }
      
    } catch (error) {
      testResults.push({
        test: '获取统计数据',
        success: false,
        error: error instanceof Error ? error.message : '请求失败'
      });
    }
    
    // 4. 验证预处理效果
    console.log('\n4. 验证预处理效果...');
    try {
      const preprocessingTestResponse = await fetch(`${baseUrl}/api/admin/test-route-preprocessing`);
      const preprocessingTestResult = await preprocessingTestResponse.json();
      
      if (preprocessingTestResult.success) {
        const realDataAnalysis = preprocessingTestResult.testResults.realDataAnalysis;
        
        testResults.push({
          test: '验证预处理效果',
          success: true,
          modificationRate: realDataAnalysis.modificationRate,
          modifiedRoutes: realDataAnalysis.modifiedRoutes,
          totalRoutes: realDataAnalysis.totalRoutes,
          examples: realDataAnalysis.examples.slice(0, 3)
        });
        
        console.log(`预处理效果: ${realDataAnalysis.modificationRate}% 的交路被修改`);
        
      } else {
        testResults.push({
          test: '验证预处理效果',
          success: false,
          error: '预处理测试失败'
        });
      }
      
    } catch (error) {
      testResults.push({
        test: '验证预处理效果',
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
      message: '带预处理的值乘记录测试完成',
      testSummary: {
        totalTests,
        successfulTests,
        failedTests: totalTests - successfulTests,
        passRate: `${passRate}%`
      },
      testResults,
      conclusion: {
        preprocessingWorking: testResults.some(t => t.test === '验证预处理效果' && t.success),
        recordsGenerated: testResults.some(t => t.test === '生成值乘记录（带预处理）' && t.success),
        dataIntegrity: testResults.some(t => t.test === '获取统计数据' && t.success)
      }
    });
    
  } catch (error) {
    console.error('❌ 测试带预处理的值乘记录失败:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '未知错误'
    }, { status: 500 });
  }
}
