import { NextRequest, NextResponse } from 'next/server';
import Database from 'better-sqlite3';
import path from 'path';

// 数据库连接
const dbPath = path.join(process.cwd(), 'kaoqin.db');
const db = new Database(dbPath);

// 时间解析函数
const parseTime = (timeStr: string): number => {
  const [hours, minutes] = timeStr.split(':').map(Number);
  return hours * 60 + minutes;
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
    // 跨夜情况：第二天的发车时间 - 第一天的到站时间
    return (24 * 60 - arrivalMinutes) + departureMinutes;
  } else {
    // 同一天：发车时间 - 到站时间
    const diff = departureMinutes - arrivalMinutes;
    return diff >= 0 ? diff : diff + 24 * 60; // 处理跨夜情况
  }
};

// 判断是否跨夜
const isOvernightRoute = (trains: any[]): boolean => {
  if (trains.length === 0) return false;
  
  const departureTimes = trains.map(train => parseTime(train.departure_time));
  const arrivalTimes = trains.map(train => parseTime(train.arrival_time));
  
  const earliestDeparture = Math.min(...departureTimes);
  const latestArrival = Math.max(...arrivalTimes);
  
  return latestArrival < earliestDeparture;
};

// 计算运行天数
const calculateRunningDays = (trains: any[]): { runningDays: number, earliestDeparture: string, latestArrival: string } => {
  if (trains.length === 0) return { runningDays: 1, earliestDeparture: "00:00", latestArrival: "23:59" };

  // 过滤掉无效的时间数据
  const validTrains = trains.filter(train => train.departure_time && train.arrival_time);
  if (validTrains.length === 0) return { runningDays: 1, earliestDeparture: "00:00", latestArrival: "23:59" };

  const departureTimes = validTrains.map(train => parseTime(train.departure_time)).filter(time => !isNaN(time));
  const arrivalTimes = validTrains.map(train => parseTime(train.arrival_time)).filter(time => !isNaN(time));

  if (departureTimes.length === 0 || arrivalTimes.length === 0) {
    return { runningDays: 1, earliestDeparture: "00:00", latestArrival: "23:59" };
  }

  const earliestDeparture = Math.min(...departureTimes);
  const latestArrival = Math.max(...arrivalTimes);

  const runningDays = latestArrival < earliestDeparture ? 2 : 1;

  const formatTime = (minutes: number) => {
    if (isNaN(minutes)) return "00:00";
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`;
  };

  return {
    runningDays,
    earliestDeparture: formatTime(earliestDeparture),
    latestArrival: formatTime(latestArrival)
  };
};

// 计算接续时间和折返时间
const calculateConnectionTimes = (trains: any[]): any[] => {
  if (trains.length <= 1) return trains;
  
  // 按运行天和时间排序
  const sortedTrains = [...trains].sort((a, b) => {
    if (a.runningDay !== b.runningDay) {
      return a.runningDay - b.runningDay;
    }
    return parseTime(a.departure_time) - parseTime(b.departure_time);
  });

  for (let i = 1; i < sortedTrains.length; i++) {
    const currentTrain = sortedTrains[i];
    const previousTrain = sortedTrains[i - 1];
    
    // 计算接续时间
    const connectionTime = calculateTimeDifference(
      previousTrain.arrival_time, 
      currentTrain.departure_time,
      previousTrain.runningDay,
      currentTrain.runningDay
    );
    
    currentTrain.connectionTime = connectionTime;
    currentTrain.turnAroundTime = Math.min(connectionTime, 30); // 最大30分钟
  }
  
  return sortedTrains;
};

// 计算交路总工时
const calculateTotalWorkHours = (trains: any[], runningDays: number): number => {
  // 1. 所有车次运行时间之和（分钟）
  const totalRunningTime = trains.reduce((sum, train) => sum + (train.duration_minutes || 0), 0);
  
  // 2. 所有折返时间之和（分钟）
  const totalTurnAroundTime = trains.reduce((sum, train) => sum + (train.turnAroundTime || 0), 0);
  
  // 3. 出退乘时间（分钟）
  const boardingTime = runningDays >= 2 ? 120 : 60; // 2小时或1小时
  
  // 总工时（分钟）
  const totalMinutes = totalRunningTime + totalTurnAroundTime + boardingTime;
  
  // 转换为小时（保留1位小数）
  return Math.round(totalMinutes / 60 * 10) / 10;
};

// 判断当前运行第几天
const getCurrentRunningDay = (earliestDeparture: string): number => {
  const currentTime = new Date().toTimeString().slice(0, 5);
  const earliestTime = parseTime(earliestDeparture);
  const current = parseTime(currentTime);
  
  return current >= earliestTime ? 1 : 2;
};

// 根据车次号判断列车类型
function getTrainTypeFromNumber(trainNumber: string): string {
  if (!trainNumber) return '未知';

  const firstChar = trainNumber.charAt(0).toUpperCase();

  switch (firstChar) {
    case 'G':
      return '高铁';
    case 'D':
      return '动车';
    case 'C':
      return '城际';
    case 'S':
      return '市郊';
    case 'K':
    case 'T':
    case 'Z':
      return '普速';
    default:
      return '其他';
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || '';
    const squad = searchParams.get('squad') || '';
    const trainType = searchParams.get('trainType') || '';
    const routeLength = searchParams.get('routeLength') || '';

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

    const trains = db.prepare(query).all();

    // 按车底交路分组
    const routeMap = new Map();
    
    trains.forEach((train: any) => {
      const routeKey = train.rolling_stock_route;
      if (!routeMap.has(routeKey)) {
        routeMap.set(routeKey, []);
      }
      routeMap.get(routeKey).push(train);
    });

    // 处理每个交路
    const routes = Array.from(routeMap.entries()).map(([routeKey, routeTrainsRaw]: [string, any[]]) => {
      // 解析车次列表
      const trainNumbers = routeKey.split('/').filter(t => t.trim());

      // 按照车底交路字符串中的车次顺序排列
      const routeTrains = trainNumbers.map(trainNumber => {
        const train = routeTrainsRaw.find(t => t.train_number === trainNumber);
        return train;
      }).filter(Boolean);

  // 计算运行天数和时间范围（运行天数允许>2天：基于时间线计算）
  const { runningDays, earliestDeparture, latestArrival } = calculateRunningDays(routeTrains);

      // 为每个车次分配运行天数
      const trainsWithRunningDay = routeTrains.map(train => {
        const departureTime = parseTime(train.departure_time);
        const arrivalTime = parseTime(train.arrival_time);
        
        // 简单判断：如果到站时间小于发车时间，认为是第二天
        const runningDay = arrivalTime < departureTime ? 2 : 1;
        
        return {
          ...train,
          runningDay
        };
      });
      
      // 计算接续时间
      const trainsWithConnection = calculateConnectionTimes(trainsWithRunningDay);
      
      // 计算总工时
      const totalWorkHours = calculateTotalWorkHours(trainsWithConnection, runningDays);
      
      // 获取基本信息
      const firstTrain = routeTrains[0];
      const squads = [...new Set(routeTrains.map(t => t.squad_names).filter(Boolean))];
      const routes = [...new Set(routeTrains.map(t => t.operation_pattern).filter(Boolean))];
      const totalDistance = routeTrains.reduce((sum, t) => sum + (t.distance_km || 0), 0);
      const totalDuration = routeTrains.reduce((sum, t) => sum + (t.duration_minutes || 0), 0);
      
      // 生成交路ID
      const routeId = Buffer.from(routeKey).toString('base64').replace(/[^a-zA-Z0-9]/g, '').substring(0, 16);
      
      return {
        id: routeId,
        name: `${trainNumbers[0]}交路`,
        trains: trainNumbers,
        trainCount: trainNumbers.length,
        squads,
        routes,
        totalDistance: Math.round(totalDistance),
        totalDuration,
        isOvernight: isOvernightRoute(routeTrains),
        trainType: getTrainTypeFromNumber(trainNumbers[0]),
        lastUpdated: new Date().toISOString().slice(0, 19).replace('T', ' '),
        runningDays,
        currentDay: getCurrentRunningDay(earliestDeparture),
        earliestDeparture,
        latestArrival,
        totalWorkHours,
        rawRouteKey: routeKey
      };
    });

    // 应用筛选
    let filteredRoutes = routes;

    if (search) {
      filteredRoutes = filteredRoutes.filter(route => 
        route.trains.some((train: string) => train.toLowerCase().includes(search.toLowerCase())) ||
        route.name.toLowerCase().includes(search.toLowerCase())
      );
    }

    if (squad) {
      filteredRoutes = filteredRoutes.filter(route => 
        route.squads.some((s: string) => s.includes(squad))
      );
    }

    if (trainType && trainType !== 'all') {
      filteredRoutes = filteredRoutes.filter(route => route.trainType === trainType);
    }

    if (routeLength && routeLength !== 'all') {
      if (routeLength === 'short') {
        filteredRoutes = filteredRoutes.filter(route => route.trainCount <= 5);
      } else if (routeLength === 'medium') {
        filteredRoutes = filteredRoutes.filter(route => route.trainCount >= 6 && route.trainCount <= 10);
      } else if (routeLength === 'long') {
        filteredRoutes = filteredRoutes.filter(route => route.trainCount > 10);
      }
    }

    return NextResponse.json({
      success: true,
      data: filteredRoutes,
      total: filteredRoutes.length
    });

  } catch (error) {
    console.error('获取车底交路数据失败:', error);
    return NextResponse.json(
      { success: false, error: '获取车底交路数据失败' },
      { status: 500 }
    );
  }
}
