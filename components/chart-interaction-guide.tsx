"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { MousePointer, Eye, Filter, BarChart3 } from "lucide-react"

export function ChartInteractionGuide() {
  return (
    <Card className="mb-6">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center space-x-2">
          <MousePointer className="w-5 h-5" />
          <span>图表交互说明</span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
              <MousePointer className="w-4 h-4 text-blue-600" />
            </div>
            <div>
              <div className="text-sm font-medium">点击筛选</div>
              <div className="text-xs text-muted-foreground">点击图表元素进行筛选</div>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
              <Filter className="w-4 h-4 text-green-600" />
            </div>
            <div>
              <div className="text-sm font-medium">联动筛选</div>
              <div className="text-xs text-muted-foreground">所有图表同步更新</div>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 bg-orange-100 rounded-full flex items-center justify-center">
              <Eye className="w-4 h-4 text-orange-600" />
            </div>
            <div>
              <div className="text-sm font-medium">高亮显示</div>
              <div className="text-xs text-muted-foreground">筛选项高亮标识</div>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 bg-purple-100 rounded-full flex items-center justify-center">
              <BarChart3 className="w-4 h-4 text-purple-600" />
            </div>
            <div>
              <div className="text-sm font-medium">实时更新</div>
              <div className="text-xs text-muted-foreground">数据实时响应变化</div>
            </div>
          </div>
        </div>
        <div className="mt-4 p-3 bg-blue-50 rounded-lg">
          <div className="text-sm text-blue-800">
            <strong>使用提示：</strong>
            点击任意图表中的数据点（柱状图、排行榜项目等）即可应用筛选，所有相关图表将同步更新。
            使用筛选状态面板可以查看当前筛选条件并快速清除。
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
