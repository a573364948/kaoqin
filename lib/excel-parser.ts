import * as XLSX from 'xlsx';

export interface AttendanceRecord {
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

export interface ParseResult {
  success: boolean;
  data: AttendanceRecord[];
  errors: string[];
  warnings: string[];
  totalRows: number;
  validRows: number;
}

const EXPECTED_HEADERS = [
  '车队', '班组', '考勤人员', '工号', '考勤日期',
  '考勤主体', '考勤序号', '考勤时间范围', '考勤类型',
  '考勤次数', '考勤结果', '打卡时间'
];

function excelSerialDateToJSDate(serial: number) {
  if (typeof serial !== 'number' || isNaN(serial)) {
    return null;
  }
  // Excel's epoch starts on 1900-01-01, but it incorrectly assumes 1900 was a leap year.
  // We need to adjust for this. The 'day 0' is a fake 1900-01-00.
  // JS's epoch is 1970-01-01.
  // The difference in days between 1970-01-01 and 1900-01-01 is 25569.
  // Excel thinks day 60 is Feb 29, 1900.
  if (serial > 59) {
    serial--;
  }
  const date = new Date(Date.UTC(0, 0, serial - 1));
  return date;
}

function formatExcelDate(serialOrDateString: any, format: string = 'YYYY-MM-DD'): string | null {
  if (!serialOrDateString) return null;
  
  let date: Date | null = null;
  
  if (typeof serialOrDateString === 'number') {
    date = excelSerialDateToJSDate(serialOrDateString);
  } else if (typeof serialOrDateString === 'string') {
    // Try to parse various string formats
    const parsed = Date.parse(serialOrDateString);
    if (!isNaN(parsed)) {
      date = new Date(parsed);
    }
  } else if (serialOrDateString instanceof Date) {
    date = serialOrDateString
  }

  if (!date || isNaN(date.getTime())) return null;

  // Adjust for timezone offset to prevent off-by-one day errors
  const tzOffset = date.getTimezoneOffset() * 60000;
  const localDate = new Date(date.getTime() - tzOffset);

  const year = localDate.getUTCFullYear();
  const month = (localDate.getUTCMonth() + 1).toString().padStart(2, '0');
  const day = localDate.getUTCDate().toString().padStart(2, '0');
  const hours = localDate.getUTCHours().toString().padStart(2, '0');
  const minutes = localDate.getUTCMinutes().toString().padStart(2, '0');
  const seconds = localDate.getUTCSeconds().toString().padStart(2, '0');

  return format
    .replace('YYYY', String(year))
    .replace('MM', month)
    .replace('DD', day)
    .replace('HH', hours)
    .replace('mm', minutes)
    .replace('ss', seconds);
}


export const parseExcelFile = (file: File): Promise<ParseResult> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e: ProgressEvent<FileReader>) => {
      try {
        const data = e.target?.result;
        const workbook = XLSX.read(data, { type: 'array', cellDates: true });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        
        const json: any[] = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: null });

        if (json.length < 2) {
          resolve({
            success: false,
            data: [],
            errors: ['Excel文件为空或者没有表头行.'],
            warnings: [],
            totalRows: 0,
            validRows: 0,
          });
          return;
        }

        const headerRow = json[0] as string[];
        const headers = headerRow.map(h => h.trim());

        const missingHeaders = EXPECTED_HEADERS.filter(h => !headers.includes(h));
        if (missingHeaders.length > 0) {
            resolve({
                success: false,
                data: [],
                errors: [`文件头不匹配，缺失以下列: ${missingHeaders.join(', ')}`],
                warnings: [],
                totalRows: json.length -1,
                validRows: 0,
            });
            return;
        }

        const dataRows = json.slice(1);
        const records: AttendanceRecord[] = [];
        const errors: string[] = [];
        const warnings: string[] = [];
        let validRows = 0;

        dataRows.forEach((rowArray, index) => {
            const row: any = {};
            headers.forEach((header, i) => {
                row[header] = rowArray[i];
            });

            const rowNum = index + 2; // Excel row number
            const recordErrors: string[] = [];

            if (Object.values(row).every(v => v === null || v === '')) {
                warnings.push(`第 ${rowNum} 行为空，已跳过.`);
                return;
            }

            const attendanceDate = formatExcelDate(row['考勤日期'], 'YYYY-MM-DD');
            if (!attendanceDate) {
                recordErrors.push(`考勤日期格式无效`);
            }
            
            const clockInTimeValue = row['打卡时间'] ? formatExcelDate(row['打卡时间'], 'YYYY-MM-DD HH:mm:ss') : undefined;
            const clockInTime = clockInTimeValue === null ? undefined : clockInTimeValue;

            const sequence = parseInt(String(row['考勤序号']), 10);
            if (isNaN(sequence)) {
                recordErrors.push(`考勤序号必须是数字`);
            }

            const attendanceCount = parseInt(String(row['考勤次数']), 10);
            if (isNaN(attendanceCount)) {
                recordErrors.push(`考勤次数必须是数字`);
            }

            const record: AttendanceRecord = {
              id: `${row['工号']}_${attendanceDate}_${sequence}`,
              squad: row['车队'] || '',
              team: row['班组'] || '',
              employeeName: row['考勤人员'] || '',
              employeeId: String(row['工号'] || ''),
              attendanceDate: attendanceDate!,
              attendanceSubject: row['考勤主体'] || '',
              sequence: sequence,
              timeRange: row['考勤时间范围'] || '',
              attendanceType: row['考勤类型'] || '',
              attendanceCount: attendanceCount,
              result: row['考勤结果'] || '',
              clockInTime: clockInTime,
              originalRow: row,
            };
            
            if (!record.squad) recordErrors.push('车队不能为空');
            if (!record.team) recordErrors.push('班组不能为空');
            if (!record.employeeName) recordErrors.push('考勤人员不能为空');
            if (!record.employeeId) recordErrors.push('工号不能为空');
            
            if (recordErrors.length > 0) {
                record.errors = recordErrors;
                errors.push(`第 ${rowNum} 行数据校验失败: ${recordErrors.join('; ')}`);
            } else {
                validRows++;
            }
            records.push(record);
        });

        resolve({
          success: errors.length === 0,
          data: records,
          errors,
          warnings,
          totalRows: dataRows.length,
          validRows,
        });

      } catch (error) {
        console.error("Error parsing Excel file:", error);
        resolve({
          success: false,
          data: [],
          errors: ['解析Excel文件时发生未知错误: ' + (error instanceof Error ? error.message : String(error))],
          warnings: [],
          totalRows: 0,
          validRows: 0,
        });
      }
    };

    reader.onerror = (error) => {
      console.error("FileReader error:", error);
      reject({
        success: false,
        data: [],
        errors: ['读取文件失败.'],
        warnings: [],
        totalRows: 0,
        validRows: 0,
      });
    };

    reader.readAsArrayBuffer(file);
  });
}; 