import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { calculateRouteWorkHours, TrainInfo } from '@/lib/work-hours-calculation';

// 禁用缓存
export const dynamic = 'force-dynamic';
export const revalidate = 0;

interface WorkHoursCalculationRequest {
  trainNumbers: string[];
  routeName?: string;
  routeId?: string;
}

interface WorkHoursDetail {
  trainNumber: string;
  departureTime: string;
  arrivalTime: string;
  departureStation: string;
  arrivalStation: string;
  runningTime: number; // 分钟
  turnoverTime: number; // 分钟
  workHours: number; // 小时
}

interface WorkHoursCalculationResult {
  routeName: string;
  trainNumbers: string[];
  details: WorkHoursDetail[];
  summary: {
    totalWorkHours: number;
    totalRunningTime: number; // 分钟
    totalTurnoverTime: number; // 分钟
    onDutyTime: number; // 分钟
    runningDays: number;
  };
  calculationBreakdown: {
    totalRunningMinutes: number;
    totalTurnAroundMinutes: number;
    boardingMinutes: number;
    totalMinutes: number;
  };
}

// 解析时间字符串为分钟数（兼容 00:39、0039、039、39、3:10、0310 等）
function parseTimeToMinutes(timeStr: string): number {
  if (!timeStr) return 0;
  const raw = String(timeStr).trim();

  // HH:MM 格式
  if (raw.includes(':')) {
    const [h, m] = raw.split(':').map((n) => Number(n));
    if (Number.isFinite(h) && Number.isFinite(m) && h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      return h * 60 + m;
    }
    return 0;
  }

  // 紧凑数字格式：允许 1~4 位数字，按 HHMM 拆分
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 0 || digits.length > 4) return 0;
  const num = parseInt(digits, 10);
  if (!Number.isFinite(num)) return 0;
  const hours = Math.floor(num / 100);
  const minutes = num % 100;
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return 0;
  return hours * 60 + minutes;
}

// 计算两个时间之间的差值（分钟）
function calculateTimeDifference(startTime: string, endTime: string): number {
  const start = parseTimeToMinutes(startTime);
  const end = parseTimeToMinutes(endTime);
  
  if (end >= start) {
    return end - start;
  } else {
    // 跨夜情况
    return (24 * 60) - start + end;
  }
}

// 估算运行天数
function estimateRunningDays(trainCount: number): number {
  // 简化估算：每4个车次算1天
  return Math.max(1, Math.ceil(trainCount / 4));
}

export async function POST(request: NextRequest) {
  try {
    const body: WorkHoursCalculationRequest = await request.json();
    const { trainNumbers, routeName = '自定义交路', routeId } = body;

    if (!trainNumbers || trainNumbers.length === 0) {
      return NextResponse.json(
        { success: false, error: '请提供车次号' },
        { status: 400 }
      );
    }

    const db = getDb();

    // 查询车次信息
    const placeholders = trainNumbers.map(() => '?').join(',');
    const trainsQuery = `
      SELECT
        train_number,
        departure_time,
        arrival_time,
        origin_station,
        destination_station,
        duration_minutes,
        distance_km,
        rolling_stock_route
      FROM trains
      WHERE train_number IN (${placeholders})
    `;

    const trainDataRaw = db.prepare(trainsQuery).all(...trainNumbers);

    // 按照用户输入的车次顺序重新排列数据
    const trainData = trainNumbers.map(trainNumber => {
      const train = trainDataRaw.find((t: any) => t.train_number === trainNumber);
      if (!train) {
        throw new Error(`未找到车次 ${trainNumber} 的信息`);
      }
      return train;
    });

    if (trainDataRaw.length === 0) {
      return NextResponse.json(
        { success: false, error: '未找到指定的车次信息' },
        { status: 404 }
      );
    }

    // 检查是否有车次未找到
    const missingTrains = trainNumbers.filter(trainNumber =>
      !trainDataRaw.find((t: any) => t.train_number === trainNumber)
    );

    if (missingTrains.length > 0) {
      return NextResponse.json(
        { success: false, error: `未找到以下车次的信息: ${missingTrains.join(', ')}` },
        { status: 404 }
      );
    }

    // 转换为TrainInfo格式
    const trains: TrainInfo[] = trainData.map((train: any) => ({
      trainNumber: train.train_number,
      departureTime: train.departure_time || '',
      arrivalTime: train.arrival_time || '',
      durationMinutes: train.duration_minutes || 0
    }));

    // 更准确的运行天数：基于时间线（允许>2天）
    // 直接使用已导入的 calculateRouteWorkHours（同步）
    let runningDays = estimateRunningDays(trains.length);
    try {
      const temp = calculateRouteWorkHours('temp', trains, 0); // 传0触发库内基于时间线计算
      runningDays = temp.runningDays || runningDays;
    } catch (e) {
      // 回退到启发式
      runningDays = estimateRunningDays(trains.length);
    }

    // 使用现有的工时计算逻辑
    const workHoursResult = calculateRouteWorkHours(routeId || `custom_${Date.now()}` , trains, runningDays);

    // 构建详细信息
    const details: WorkHoursDetail[] = [];

    // 先计算所有折返时间
    const turnoverTimes: number[] = [];
    for (let i = 0; i < trainData.length - 1; i++) {
      const train = trainData[i];
      const nextTrain = trainData[i + 1];

      let turnoverTime = 0;
      if (train.arrival_time && nextTrain.departure_time) {
        const connectionMinutes = calculateTimeDifference(
          train.arrival_time,
          nextTrain.departure_time
        );
        turnoverTime = Math.min(connectionMinutes, 30); // 最大30分钟
      }
      turnoverTimes.push(turnoverTime);
    }

    // 构建详细信息，折返时间分配给后一个车次
    for (let i = 0; i < trainData.length; i++) {
      const train = trainData[i];
      const runningTime = train.duration_minutes || 0;
      // 将与上一趟之间的折返计入当前趟
      const turnoverTime = i > 0 ? turnoverTimes[i - 1] : 0;

      details.push({
        trainNumber: train.train_number,
        departureTime: train.departure_time || '',
        arrivalTime: train.arrival_time || '',
        departureStation: train.origin_station || '',
        arrivalStation: train.destination_station || '',
        runningTime,
        turnoverTime,
        // 单趟小计工时 = 运行时间 + 折返时间（折返上限30分钟已在上一步计算，计入后一趟）
        workHours: Math.round(((runningTime + turnoverTime) / 60) * 10) / 10
      });
    }

    // 计算总折返时间
    const totalTurnoverMinutes = turnoverTimes.reduce((sum, time) => sum + time, 0);

    // 构建返回结果
    const result: WorkHoursCalculationResult = {
      routeName,
      trainNumbers,
      details,
      summary: {
        totalWorkHours: workHoursResult.totalWorkHours,
        totalRunningTime: workHoursResult.totalRunningTime,
        totalTurnoverTime: totalTurnoverMinutes,
        onDutyTime: workHoursResult.calculationDetails.boardingMinutes,
        runningDays
      },
      calculationBreakdown: workHoursResult.calculationDetails
    };

    return NextResponse.json({
      success: true,
      data: result
    });

  } catch (error) {
    console.error('工时计算失败:', error);
    return NextResponse.json(
      { success: false, error: '工时计算失败' },
      { status: 500 }
    );
  }
}

// 支持GET请求用于现有交路的工时查询
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const routeId = searchParams.get('routeId');
    
    if (!routeId) {
      return NextResponse.json(
        { success: false, error: '请提供交路ID' },
        { status: 400 }
      );
    }

    const db = getDb();

    // 根据交路ID查询车次信息
    const trainsQuery = `
      SELECT
        train_number,
        departure_time,
        arrival_time,
        origin_station,
        destination_station,
        duration_minutes,
        rolling_stock_route
      FROM trains
      WHERE rolling_stock_route IS NOT NULL
        AND rolling_stock_route != ''
      ORDER BY rolling_stock_route
    `;

    const allTrains = db.prepare(trainsQuery).all();
    
    // 按交路分组并找到匹配的交路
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

    // 获取第一个匹配的交路
    const [routeKey, routeTrainsRaw] = Array.from(routeMap.entries())[0];

    // 按照车底交路字符串中的车次顺序排列
    const routeTrainNumbers = routeKey.split('/');
    const routeTrains = routeTrainNumbers.map(trainNumber => {
      const train = routeTrainsRaw.find((t: any) => t.train_number === trainNumber);
      return train;
    }).filter(Boolean);

    const trainNumbers = routeTrains.map((train: any) => train.train_number);

    // 调用POST方法的逻辑
    const requestBody = {
      trainNumbers,
      routeName: `${trainNumbers[0]}交路`,
      routeId
    };

    // 重用POST方法的计算逻辑
    const trains: TrainInfo[] = routeTrains.map((train: any) => ({
      trainNumber: train.train_number,
      departureTime: train.departure_time || '',
      arrivalTime: train.arrival_time || '',
      durationMinutes: train.duration_minutes || 0
    }));

    const runningDays = estimateRunningDays(trains.length);
    const workHoursResult = calculateRouteWorkHours(routeId, trains, runningDays);

    // 构建详细信息
    const details: WorkHoursDetail[] = [];
    
    for (let i = 0; i < routeTrains.length; i++) {
      const train = routeTrains[i];
      const nextTrain = routeTrains[i + 1];
      
      let turnoverTime = 0;
      if (nextTrain && train.arrival_time && nextTrain.departure_time) {
        const connectionMinutes = calculateTimeDifference(
          train.arrival_time,
          nextTrain.departure_time
        );
        turnoverTime = Math.min(connectionMinutes, 30);
      }
      
      const runningTime = train.duration_minutes || 0;
      const workHours = (runningTime + turnoverTime) / 60;

      details.push({
        trainNumber: train.train_number,
        departureTime: train.departure_time || '',
        arrivalTime: train.arrival_time || '',
        departureStation: train.origin_station || '',
        arrivalStation: train.destination_station || '',
        runningTime: Math.round(runningTime / 60 * 10) / 10, // 转换为小时
        turnoverTime: Math.round(turnoverTime / 60 * 10) / 10, // 转换为小时
        workHours: Math.round(workHours * 10) / 10
      });
    }

    const result: WorkHoursCalculationResult = {
      routeName: `${trainNumbers[0]}交路`,
      trainNumbers,
      details,
      summary: {
        totalWorkHours: workHoursResult.totalWorkHours,
        totalRunningTime: workHoursResult.totalRunningTime,
        totalTurnoverTime: workHoursResult.calculationDetails.totalTurnAroundMinutes,
        onDutyTime: workHoursResult.calculationDetails.boardingMinutes,
        runningDays
      },
      calculationBreakdown: workHoursResult.calculationDetails
    };

    return NextResponse.json({
      success: true,
      data: result
    });

  } catch (error) {
    console.error('工时查询失败:', error);
    return NextResponse.json(
      { success: false, error: '工时查询失败' },
      { status: 500 }
    );
  }
}
