import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

// 禁用缓存
export const dynamic = 'force-dynamic';
export const revalidate = 0;

interface RouteSearchResult {
  id: string;
  name: string;
  trainNumbers: string[];
  totalWorkHours: number;
  description: string;
  squads: string[];
  isOvernight: boolean;
  trainType: string;
  totalDistance: number;
  runningDays: number;
}

// 解析时间字符串为分钟数
function parseTime(timeStr: string): number {
  if (!timeStr) return 0;

  // 处理HH:MM格式
  if (timeStr.includes(':')) {
    const [hours, minutes] = timeStr.split(':').map(Number);
    return hours * 60 + minutes;
  }

  // 处理4位数字格式（如1535）
  const timeNum = parseInt(timeStr);
  if (isNaN(timeNum)) return 0;

  const hours = Math.floor(timeNum / 100);
  const minutes = timeNum % 100;

  // 验证时间有效性
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    return 0;
  }

  return hours * 60 + minutes;
}

// 计算两个时间之间的分钟差（考虑跨夜）
function calculateTimeDifference(arrivalTime: string, departureTime: string): number {
  const arrivalMinutes = parseTime(arrivalTime);
  const departureMinutes = parseTime(departureTime);

  let diff = departureMinutes - arrivalMinutes;

  // 如果差值为负，说明跨夜了
  if (diff < 0) {
    diff += 24 * 60; // 加上24小时
  }

  return diff;
}

// 计算工时的辅助函数
function calculateRouteWorkHours(trains: any[]): number {
  if (!trains || trains.length === 0) return 0;

  // 计算总运行时间（分钟）
  const totalRunningMinutes = trains.reduce((sum, train) => {
    return sum + (train.duration_minutes || 0);
  }, 0);

  // 计算实际折返时间（相邻车次间的接续时间，最大30分钟）
  let totalTurnoverMinutes = 0;
  for (let i = 0; i < trains.length - 1; i++) {
    const currentTrain = trains[i];
    const nextTrain = trains[i + 1];

    if (currentTrain.arrival_time && nextTrain.departure_time) {
      const connectionMinutes = calculateTimeDifference(
        currentTrain.arrival_time,
        nextTrain.departure_time
      );
      // 折返时间最大30分钟
      totalTurnoverMinutes += Math.min(connectionMinutes, 30);
    }
  }

  // 出退乘时间：单日1小时，多日2小时
  const isMultiDay = trains.length > 4; // 简化判断
  const onOffDutyMinutes = isMultiDay ? 120 : 60;

  // 总工时 = 运行时间 + 折返时间 + 出退乘时间
  const totalMinutes = totalRunningMinutes + totalTurnoverMinutes + onOffDutyMinutes;

  return Math.round(totalMinutes / 60 * 10) / 10; // 保留一位小数
}

// 判断是否为跨夜交路
function isOvernightRoute(trains: any[]): boolean {
  return trains.some((train: any) => train.is_overnight_train === 1);
}

// 获取列车类型
function getTrainTypeFromNumber(trainNumber: string): string {
  if (!trainNumber) return '未知';
  
  const prefix = trainNumber.charAt(0).toUpperCase();
  switch (prefix) {
    case 'G': return '高速';
    case 'D': return '动车';
    case 'C': return '城际';
    case 'K': return '快速';
    case 'T': return '特快';
    case 'Z': return '直达';
    default: return '普通';
  }
}

// 生成交路ID
function generateRouteId(routeKey: string): string {
  return Buffer.from(routeKey).toString('base64').replace(/[^a-zA-Z0-9]/g, '').substring(0, 16);
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q') || '';
    const limit = parseInt(searchParams.get('limit') || '10');

    const db = getDb();

    // 获取所有有车底交路的列车数据
    const trainsQuery = `
      SELECT
        id,
        train_number,
        squad_names,
        origin_station,
        destination_station,
        departure_time,
        arrival_time,
        train_type_code,
        distance_km,
        duration_minutes,
        rolling_stock_route,
        is_overnight_train
      FROM trains
      WHERE rolling_stock_route IS NOT NULL
        AND rolling_stock_route != ''
      ORDER BY rolling_stock_route
    `;

    const trains = db.prepare(trainsQuery).all();

    // 按车底交路分组
    const routeMap = new Map();
    
    trains.forEach((train: any) => {
      const routeKey = train.rolling_stock_route;
      if (!routeMap.has(routeKey)) {
        routeMap.set(routeKey, []);
      }
      routeMap.get(routeKey).push(train);
    });

    // 转换为搜索结果格式
    const allRoutes: RouteSearchResult[] = Array.from(routeMap.entries()).map(([routeKey, routeTrains]) => {
      // 按照车底交路字符串中的车次顺序排列
      const routeTrainNumbers = routeKey.split('/');
      const sortedTrains = routeTrainNumbers.map(trainNumber => {
        const train = routeTrains.find((t: any) => t.train_number === trainNumber);
        return train;
      }).filter(Boolean);

      const trainNumbers = sortedTrains.map((train: any) => train.train_number);
      const squads = [...new Set(sortedTrains.map((train: any) => train.squad_names).filter(Boolean))];
      const totalDistance = sortedTrains.reduce((sum: number, train: any) => sum + (train.distance_km || 0), 0);
      const totalWorkHours = calculateRouteWorkHours(sortedTrains);
      
      // 计算运行天数（简化计算）
      const runningDays = Math.ceil(trainNumbers.length / 4);
      
      return {
        id: generateRouteId(routeKey),
        name: `${trainNumbers[0]}交路`,
        trainNumbers,
        totalWorkHours,
        description: `${sortedTrains[0]?.origin_station || ''}-${sortedTrains[sortedTrains.length - 1]?.destination_station || ''}`,
        squads,
        isOvernight: isOvernightRoute(sortedTrains),
        trainType: getTrainTypeFromNumber(trainNumbers[0]),
        totalDistance: Math.round(totalDistance),
        runningDays
      };
    });

    // 应用搜索过滤
    let filteredRoutes = allRoutes;
    
    if (query.trim()) {
      const searchTerm = query.toLowerCase();
      filteredRoutes = allRoutes.filter(route => 
        route.name.toLowerCase().includes(searchTerm) ||
        route.trainNumbers.some(train => train.toLowerCase().includes(searchTerm)) ||
        route.description.toLowerCase().includes(searchTerm) ||
        route.squads.some(squad => squad.toLowerCase().includes(searchTerm))
      );
    }

    // 限制结果数量
    const limitedRoutes = filteredRoutes.slice(0, limit);

    return NextResponse.json({
      success: true,
      data: limitedRoutes,
      total: filteredRoutes.length
    });

  } catch (error) {
    console.error('交路搜索失败:', error);
    return NextResponse.json(
      { success: false, error: '交路搜索失败' },
      { status: 500 }
    );
  }
}
