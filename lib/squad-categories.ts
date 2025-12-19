/**
 * 车队分类管理工具
 */

// 车队分类常量
export const SQUAD_CATEGORIES = {
  HIGH_SPEED: '高铁',
  REGULAR_SPEED: '普速、动车'
} as const;

export type SquadCategory = typeof SQUAD_CATEGORIES[keyof typeof SQUAD_CATEGORIES];

// 获取所有分类
export function getAllCategories(): SquadCategory[] {
  return Object.values(SQUAD_CATEGORIES);
}

// 验证分类是否有效
export function isValidCategory(category: string): category is SquadCategory {
  return Object.values(SQUAD_CATEGORIES).includes(category as SquadCategory);
}

// 根据车队名称自动识别分类
export function getSquadCategoryByName(squadName: string): SquadCategory {
  const name = squadName.toLowerCase();
  
  // 高铁关键词
  const highSpeedKeywords = ['高铁', '高速', 'crh', 'g'];
  
  // 检查是否包含高铁关键词
  if (highSpeedKeywords.some(keyword => name.includes(keyword))) {
    return SQUAD_CATEGORIES.HIGH_SPEED;
  }
  
  // 默认为普速、动车
  return SQUAD_CATEGORIES.REGULAR_SPEED;
}

// 获取分类的显示样式
export function getCategoryBadgeVariant(category: SquadCategory): 'default' | 'secondary' {
  switch (category) {
    case SQUAD_CATEGORIES.HIGH_SPEED:
      return 'default';
    case SQUAD_CATEGORIES.REGULAR_SPEED:
      return 'secondary';
    default:
      return 'secondary';
  }
}

// 获取分类统计信息
export interface CategoryStats {
  category: SquadCategory;
  squadCount: number;
  employeeCount: number;
}

// 分类显示颜色
export function getCategoryColor(category: SquadCategory): string {
  switch (category) {
    case SQUAD_CATEGORIES.HIGH_SPEED:
      return 'bg-blue-100 text-blue-800';
    case SQUAD_CATEGORIES.REGULAR_SPEED:
      return 'bg-green-100 text-green-800';
    default:
      return 'bg-gray-100 text-gray-800';
  }
}