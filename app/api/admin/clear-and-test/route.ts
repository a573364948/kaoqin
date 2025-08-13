import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const db = getDb();
    
    console.log('开始清空并测试生成...');
    
    // 1. 清空数据库
    const beforeCount = db.prepare('SELECT COUNT(*) as count FROM duty_records').get() as { count: number };
    console.log(`清空前记录数: ${beforeCount.count}`);
    
    db.prepare('DELETE FROM duty_records').run();
    
    const afterClearCount = db.prepare('SELECT COUNT(*) as count FROM duty_records').get() as { count: number };
    console.log(`清空后记录数: ${afterClearCount.count}`);
    
    // 2. 重新生成值乘记录
    console.log('开始重新生成值乘记录...');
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
    console.log('生成API返回结果:', generateResult);
    
    if (!generateResult.success) {
      throw new Error(generateResult.error || '生成失败');
    }
    
    // 3. 等待数据写入完成
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // 4. 检查最终结果
    const finalCount = db.prepare('SELECT COUNT(*) as count FROM duty_records').get() as { count: number };
    console.log(`生成后数据库记录数: ${finalCount.count}`);
    
    // 5. 获取一些样本记录
    const sampleRecords = db.prepare(`
      SELECT 
        dr.route_subject,
        COUNT(*) as count
      FROM duty_records dr
      GROUP BY dr.route_subject
      ORDER BY count DESC
      LIMIT 10
    `).all();
    
    // 6. 检查预处理效果
    const hasConsecutiveDuplicates = sampleRecords.some((record: any) => {
      const trains = record.route_subject.split('/');
      for (let i = 1; i < trains.length; i++) {
        if (trains[i] === trains[i - 1]) return true;
      }
      return false;
    });
    
    return NextResponse.json({
      success: true,
      message: '清空并测试生成完成',
      results: {
        beforeCount: beforeCount.count,
        afterClearCount: afterClearCount.count,
        generateResult: generateResult.data,
        finalCount: finalCount.count,
        dataConsistency: finalCount.count === (generateResult.data?.createdCount || 0)
      },
      sampleRecords,
      validation: {
        hasConsecutiveDuplicates,
        preprocessingWorking: !hasConsecutiveDuplicates,
        dataIntegrity: finalCount.count > 0
      },
      conclusion: {
        success: finalCount.count > 0 && !hasConsecutiveDuplicates,
        message: finalCount.count === 0 
          ? '❌ 数据库中没有记录，生成失败' 
          : hasConsecutiveDuplicates 
            ? '❌ 数据库中仍有连续重复车次，预处理未生效'
            : '✅ 生成成功，预处理正常工作'
      }
    });
    
  } catch (error) {
    console.error('❌ 清空并测试生成失败:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '未知错误'
    }, { status: 500 });
  }
}
