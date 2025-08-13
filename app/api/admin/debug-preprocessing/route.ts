import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { preprocessRouteSubject } from '@/lib/route-preprocessing';

export async function GET(request: NextRequest) {
  try {
    console.log('开始调试预处理逻辑...');
    
    const db = getDb();
    
    // 1. 获取原始考勤数据中的交路
    const attendanceQuery = `
      SELECT 
        attendance_subject as route_subject,
        COUNT(*) as count
      FROM attendance_records 
      WHERE attendance_subject IS NOT NULL 
        AND attendance_subject != ''
        AND attendance_date BETWEEN '2025-07-01' AND '2025-07-13'
      GROUP BY attendance_subject
      ORDER BY count DESC
      LIMIT 20
    `;
    
    const originalRoutes = db.prepare(attendanceQuery).all();
    
    console.log(`找到 ${originalRoutes.length} 个唯一的原始交路`);
    
    // 2. 对每个交路进行预处理测试
    const preprocessingResults = originalRoutes.map((route: any) => {
      const original = route.route_subject;
      const processed = preprocessRouteSubject(original);
      const changed = original !== processed;
      
      return {
        original,
        processed,
        changed,
        count: route.count,
        hasConsecutiveDuplicates: original.includes('/') && (() => {
          const trains = original.split('/');
          for (let i = 1; i < trains.length; i++) {
            if (trains[i] === trains[i - 1]) return true;
          }
          return false;
        })()
      };
    });
    
    // 3. 统计预处理效果
    const changedRoutes = preprocessingResults.filter(r => r.changed);
    const totalRecords = originalRoutes.reduce((sum, r) => sum + r.count, 0);
    const changedRecords = changedRoutes.reduce((sum, r) => sum + r.count, 0);
    
    console.log(`预处理效果: ${changedRoutes.length}/${originalRoutes.length} 个交路被修改`);
    console.log(`影响记录: ${changedRecords}/${totalRecords} 条记录`);
    
    // 4. 检查数据库中的值乘记录
    const dutyRecordsQuery = `
      SELECT 
        route_subject,
        COUNT(*) as count
      FROM duty_records
      GROUP BY route_subject
      ORDER BY count DESC
      LIMIT 10
    `;
    
    const dutyRecords = db.prepare(dutyRecordsQuery).all();
    
    // 5. 对比原始数据和数据库数据
    const comparison = dutyRecords.map((duty: any) => {
      const original = originalRoutes.find(orig => orig.route_subject === duty.route_subject);
      const processed = preprocessRouteSubject(duty.route_subject);
      
      return {
        route_in_db: duty.route_subject,
        count_in_db: duty.count,
        exists_in_original: !!original,
        original_count: original?.count || 0,
        should_be_processed: duty.route_subject !== processed,
        processed_version: processed
      };
    });
    
    // 6. 查找具体的连续重复案例
    const consecutiveDuplicateExamples = originalRoutes
      .filter(route => {
        const trains = route.route_subject.split('/');
        for (let i = 1; i < trains.length; i++) {
          if (trains[i] === trains[i - 1]) return true;
        }
        return false;
      })
      .slice(0, 5);
    
    console.log('连续重复案例:', consecutiveDuplicateExamples);
    
    return NextResponse.json({
      success: true,
      message: '预处理调试完成',
      analysis: {
        originalRoutes: originalRoutes.length,
        totalRecords,
        changedRoutes: changedRoutes.length,
        changedRecords,
        changeRate: `${((changedRecords / totalRecords) * 100).toFixed(1)}%`
      },
      originalRoutesData: originalRoutes.slice(0, 10),
      preprocessingResults: preprocessingResults.slice(0, 10),
      changedExamples: changedRoutes.slice(0, 5),
      dutyRecordsData: dutyRecords,
      comparison,
      consecutiveDuplicateExamples,
      debug: {
        foundConsecutiveDuplicates: consecutiveDuplicateExamples.length > 0,
        preprocessingWorking: changedRoutes.length > 0,
        dataConsistency: comparison.every(c => c.exists_in_original)
      }
    });
    
  } catch (error) {
    console.error('❌ 调试预处理逻辑失败:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '未知错误'
    }, { status: 500 });
  }
}
