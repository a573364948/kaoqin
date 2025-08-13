import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, '..');

const apiRoutes = [
  'app/api/dashboard/route.ts',
  'app/api/timetable/stations/route.ts',
  'app/api/timetable/trains/route.ts',
  'app/api/employees/route.ts',
  'app/api/reports/monthly-summary/route.ts',
  'app/api/reports/weekly-summary/route.ts',
  'app/api/reports/daily-summary/route.ts',
  'app/api/import/history/route.ts',
  'app/api/import/errors/route.ts',
  'app/api/reports/enhanced-daily-summary/route.ts',
  'app/api/reports/weekly-summary/export/route.ts',
  'app/api/reports/daily-summary/export/route.ts',
  'app/api/teams/route.ts',
  'app/api/attendance-records/route.ts'
];

console.log('Fixing API routes for static export...');

for (const routePath of apiRoutes) {
  const fullPath = path.join(rootDir, routePath);
  
  if (fs.existsSync(fullPath)) {
    try {
      let content = fs.readFileSync(fullPath, 'utf8');
      
      // 检查是否已经有dynamic配置
      if (!content.includes('export const dynamic')) {
        // 检查是否使用了searchParams
        if (content.includes('searchParams')) {
          // 在import语句后添加dynamic配置
          const importEndIndex = content.lastIndexOf('import');
          const nextLineIndex = content.indexOf('\n', importEndIndex);
          
          if (nextLineIndex !== -1) {
            const beforeImports = content.substring(0, nextLineIndex + 1);
            const afterImports = content.substring(nextLineIndex + 1);
            
            const newContent = beforeImports + 
              '\n// 添加dynamic配置以支持动态路由\n' +
              'export const dynamic = \'force-dynamic\';\n' +
              afterImports;
            
            fs.writeFileSync(fullPath, newContent, 'utf8');
            console.log(`✓ Fixed: ${routePath}`);
          }
        }
      } else {
        console.log(`- Skipped: ${routePath} (already has dynamic config)`);
      }
    } catch (error) {
      console.error(`✗ Error fixing ${routePath}:`, error.message);
    }
  } else {
    console.log(`- Not found: ${routePath}`);
  }
}

console.log('API routes fix completed!');