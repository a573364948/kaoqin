import { NextRequest, NextResponse } from 'next/server';
import { findBestRouteMatch } from '@/lib/route-matching';
import { 
  calculateRouteWorkHours, 
  calculateDutyWorkHours,
  TrainInfo,
  RouteWorkHours 
} from '@/lib/work-hours-calculation';

export async function GET(request: NextRequest) {
  try {
    console.log('开始测试工时分劈算法...');
    
    // 模拟车次数据
    const mockTrains: TrainInfo[] = [
      { trainNumber: 'C131', departureTime: '08:00', arrivalTime: '10:30', durationMinutes: 150 },
      { trainNumber: 'C125', departureTime: '11:00', arrivalTime: '13:45', durationMinutes: 165 },
      { trainNumber: 'C136', departureTime: '14:15', arrivalTime: '16:20', durationMinutes: 125 },
      { trainNumber: 'C246', departureTime: '09:15', arrivalTime: '11:30', durationMinutes: 135 },
      { trainNumber: 'C254', departureTime: '12:00', arrivalTime: '14:45', durationMinutes: 165 },
      { trainNumber: 'C252', departureTime: '15:15', arrivalTime: '17:30', durationMinutes: 135 },
      { trainNumber: '131', departureTime: '17:00', arrivalTime: '19:15', durationMinutes: 135 }
    ];
    
    // 创建车次查找映射
    const trainMap = new Map(mockTrains.map(t => [t.trainNumber, t]));
    
    // 计算基础交路工时
    const baseRoutes = [
      {
        routeKey: 'C131/C125/C136',
        trains: ['C131', 'C125', 'C136'].map(num => trainMap.get(num)!),
        runningDays: 1
      },
      {
        routeKey: 'C131/C246/C254/C252',
        trains: ['C131', 'C246', 'C254', 'C252'].map(num => trainMap.get(num)!),
        runningDays: 2
      }
    ];
    
    const baseRouteWorkHours = new Map<string, RouteWorkHours>();
    
    console.log('计算基础交路工时...');
    for (const route of baseRoutes) {
      const workHours = calculateRouteWorkHours(route.routeKey, route.trains, route.runningDays);
      baseRouteWorkHours.set(route.routeKey, workHours);
      console.log(`${route.routeKey}: ${workHours.totalWorkHours}小时`);
    }
    
    // 测试用例
    const testCases = [
      {
        name: '完全匹配工时计算',
        dutyRoute: 'C131/C125/C136',
        candidateRoutes: ['C131/C125/C136', 'C131/C246/C254/C252'],
        expectedType: 'exact'
      },
      {
        name: '子交路工时分劈',
        dutyRoute: 'C131/C246',
        candidateRoutes: ['C131/C246/C254/C252', 'C131/C125/C136'],
        expectedType: 'subset'
      },
      {
        name: '超集交路工时计算',
        dutyRoute: 'C131/C125/C136/131',
        candidateRoutes: ['C131/C125/C136', 'C131/C246/C254/C252'],
        expectedType: 'superset'
      },
      {
        name: '交集交路工时计算',
        dutyRoute: 'C125/C136/C254',
        candidateRoutes: ['C131/C125/C136', 'C131/C246/C254/C252'],
        expectedType: 'intersection'
      },
      {
        name: '无匹配工时计算',
        dutyRoute: 'C999/C888',
        candidateRoutes: ['C131/C125/C136', 'C131/C246/C254/C252'],
        expectedType: 'none'
      }
    ];
    
    const results = [];
    
    console.log('\n开始测试各种工时计算场景...');
    
    for (const testCase of testCases) {
      console.log(`\n测试: ${testCase.name}`);
      console.log(`值乘交路: ${testCase.dutyRoute}`);
      
      // 1. 先进行交路匹配
      const matchResult = findBestRouteMatch(testCase.dutyRoute, testCase.candidateRoutes);
      console.log(`匹配结果: ${matchResult.relationType}`);
      
      // 2. 获取基础交路工时
      const baseWorkHours = matchResult.matchedRoute 
        ? baseRouteWorkHours.get(matchResult.matchedRoute)
        : null;
      
      // 3. 计算值乘工时
      const dutyWorkHours = calculateDutyWorkHours(
        testCase.dutyRoute,
        matchResult,
        baseWorkHours,
        mockTrains
      );
      
      console.log(`计算工时: ${dutyWorkHours.totalWorkHours}小时`);
      console.log(`计算方法: ${dutyWorkHours.calculationDetails.calculationMethod}`);
      
      const result = {
        testName: testCase.name,
        dutyRoute: testCase.dutyRoute,
        matchResult: {
          relationType: matchResult.relationType,
          matchedRoute: matchResult.matchedRoute,
          confidence: Math.round(matchResult.confidence * 100) / 100
        },
        baseWorkHours: baseWorkHours ? {
          routeKey: baseWorkHours.routeKey,
          totalWorkHours: baseWorkHours.totalWorkHours,
          totalRunningTime: baseWorkHours.totalRunningTime,
          trainCount: baseWorkHours.trainCount,
          calculationDetails: baseWorkHours.calculationDetails
        } : null,
        dutyWorkHours: {
          baseWorkHours: dutyWorkHours.baseWorkHours,
          extraWorkHours: dutyWorkHours.extraWorkHours,
          totalWorkHours: dutyWorkHours.totalWorkHours,
          routeRatio: Math.round(dutyWorkHours.routeRatio * 10000) / 10000,
          calculationMethod: dutyWorkHours.calculationDetails.calculationMethod,
          breakdown: dutyWorkHours.calculationDetails.breakdown,
          runningTimeDetails: {
            baseRunningTime: dutyWorkHours.calculationDetails.baseRunningTime,
            extraRunningTime: dutyWorkHours.calculationDetails.extraRunningTime,
            totalRunningTime: dutyWorkHours.calculationDetails.totalRunningTime
          }
        },
        passed: matchResult.relationType === testCase.expectedType
      };
      
      results.push(result);
    }
    
    // 计算测试统计
    const passedTests = results.filter(r => r.passed).length;
    const passRate = Math.round((passedTests / results.length) * 100);
    
    // 工时计算统计
    const workHoursStats = {
      totalTests: results.length,
      averageWorkHours: Math.round(
        (results.reduce((sum, r) => sum + r.dutyWorkHours.totalWorkHours, 0) / results.length) * 10
      ) / 10,
      relationTypeBreakdown: {
        exact: results.filter(r => r.matchResult.relationType === 'exact').length,
        subset: results.filter(r => r.matchResult.relationType === 'subset').length,
        superset: results.filter(r => r.matchResult.relationType === 'superset').length,
        intersection: results.filter(r => r.matchResult.relationType === 'intersection').length,
        none: results.filter(r => r.matchResult.relationType === 'none').length
      }
    };
    
    return NextResponse.json({
      success: true,
      message: '工时分劈算法测试完成',
      testSummary: {
        totalTests: results.length,
        passedTests,
        failedTests: results.length - passedTests,
        passRate: `${passRate}%`
      },
      mockData: {
        trains: mockTrains.map(t => ({
          trainNumber: t.trainNumber,
          departureTime: t.departureTime,
          arrivalTime: t.arrivalTime,
          durationMinutes: t.durationMinutes
        })),
        baseRoutes: Array.from(baseRouteWorkHours.entries()).map(([key, value]) => ({
          routeKey: key,
          totalWorkHours: value.totalWorkHours,
          totalRunningTime: value.totalRunningTime,
          trainCount: value.trainCount,
          runningDays: value.runningDays,
          calculationDetails: value.calculationDetails
        }))
      },
      testResults: results,
      workHoursStatistics: workHoursStats,
      algorithmFeatures: [
        '支持5种关系类型的工时计算',
        '精确的运行时间计算',
        '折返时间处理（最大30分钟）',
        '出退乘时间计算（1天60分钟，2天+120分钟）',
        '工时按比例分劈',
        '额外车次工时累加',
        '详细的计算过程记录'
      ]
    });
    
  } catch (error) {
    console.error('❌ 测试工时分劈算法失败:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '未知错误'
    }, { status: 500 });
  }
}
