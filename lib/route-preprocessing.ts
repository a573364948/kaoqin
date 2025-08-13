/**
 * 值乘交路数据预处理工具
 * 处理连续重复车次的问题
 */

/**
 * 去除交路中连续重复的车次
 * 例如：K411/K411/K412/K412 -> K411/K412
 * 
 * @param routeSubject 原始值乘交路字符串
 * @returns 处理后的交路字符串
 */
export function preprocessRouteSubject(routeSubject: string): string {
  if (!routeSubject || typeof routeSubject !== 'string') {
    return routeSubject;
  }

  // 分割车次
  const trains = routeSubject.split('/').filter(train => train.trim() !== '');
  
  if (trains.length === 0) {
    return routeSubject;
  }

  // 去除连续重复的车次
  const uniqueTrains: string[] = [];
  let lastTrain = '';

  for (const train of trains) {
    const trimmedTrain = train.trim();
    if (trimmedTrain !== lastTrain) {
      uniqueTrains.push(trimmedTrain);
      lastTrain = trimmedTrain;
    }
  }

  return uniqueTrains.join('/');
}

/**
 * 批量预处理值乘交路数据
 * 
 * @param routeSubjects 值乘交路字符串数组
 * @returns 处理后的交路字符串数组
 */
export function batchPreprocessRouteSubjects(routeSubjects: string[]): string[] {
  return routeSubjects.map(route => preprocessRouteSubject(route));
}

/**
 * 创建原始交路到处理后交路的映射
 * 用于追踪数据变化
 * 
 * @param routeSubjects 原始值乘交路字符串数组
 * @returns 映射对象 { 原始交路: 处理后交路 }
 */
export function createRoutePreprocessingMap(routeSubjects: string[]): Map<string, string> {
  const map = new Map<string, string>();
  
  for (const original of routeSubjects) {
    const processed = preprocessRouteSubject(original);
    map.set(original, processed);
  }
  
  return map;
}

/**
 * 分析预处理效果
 * 统计有多少交路被修改了
 * 
 * @param routeSubjects 原始值乘交路字符串数组
 * @returns 分析结果
 */
export function analyzePreprocessingEffect(routeSubjects: string[]): {
  totalRoutes: number;
  modifiedRoutes: number;
  modificationRate: number;
  examples: Array<{ original: string; processed: string }>;
} {
  const examples: Array<{ original: string; processed: string }> = [];
  let modifiedCount = 0;

  for (const original of routeSubjects) {
    const processed = preprocessRouteSubject(original);
    
    if (original !== processed) {
      modifiedCount++;
      
      // 收集前10个示例
      if (examples.length < 10) {
        examples.push({ original, processed });
      }
    }
  }

  return {
    totalRoutes: routeSubjects.length,
    modifiedRoutes: modifiedCount,
    modificationRate: routeSubjects.length > 0 ? (modifiedCount / routeSubjects.length) * 100 : 0,
    examples
  };
}

/**
 * 验证预处理结果
 * 检查处理后的交路是否符合预期格式
 * 
 * @param processedRoute 处理后的交路字符串
 * @returns 验证结果
 */
export function validateProcessedRoute(processedRoute: string): {
  isValid: boolean;
  issues: string[];
} {
  const issues: string[] = [];
  
  if (!processedRoute || processedRoute.trim() === '') {
    issues.push('交路为空');
    return { isValid: false, issues };
  }

  const trains = processedRoute.split('/').filter(train => train.trim() !== '');
  
  if (trains.length === 0) {
    issues.push('没有有效的车次');
  }

  // 检查是否还有连续重复的车次
  for (let i = 1; i < trains.length; i++) {
    if (trains[i].trim() === trains[i - 1].trim()) {
      issues.push(`发现连续重复车次: ${trains[i]}`);
    }
  }

  // 检查车次格式（基本验证）
  for (const train of trains) {
    const trimmed = train.trim();
    if (trimmed.length === 0) {
      issues.push('发现空车次');
    } else if (!/^[A-Z0-9]+$/.test(trimmed)) {
      issues.push(`车次格式可能有问题: ${trimmed}`);
    }
  }

  return {
    isValid: issues.length === 0,
    issues
  };
}
