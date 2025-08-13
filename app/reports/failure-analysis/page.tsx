'use client';

import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Label } from '@/components/ui/label';

type Squad = { id: number; name: string };
type Team = { id: number; name: string; squad_id: number };

const FailureAnalysisPage = () => {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const defaultStart = `${yyyy}-${mm}-01`;
  const lastDay = new Date(yyyy, now.getMonth() + 1, 0).getDate();
  const defaultEnd = `${yyyy}-${mm}-${String(lastDay).padStart(2, '0')}`;

  const [filters, setFilters] = useState({ 
    startDate: defaultStart, 
    endDate: defaultEnd, 
    squadId: 'all', 
    teamId: 'all', 
    minRecords: 1, 
    topN: 50 
  });
  const [squads, setSquads] = useState<Squad[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [data, setData] = useState<any>(null);
  
  // 分页状态
  const [teamPage, setTeamPage] = useState(1);
  const [teamLimit] = useState(20);
  const [personnelPage, setPersonnelPage] = useState(1);
  const [personnelLimit] = useState(20);

  useEffect(() => {
    const fetchSquads = async () => {
      try {
        const r = await fetch('/api/squads');
        const j = await r.json();
        if (j?.success) setSquads(j.data);
      } catch (e) {
        console.error('Failed to fetch squads:', e);
      }
    };
    fetchSquads();
  }, []);

  useEffect(() => {
    const fetchTeams = async () => {
      if (!filters.squadId || filters.squadId === 'all') {
        setTeams([]);
        return;
      }
      try {
        const p = new URLSearchParams({ squadId: String(filters.squadId) });
        const r = await fetch(`/api/teams?${p.toString()}`);
        const j = await r.json();
        if (j?.success) setTeams(j.data);
      } catch (e) {
        console.error('Failed to fetch teams:', e);
      }
    };
    fetchTeams();
  }, [filters.squadId]);

  const fetchAnalysis = async () => {
    try {
      setLoading(true);
      setError('');
      const p = new URLSearchParams({
        startDate: filters.startDate,
        endDate: filters.endDate,
        topN: String(filters.topN),
        minRecords: String(filters.minRecords),
        teamPage: String(teamPage),
        teamLimit: String(teamLimit),
        personnelPage: String(personnelPage),
        personnelLimit: String(personnelLimit),
      });
      if (filters.squadId && filters.squadId !== 'all') p.set('squadId', String(filters.squadId));
      if (filters.teamId && filters.teamId !== 'all') p.set('teamId', String(filters.teamId));
      
      const res = await fetch(`/api/reports/failure-analysis?${p.toString()}`, { 
        cache: 'no-store' 
      });
      const json = await res.json();
      
      if (!json?.success) {
        setError(json?.error || '查询失败');
        return;
      }
      setData(json.data);
    } catch (e) {
      setError('查询失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalysis();
  }, [filters.startDate, filters.endDate, filters.squadId, filters.teamId, filters.topN, filters.minRecords, teamPage, personnelPage]);

  const onExport = () => {
    const p = new URLSearchParams({
      startDate: filters.startDate,
      endDate: filters.endDate,
      topN: String(filters.topN),
      minRecords: String(filters.minRecords),
    });
    if (filters.squadId && filters.squadId !== 'all') p.set('squadId', String(filters.squadId));
    if (filters.teamId && filters.teamId !== 'all') p.set('teamId', String(filters.teamId));
    const url = `/api/reports/failure-analysis/export?${p.toString()}`;
    window.open(url, '_blank');
  };

  return (
    <div className="p-6 space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>打卡失败分析（缺勤 / 超时）</CardTitle>
          <CardDescription>按部门/班组统计次数、比例与重点人员（按个人失败率）</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-6 gap-4 items-end">
            <div>
              <Label>开始日期</Label>
              <Input 
                type="date" 
                value={filters.startDate} 
                onChange={e => setFilters(v => ({ ...v, startDate: e.target.value }))} 
              />
            </div>
            <div>
              <Label>结束日期</Label>
              <Input 
                type="date" 
                value={filters.endDate} 
                onChange={e => setFilters(v => ({ ...v, endDate: e.target.value }))} 
              />
            </div>
            <div>
              <Label>车队</Label>
              <Select value={filters.squadId} onValueChange={v => setFilters(f => ({ ...f, squadId: v, teamId: 'all' }))}>
                <SelectTrigger><SelectValue placeholder="选择车队" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全部车队</SelectItem>
                  {squads.map(s => <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>班组</Label>
              <Select value={filters.teamId} onValueChange={v => setFilters(f => ({ ...f, teamId: v }))}>
                <SelectTrigger><SelectValue placeholder="选择班组" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全部班组</SelectItem>
                  {teams.map(t => <SelectItem key={t.id} value={String(t.id)}>{t.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>最小记录数</Label>
              <Input 
                type="number" 
                min="1" 
                value={filters.minRecords} 
                onChange={e => setFilters(v => ({ ...v, minRecords: parseInt(e.target.value) || 1 }))} 
              />
            </div>
            <div className="flex gap-2">
              <Button onClick={onExport} variant="outline">导出</Button>
              {error && <span className="text-red-600 text-sm">{error}</span>}
            </div>
          </div>
        </CardContent>
      </Card>

      {data && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card>
              <CardHeader>
                <CardTitle>失败率</CardTitle>
                <CardDescription>期间总体</CardDescription>
              </CardHeader>
              <CardContent className="text-2xl font-semibold">
                {data.summary ? (data.summary.failure_rate * 100).toFixed(1) : '0'}%
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>缺勤次数</CardTitle></CardHeader>
              <CardContent className="text-2xl font-semibold">
                {data.summary?.absent_count || 0}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>超时次数</CardTitle></CardHeader>
              <CardContent className="text-2xl font-semibold">
                {data.summary?.overtime_count || 0}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>总打卡记录</CardTitle></CardHeader>
              <CardContent className="text-2xl font-semibold">
                {data.summary?.total_records || 0}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>按车队统计</CardTitle>
              <CardDescription>基于总打卡记录的比例</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>车队</TableHead>
                      <TableHead>总记录</TableHead>
                      <TableHead>缺勤次数</TableHead>
                      <TableHead>超时次数</TableHead>
                      <TableHead>失败总数</TableHead>
                      <TableHead>失败率</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.squads?.map((s: any) => (
                      <TableRow key={s.squad_name}>
                        <TableCell>{s.squad_name}</TableCell>
                        <TableCell>{s.total_records}</TableCell>
                        <TableCell>{s.absent_count}</TableCell>
                        <TableCell>{s.overtime_count}</TableCell>
                        <TableCell>{s.failure_total}</TableCell>
                        <TableCell>{(s.failure_rate * 100).toFixed(1)}%</TableCell>
                      </TableRow>
                    )) || (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center text-muted-foreground">
                          暂无数据
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>按班组统计</CardTitle>
              <CardDescription>基于总打卡记录的比例</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>车队</TableHead>
                      <TableHead>班组</TableHead>
                      <TableHead>总记录</TableHead>
                      <TableHead>缺勤次数</TableHead>
                      <TableHead>超时次数</TableHead>
                      <TableHead>失败总数</TableHead>
                      <TableHead>失败率</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.teams?.map((t: any) => (
                      <TableRow key={`${t.squad_name}-${t.team_name}`}>
                        <TableCell>{t.squad_name}</TableCell>
                        <TableCell>{t.team_name}</TableCell>
                        <TableCell>{t.total_records}</TableCell>
                        <TableCell>{t.absent_count}</TableCell>
                        <TableCell>{t.overtime_count}</TableCell>
                        <TableCell>{t.failure_total}</TableCell>
                        <TableCell>{(t.failure_rate * 100).toFixed(1)}%</TableCell>
                      </TableRow>
                    )) || (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center text-muted-foreground">
                          暂无数据
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
              
              {/* 班组统计分页 */}
              {data.teams && data.teams.length > 0 && data.teamPagination && (
                <div className="flex items-center justify-between mt-4">
                  <div className="text-sm text-muted-foreground">
                    第 {teamPage} / {data.teamPagination.totalPages} 页，共 {data.teamPagination.total} 条记录
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setTeamPage(p => Math.max(1, p - 1))}
                      disabled={teamPage <= 1}
                    >
                      上一页
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setTeamPage(p => p + 1)}
                      disabled={teamPage >= (data.teamPagination.totalPages || 1)}
                    >
                      下一页
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>重点人员（前100人）</CardTitle>
              <CardDescription>按失败率5%档位排序，同档位内按失败次数排序</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>排名</TableHead>
                      <TableHead>工号</TableHead>
                      <TableHead>姓名</TableHead>
                      <TableHead>车队</TableHead>
                      <TableHead>班组</TableHead>
                      <TableHead>总记录</TableHead>
                      <TableHead>缺勤次数</TableHead>
                      <TableHead>超时次数</TableHead>
                      <TableHead>失败总数</TableHead>
                      <TableHead>失败率</TableHead>
                      <TableHead>档位</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.key_personnel?.map((p: any, index: number) => {
                      const globalRank = (personnelPage - 1) * personnelLimit + index + 1;
                      const failureRatePercent = (p.failure_rate * 100);
                      const tierStart = Math.floor(failureRatePercent / 5) * 5;
                      const tierEnd = tierStart + 5;
                      return (
                        <TableRow key={p.employee_id}>
                          <TableCell className="font-semibold">{globalRank}</TableCell>
                          <TableCell>{p.employee_id}</TableCell>
                          <TableCell>{p.name}</TableCell>
                          <TableCell>{p.squad_name}</TableCell>
                          <TableCell>{p.team_name}</TableCell>
                          <TableCell>{p.total_records}</TableCell>
                          <TableCell>{p.absent_count}</TableCell>
                          <TableCell>{p.overtime_count}</TableCell>
                          <TableCell>{p.failure_total}</TableCell>
                          <TableCell>{failureRatePercent.toFixed(1)}%</TableCell>
                          <TableCell>
                            <span className="text-xs bg-gray-100 px-2 py-1 rounded">
                              {tierStart}%-{tierEnd}%
                            </span>
                          </TableCell>
                        </TableRow>
                      );
                    }) || (
                      <TableRow>
                        <TableCell colSpan={11} className="text-center text-muted-foreground">
                          暂无数据
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
              
              {/* 重点人员分页 */}
              {data.key_personnel && data.key_personnel.length > 0 && data.personnelPagination && (
                <div className="flex items-center justify-between mt-4">
                  <div className="text-sm text-muted-foreground">
                    第 {personnelPage} / {data.personnelPagination.totalPages} 页，共 {data.personnelPagination.total} 条记录
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPersonnelPage(p => Math.max(1, p - 1))}
                      disabled={personnelPage <= 1}
                    >
                      上一页
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPersonnelPage(p => p + 1)}
                      disabled={personnelPage >= (data.personnelPagination.totalPages || 1)}
                    >
                      下一页
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
};

export default FailureAnalysisPage;