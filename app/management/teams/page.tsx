"use client"

import { useState, useEffect, useCallback } from "react";
import { PlusCircle, Edit, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

interface Squad {
    id: number;
    name: string;
}

interface Team {
    id?: number;
    name: string;
    code: string;
    description: string;
    squad_id: number;
    squad_name?: string;
}

export default function TeamsManagementPage() {
    const [teams, setTeams] = useState<Team[]>([]);
    const [squads, setSquads] = useState<Squad[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [isAlertOpen, setIsAlertOpen] = useState(false);
    const [editingTeam, setEditingTeam] = useState<Team | null>(null);
    const [teamToDelete, setTeamToDelete] = useState<number | null>(null);
    
    const [selectedSquadFilter, setSelectedSquadFilter] = useState<string>('all');

    const fetchData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const squadsRes = await fetch('/api/squads');
            if (!squadsRes.ok) throw new Error('Failed to fetch squads.');
            const squadsResponse = await squadsRes.json();
            const squadsData = squadsResponse.data || [];
            setSquads(squadsData);

            let teamsUrl = '/api/teams';
            if(selectedSquadFilter !== 'all') {
                teamsUrl += `?squadId=${selectedSquadFilter}`;
            }
            const teamsRes = await fetch(teamsUrl);
            if (!teamsRes.ok) throw new Error('Failed to fetch teams.');
            const teamsResponse = await teamsRes.json();
            const teamsData = teamsResponse.data || [];

            // Map squad_name to teams
            const teamsWithSquadNames = teamsData.map((team: Team) => ({
                ...team,
                squad_name: squadsData.find((s: Squad) => s.id === team.squad_id)?.name || 'N/A'
            }));
            setTeams(teamsWithSquadNames);

        } catch (e) {
            setError(e instanceof Error ? e.message : 'An unknown error occurred.');
        } finally {
            setLoading(false);
        }
    }, [selectedSquadFilter]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const handleSave = async () => {
        if (!editingTeam) return;
        const { id, squad_name, ...teamData } = editingTeam;
        const method = id ? 'PUT' : 'POST';
        const url = id ? `/api/teams/${id}` : '/api/teams';
        
        try {
            const response = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(teamData),
            });
            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error || `Failed to save team.`);
            }
            setIsDialogOpen(false);
            setEditingTeam(null);
            fetchData();
        } catch (e) {
            setError(e instanceof Error ? e.message : `Failed to save.`);
        }
    };
    
    const handleDelete = async () => {
        if (teamToDelete === null) return;
        try {
            const response = await fetch(`/api/teams/${teamToDelete}`, { method: 'DELETE' });
            if (!response.ok && response.status !== 204) {
                const errorData = await response.json();
                throw new Error(errorData.error || 'Failed to delete team.');
            }
            setIsAlertOpen(false);
            setTeamToDelete(null);
            fetchData();
        } catch (e) {
            setError(e instanceof Error ? e.message : `Failed to delete.`);
        }
    };

    const openDialog = (team: Team | null = null) => {
        setEditingTeam(team ? { ...team } : { name: '', code: '', description: '', squad_id: squads[0]?.id || 0 });
        setIsDialogOpen(true);
    };

    const openAlert = (id: number) => {
        setTeamToDelete(id);
        setIsAlertOpen(true);
    };

    return (
        <>
            <Card>
                <CardHeader>
                    <div className="flex justify-between items-center">
                        <div>
                            <CardTitle>班组管理</CardTitle>
                            <CardDescription>管理所有班组信息。</CardDescription>
                        </div>
                        <div className="flex items-center gap-4">
                             <Select value={selectedSquadFilter} onValueChange={setSelectedSquadFilter}>
                                <SelectTrigger className="w-[180px]">
                                    <SelectValue placeholder="按车队筛选" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">所有车队</SelectItem>
                                    {squads.map(s => <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>)}
                                </SelectContent>
                            </Select>
                            <Button onClick={() => openDialog()}>
                                <PlusCircle className="mr-2 h-4 w-4" />
                                添加班组
                            </Button>
                        </div>
                    </div>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>ID</TableHead>
                                <TableHead>班组名称</TableHead>
                                <TableHead>班组编号</TableHead>
                                <TableHead>所属车队</TableHead>
                                <TableHead>描述</TableHead>
                                <TableHead className="text-right">操作</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {loading && <TableRow><TableCell colSpan={6}>加载中...</TableCell></TableRow>}
                            {error && <TableRow><TableCell colSpan={6} className="text-red-500">{error}</TableCell></TableRow>}
                            {!loading && teams.map((team) => (
                                <TableRow key={team.id}>
                                    <TableCell>{team.id}</TableCell>
                                    <TableCell>{team.name}</TableCell>
                                    <TableCell>{team.code}</TableCell>
                                    <TableCell>{team.squad_name}</TableCell>
                                    <TableCell>{team.description}</TableCell>
                                    <TableCell className="text-right">
                                        <Button variant="ghost" size="icon" onClick={() => openDialog(team)}><Edit className="h-4 w-4" /></Button>
                                        <Button variant="ghost" size="icon" onClick={() => { if(team.id) openAlert(team.id); }}><Trash2 className="h-4 w-4 text-red-500" /></Button>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>

            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogContent>
                    <DialogHeader><DialogTitle>{editingTeam?.id ? '编辑班组' : '添加新班组'}</DialogTitle></DialogHeader>
                    <div className="grid gap-4 py-4">
                        <div className="grid grid-cols-4 items-center gap-4">
                            <Label htmlFor="squad" className="text-right">所属车队</Label>
                            <Select value={String(editingTeam?.squad_id || '')} onValueChange={(v) => setEditingTeam(t => t ? {...t, squad_id: Number(v)} : null)} >
                                <SelectTrigger className="col-span-3"><SelectValue /></SelectTrigger>
                                <SelectContent>{squads.map(s => <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>)}</SelectContent>
                            </Select>
                        </div>
                         <div className="grid grid-cols-4 items-center gap-4">
                            <Label htmlFor="name" className="text-right">名称</Label>
                            <Input id="name" value={editingTeam?.name || ''} onChange={(e) => setEditingTeam(t => t ? {...t, name: e.target.value} : null)} className="col-span-3" />
                        </div>
                        <div className="grid grid-cols-4 items-center gap-4">
                            <Label htmlFor="code" className="text-right">编号</Label>
                            <Input id="code" value={editingTeam?.code || ''} onChange={(e) => setEditingTeam(t => t ? {...t, code: e.target.value} : null)} className="col-span-3" />
                        </div>
                        <div className="grid grid-cols-4 items-center gap-4">
                            <Label htmlFor="description" className="text-right">描述</Label>
                            <Input id="description" value={editingTeam?.description || ''} onChange={(e) => setEditingTeam(t => t ? {...t, description: e.target.value} : null)} className="col-span-3" />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setIsDialogOpen(false)}>取消</Button>
                        <Button onClick={handleSave}>保存</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <AlertDialog open={isAlertOpen} onOpenChange={setIsAlertOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader><AlertDialogTitle>确定要删除吗?</AlertDialogTitle></AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>取消</AlertDialogCancel>
                        <AlertDialogAction onClick={handleDelete}>删除</AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
} 