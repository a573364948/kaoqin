'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

interface RelationTypeStat {
  route_relation_type: string;
  count: number;
  total_hours: number;
  avg_hours: number;
}

interface SquadStat {
  squad_name: string;
  duty_count: number;
  employee_count: number;
  total_hours: number;
  avg_hours: number;
}

interface DutyWorkHoursChartProps {
  relationTypeStats: RelationTypeStat[];
  squadStats: SquadStat[];
  overview: {
    totalDutyCount: number;
    totalWorkHours: number;
    totalBaseWorkHours: number;
    totalExtraWorkHours: number;
  } | null;
}

export default function DutyWorkHoursChart({ 
  relationTypeStats, 
  squadStats, 
  overview 
}: DutyWorkHoursChartProps) {
  
  // 关系类型配置
  const getRelationTypeConfig = (type: string) => {
    const configs = {
      exact: { label: "完全匹配", color: "bg-green-500", textColor: "text-green-700" },
      subset: { label: "子交路", color: "bg-blue-500", textColor: "text-blue-700" },
      superset: { label: "超集", color: "bg-orange-500", textColor: "text-orange-700" },
      intersection: { label: "交集", color: "bg-purple-500", textColor: "text-purple-700" },
      none: { label: "独立", color: "bg-gray-500", textColor: "text-gray-700" }
    };
    return configs[type as keyof typeof configs] || configs.none;
  };

  // 计算百分比
  const getPercentage = (value: number, total: number) => {
    return total > 0 ? ((value / total) * 100).toFixed(1) : '0.0';
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* 关系类型分布图表 */}
      <Card>
        <CardHeader>
          <CardTitle>关系类型分布</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {relationTypeStats.map((stat) => {
              const config = getRelationTypeConfig(stat.route_relation_type);
              const percentage = overview ? getPercentage(stat.count, overview.totalDutyCount) : '0.0';
              const widthPercentage = overview ? (stat.count / overview.totalDutyCount) * 100 : 0;
              
              return (
                <div key={stat.route_relation_type} className="space-y-2">
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className={config.textColor}>
                        {config.label}
                      </Badge>
                      <span className="text-sm text-muted-foreground">
                        {stat.count}次 ({percentage}%)
                      </span>
                    </div>
                    <div className="text-right">
                      <div className="font-semibold">{stat.total_hours}h</div>
                      <div className="text-xs text-muted-foreground">平均 {stat.avg_hours}h</div>
                    </div>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div 
                      className={`${config.color} h-2 rounded-full transition-all duration-500`}
                      style={{ width: `${widthPercentage}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* 车队工时分布图表 */}
      <Card>
        <CardHeader>
          <CardTitle>车队工时分布</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {squadStats.slice(0, 8).map((squad, index) => {
              const maxHours = Math.max(...squadStats.map(s => s.total_hours));
              const widthPercentage = maxHours > 0 ? (squad.total_hours / maxHours) * 100 : 0;
              const colors = [
                'bg-blue-500', 'bg-green-500', 'bg-yellow-500', 'bg-red-500',
                'bg-purple-500', 'bg-pink-500', 'bg-indigo-500', 'bg-teal-500'
              ];
              
              return (
                <div key={squad.squad_name} className="space-y-2">
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-xs font-semibold">
                        {index + 1}
                      </div>
                      <span className="font-medium text-sm">{squad.squad_name}</span>
                    </div>
                    <div className="text-right">
                      <div className="font-semibold">{squad.total_hours}h</div>
                      <div className="text-xs text-muted-foreground">
                        {squad.employee_count}人 · 平均{squad.avg_hours}h
                      </div>
                    </div>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div 
                      className={`${colors[index % colors.length]} h-2 rounded-full transition-all duration-500`}
                      style={{ width: `${widthPercentage}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* 工时构成分析 */}
      {overview && (
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>工时构成分析</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* 总工时分布 */}
              <div className="space-y-4">
                <h4 className="font-semibold text-sm">总工时分布</h4>
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-sm">基础工时</span>
                    <span className="font-semibold">{overview.totalBaseWorkHours.toLocaleString()}h</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div 
                      className="bg-green-500 h-2 rounded-full"
                      style={{ 
                        width: `${(overview.totalBaseWorkHours / overview.totalWorkHours) * 100}%` 
                      }}
                    />
                  </div>
                  
                  <div className="flex justify-between items-center">
                    <span className="text-sm">额外工时</span>
                    <span className="font-semibold">{overview.totalExtraWorkHours.toLocaleString()}h</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div 
                      className="bg-orange-500 h-2 rounded-full"
                      style={{ 
                        width: `${(overview.totalExtraWorkHours / overview.totalWorkHours) * 100}%` 
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* 工时比例 */}
              <div className="space-y-4">
                <h4 className="font-semibold text-sm">工时比例</h4>
                <div className="space-y-3">
                  <div className="text-center p-4 bg-green-50 rounded-lg">
                    <div className="text-2xl font-bold text-green-600">
                      {getPercentage(overview.totalBaseWorkHours, overview.totalWorkHours)}%
                    </div>
                    <div className="text-sm text-green-600">基础工时占比</div>
                  </div>
                  
                  <div className="text-center p-4 bg-orange-50 rounded-lg">
                    <div className="text-2xl font-bold text-orange-600">
                      {getPercentage(overview.totalExtraWorkHours, overview.totalWorkHours)}%
                    </div>
                    <div className="text-sm text-orange-600">额外工时占比</div>
                  </div>
                </div>
              </div>

              {/* 效率指标 */}
              <div className="space-y-4">
                <h4 className="font-semibold text-sm">效率指标</h4>
                <div className="space-y-3">
                  <div className="flex justify-between">
                    <span className="text-sm">总值乘次数:</span>
                    <span className="font-semibold">{overview.totalDutyCount.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm">总工时:</span>
                    <span className="font-semibold">{overview.totalWorkHours.toLocaleString()}h</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm">次均工时:</span>
                    <span className="font-semibold">
                      {(overview.totalWorkHours / overview.totalDutyCount).toFixed(1)}h
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm">基础/额外比:</span>
                    <span className="font-semibold">
                      {(overview.totalBaseWorkHours / overview.totalExtraWorkHours).toFixed(1)}:1
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
