import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    console.log('开始清空并重新生成值乘记录...');
    
    const db = getDb();
    
    // 1. 清空duty_records表
    console.log('清空duty_records表...');
    db.prepare('DELETE FROM duty_records').run();
    
    const countAfterClear = db.prepare('SELECT COUNT(*) as count FROM duty_records').get() as { count: number };
    console.log(`清空后记录数: ${countAfterClear.count}`);
    
    // 2. 重新生成值乘记录
    console.log('重新生成值乘记录...');
    const baseUrl = 'http://localhost:3000';
    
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
    
    if (!generateResult.success) {
      throw new Error(generateResult.error || '生成失败');
    }
    
    console.log('生成结果:', generateResult.data);
    
    // 3. 等待数据写入完成
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // 4. 验证结果
    const countAfterGenerate = db.prepare('SELECT COUNT(*) as count FROM duty_records').get() as { count: number };
    
    // 5. 检查预处理效果
    const sampleQuery = `
      SELECT 
        route_subject,
        COUNT(*) as count
      FROM duty_records
      WHERE route_subject LIKE '%/%'
      GROUP BY route_subject
      ORDER BY count DESC
      LIMIT 10
    `;
    
    const sampleRoutes = db.prepare(sampleQuery).all();
    
    // 6. 检查是否有连续重复的车次
    const hasConsecutiveDuplicates = sampleRoutes.some((route: any) => {
      const trains = route.route_subject.split('/');
      for (let i = 1; i < trains.length; i++) {
        if (trains[i] === trains[i - 1]) return true;
      }
      return false;
    });
    
    // 7. 获取一些具体的记录样本
    const recordSampleQuery = `
      SELECT 
        e.name as employee_name,
        dr.route_subject,
        dr.matched_route,
        dr.route_relation_type,
        dr.total_work_hours
      FROM duty_records dr
      JOIN employees e ON dr.employee_id = e.id
      WHERE dr.route_subject LIKE '%/%'
      ORDER BY dr.id
      LIMIT 5
    `;
    
    const recordSamples = db.prepare(recordSampleQuery).all();
    
    return NextResponse.json({
      success: true,
      message: '清空并重新生成值乘记录完成',
      results: {
        clearedRecords: 'success',
        generateResult: generateResult.data,
        finalRecordCount: countAfterGenerate.count,
        preprocessing: generateResult.data?.preprocessing || null
      },
      validation: {
        hasConsecutiveDuplicates,
        sampleRoutes: sampleRoutes.slice(0, 5),
        recordSamples,
        preprocessingWorking: !hasConsecutiveDuplicates
      },
      conclusion: {
        success: !hasConsecutiveDuplicates,
        message: hasConsecutiveDuplicates 
          ? '❌ 数据库中仍有连续重复车次，预处理未生效' 
          : '✅ 预处理成功，数据库中无连续重复车次'
      }
    });
    
  } catch (error) {
    console.error('❌ 清空并重新生成失败:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '未知错误'
    }, { status: 500 });
  }
}
