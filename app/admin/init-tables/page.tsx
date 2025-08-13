'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function InitTablesPage() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);

  const initTables = async () => {
    setLoading(true);
    setResult(null);
    
    try {
      const response = await fetch('/api/admin/init-duty-tables', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });
      
      const data = await response.json();
      setResult(data);
    } catch (error) {
      setResult({
        success: false,
        error: error instanceof Error ? error.message : '请求失败'
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container mx-auto p-6">
      <Card>
        <CardHeader>
          <CardTitle>初始化职工值乘工时统计数据表</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <p className="text-sm text-muted-foreground mb-4">
              点击下面的按钮来创建职工值乘工时统计系统所需的数据表：
            </p>
            <ul className="text-sm text-muted-foreground list-disc list-inside space-y-1">
              <li>duty_records - 值乘记录表</li>
              <li>route_work_hours_cache - 交路工时缓存表</li>
            </ul>
          </div>
          
          <Button 
            onClick={initTables} 
            disabled={loading}
            className="w-full"
          >
            {loading ? '正在创建...' : '初始化数据表'}
          </Button>
          
          {result && (
            <Card className={result.success ? 'border-green-200' : 'border-red-200'}>
              <CardContent className="pt-6">
                <pre className="text-sm overflow-auto">
                  {JSON.stringify(result, null, 2)}
                </pre>
              </CardContent>
            </Card>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
