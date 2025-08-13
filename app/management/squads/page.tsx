"use client"

import { useState, useEffect, useCallback } from "react";
import { PlusCircle, Edit, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

interface Squad {
    id?: number;
    name: string;
    code: string;
    description?: string;
    employee_count?: number;
}

export default function SquadsManagementPage() {
    const [squads, setSquads] = useState<Squad[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [isAlertOpen, setIsAlertOpen] = useState(false);
    const [editingSquad, setEditingSquad] = useState<Squad | null>(null);
    const [squadToDelete, setSquadToDelete] = useState<number | null>(null);

    const fetchSquads = useCallback(async () => {
        setLoading(true);
        try {
            const response = await fetch('/api/squads');
            if (!response.ok) throw new Error('Failed to fetch squads.');
            const result = await response.json();
            if (result.success) {
                setSquads(result.data);
            } else {
                throw new Error(result.error || 'Failed to fetch squads');
            }
        } catch (e) {
            setError(e instanceof Error ? e.message : 'An unknown error occurred.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchSquads();
    }, [fetchSquads]);

    const handleSave = async () => {
        if (!editingSquad) return;
        const { id, ...squadData } = editingSquad;
        const method = id ? 'PUT' : 'POST';
        const url = id ? `/api/squads/${id}` : '/api/squads';
        
        try {
            const response = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(squadData),
            });
            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error || `Failed to save squad.`);
            }
            setIsDialogOpen(false);
            setEditingSquad(null);
            fetchSquads(); // Refresh list
        } catch (e) {
            setError(e instanceof Error ? e.message : `Failed to save.`);
        }
    };

    const handleDelete = async () => {
        if (squadToDelete === null) return;
        try {
            const response = await fetch(`/api/squads/${squadToDelete}`, { method: 'DELETE' });
            if (!response.ok && response.status !== 204) {
                 const errorData = await response.json();
                throw new Error(errorData.error || 'Failed to delete squad.');
            }
            setIsAlertOpen(false);
            setSquadToDelete(null);
            fetchSquads(); // Refresh list
        } catch (e) {
            setError(e instanceof Error ? e.message : `Failed to delete.`);
        }
    };

    const openDialog = (squad: Squad | null = null) => {
        setEditingSquad(squad ? { ...squad } : { name: '', code: '', description: '' });
        setIsDialogOpen(true);
    };
    
    const openAlert = (id: number) => {
        setSquadToDelete(id);
        setIsAlertOpen(true);
    }

    return (
        <>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between">
                            <div>
                                <CardTitle>车队管理</CardTitle>
                                <CardDescription>在这里添加、编辑或删除车队信息。</CardDescription>
                            </div>
                            <Button onClick={() => openDialog()}>
                                <PlusCircle className="mr-2 h-4 w-4" />
                                添加车队
                            </Button>
                        </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>ID</TableHead>
                                <TableHead>车队名称</TableHead>
                                <TableHead>车队编号</TableHead>
                                <TableHead>描述</TableHead>
                                <TableHead className="text-right">操作</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {loading && <TableRow><TableCell colSpan={5} className="text-center">加载中...</TableCell></TableRow>}
                            {error && <TableRow><TableCell colSpan={5} className="text-center text-red-500">{error}</TableCell></TableRow>}
                            {!loading && !error && squads.map((squad) => (
                                <TableRow key={squad.id}>
                                    <TableCell>{squad.id}</TableCell>
                                    <TableCell>{squad.name}</TableCell>
                                    <TableCell>{squad.code}</TableCell>
                                    <TableCell>{squad.description || '-'}</TableCell>
                                    <TableCell className="text-right">
                                        <Button variant="ghost" size="icon" onClick={() => openDialog(squad)}><Edit className="h-4 w-4" /></Button>
                                        <Button 
                                            variant="ghost" 
                                            size="icon" 
                                            onClick={() => {
                                                if (squad.id !== undefined) {
                                                    openAlert(squad.id);
                                                }
                                            }}
                                        >
                                            <Trash2 className="h-4 w-4 text-red-500" />
                                        </Button>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>

            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>{editingSquad?.id ? '编辑车队' : '添加新车队'}</DialogTitle>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        <div className="grid grid-cols-4 items-center gap-4">
                            <Label htmlFor="name" className="text-right">名称</Label>
                            <Input id="name" value={editingSquad?.name || ''} onChange={(e) => setEditingSquad(s => s ? {...s, name: e.target.value} : null)} className="col-span-3" />
                        </div>
                        <div className="grid grid-cols-4 items-center gap-4">
                            <Label htmlFor="code" className="text-right">编号</Label>
                            <Input id="code" value={editingSquad?.code || ''} onChange={(e) => setEditingSquad(s => s ? {...s, code: e.target.value} : null)} className="col-span-3" />
                        </div>
                        <div className="grid grid-cols-4 items-center gap-4">
                            <Label htmlFor="description" className="text-right">描述</Label>
                            <Input id="description" value={editingSquad?.description || ''} onChange={(e) => setEditingSquad(s => s ? {...s, description: e.target.value} : null)} className="col-span-3" />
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
                    <AlertDialogHeader>
                        <AlertDialogTitle>确定要删除吗?</AlertDialogTitle>
                        <AlertDialogDescription>此操作无法撤销。这将永久删除该车队。</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>取消</AlertDialogCancel>
                        <AlertDialogAction onClick={handleDelete}>删除</AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}