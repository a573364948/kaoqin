import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

// 手动触发员工信息更新（用于测试）
export async function POST() {
  try {
    const db = await getDb();
    
    // 获取所有员工的最新考勤记录中的车队、班组信息
    const query = `
      SELECT DISTINCT e.employee_id
      FROM employees e
      WHERE EXISTS (
        SELECT 1 FROM attendance_records ar WHERE ar.employee_id = e.id
      )
    `;
    
    const employeesWithAttendance = await db.all(query);
    
    if (employeesWithAttendance.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'No employees with attendance records found',
        updatedCount: 0
      });
    }
    
    console.log(`Checking ${employeesWithAttendance.length} employees for squad/team updates`);
    
    const updateStmt = await db.prepare(
      'UPDATE employees SET squad_id = ?, team_id = ?, updated_at = CURRENT_TIMESTAMP WHERE employee_id = ?'
    );
    
    let updatedCount = 0;
    const updateDetails = [];
    
    for (const emp of employeesWithAttendance) {
      // 获取该员工最新的考勤记录，从中提取车队、班组信息
      const latestAttendanceQuery = `
        SELECT 
          ar.original_row_data,
          ar.attendance_date,
          ar.id
        FROM attendance_records ar
        WHERE ar.employee_id = (SELECT id FROM employees WHERE employee_id = ?)
        ORDER BY ar.attendance_date DESC, ar.id DESC
        LIMIT 1
      `;
      
      const latestRecord = await db.get(latestAttendanceQuery, emp.employee_id);
      
      if (latestRecord && latestRecord.original_row_data) {
        try {
          const originalData = JSON.parse(latestRecord.original_row_data);
          const squadName = originalData.squad || originalData['车队'];
          const teamName = originalData.team || originalData['班组'];
          
          if (squadName && teamName) {
            // 查找对应的车队和班组ID
            const squad = await db.get('SELECT id FROM squads WHERE name = ?', squadName);
            if (squad) {
              const team = await db.get('SELECT id FROM teams WHERE name = ? AND squad_id = ?', teamName, squad.id);
              if (team) {
                // 检查是否需要更新
                const currentEmployee = await db.get(
                  'SELECT squad_id, team_id, name FROM employees WHERE employee_id = ?', 
                  emp.employee_id
                );
                
                if (currentEmployee && 
                    (currentEmployee.squad_id !== squad.id || currentEmployee.team_id !== team.id)) {
                  await updateStmt.run(squad.id, team.id, emp.employee_id);
                  updatedCount++;
                  
                  updateDetails.push({
                    employeeId: emp.employee_id,
                    employeeName: currentEmployee.name,
                    oldSquadId: currentEmployee.squad_id,
                    oldTeamId: currentEmployee.team_id,
                    newSquadId: squad.id,
                    newTeamId: team.id,
                    squadName,
                    teamName
                  });
                }
              }
            }
          }
        } catch (parseError) {
          console.warn(`Failed to parse original data for employee ${emp.employee_id}:`, parseError);
        }
      }
    }
    
    await updateStmt.finalize();
    
    return NextResponse.json({
      success: true,
      message: `Updated ${updatedCount} employees with latest squad/team info`,
      updatedCount,
      totalChecked: employeesWithAttendance.length,
      updateDetails
    });
    
  } catch (error) {
    console.error('Failed to update employee info from latest attendance:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ 
      success: false, 
      error: 'Failed to update employee info', 
      details: errorMessage 
    }, { status: 500 });
  }
}
