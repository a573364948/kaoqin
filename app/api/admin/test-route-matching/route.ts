import { NextRequest, NextResponse } from 'next/server';
import { findBestRouteMatch, batchMatchRoutes, getMatchingStats } from '@/lib/route-matching';

export async function GET(request: NextRequest) {
  try {
    console.log('开始测试交路匹配算法...');
    
    // 测试用例
    const testCases = [
      {
        name: '完全匹配测试',
        dutyRoute: 'C131/C125/C136',
        candidateRoutes: ['C131/C125/C136', 'C131/C246/C254/C252'],
        expectedType: 'exact'
      },
      {
        name: '子交路测试',
        dutyRoute: 'C131/C246',
        candidateRoutes: ['C131/C246/C254/C252', 'C125/C136/C254'],
        expectedType: 'subset'
      },
      {
        name: '超集交路测试',
        dutyRoute: 'C131/C125/C136/131',
        candidateRoutes: ['C131/C125/C136', 'C246/C254/C252'],
        expectedType: 'superset'
      },
      {
        name: '交集交路测试',
        dutyRoute: 'C125/C136/C254',
        candidateRoutes: ['C131/C125/C136', 'C246/C254/C252'],
        expectedType: 'intersection'
      },
      {
        name: '无匹配测试',
        dutyRoute: 'C999/C888',
        candidateRoutes: ['C131/C125/C136', 'C246/C254/C252'],
        expectedType: 'none'
      }
    ];
    
    const results = [];
    
    // 执行单个测试用例
    for (const testCase of testCases) {
      console.log(`\n测试: ${testCase.name}`);
      console.log(`值乘交路: ${testCase.dutyRoute}`);
      console.log(`候选交路: ${testCase.candidateRoutes.join(', ')}`);
      
      const match = findBestRouteMatch(testCase.dutyRoute, testCase.candidateRoutes);
      
      const result = {
        testName: testCase.name,
        dutyRoute: testCase.dutyRoute,
        candidateRoutes: testCase.candidateRoutes,
        expectedType: testCase.expectedType,
        actualResult: match,
        passed: match.relationType === testCase.expectedType,
        details: {
          relationType: match.relationType,
          matchedRoute: match.matchedRoute,
          confidence: Math.round(match.confidence * 100) / 100,
          dutyTrains: match.details.dutyTrains,
          matchedTrains: match.details.matchedTrains,
          commonTrains: match.details.commonTrains,
          extraTrains: match.details.extraTrains,
          missingTrains: match.details.missingTrains
        }
      };
      
      results.push(result);
      
      console.log(`结果: ${match.relationType} (置信度: ${result.details.confidence})`);
      console.log(`测试${result.passed ? '通过' : '失败'}`);
    }
    
    // 批量匹配测试
    console.log('\n\n批量匹配测试...');
    const dutyRoutes = [
      'C131/C125/C136',      // 完全匹配
      'C131/C246',           // 子交路
      'C131/C125/C136/131',  // 超集
      'C125/C136/C254',      // 交集
      'C999/C888'            // 无匹配
    ];
    
    const candidateRoutes = [
      'C131/C125/C136',
      'C131/C246/C254/C252',
      'C246/C254/C252',
      'C125/C136/C254/C999'
    ];
    
    const batchMatches = batchMatchRoutes(dutyRoutes, candidateRoutes);
    const stats = getMatchingStats(batchMatches);
    
    // 转换批量匹配结果为可序列化的格式
    const batchResults = Array.from(batchMatches.entries()).map(([dutyRoute, match]) => ({
      dutyRoute,
      relationType: match.relationType,
      matchedRoute: match.matchedRoute,
      confidence: Math.round(match.confidence * 100) / 100,
      details: match.details
    }));
    
    console.log('批量匹配统计:', stats);
    
    // 计算测试通过率
    const passedTests = results.filter(r => r.passed).length;
    const passRate = Math.round((passedTests / results.length) * 100);
    
    return NextResponse.json({
      success: true,
      message: '交路匹配算法测试完成',
      testSummary: {
        totalTests: results.length,
        passedTests,
        failedTests: results.length - passedTests,
        passRate: `${passRate}%`
      },
      individualTests: results,
      batchTest: {
        dutyRoutes,
        candidateRoutes,
        results: batchResults,
        statistics: stats
      },
      algorithmFeatures: [
        '支持5种关系类型识别',
        '连续子集匹配算法',
        '置信度计算',
        '批量匹配处理',
        '详细匹配信息'
      ]
    });
    
  } catch (error) {
    console.error('❌ 测试交路匹配算法失败:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '未知错误'
    }, { status: 500 });
  }
}
