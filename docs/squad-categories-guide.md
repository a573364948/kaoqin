# 车队分类功能使用指南

## 功能概述

车队分类功能将所有车队分为两大类：
- **高铁**：包括高铁车队和高铁动车组相关车队
- **普速、动车**：包括普通客车、货车、城际等其他类型车队

## 已实现的功能

### 1. 数据库层面
- ✅ 在 `squads` 表中添加了 `category` 字段
- ✅ 自动分类现有车队数据
- ✅ 支持分类查询和统计

### 2. API 接口
- ✅ `/api/squads` - 获取车队列表（包含分类信息）
- ✅ `/api/squads/categories` - 车队分类管理 API
  - GET: 获取分类统计
  - POST: 批量更新车队分类

### 3. 管理界面
- ✅ `/management/squad-categories` - 车队分类管理页面
- ✅ 在侧边栏添加导航入口

### 4. 工具函数
- ✅ `lib/squad-categories.ts` - 分类常量和工具函数

## 使用方法

### 在前端组件中获取分类数据

```typescript
import { SQUAD_CATEGORIES, getCategoryBadgeVariant } from '@/lib/squad-categories';

// 获取车队分类统计
const response = await fetch('/api/squads/categories');
const data = await response.json();

if (data.success) {
  console.log('分类汇总:', data.data.summary);
  console.log('分类详情:', data.data.details);
}
```

### 在 API 中按分类筛选车队

```typescript
// 获取高铁车队
const highSpeedSquads = db.prepare(`
  SELECT * FROM squads WHERE category = '高铁'
`).all();

// 获取普速、动车车队
const regularSquads = db.prepare(`
  SELECT * FROM squads WHERE category = '普速、动车'
`).all();
```

### 在报表中使用分类

可以在现有的报表功能中添加按车队分类的筛选和统计：

```typescript
// 在打卡失败分析中按分类统计
const categoryFailureStats = db.prepare(`
  SELECT 
    s.category,
    COUNT(*) as total_records,
    COUNT(CASE WHEN ar.result = '缺勤' THEN 1 END) as absent_count,
    COUNT(CASE WHEN ar.result = '异常时段打卡' THEN 1 END) as overtime_count
  FROM attendance_records ar
  JOIN employees e ON ar.employee_id = e.id
  JOIN squads s ON e.squad_id = s.id
  WHERE ar.attendance_date >= ? AND ar.attendance_date <= ?
  GROUP BY s.category
`).all(startDate, endDate);
```

## 数据统计

当前系统中的车队分类情况：

| 分类 | 车队数量 | 员工总数 | 代表车队 |
|------|----------|----------|----------|
| 高铁 | 5个 | 1,026人 | 京哈高铁车队、京广高铁车队、高铁一队等 |
| 普速、动车 | 12个 | 1,290人 | 京秦车队、京广动卧车队、联运车队等 |

## 管理操作

### 修改车队分类

1. 访问 `/management/squad-categories` 页面
2. 在表格中选择要修改的车队
3. 使用下拉菜单更改分类
4. 点击"保存更改"按钮

### 批量更新分类

使用 API 进行批量更新：

```javascript
const updates = [
  { squadId: 1, category: '高铁' },
  { squadId: 2, category: '普速、动车' }
];

const response = await fetch('/api/squads/categories', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ updates })
});
```

## 扩展建议

后续可以基于车队分类实现以下功能：

1. **报表筛选**：在各种报表中添加按分类筛选的选项
2. **分类对比**：高铁 vs 普速、动车的考勤数据对比分析
3. **权限管理**：基于车队分类设置不同的数据访问权限
4. **自动分类**：新增车队时根据名称自动识别分类
5. **分类报告**：生成分类专项报告

## 注意事项

1. 分类字段已设置默认值为"普速、动车"
2. 所有现有车队都已完成分类
3. 分类更改会立即生效，影响相关统计结果
4. 建议定期备份数据库以防误操作