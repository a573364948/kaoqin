'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export default function GenerateDutyPage() {
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<any[]>([]);

  const generateDutyRecords = async (month: string) => {
    setLoading(true);
    try {
      const response = await fetch(`/api/admin/generate-${month}-duty`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        }
      });

      const data = await response.json();
      setResults(prev => [...prev, { month, data, timestamp: new Date().toLocaleString() }]);
      
    } catch (error) {
      console.error(`生成${month}月份值乘记录失败:`, error);
      setResults(prev => [...prev, { 
        month, 
        data: { success: false, error: error instanceof Error ? error.message : '生成失败' }, 
        timestamp: new Date().toLocaleString() 
      }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold">生成值乘记录</h1>
        <p className="text-muted-foreground">为指定月份生成职工值乘工时记录</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle>6月份值乘记录</CardTitle>
          </CardHeader>
          <CardContent>
            <Button 
              onClick={() => generateDutyRecords('june')} 
              disabled={loading}
              className="w-full"
            >
              {loading ? '生成中...' : '生成6月份记录'}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>7月份值乘记录</CardTitle>
          </CardHeader>
          <CardContent>
            <Button 
              onClick={() => generateDutyRecords('july')} 
              disabled={loading}
              className="w-full"
            >
              {loading ? '生成中...' : '生成7月份记录'}
            </Button>
          </CardContent>
        </Card>
      </div>

      {results.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>生成结果</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {results.map((result, index) => (
                <div key={index} className="border rounded p-4">
                  <div className="flex justify-between items-center mb-2">
                    <h3 className="font-semibold">{result.month}月份</h3>
                    <span className="text-sm text-muted-foreground">{result.timestamp}</span>
                  </div>
                  <div className="bg-gray-50 p-3 rounded">
                    <pre className="text-sm overflow-auto">
                      {JSON.stringify(result.data, null, 2)}
                    </pre>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
