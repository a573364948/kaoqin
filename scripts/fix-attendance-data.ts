import { getDb } from '../lib/db';

// 定义正常打卡时间范围
const NORMAL_TIME_RANGES = {
  1: { // 出乘
    start: '04:00',
    end: '08:30'
  },
  2: { // 途中
    start: '08:00',
    end: '18:00'
  },
  3: { // 退乘
    start: '16:00',
    end: '23:59'
  }
};

// 判断打卡时间是否在正常范围内
function isNormalClockIn(clockInTime: string | null, sequence: number): boolean {
  if (!clockInTime) return false;
  
  const timeRange = NORMAL_TIME_RANGES[sequence as keyof typeof NORMAL_TIME_RANGES];
  if (!timeRange) return false;
  
  // 提取时间部分 (HH:MM)
  const timePart = clockInTime.split(' ')[1]?.substring(0, 5);
  if (!timePart) return false;
  
  return timePart >= timeRange.start && timePart <= timeRange.end;
}

async function fixAttendanceData() {
  const db = await getDb();
  
  try {
    console.log('开始修复考勤数据...');
    
    // 1. 获取所有考勤记录
    const records = await db.all(`
      SELECT id, clock_in_time, sequence, result, attendance_count
      FROM attendance_records
      WHERE result != '缺勤'
    `);
    
    console.log(`找到 ${records.length} 条需要检查的记录`);
    
    let updatedCount = 0;
    
    // 开始事务
    await db.exec('BEGIN TRANSACTION');
    
    for (const record of records) {
      let newResult = record.result;
      
      // 如果attendance_count为0，标记为缺勤
      if (record.attendance_count === 0) {
        newResult = '缺勤';
      }
      // 如果有打卡时间，检查是否在正常时间范围内
      else if (record.clock_in_time) {
        const isNormal = isNormalClockIn(record.clock_in_time, record.sequence);
        newResult = isNormal ? '正常' : '异常打卡';
      }
      // 如果没有打卡时间但attendance_count > 0，标记为异常
      else if (record.attendance_count > 0) {
        newResult = '异常打卡';
      }
      
      // 如果结果有变化，更新记录
      if (newResult !== record.result) {
        await db.run(
          'UPDATE attendance_records SET result = ? WHERE id = ?',
          [newResult, record.id]
        );
        updatedCount++;
        console.log(`更新记录 ${record.id}: ${record.result} -> ${newResult}`);
      }
    }
    
    // 2. 修复重复统计问题：确保每个员工每天只统计一次
    // 查找有多条记录的员工
    const duplicates = await db.all(`
      SELECT employee_id, attendance_date, COUNT(*) as count
      FROM attendance_records
      GROUP BY employee_id, attendance_date
      HAVING COUNT(*) > 1
    `);
    
    console.log(`\n找到 ${duplicates.length} 个员工有重复记录`);
    
    for (const dup of duplicates) {
      // 获取该员工当天的所有记录
      const empRecords = await db.all(`
        SELECT id, result, sequence
        FROM attendance_records
        WHERE employee_id = ? AND attendance_date = ?
        ORDER BY sequence
      `, [dup.employee_id, dup.attendance_date]);
      
      // 确定最终的考勤结果（优先级：缺勤 > 异常打卡 > 正常）
      let finalResult = '正常';
      if (empRecords.some(r => r.result === '缺勤')) {
        finalResult = '缺勤';
      } else if (empRecords.some(r => r.result === '异常打卡')) {
        finalResult = '异常打卡';
      }
      
      // 更新所有记录为相同的结果
      for (const record of empRecords) {
        if (record.result !== finalResult) {
          await db.run(
            'UPDATE attendance_records SET result = ? WHERE id = ?',
            [finalResult, record.id]
          );
          console.log(`统一员工 ${dup.employee_id} 在 ${dup.attendance_date} 的结果为: ${finalResult}`);
        }
      }
    }
    
    // 提交事务
    await db.exec('COMMIT');
    
    console.log(`\n修复完成！共更新 ${updatedCount} 条记录`);
    
    // 3. 验证修复结果
    console.log('\n验证修复结果...');
    const testDate = '2025-06-17';
    const squadStats = await db.all(`
      SELECT 
        s.name as squad_name,
        COUNT(DISTINCT ar.employee_id) as total,
        COUNT(DISTINCT CASE WHEN ar.result = '正常' THEN ar.employee_id END) as normal,
        COUNT(DISTINCT CASE WHEN ar.result = '异常打卡' THEN ar.employee_id END) as abnormal,
        COUNT(DISTINCT CASE WHEN ar.result = '缺勤' THEN ar.employee_id END) as absent
      FROM attendance_records ar
      JOIN employees e ON ar.employee_id = e.id
      JOIN squads s ON e.squad_id = s.id
      WHERE ar.attendance_date = ?
      GROUP BY s.id, s.name
      HAVING s.name = '京张城际车队'
    `, [testDate]);
    
    if (squadStats.length > 0) {
      const squad = squadStats[0];
      console.log(`\n京张城际车队 ${testDate} 修复后的数据：`);
      console.log(`总人数: ${squad.total}`);
      console.log(`正常: ${squad.normal}`);
      console.log(`异常: ${squad.abnormal}`);
      console.log(`缺勤: ${squad.absent}`);
      console.log(`验证: ${squad.normal + squad.abnormal + squad.absent} = ${squad.total} (${squad.normal + squad.abnormal + squad.absent === squad.total ? '✓' : '✗'})`);
    }
    
  } catch (error) {
    await db.exec('ROLLBACK');
    console.error('修复失败:', error);
  }
}

// 执行修复
fixAttendanceData().catch(console.error); 