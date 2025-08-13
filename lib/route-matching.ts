/**
 * 交路匹配算法
 * 识别值乘交路与车底交路的关系类型
 */

export type RouteRelationType = 'exact' | 'subset' | 'superset' | 'intersection' | 'none';

export interface RouteMatchResult {
  relationType: RouteRelationType;
  matchedRoute: string | null;
  confidence: number; // 匹配置信度 0-1
  details: {
    dutyTrains: string[];      // 值乘交路车次
    matchedTrains: string[];   // 匹配的车底交路车次
    commonTrains: string[];    // 共同车次
    extraTrains: string[];     // 额外车次（仅超集情况）
    missingTrains: string[];   // 缺失车次（仅子集情况）
  };
}

/**
 * 解析交路字符串为车次数组
 */
function parseRoute(route: string): string[] {
  if (!route || typeof route !== 'string') {
    return [];
  }
  
  return route.split('/').map(train => train.trim()).filter(train => train.length > 0);
}

/**
 * 检查数组A是否是数组B的连续子集
 */
function isConsecutiveSubset(subset: string[], superset: string[]): boolean {
  if (subset.length === 0) return true;
  if (subset.length > superset.length) return false;
  
  for (let i = 0; i <= superset.length - subset.length; i++) {
    let match = true;
    for (let j = 0; j < subset.length; j++) {
      if (superset[i + j] !== subset[j]) {
        match = false;
        break;
      }
    }
    if (match) return true;
  }
  
  return false;
}

/**
 * 检查数组A是否是数组B的子集（不要求连续）
 */
function isSubset(subset: string[], superset: string[]): boolean {
  return subset.every(train => superset.includes(train));
}

/**
 * 计算两个数组的交集
 */
function getIntersection(arr1: string[], arr2: string[]): string[] {
  return arr1.filter(item => arr2.includes(item));
}

/**
 * 计算两个数组的差集 (arr1 - arr2)
 */
function getDifference(arr1: string[], arr2: string[]): string[] {
  return arr1.filter(item => !arr2.includes(item));
}

/**
 * 计算匹配置信度
 */
function calculateConfidence(
  relationType: RouteRelationType,
  dutyTrains: string[],
  matchedTrains: string[],
  commonTrains: string[]
): number {
  switch (relationType) {
    case 'exact':
      return 1.0; // 完全匹配，置信度最高
    
    case 'subset':
      // 子集的置信度 = 公共车次数 / 值乘车次数
      return dutyTrains.length > 0 ? commonTrains.length / dutyTrains.length : 0;
    
    case 'superset':
      // 超集的置信度 = 匹配车次数 / 车底交路车次数
      return matchedTrains.length > 0 ? commonTrains.length / matchedTrains.length : 0;
    
    case 'intersection':
      // 交集的置信度 = 公共车次数 / 较大集合的车次数
      const maxLength = Math.max(dutyTrains.length, matchedTrains.length);
      return maxLength > 0 ? commonTrains.length / maxLength : 0;
    
    case 'none':
      return 0; // 无匹配，置信度为0
    
    default:
      return 0;
  }
}

/**
 * 单个交路匹配
 */
function matchSingleRoute(dutyRoute: string, candidateRoute: string): RouteMatchResult {
  const dutyTrains = parseRoute(dutyRoute);
  const candidateTrains = parseRoute(candidateRoute);
  
  // 空值处理
  if (dutyTrains.length === 0 || candidateTrains.length === 0) {
    return {
      relationType: 'none',
      matchedRoute: null,
      confidence: 0,
      details: {
        dutyTrains,
        matchedTrains: candidateTrains,
        commonTrains: [],
        extraTrains: [],
        missingTrains: dutyTrains
      }
    };
  }
  
  const commonTrains = getIntersection(dutyTrains, candidateTrains);
  
  // 1. 检查完全匹配
  if (dutyTrains.length === candidateTrains.length && 
      dutyTrains.every((train, index) => train === candidateTrains[index])) {
    return {
      relationType: 'exact',
      matchedRoute: candidateRoute,
      confidence: 1.0,
      details: {
        dutyTrains,
        matchedTrains: candidateTrains,
        commonTrains: dutyTrains,
        extraTrains: [],
        missingTrains: []
      }
    };
  }
  
  // 2. 检查子集关系（值乘交路是车底交路的子集）
  if (isConsecutiveSubset(dutyTrains, candidateTrains)) {
    return {
      relationType: 'subset',
      matchedRoute: candidateRoute,
      confidence: calculateConfidence('subset', dutyTrains, candidateTrains, commonTrains),
      details: {
        dutyTrains,
        matchedTrains: candidateTrains,
        commonTrains,
        extraTrains: [],
        missingTrains: []
      }
    };
  }
  
  // 3. 检查超集关系（值乘交路包含车底交路）
  if (isConsecutiveSubset(candidateTrains, dutyTrains)) {
    const extraTrains = getDifference(dutyTrains, candidateTrains);
    return {
      relationType: 'superset',
      matchedRoute: candidateRoute,
      confidence: calculateConfidence('superset', dutyTrains, candidateTrains, commonTrains),
      details: {
        dutyTrains,
        matchedTrains: candidateTrains,
        commonTrains,
        extraTrains,
        missingTrains: []
      }
    };
  }
  
  // 4. 检查交集关系（有部分重叠但非包含关系）
  if (commonTrains.length > 0) {
    const extraTrains = getDifference(dutyTrains, candidateTrains);
    const missingTrains = getDifference(candidateTrains, dutyTrains);
    
    return {
      relationType: 'intersection',
      matchedRoute: candidateRoute,
      confidence: calculateConfidence('intersection', dutyTrains, candidateTrains, commonTrains),
      details: {
        dutyTrains,
        matchedTrains: candidateTrains,
        commonTrains,
        extraTrains,
        missingTrains
      }
    };
  }
  
  // 5. 无匹配
  return {
    relationType: 'none',
    matchedRoute: null,
    confidence: 0,
    details: {
      dutyTrains,
      matchedTrains: candidateTrains,
      commonTrains: [],
      extraTrains: dutyTrains,
      missingTrains: []
    }
  };
}

/**
 * 在多个候选交路中找到最佳匹配
 */
export function findBestRouteMatch(
  dutyRoute: string,
  candidateRoutes: string[]
): RouteMatchResult {
  if (!dutyRoute || candidateRoutes.length === 0) {
    return {
      relationType: 'none',
      matchedRoute: null,
      confidence: 0,
      details: {
        dutyTrains: parseRoute(dutyRoute),
        matchedTrains: [],
        commonTrains: [],
        extraTrains: [],
        missingTrains: []
      }
    };
  }
  
  let bestMatch: RouteMatchResult | null = null;
  
  // 按优先级排序：exact > subset > superset > intersection > none
  const priorityOrder: RouteRelationType[] = ['exact', 'subset', 'superset', 'intersection', 'none'];
  
  for (const candidateRoute of candidateRoutes) {
    const match = matchSingleRoute(dutyRoute, candidateRoute);
    
    if (!bestMatch || 
        priorityOrder.indexOf(match.relationType) < priorityOrder.indexOf(bestMatch.relationType) ||
        (match.relationType === bestMatch.relationType && match.confidence > bestMatch.confidence)) {
      bestMatch = match;
    }
    
    // 如果找到完全匹配，直接返回
    if (match.relationType === 'exact') {
      break;
    }
  }
  
  return bestMatch || {
    relationType: 'none',
    matchedRoute: null,
    confidence: 0,
    details: {
      dutyTrains: parseRoute(dutyRoute),
      matchedTrains: [],
      commonTrains: [],
      extraTrains: [],
      missingTrains: []
    }
  };
}

/**
 * 批量匹配多个值乘交路
 */
export function batchMatchRoutes(
  dutyRoutes: string[],
  candidateRoutes: string[]
): Map<string, RouteMatchResult> {
  const results = new Map<string, RouteMatchResult>();
  
  for (const dutyRoute of dutyRoutes) {
    const match = findBestRouteMatch(dutyRoute, candidateRoutes);
    results.set(dutyRoute, match);
  }
  
  return results;
}

/**
 * 获取匹配统计信息
 */
export function getMatchingStats(matches: Map<string, RouteMatchResult>) {
  const stats = {
    total: matches.size,
    exact: 0,
    subset: 0,
    superset: 0,
    intersection: 0,
    none: 0,
    averageConfidence: 0
  };
  
  let totalConfidence = 0;
  
  for (const match of matches.values()) {
    stats[match.relationType]++;
    totalConfidence += match.confidence;
  }
  
  stats.averageConfidence = stats.total > 0 ? totalConfidence / stats.total : 0;
  
  return stats;
}
