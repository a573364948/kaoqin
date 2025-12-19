'use client';

import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';

type Squad = {
  id: number;
  name: string;
  category: string;
  employee_count: number;
};

type CategorySummary = {
  category: string;
  squad_count: number;
  employee_count: number;
};

const SquadCategoriesPage = () => {
  const [squads, setSquads] = useState<Squad[]>([]);
  const [summary, setSummary] = useState<CategorySummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [changes, setChanges] = useState<Record<number, string>>({});

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      
      // 获取分类数据
      const categoriesRes = await fetch('/api/squads/categories');
      const categoriesData = await categoriesRes.json();
      
      if (categoriesData.success) {
        setSummary(categoriesData.data.summary);
        
        // 将分组数据转换为扁平数组
        const allSquads: Squad[] = [];
        Object.entries(categoriesData.data.details).forEach(([category, squads]) => {
          (squads as any[]).forEach(squad => {
            allSquads.push({
              ...squad,
              category
            });
          });
        });
        setSquads(allSquads);
      }
    } catch (error) {
      console.error('Failed to fetch data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCategoryChange = (squadId: number, newCategory: string) => {
    setChanges(prev => ({
      ...prev,
      [squadId]: newCategory
    }));
  };

  const saveChanges = async () => {
    if (Object.keys(changes).length === 0) {
      alert('没有需要保存的更改');
      return;
    }

    try {
      setSaving(true);
      
      const updates = Object.entries(changes).map(([squadId, category]) => ({
        squadId: parseInt(squadId),
        category
      }));

      console.log('保存车队分类更改:', updates);

      const response = await fetch('/api/squads/categories', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ updates }),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const result = await response.json();

      if (result.success) {
        console.log('保存成功:', result.data);
        
        // 更新本地状态
        setSquads(prev => prev.map(squad => {
          const newCategory = changes[squad.id];
          return newCategory ? { ...squad, category: newCategory } : squad;
        }));
        
        setChanges({});
        
        // 重新获取汇总数据
        await fetchData();
        
        // 显示详细的成功消息
        if (result.summary) {
          const { total, success, failed } = result.summary;
          if (failed === 0) {
            alert(`✓ 成功保存 ${success} 个车队的分类更改！`);
          } else {
            alert(`部分保存成功: ${success} 个成功, ${failed} 个失败。请检查控制台了解详情。`);
          }
        } else {
          alert(`✓ 成功保存 ${updates.length} 个车队的分类更改！`);
        }
      } else {
        console.error('保存失败:', result.error);
        alert('保存失败: ' + (result.error || '未知错误'));
      }
    } catch (error) {
      console.error('保存过程中出现错误:', error);
      alert('保存失败: ' + error.message);
    } finally {
      setSaving(false);
    }
  };

  const cancelChanges = () => {
    setChanges({});
  };

  const getEffectiveCategory = (squad: Squad) => {
    return changes[squad.id] || squad.category;
  };

  const hasChanges = Object.keys(changes).length > 0;

  if (loading) {
    return <div className="p-6">加载中...</div>;
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">车队分类管理</h1>
        {hasChanges && (
          <div className="flex gap-2">
            <Button variant="outline" onClick={cancelChanges}>
              取消更改
            </Button>
            <Button onClick={saveChanges} disabled={saving}>
              {saving ? '保存中...' : `保存更改 (${Object.keys(changes).length})`}
            </Button>
          </div>
        )}
      </div>

      {/* 分类汇总 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {summary.map((item) => (
          <Card key={item.category}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Badge variant={item.category === '高铁' ? 'default' : 'secondary'}>
                  {item.category}
                </Badge>
                类车队
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span>车队数量:</span>
                  <span className="font-semibold">{item.squad_count} 个</span>
                </div>
                <div className="flex justify-between">
                  <span>员工总数:</span>
                  <span className="font-semibold">{item.employee_count} 人</span>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* 车队分类表格 */}
      <Card>
        <CardHeader>
          <CardTitle>车队分类详情</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>车队名称</TableHead>
                <TableHead>当前分类</TableHead>
                <TableHead>员工数量</TableHead>
                <TableHead>操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {squads.map((squad) => {
                const effectiveCategory = getEffectiveCategory(squad);
                const isChanged = changes[squad.id] !== undefined;
                
                return (
                  <TableRow key={squad.id} className={isChanged ? 'bg-yellow-50' : ''}>
                    <TableCell className="font-medium">{squad.name}</TableCell>
                    <TableCell>
                      <Badge variant={effectiveCategory === '高铁' ? 'default' : 'secondary'}>
                        {effectiveCategory}
                      </Badge>
                      {isChanged && (
                        <Badge variant="outline" className="ml-2">
                          已修改
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>{squad.employee_count} 人</TableCell>
                    <TableCell>
                      <Select
                        value={effectiveCategory}
                        onValueChange={(value) => handleCategoryChange(squad.id, value)}
                      >
                        <SelectTrigger className="w-32">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="高铁">高铁</SelectItem>
                          <SelectItem value="普速、动车">普速、动车</SelectItem>
                        </SelectContent>
                      </Select>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
};

export default SquadCategoriesPage;