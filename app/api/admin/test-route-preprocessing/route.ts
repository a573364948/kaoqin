import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { 
  preprocessRouteSubject, 
  analyzePreprocessingEffect, 
  validateProcessedRoute,
  createRoutePreprocessingMap 
} from '@/lib/route-preprocessing';

export async function GET(request: NextRequest) {
  try {
    console.log('开始测试值乘交路预处理功能...');
    
    const db = getDb();
    
    // 1. 获取一些真实的值乘交路数据进行测试
    const sampleQuery = `
      SELECT DISTINCT attendance_subject as route_subject
      FROM attendance_records 
      WHERE attendance_subject IS NOT NULL 
        AND attendance_subject != ''
      LIMIT 50
    `;
    
    const sampleRoutes = db.prepare(sampleQuery).all().map((row: any) => row.route_subject);
    
    console.log(`获取到 ${sampleRoutes.length} 个样本交路进行测试`);
    
    // 2. 测试预处理功能
    const testResults = [];
    
    // 单个测试用例
    const testCases = [
      'K411/K411/K412/K412',
      'G127/G160',
      'D6701/D6701/D6702/D6702/D6703/D6703',
      'T5685/T5686',
      'K7787/K7788/K7788/K7782/K7783',
      'G3663/G3663/G3668/G3668/G3671',
      '',
      'K411',
      'K411/K411',
      'G127/G160/G160/G171/G171/G186'
    ];
    
    console.log('\n=== 测试用例处理结果 ===');
    for (const testCase of testCases) {
      const processed = preprocessRouteSubject(testCase);
      const validation = validateProcessedRoute(processed);
      
      testResults.push({
        original: testCase,
        processed,
        changed: testCase !== processed,
        validation
      });
      
      console.log(`原始: "${testCase}" -> 处理后: "${processed}" ${testCase !== processed ? '(已修改)' : '(未变)'}`);
      if (!validation.isValid) {
        console.log(`  验证问题: ${validation.issues.join(', ')}`);
      }
    }
    
    // 3. 分析真实数据的预处理效果
    const realDataAnalysis = analyzePreprocessingEffect(sampleRoutes);
    console.log('\n=== 真实数据分析 ===');
    console.log(`总交路数: ${realDataAnalysis.totalRoutes}`);
    console.log(`修改交路数: ${realDataAnalysis.modifiedRoutes}`);
    console.log(`修改率: ${realDataAnalysis.modificationRate.toFixed(1)}%`);
    
    if (realDataAnalysis.examples.length > 0) {
      console.log('\n真实数据修改示例:');
      realDataAnalysis.examples.forEach((example, index) => {
        console.log(`${index + 1}. "${example.original}" -> "${example.processed}"`);
      });
    }
    
    // 4. 创建映射表
    const preprocessingMap = createRoutePreprocessingMap([...testCases, ...sampleRoutes]);
    
    // 5. 统计各种模式
    const patterns = {
      consecutiveDuplicates: 0,
      noDuplicates: 0,
      mixedDuplicates: 0,
      empty: 0,
      singleTrain: 0
    };
    
    for (const [original, processed] of preprocessingMap) {
      if (!original || original.trim() === '') {
        patterns.empty++;
      } else if (!original.includes('/')) {
        patterns.singleTrain++;
      } else if (original !== processed) {
        // 检查是否有连续重复
        const trains = original.split('/');
        let hasConsecutiveDup = false;
        for (let i = 1; i < trains.length; i++) {
          if (trains[i] === trains[i - 1]) {
            hasConsecutiveDup = true;
            break;
          }
        }
        if (hasConsecutiveDup) {
          patterns.consecutiveDuplicates++;
        } else {
          patterns.mixedDuplicates++;
        }
      } else {
        patterns.noDuplicates++;
      }
    }
    
    // 6. 性能测试
    const performanceTest = () => {
      const start = Date.now();
      const largeDataset = Array(1000).fill(0).map((_, i) => 
        `K${i}/K${i}/K${i+1}/K${i+1}/K${i+2}/K${i+2}`
      );
      
      largeDataset.forEach(route => preprocessRouteSubject(route));
      
      return Date.now() - start;
    };
    
    const processingTime = performanceTest();
    
    return NextResponse.json({
      success: true,
      message: '值乘交路预处理测试完成',
      testResults: {
        testCases: testResults,
        realDataAnalysis,
        patterns,
        performance: {
          processingTime: `${processingTime}ms`,
          throughput: `${Math.round(1000 / processingTime * 1000)} routes/second`
        },
        summary: {
          totalTested: testCases.length + sampleRoutes.length,
          modificationRate: realDataAnalysis.modificationRate,
          validationPassed: testResults.filter(r => r.validation.isValid).length,
          validationFailed: testResults.filter(r => !r.validation.isValid).length
        }
      },
      examples: {
        beforeAfter: realDataAnalysis.examples.slice(0, 10),
        testCaseResults: testResults.filter(r => r.changed).slice(0, 5)
      }
    });
    
  } catch (error) {
    console.error('❌ 测试值乘交路预处理失败:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '未知错误'
    }, { status: 500 });
  }
}
