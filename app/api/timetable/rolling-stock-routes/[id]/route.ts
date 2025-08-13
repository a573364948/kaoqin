import { NextRequest, NextResponse } from 'next/server';
import Database from 'better-sqlite3';
import path from 'path';

// 数据库连接
const dbPath = path.join(process.cwd(), 'kaoqin.db');
const db = new Database(dbPath);

// 时间解析函数（兼容 HH:MM 和 1-4 位紧凑数字，如 39/310/1242/0039）
const parseTime = (timeStr: string): number => {
  if (!timeStr) return 0;
  const raw = String(timeStr).trim();
  if (raw.includes(':')) {
    const [hStr, mStr] = raw.split(':');
    const h = Number(hStr);
    const m = Number(mStr);
    if (Number.isFinite(h) && Number.isFinite(m) && h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      return h * 60 + m;
    }
    return 0;
  }
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 0 || digits.length > 4) return 0;
  const num = parseInt(digits, 10);
  if (!Number.isFinite(num)) return 0;
  const h = Math.floor(num / 100);
  const m = num % 100;
  if (h < 0 || h > 23 || m < 0 || m > 59) return 0;
  return h * 60 + m;
};

// 计算时间差（考虑跨夜情况）
const calculateTimeDifference = (
  arrivalTime: string, 
  departureTime: string, 
  arrivalDay: number, 
  departureDay: number
): number => {
  const arrivalMinutes = parseTime(arrivalTime);
  const departureMinutes = parseTime(departureTime);
  
  if (departureDay > arrivalDay) {
    return (24 * 60 - arrivalMinutes) + departureMinutes;
  } else {
    const diff = departureMinutes - arrivalMinutes;
    return diff >= 0 ? diff : diff + 24 * 60;
  }
};

// 计算接续时间和折返时间
const calculateConnectionTimes = (trains: any[]): any[] => {
  if (trains.length <= 1) return trains;
  
  const sortedTrains = [...trains].sort((a, b) => {
    if (a.runningDay !== b.runningDay) {
      return a.runningDay - b.runningDay;
    }
    return parseTime(a.departure_time) - parseTime(b.departure_time);
  });

  for (let i = 1; i < sortedTrains.length; i++) {
    const currentTrain = sortedTrains[i];
    const previousTrain = sortedTrains[i - 1];
    
    const connectionTime = calculateTimeDifference(
      previousTrain.arrival_time, 
      currentTrain.departure_time,
      previousTrain.runningDay,
      currentTrain.runningDay
    );
    
    currentTrain.connectionTime = connectionTime;
    currentTrain.turnAroundTime = Math.min(connectionTime, 30);
  }
  
  return sortedTrains;
};

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const routeId = params.id;

    // 获取所有有车底交路的列车数据
    const query = `
      SELECT 
        id,
        train_number,
        start_date,
        end_date,
        squad_names,
        origin_station,
        destination_station,
        departure_time,
        arrival_time,
        train_type_code,
        speed_level,
        operation_pattern,
        distance_km,
        duration_minutes,
        rolling_stock_route,
        is_overnight_train
      FROM trains
      WHERE rolling_stock_route IS NOT NULL
        AND rolling_stock_route != ''
      ORDER BY rolling_stock_route
    `;

    const allTrains = db.prepare(query).all();

    // 按车底交路分组，找到对应的交路
    const routeMap = new Map();
    
    allTrains.forEach((train: any) => {
      const routeKey = train.rolling_stock_route;
      const generatedId = Buffer.from(routeKey).toString('base64').replace(/[^a-zA-Z0-9]/g, '').substring(0, 16);
      
      if (generatedId === routeId) {
        if (!routeMap.has(routeKey)) {
          routeMap.set(routeKey, []);
        }
        routeMap.get(routeKey).push(train);
      }
    });

    if (routeMap.size === 0) {
      return NextResponse.json(
        { success: false, error: '未找到指定的交路' },
        { status: 404 }
      );
    }

    // 获取交路数据
    const [routeKey, routeTrainsRaw] = Array.from(routeMap.entries())[0];

    // 按照车底交路字符串中的车次顺序排列
    const routeTrainNumbers = routeKey.split('/');
    const routeTrains = routeTrainNumbers.map(trainNumber => {
      const train = routeTrainsRaw.find((t: any) => t.train_number === trainNumber);
      return train;
    }).filter(Boolean);

    // 为每个车次分配运行天数
    const trainsWithRunningDay = routeTrains.map((train: any) => {
      const departureTime = parseTime(train.departure_time);
      const arrivalTime = parseTime(train.arrival_time);
      
      const runningDay = arrivalTime < departureTime ? 2 : 1;
      
      return {
        trainNumber: train.train_number,
        originStation: train.origin_station,
        destinationStation: train.destination_station,
        departureTime: train.departure_time,
        arrivalTime: train.arrival_time,
        distance: train.distance_km || 0,
        duration: train.duration_minutes || 0,
        runningDay
      };
    });
    
    // 计算接续时间
    const trainsWithConnection = calculateConnectionTimes(trainsWithRunningDay);

    return NextResponse.json({
      success: true,
      data: trainsWithConnection
    });

  } catch (error) {
    console.error('获取交路详情失败:', error);
    return NextResponse.json(
      { success: false, error: '获取交路详情失败' },
      { status: 500 }
    );
  }
}
