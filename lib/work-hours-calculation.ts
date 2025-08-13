/**
 * 工时分劈算法
 * 根据不同的交路关系类型计算职工值乘工时
 */

import { RouteRelationType, RouteMatchResult } from './route-matching';

export interface TrainInfo {
  trainNumber: string;
  departureTime: string;
  arrivalTime: string;
  durationMinutes: number;
}

export interface RouteWorkHours {
  routeKey: string;
  totalWorkHours: number;
  totalRunningTime: number; // 分钟
  trainCount: number;
  runningDays: number;
  trains: TrainInfo[];
  calculationDetails: {
    totalRunningMinutes: number;
    totalTurnAroundMinutes: number;
    boardingMinutes: number; // 出退乘时间
    totalMinutes: number;
  };
}

export interface DutyWorkHoursResult {
  dutyRoute: string;
  matchedRoute: string | null;
  relationType: RouteRelationType;
  baseWorkHours: number;
  extraWorkHours: number;
  totalWorkHours: number;
  routeRatio: number;
  calculationDetails: {
    dutyTrains: string[];
    baseTrains: string[];
    extraTrains: string[];
    baseRunningTime: number;
    extraRunningTime: number;
    totalRunningTime: number;
    calculationMethod: string;
    breakdown: {
      baseHours: number;
      extraHours: number;
      total: number;
    };
  };
}

/**
 * 解析时间字符串为分钟数
 * 支持：
 * - HH:MM，例如 20:06
 * - 紧凑数字 1~4 位，按 HHMM 拆分，例如 39/310/0039/1242
 */
function parseTimeToMinutes(timeStr: string): number {
  if (!timeStr) return 0;
  const raw = String(timeStr).trim();

  // HH:MM
  if (raw.includes(':')) {
    const [h, m] = raw.split(':').map((n) => Number(n));
    if (Number.isFinite(h) && Number.isFinite(m) && h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      return h * 60 + m;
    }
    return 0;
  }

  // 1~4位 紧凑数字
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 0 || digits.length > 4) return 0;
  const num = parseInt(digits, 10);
  if (!Number.isFinite(num)) return 0;
  const hours = Math.floor(num / 100);
  const minutes = num % 100;
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return 0;
  return hours * 60 + minutes;
}

/**
 * 计算两个时间之间的分钟差（考虑跨夜情况）
 */
function calculateDurationMinutes(departureTime: string, arrivalTime: string): number {
  const depMinutes = parseTimeToMinutes(departureTime);
  const arrMinutes = parseTimeToMinutes(arrivalTime);
  if (depMinutes === 0 && arrMinutes === 0) return 0;
  if (arrMinutes >= depMinutes) return arrMinutes - depMinutes;
  // 跨夜
  return (24 * 60) - depMinutes + arrMinutes;
}

/**
 * 基于绝对时间线计算运行天数
 * - 以第一趟发车为起点，保证后续车次的发车绝对时间不早于前一趟到达
 * - 允许 >2 天
 */
function computeRunningDaysFromTimeline(trains: TrainInfo[]): number {
  if (!trains || trains.length === 0) return 1;

  const firstDep = parseTimeToMinutes(trains[0].departureTime);
  let startAbs = Number.isFinite(firstDep) ? firstDep : 0;
  let prevEndAbs = startAbs;

  for (let i = 0; i < trains.length; i++) {
    const dep = parseTimeToMinutes(trains[i].departureTime);
    const arr = parseTimeToMinutes(trains[i].arrivalTime);
    const dur = trains[i].durationMinutes || (dep || arr ? calculateDurationMinutes(trains[i].departureTime, trains[i].arrivalTime) : 0);

    // 计算发车绝对时间：不早于上一趟到达
    let depAbs: number;
    if (Number.isFinite(dep)) {
      const baseDay = Math.floor(prevEndAbs / 1440);
      depAbs = baseDay * 1440 + dep;
      while (depAbs < prevEndAbs) depAbs += 1440;
    } else {
      depAbs = prevEndAbs; // 无发车时刻，顺延
    }

    const endAbs = depAbs + (Number.isFinite(dur) ? dur : 0);
    prevEndAbs = Math.max(prevEndAbs, endAbs);
  }

  const totalMinutes = Math.max(prevEndAbs - startAbs, 0);
  return Math.max(1, Math.ceil(totalMinutes / 1440));
}

/**
 * 计算单个车次的运行时间
 */
function calculateTrainRunningTime(train: TrainInfo): number {
  if (train.durationMinutes && train.durationMinutes > 0) {
    return train.durationMinutes;
  }
  
  if (train.departureTime && train.arrivalTime) {
    return calculateDurationMinutes(train.departureTime, train.arrivalTime);
  }
  
  return 0;
}

/**
 * 计算交路的总运行时间
 */
function calculateRouteRunningTime(trains: TrainInfo[]): number {
  return trains.reduce((total, train) => {
    return total + calculateTrainRunningTime(train);
  }, 0);
}

/**
 * 计算折返时间
 */
function calculateTurnAroundTime(trains: TrainInfo[]): number {
  if (trains.length <= 1) return 0;
  
  let totalTurnAround = 0;
  
  for (let i = 0; i < trains.length - 1; i++) {
    const currentTrain = trains[i];
    const nextTrain = trains[i + 1];
    
    if (currentTrain.arrivalTime && nextTrain.departureTime) {
      const turnAroundMinutes = calculateDurationMinutes(
        currentTrain.arrivalTime,
        nextTrain.departureTime
      );
      
      // 折返时间最大30分钟
      totalTurnAround += Math.min(turnAroundMinutes, 30);
    }
  }
  
  return totalTurnAround;
}

/**
 * 计算出退乘时间
 */
function calculateBoardingTime(runningDays: number): number {
  // 1天交路60分钟，2天及以上交路120分钟
  return runningDays >= 2 ? 120 : 60;
}

/**
 * 计算完整交路的工时
 */
export function calculateRouteWorkHours(
  routeKey: string,
  trains: TrainInfo[],
  runningDays: number = 1
): RouteWorkHours {
  // 更准确的运行天数：若未显式传入或为非正数，则按时间线计算
  const effectiveRunningDays = runningDays > 0 ? runningDays : computeRunningDaysFromTimeline(trains);

  const totalRunningMinutes = calculateRouteRunningTime(trains);
  const totalTurnAroundMinutes = calculateTurnAroundTime(trains);
  const boardingMinutes = calculateBoardingTime(effectiveRunningDays);
  
  const totalMinutes = totalRunningMinutes + totalTurnAroundMinutes + boardingMinutes;
  const totalWorkHours = Math.round((totalMinutes / 60) * 10) / 10; // 保留1位小数
  
  return {
    routeKey,
    totalWorkHours,
    totalRunningTime: totalRunningMinutes,
    trainCount: trains.length,
    runningDays: effectiveRunningDays,
    trains,
    calculationDetails: {
      totalRunningMinutes,
      totalTurnAroundMinutes,
      boardingMinutes,
      totalMinutes
    }
  };
}

/**
 * 根据车次列表获取对应的车次信息
 */
function getTrainsByNumbers(trainNumbers: string[], allTrains: TrainInfo[]): TrainInfo[] {
  return trainNumbers.map(trainNumber => {
    const train = allTrains.find(t => t.trainNumber === trainNumber);
    return train || {
      trainNumber,
      departureTime: '',
      arrivalTime: '',
      durationMinutes: 0
    };
  });
}

/**
 * 计算职工值乘工时
 */
export function calculateDutyWorkHours(
  dutyRoute: string,
  matchResult: RouteMatchResult,
  baseRouteWorkHours: RouteWorkHours | null,
  allTrains: TrainInfo[] = []
): DutyWorkHoursResult {
  const result: DutyWorkHoursResult = {
    dutyRoute,
    matchedRoute: matchResult.matchedRoute,
    relationType: matchResult.relationType,
    baseWorkHours: 0,
    extraWorkHours: 0,
    totalWorkHours: 0,
    routeRatio: 0,
    calculationDetails: {
      dutyTrains: matchResult.details.dutyTrains,
      baseTrains: matchResult.details.matchedTrains,
      extraTrains: matchResult.details.extraTrains,
      baseRunningTime: 0,
      extraRunningTime: 0,
      totalRunningTime: 0,
      calculationMethod: '',
      breakdown: {
        baseHours: 0,
        extraHours: 0,
        total: 0
      }
    }
  };
  
  switch (matchResult.relationType) {
    case 'exact':
      // 完全匹配：直接使用车底交路工时
      if (baseRouteWorkHours) {
        result.baseWorkHours = baseRouteWorkHours.totalWorkHours;
        result.totalWorkHours = baseRouteWorkHours.totalWorkHours;
        result.routeRatio = 1.0;
        result.calculationDetails.calculationMethod = '完全匹配，使用车底交路完整工时';
        result.calculationDetails.baseRunningTime = baseRouteWorkHours.totalRunningTime;
        result.calculationDetails.totalRunningTime = baseRouteWorkHours.totalRunningTime;
      }
      break;
      
    case 'subset':
      // 子交路：按运行时间比例分劈
      if (baseRouteWorkHours) {
        const dutyTrains = getTrainsByNumbers(matchResult.details.dutyTrains, allTrains);
        const dutyRunningTime = calculateRouteRunningTime(dutyTrains);
        
        if (baseRouteWorkHours.totalRunningTime > 0) {
          result.routeRatio = dutyRunningTime / baseRouteWorkHours.totalRunningTime;
          result.baseWorkHours = baseRouteWorkHours.totalWorkHours * result.routeRatio;
          result.totalWorkHours = result.baseWorkHours;
          result.calculationDetails.calculationMethod = '子交路按运行时间比例分劈';
          result.calculationDetails.baseRunningTime = dutyRunningTime;
          result.calculationDetails.totalRunningTime = dutyRunningTime;
        }
      }
      break;
      
    case 'superset':
      // 超集交路：基础工时 + 额外车次工时
      if (baseRouteWorkHours) {
        result.baseWorkHours = baseRouteWorkHours.totalWorkHours;
        
        // 计算额外车次工时
        const extraTrains = getTrainsByNumbers(matchResult.details.extraTrains, allTrains);
        const extraRunningTime = calculateRouteRunningTime(extraTrains);
        const extraTurnAroundTime = calculateTurnAroundTime(extraTrains);
        
        // 额外工时 = 额外运行时间 + 额外折返时间（不包含出退乘时间，因为已在基础工时中）
        const extraTotalMinutes = extraRunningTime + extraTurnAroundTime;
        result.extraWorkHours = Math.round((extraTotalMinutes / 60) * 10) / 10;
        result.totalWorkHours = result.baseWorkHours + result.extraWorkHours;
        
        result.calculationDetails.calculationMethod = '超集交路：基础工时 + 额外车次工时';
        result.calculationDetails.baseRunningTime = baseRouteWorkHours.totalRunningTime;
        result.calculationDetails.extraRunningTime = extraRunningTime;
        result.calculationDetails.totalRunningTime = baseRouteWorkHours.totalRunningTime + extraRunningTime;
      }
      break;
      
    case 'intersection':
      // 交集交路：重叠部分工时 + 额外车次工时
      const commonTrains = getTrainsByNumbers(matchResult.details.commonTrains, allTrains);
      const extraTrains = getTrainsByNumbers(matchResult.details.extraTrains, allTrains);
      
      const commonRunningTime = calculateRouteRunningTime(commonTrains);
      const extraRunningTime = calculateRouteRunningTime(extraTrains);
      
      // 重叠部分按比例计算
      if (baseRouteWorkHours && baseRouteWorkHours.totalRunningTime > 0) {
        const commonRatio = commonRunningTime / baseRouteWorkHours.totalRunningTime;
        result.baseWorkHours = baseRouteWorkHours.totalWorkHours * commonRatio;
      }
      
      // 额外部分单独计算
      const extraTurnAroundTime = calculateTurnAroundTime(extraTrains);
      const extraTotalMinutes = extraRunningTime + extraTurnAroundTime;
      result.extraWorkHours = Math.round((extraTotalMinutes / 60) * 10) / 10;
      result.totalWorkHours = result.baseWorkHours + result.extraWorkHours;
      
      result.calculationDetails.calculationMethod = '交集交路：重叠部分按比例 + 额外车次工时';
      result.calculationDetails.baseRunningTime = commonRunningTime;
      result.calculationDetails.extraRunningTime = extraRunningTime;
      result.calculationDetails.totalRunningTime = commonRunningTime + extraRunningTime;
      break;
      
    case 'none':
      // 无匹配：按单个车次累计计算
      const dutyTrains = getTrainsByNumbers(matchResult.details.dutyTrains, allTrains);
      const totalRunningTime = calculateRouteRunningTime(dutyTrains);
      const totalTurnAroundTime = calculateTurnAroundTime(dutyTrains);
      const boardingTime = calculateBoardingTime(1); // 假设1天交路
      
      const totalMinutes = totalRunningTime + totalTurnAroundTime + boardingTime;
      result.totalWorkHours = Math.round((totalMinutes / 60) * 10) / 10;
      result.extraWorkHours = result.totalWorkHours;
      
      result.calculationDetails.calculationMethod = '无匹配交路，按车次独立计算';
      result.calculationDetails.extraRunningTime = totalRunningTime;
      result.calculationDetails.totalRunningTime = totalRunningTime;
      break;
  }
  
  // 更新breakdown
  result.calculationDetails.breakdown = {
    baseHours: Math.round(result.baseWorkHours * 10) / 10,
    extraHours: Math.round(result.extraWorkHours * 10) / 10,
    total: Math.round(result.totalWorkHours * 10) / 10
  };
  
  return result;
}

/**
 * 批量计算多个值乘记录的工时
 */
export function batchCalculateDutyWorkHours(
  dutyRoutes: string[],
  matchResults: Map<string, RouteMatchResult>,
  routeWorkHoursCache: Map<string, RouteWorkHours>,
  allTrains: TrainInfo[] = []
): Map<string, DutyWorkHoursResult> {
  const results = new Map<string, DutyWorkHoursResult>();
  
  for (const dutyRoute of dutyRoutes) {
    const matchResult = matchResults.get(dutyRoute);
    if (!matchResult) continue;
    
    const baseRouteWorkHours = matchResult.matchedRoute 
      ? routeWorkHoursCache.get(matchResult.matchedRoute)
      : null;
    
    const workHoursResult = calculateDutyWorkHours(
      dutyRoute,
      matchResult,
      baseRouteWorkHours,
      allTrains
    );
    
    results.set(dutyRoute, workHoursResult);
  }
  
  return results;
}
