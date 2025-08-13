import sqlite3 from 'sqlite3';
import { open } from 'sqlite';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 数据库文件路径
const dbPath = path.resolve(path.dirname(__dirname), 'kaoqin.db');

async function fixTimetableTables() {
  let db;
  
  try {
    // 打开数据库连接
    db = await open({
      filename: dbPath,
      driver: sqlite3.Database,
    });

    console.log('Connected to the SQLite database.');

    // 禁用外键约束
    await db.exec('PRAGMA foreign_keys = OFF;');

    // 删除现有的表
    await db.exec('DROP TABLE IF EXISTS train_stations');
    await db.exec('DROP TABLE IF EXISTS trains');
    console.log('Dropped existing tables');

    // 重新创建trains表（不带外键约束）
    await db.exec(`
      CREATE TABLE trains (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        train_number TEXT NOT NULL,
        start_date DATE,
        end_date DATE,
        squad_names TEXT,
        origin_station TEXT,
        destination_station TEXT,
        departure_time TEXT,
        arrival_time TEXT,
        train_type_code TEXT,
        car_count INTEGER,
        power_supply TEXT,
        toilet_type TEXT,
        train_category TEXT,
        speed_level TEXT,
        operation_pattern TEXT,
        suspension_status TEXT,
        crew_count INTEGER,
        distance_km REAL,
        duration_minutes INTEGER,
        route_description TEXT,
        rolling_stock_route TEXT,
        depot_out TEXT,
        depot_in TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('trains table recreated successfully');

    // 重新创建train_stations表（不带外键约束）
    await db.exec(`
      CREATE TABLE train_stations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        train_id INTEGER NOT NULL,
        station_sequence INTEGER NOT NULL,
        station_name TEXT NOT NULL,
        train_number_at_station TEXT,
        arrival_time TEXT,
        departure_time TEXT,
        running_days INTEGER DEFAULT 0,
        distance_km REAL DEFAULT 0,
        is_overnight_station BOOLEAN DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('train_stations table recreated successfully');

    // 重新创建索引
    await db.exec(`CREATE INDEX IF NOT EXISTS idx_trains_number ON trains(train_number)`);
    await db.exec(`CREATE INDEX IF NOT EXISTS idx_trains_date ON trains(start_date, end_date)`);
    await db.exec(`CREATE INDEX IF NOT EXISTS idx_train_stations_train_id ON train_stations(train_id)`);
    await db.exec(`CREATE INDEX IF NOT EXISTS idx_train_stations_sequence ON train_stations(train_id, station_sequence)`);

    console.log('All indexes recreated successfully');

    // 清理导入历史记录
    await db.exec('DELETE FROM timetable_import_batches');
    console.log('Cleared import history');

    console.log('Timetable tables fixed successfully!');

  } catch (error) {
    console.error('Error fixing timetable tables:', error);
  } finally {
    if (db) {
      await db.close();
      console.log('Database connection closed.');
    }
  }
}

// 执行修复
fixTimetableTables();
