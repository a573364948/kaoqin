import sqlite3 from 'sqlite3';
import { open } from 'sqlite';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 数据库文件路径
const dbPath = path.resolve(path.dirname(__dirname), 'kaoqin.db');

async function initTimetableTables() {
  let db;
  
  try {
    // 打开数据库连接
    db = await open({
      filename: dbPath,
      driver: sqlite3.Database,
    });

    console.log('Connected to the SQLite database.');

    // 启用外键约束
    await db.exec('PRAGMA foreign_keys = ON;');

    // 1. 车型表
    await db.exec(`
      CREATE TABLE IF NOT EXISTS train_types (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        type_code TEXT UNIQUE NOT NULL,
        type_name TEXT NOT NULL,
        description TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('train_types table created successfully');

    // 2. 站点表
    await db.exec(`
      CREATE TABLE IF NOT EXISTS stations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        station_code TEXT UNIQUE,
        station_name TEXT UNIQUE NOT NULL,
        province TEXT,
        city TEXT,
        is_major_station BOOLEAN DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('stations table created successfully');

    // 3. 列车基本信息表
    await db.exec(`
      CREATE TABLE IF NOT EXISTS trains (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        train_number TEXT NOT NULL,
        start_date DATE NOT NULL,
        end_date DATE NOT NULL,
        squad_names TEXT,
        origin_station TEXT NOT NULL,
        destination_station TEXT NOT NULL,
        departure_time TEXT NOT NULL,
        arrival_time TEXT NOT NULL,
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
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (train_type_code) REFERENCES train_types(type_code)
      )
    `);
    console.log('trains table created successfully');

    // 4. 列车站点表
    await db.exec(`
      CREATE TABLE IF NOT EXISTS train_stations (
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
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (train_id) REFERENCES trains(id) ON DELETE CASCADE,
        FOREIGN KEY (station_name) REFERENCES stations(station_name)
      )
    `);
    console.log('train_stations table created successfully');

    // 5. 导入批次表
    await db.exec(`
      CREATE TABLE IF NOT EXISTS timetable_import_batches (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        file_name TEXT NOT NULL,
        file_size INTEGER,
        total_records INTEGER DEFAULT 0,
        success_records INTEGER DEFAULT 0,
        error_records INTEGER DEFAULT 0,
        warning_records INTEGER DEFAULT 0,
        status TEXT DEFAULT 'processing',
        error_details TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('timetable_import_batches table created successfully');

    // 创建索引
    await db.exec(`CREATE INDEX IF NOT EXISTS idx_trains_number ON trains(train_number)`);
    await db.exec(`CREATE INDEX IF NOT EXISTS idx_trains_date ON trains(start_date, end_date)`);
    await db.exec(`CREATE INDEX IF NOT EXISTS idx_train_stations_train_id ON train_stations(train_id)`);
    await db.exec(`CREATE INDEX IF NOT EXISTS idx_train_stations_sequence ON train_stations(train_id, station_sequence)`);
    await db.exec(`CREATE INDEX IF NOT EXISTS idx_stations_name ON stations(station_name)`);

    console.log('All indexes created successfully');
    console.log('Timetable tables initialization completed successfully!');

  } catch (error) {
    console.error('Error initializing timetable tables:', error);
  } finally {
    if (db) {
      await db.close();
      console.log('Database connection closed.');
    }
  }
}

// 执行初始化
initTimetableTables();
