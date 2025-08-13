import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

// Helper function to ensure SQLite-compatible values
function toSQLiteValue(value: any): string | number | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'bigint') {
    return value;
  }
  if (typeof value === 'boolean') {
    return value ? 1 : 0;
  }
  return String(value);
}

// 根据最新考勤记录更新员工的车队、班组信息
function updateEmployeeInfoFromLatestAttendance(db: any) {
  try {
    // 获取所有员工的最新考勤记录中的车队、班组信息
    const query = `
      SELECT DISTINCT e.employee_id
      FROM employees e
      WHERE EXISTS (
        SELECT 1 FROM attendance_records ar WHERE ar.employee_id = e.id
      )
    `;

    const employeesWithAttendance = db.prepare(query).all();

    if (employeesWithAttendance.length === 0) {
      return;
    }

    console.log(`Checking ${employeesWithAttendance.length} employees for squad/team updates`);

    const updateStmt = db.prepare(
      'UPDATE employees SET squad_id = ?, team_id = ?, updated_at = CURRENT_TIMESTAMP WHERE employee_id = ?'
    );

    let updatedCount = 0;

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

      const latestRecord = db.prepare(latestAttendanceQuery).get(emp.employee_id);

      if (latestRecord && latestRecord.original_row_data) {
        try {
          const originalData = JSON.parse(latestRecord.original_row_data);
          const squadName = originalData.squad || originalData['车队'];
          const teamName = originalData.team || originalData['班组'];

          if (squadName && teamName) {
            // 查找对应的车队和班组ID
            const squad = db.prepare('SELECT id FROM squads WHERE name = ?').get(squadName);
            if (squad) {
              const team = db.prepare('SELECT id FROM teams WHERE name = ? AND squad_id = ?').get(teamName, squad.id);
              if (team) {
                // 检查是否需要更新
                const currentEmployee = db.prepare(
                  'SELECT squad_id, team_id FROM employees WHERE employee_id = ?'
                ).get(emp.employee_id);

                if (currentEmployee &&
                    (currentEmployee.squad_id !== squad.id || currentEmployee.team_id !== team.id)) {
                  updateStmt.run(squad.id, team.id, emp.employee_id);
                  updatedCount++;
                }
              }
            }
          }
        } catch (parseError) {
          console.warn(`Failed to parse original data for employee ${emp.employee_id}:`, parseError);
        }
      }
    }

    if (updatedCount > 0) {
      console.log(`Updated ${updatedCount} employees with latest squad/team info`);
    }
  } catch (error) {
    console.error('Failed to update employee info from latest attendance:', error);
    // 不抛出错误，避免影响导入流程
  }
}

interface RawAttendanceRecord {
    id: string;
    squad: string;
    team: string;
    employeeName: string;
    employeeId: string;
    attendanceDate: string;
    attendanceSubject: string;
    sequence: number;
    timeRange: string;
    attendanceType: string;
    attendanceCount: number;
    result: string;
    clockInTime?: string;
    originalRow: any;
    errors?: string[];
}

// 批量导入考勤数据
export async function POST(request: Request) {
  const db = getDb();

  try {
    const {
      records,
      fileName,
      // a a ssume a user id from context, e.g., session
      userId = 1,
    }: { records: RawAttendanceRecord[]; fileName: string; userId?: number } = await request.json();

    if (!records || records.length === 0) {
      return NextResponse.json({ error: 'No records to import' }, { status: 400 });
    }

    let successCount = 0;
    let errorCount = 0;
    let warningCount = 0; // Future use

    // Start transaction
    db.exec('BEGIN TRANSACTION');

    // Create an import batch record
    const batchResult = db.prepare(
      'INSERT INTO import_batches (file_name, user_id, status, total_records, success_records, error_records, warning_records) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(toSQLiteValue(fileName || 'unknown'), toSQLiteValue(userId), 'processing', toSQLiteValue(Number(records.length) || 0), 0, 0, 0);
    const batchId = Number(batchResult.lastInsertRowid);

    if (!batchId) {
        throw new Error("Failed to create import batch.");
    }

    // Prepare statements for performance
    const employeeQueryStmt = db.prepare('SELECT id FROM employees WHERE employee_id = ?');
    const recordInsertStmt = db.prepare(
        `INSERT INTO attendance_records
        (employee_id, import_batch_id, attendance_date, attendance_subject, sequence, time_range, attendance_type, attendance_count, result, clock_in_time, status, completeness, is_valid, original_row_data, error_details)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    // 准备额外的语句用于创建员工和查询车队/班组
    const squadQueryStmt = db.prepare('SELECT id FROM squads WHERE name = ?');
    const teamQueryStmt = db.prepare('SELECT id FROM teams WHERE name = ? AND squad_id = ?');
    const teamByCodeStmt = db.prepare('SELECT id, code FROM teams WHERE code = ?');
    const employeeInsertStmt = db.prepare(
      'INSERT INTO employees (employee_id, name, squad_id, team_id, position, status) VALUES (?, ?, ?, ?, ?, ?)'
    );

    // 准备错误记录插入语句
    const errorInsertStmt = db.prepare(
      `INSERT INTO import_errors
      (import_batch_id, row_number, employee_id, employee_name, squad, team, attendance_date, error_type, error_message, original_row_data)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    let rowNumber = 0;
    for (const record of records) {
      rowNumber++;

      // Skip records with validation errors
      if (record.errors && record.errors.length > 0) {
        errorCount++;
        try {
          const errorMessage = record.errors && Array.isArray(record.errors) ? record.errors.join('; ') : '';
          errorInsertStmt.run(
            toSQLiteValue(batchId), toSQLiteValue(rowNumber), toSQLiteValue(record.employeeId), toSQLiteValue(record.employeeName), toSQLiteValue(record.squad), toSQLiteValue(record.team),
            toSQLiteValue(record.attendanceDate), 'validation_error', toSQLiteValue(errorMessage), toSQLiteValue(JSON.stringify(record.originalRow || {}))
          );
        } catch (error) {
          console.error('Error inserting validation error record:', error);
          console.error('Parameters:', {
            batchId, rowNumber,
            employeeId: record.employeeId || '',
            employeeName: record.employeeName || '',
            squad: record.squad || '',
            team: record.team || '',
            attendanceDate: record.attendanceDate || '',
            errors: record.errors && Array.isArray(record.errors) ? record.errors.join('; ') : '',
            originalRow: JSON.stringify(record.originalRow || {})
          });
          throw error;
        }
        continue;
      }

      // Skip records with empty employeeId
      if (!record.employeeId || record.employeeId.trim() === '') {
        errorCount++;
        try {
          errorInsertStmt.run(
            toSQLiteValue(batchId), toSQLiteValue(rowNumber), '', toSQLiteValue(record.employeeName), toSQLiteValue(record.squad), toSQLiteValue(record.team),
            toSQLiteValue(record.attendanceDate), 'missing_employee_id', '工号不能为空', toSQLiteValue(JSON.stringify(record.originalRow || {}))
          );
        } catch (error) {
          console.error('Error inserting error record:', error);
          console.error('Parameters:', {
            batchId, rowNumber,
            employeeName: record.employeeName || '',
            squad: record.squad || '',
            team: record.team || '',
            attendanceDate: record.attendanceDate || '',
            originalRow: JSON.stringify(record.originalRow || {})
          });
          throw error;
        }
        continue;
      }

      // Backend validation
      let employee = employeeQueryStmt.get(record.employeeId);

      if (!employee) {
        // 如果员工不存在，尝试创建新员工
        try {
          // 查找或创建车队
          let squad = squadQueryStmt.get(record.squad || 'unknown');
          if (!squad) {
            // 创建新车队，使用时间戳确保code唯一性
            const squadCode = `${record.squad || 'unknown'}_${Date.now()}`;
            const squadResult = db.prepare(
              'INSERT INTO squads (name, code) VALUES (?, ?)'
            ).run(record.squad || 'unknown', squadCode);
            squad = { id: Number(squadResult.lastInsertRowid) };
          }

          // 查找或创建班组
          let team = teamQueryStmt.get(record.team || 'unknown', squad.id);
          if (!team) {
            // 创建新班组前，先检查是否有相同code的班组存在
            const teamCode = `${record.squad || 'unknown'}_${record.team || 'unknown'}`;
            const existingTeam = teamByCodeStmt.get(teamCode);

            if (existingTeam) {
              // 如果code已存在，使用时间戳确保唯一性
              const uniqueCode = `${teamCode}_${Date.now()}`;
              const teamResult = db.prepare(
                'INSERT INTO teams (squad_id, name, code) VALUES (?, ?, ?)'
              ).run(squad.id, record.team || 'unknown', uniqueCode);
              team = { id: Number(teamResult.lastInsertRowid) };
            } else {
              // 如果code不存在，正常创建
              const teamResult = db.prepare(
                'INSERT INTO teams (squad_id, name, code) VALUES (?, ?, ?)'
              ).run(squad.id, record.team || 'unknown', teamCode);
              team = { id: Number(teamResult.lastInsertRowid) };
            }
          }

          // 创建新员工
          employeeInsertStmt.run(
            record.employeeId || '',
            record.employeeName || '',
            squad.id,
            team.id,
            '司机', // 默认职位
            'active'
          );

          // 重新查询员工
          employee = employeeQueryStmt.get(record.employeeId);
        } catch (error) {
          errorCount++;
          // 如果创建员工失败，将错误记录到import_errors表中
          errorInsertStmt.run(
            toSQLiteValue(batchId), toSQLiteValue(rowNumber), toSQLiteValue(record.employeeId), toSQLiteValue(record.employeeName), toSQLiteValue(record.squad), toSQLiteValue(record.team),
            toSQLiteValue(record.attendanceDate), 'employee_creation_failed',
            '创建员工失败: ' + (error instanceof Error ? error.message : 'Unknown error'),
            toSQLiteValue(JSON.stringify(record.originalRow || {}))
          );
          continue; // Skip to the next record
        }
      }

      // Insert valid record
      recordInsertStmt.run(
        toSQLiteValue(employee.id), toSQLiteValue(batchId), toSQLiteValue(record.attendanceDate), toSQLiteValue(record.attendanceSubject), toSQLiteValue(record.sequence), toSQLiteValue(record.timeRange), toSQLiteValue(record.attendanceType),
        toSQLiteValue(record.attendanceCount), toSQLiteValue(record.result), toSQLiteValue(record.clockInTime), 'normal', 'complete', toSQLiteValue(true), toSQLiteValue(JSON.stringify(record.originalRow || {})), null
      );
      successCount++;
    }

    // Update employee squad and team information based on latest attendance records
    updateEmployeeInfoFromLatestAttendance(db);

    // Update the batch record with final counts
    const finalStatus = errorCount === 0 ? 'success' : (successCount > 0 ? 'partial' : 'failed');
    db.prepare(
        'UPDATE import_batches SET status = ?, success_records = ?, error_records = ?, warning_records = ?, finished_at = CURRENT_TIMESTAMP WHERE id = ?'
    ).run(finalStatus, successCount, errorCount, warningCount, batchId);

    // Commit transaction
    db.exec('COMMIT');

    return NextResponse.json({
      message: 'Import process finished.',
      batchId,
      totalRecords: records.length,
      successRecords: successCount,
      errorRecords: errorCount,
    }, { status: 201 });

  } catch (error) {
    // Rollback transaction on error
    db.exec('ROLLBACK');
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('Failed to import records:', error);
    return NextResponse.json({ error: 'Failed to import records', details: errorMessage }, { status: 500 });
  }
}

// 添加dynamic配置以支持动态路由
export const dynamic = 'force-dynamic';