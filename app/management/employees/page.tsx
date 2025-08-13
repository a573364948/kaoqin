"use client"

import { useState, useEffect, useCallback } from "react";
import { PlusCircle, Edit, Trash2, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";

// Interfaces for Squad, Team, Employee
interface Squad { id: number; name: string; }
interface Team { id: number; name: string; squad_id: number; }
interface Employee {
    id?: number;
    name: string;
    employee_id: string;
    position: string;
    status: 'active' | 'inactive';
    squad_id: number;
    team_id: number;
    squad_name?: string;
    team_name?: string;
}

export default function EmployeesManagementPage() {
    const [employees, setEmployees] = useState<Employee[]>([]);
    const [squads, setSquads] = useState<Squad[]>([]);
    const [teams, setTeams] = useState<Team[]>([]);
    const [filteredTeams, setFilteredTeams] = useState<Team[]>([]);
    
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Dialog and Alert states
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [isAlertOpen, setIsAlertOpen] = useState(false);
    const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
    const [employeeToDelete, setEmployeeToDelete] = useState<number | null>(null);

    // Filter states
    const [filters, setFilters] = useState({ name: '', employeeId: '', squadId: 'all', teamId: 'all' });

    // Pagination states
    const [currentPage, setCurrentPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [totalRecords, setTotalRecords] = useState(0);
    const [pageSize] = useState(20);

    const fetchData = useCallback(async (page = currentPage) => {
        setLoading(true);
        setError(null);
        try {
            const params = new URLSearchParams();
            if (filters.name) params.append('name', filters.name);
            if (filters.employeeId) params.append('employee_id', filters.employeeId);
            if (filters.squadId !== 'all') params.append('squad_id', filters.squadId);
            if (filters.teamId !== 'all') params.append('team_id', filters.teamId);
            params.append('page', page.toString());
            params.append('limit', pageSize.toString());

            const response = await fetch(`/api/employees?${params.toString()}`);
            if (!response.ok) throw new Error('Failed to fetch employees');
            const result = await response.json();
            const data = result.data || [];
            const pagination = result.pagination || {};

            setEmployees(data);
            setCurrentPage(pagination.page || 1);
            setTotalPages(pagination.totalPages || 1);
            setTotalRecords(pagination.total || 0);
        } catch (e) {
            setError(e instanceof Error ? e.message : 'An unknown error occurred.');
        } finally {
            setLoading(false);
        }
    }, [filters, currentPage, pageSize]);
    
    // Initial data load for dropdowns and first page of employees
    const loadInitialData = useCallback(async () => {
        setLoading(true);
        try {
            const [squadsRes, teamsRes, employeesRes] = await Promise.all([
                fetch('/api/squads'),
                fetch('/api/teams'),
                fetch('/api/employees')
            ]);
            if(!squadsRes.ok || !teamsRes.ok || !employeesRes.ok) throw new Error("Failed to load initial data.");
            
            const squadsResponse = await squadsRes.json();
            const teamsResponse = await teamsRes.json();
            const employeesResponse = await employeesRes.json();

            const squadsData = squadsResponse.data || [];
            const teamsData = teamsResponse.data || [];
            const employeesData = employeesResponse.data || [];

            setSquads(squadsData);
            setTeams(teamsData);
            setFilteredTeams(teamsData);
            setEmployees(employeesData);

        } catch(e) {
            setError(e instanceof Error ? e.message : 'An unknown error occurred.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadInitialData();
    }, [loadInitialData]);

    // This useEffect will trigger a search when filters change,
    // with a debounce effect for text inputs.
    useEffect(() => {
        const handler = setTimeout(() => {
            setCurrentPage(1); // Reset to first page when filters change
            fetchData(1);
        }, 500); // Debounce time

        return () => {
            clearTimeout(handler);
        };
    }, [filters]);

    // Handle page changes
    const handlePageChange = (page: number) => {
        setCurrentPage(page);
        fetchData(page);
    };
    
    // Squad filter selection change handler
    useEffect(() => {
        if (filters.squadId === 'all') {
            setFilteredTeams(teams);
        } else {
            setFilteredTeams(teams.filter(t => t.squad_id === Number(filters.squadId)));
        }
        // Reset team filter when squad changes
        setFilters(f => ({ ...f, teamId: 'all' }));
    }, [filters.squadId, teams]);
    
    // Similar effect for the dialog's dropdowns
    const [dialogFilteredTeams, setDialogFilteredTeams] = useState<Team[]>([]);
    useEffect(() => {
        if (editingEmployee?.squad_id) {
            setDialogFilteredTeams(teams.filter(t => t.squad_id === editingEmployee.squad_id));
        } else {
            setDialogFilteredTeams([]);
        }
    }, [editingEmployee?.squad_id, teams]);

    const handleSave = async () => {
        if (!editingEmployee) return;
        const { id, squad_name, team_name, ...employeeData } = editingEmployee;
        
        // Basic validation
        if (!employeeData.name || !employeeData.employee_id || !employeeData.squad_id || !employeeData.team_id) {
            setError("姓名, 工号, 车队和班组均为必填项。");
            return;
        }

        const method = id ? 'PUT' : 'POST';
        const url = id ? `/api/employees/${id}` : '/api/employees';

        try {
            const response = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(employeeData),
            });
            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error || `Failed to save employee.`);
            }
            setIsDialogOpen(false);
            setEditingEmployee(null);
            fetchData(); // Refresh list
        } catch (e) {
            setError(e instanceof Error ? e.message : `Failed to save.`);
        }
    };

    const handleDelete = async () => {
        if (employeeToDelete === null) return;
        try {
            const response = await fetch(`/api/employees/${employeeToDelete}`, { method: 'DELETE' });
            if (!response.ok && response.status !== 204) {
                 const errorData = await response.json();
                throw new Error(errorData.error || 'Failed to delete employee.');
            }
            setIsAlertOpen(false);
            setEmployeeToDelete(null);
            fetchData(); // Refresh list
        } catch (e) {
            setError(e instanceof Error ? e.message : `Failed to delete.`);
        }
    };

    const openDialog = (employee: Employee | null = null) => {
        setEditingEmployee(employee ? { ...employee } : { name: '', employee_id: '', position: '', status: 'active', squad_id: 0, team_id: 0 });
        setIsDialogOpen(true);
    };
    
    const openAlert = (id: number) => {
        setEmployeeToDelete(id);
        setIsAlertOpen(true);
    };

    return (
        <>
        <Card>
            <CardHeader>
                <div className="flex justify-between items-center">
                    <div>
                        <CardTitle>员工管理</CardTitle>
                        <CardDescription>管理所有员工信息。</CardDescription>
                    </div>
                    <Button onClick={() => openDialog()}>
                        <PlusCircle className="mr-2 h-4 w-4" />
                        添加员工
                    </Button>
                </div>
            </CardHeader>
            <CardContent>
                {/* Filter section */}
                <div className="flex gap-4 mb-4">
                    <Input placeholder="按姓名搜索..." value={filters.name} onChange={e => setFilters(f => ({...f, name: e.target.value}))} />
                    <Input placeholder="按工号搜索..." value={filters.employeeId} onChange={e => setFilters(f => ({...f, employeeId: e.target.value}))} />
                    <Select value={filters.squadId} onValueChange={v => setFilters(f => ({...f, squadId: v, teamId: 'all'}))}>
                        <SelectTrigger><SelectValue placeholder="筛选车队" /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">所有车队</SelectItem>
                            {squads.map(s => <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>)}
                        </SelectContent>
                    </Select>
                    <Select value={filters.teamId} onValueChange={v => setFilters(f => ({...f, teamId: v}))}>
                        <SelectTrigger><SelectValue placeholder="筛选班组" /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">所有班组</SelectItem>
                            {filteredTeams.map(t => <SelectItem key={t.id} value={String(t.id)}>{t.name}</SelectItem>)}
                        </SelectContent>
                    </Select>
                </div>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>姓名</TableHead>
                            <TableHead>工号</TableHead>
                            <TableHead>车队</TableHead>
                            <TableHead>班组</TableHead>
                            <TableHead>职位</TableHead>
                            <TableHead>状态</TableHead>
                            <TableHead>操作</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {loading && (
                            <TableRow>
                                <TableCell colSpan={7} className="text-center py-8">
                                    加载中...
                                </TableCell>
                            </TableRow>
                        )}
                        {error && (
                            <TableRow>
                                <TableCell colSpan={7} className="text-center py-8 text-red-500">
                                    错误: {error}
                                </TableCell>
                            </TableRow>
                        )}
                        {!loading && !error && employees.length === 0 && (
                            <TableRow>
                                <TableCell colSpan={7} className="text-center py-8 text-gray-500">
                                    暂无员工数据
                                </TableCell>
                            </TableRow>
                        )}
                        {!loading && !error && employees.map((emp) => (
                            <TableRow key={emp.id}>
                                <TableCell>{emp.name}</TableCell>
                                <TableCell>{emp.employee_id}</TableCell>
                                <TableCell>{emp.squad_name}</TableCell>
                                <TableCell>{emp.team_name}</TableCell>
                                <TableCell>{emp.position}</TableCell>
                                <TableCell><Badge variant={emp.status === 'active' ? 'default' : 'destructive'}>{emp.status}</Badge></TableCell>
                                <TableCell>
                                    <Button onClick={() => openDialog(emp)}>Edit</Button>
                                    <Button onClick={() => openAlert(emp.id!)}>Delete</Button>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </CardContent>

            {/* Pagination */}
            {totalPages > 1 && (
                <div className="flex items-center justify-between px-6 py-4 border-t">
                    <div className="text-sm text-gray-500">
                        显示第 {((currentPage - 1) * pageSize) + 1} - {Math.min(currentPage * pageSize, totalRecords)} 条，共 {totalRecords} 条记录
                    </div>
                    <div className="flex items-center space-x-2">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handlePageChange(currentPage - 1)}
                            disabled={currentPage <= 1}
                        >
                            <ChevronLeft className="h-4 w-4" />
                            上一页
                        </Button>

                        <div className="flex items-center space-x-1">
                            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                                let pageNum;
                                if (totalPages <= 5) {
                                    pageNum = i + 1;
                                } else if (currentPage <= 3) {
                                    pageNum = i + 1;
                                } else if (currentPage >= totalPages - 2) {
                                    pageNum = totalPages - 4 + i;
                                } else {
                                    pageNum = currentPage - 2 + i;
                                }

                                return (
                                    <Button
                                        key={pageNum}
                                        variant={currentPage === pageNum ? "default" : "outline"}
                                        size="sm"
                                        onClick={() => handlePageChange(pageNum)}
                                        className="w-8 h-8 p-0"
                                    >
                                        {pageNum}
                                    </Button>
                                );
                            })}
                        </div>

                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handlePageChange(currentPage + 1)}
                            disabled={currentPage >= totalPages}
                        >
                            下一页
                            <ChevronRight className="h-4 w-4" />
                        </Button>
                    </div>
                </div>
            )}
        </Card>

        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogContent>
                <DialogHeader><DialogTitle>{editingEmployee?.id ? '编辑员工' : '添加新员工'}</DialogTitle></DialogHeader>
                <div className="grid gap-4 py-4">
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label htmlFor="name">姓名</Label>
                            <Input
                                id="name"
                                value={editingEmployee?.name || ''}
                                onChange={(e) => setEditingEmployee(emp => emp ? {...emp, name: e.target.value} : null)}
                                placeholder="请输入姓名"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="employee_id">工号</Label>
                            <Input
                                id="employee_id"
                                value={editingEmployee?.employee_id || ''}
                                onChange={(e) => setEditingEmployee(emp => emp ? {...emp, employee_id: e.target.value} : null)}
                                placeholder="请输入工号"
                            />
                        </div>
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="position">职位</Label>
                        <Input
                            id="position"
                            value={editingEmployee?.position || ''}
                            onChange={(e) => setEditingEmployee(emp => emp ? {...emp, position: e.target.value} : null)}
                            placeholder="请输入职位"
                        />
                    </div>
                    <div className="space-y-2">
                        <Label>车队</Label>
                        <Select onValueChange={(val) => setEditingEmployee(e => e ? {...e, squad_id: Number(val), team_id: 0 } : null)} value={String(editingEmployee?.squad_id || '')}>
                            <SelectTrigger><SelectValue placeholder="请选择车队"/></SelectTrigger>
                            <SelectContent>{squads.map(s => <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>)}</SelectContent>
                        </Select>
                    </div>
                    <div className="space-y-2">
                        <Label>班组</Label>
                        <Select onValueChange={(val) => setEditingEmployee(e => e ? {...e, team_id: Number(val)} : null)} value={String(editingEmployee?.team_id || '')}>
                             <SelectTrigger disabled={!editingEmployee?.squad_id}><SelectValue placeholder="请选择班组"/></SelectTrigger>
                            <SelectContent>{dialogFilteredTeams.map(t => <SelectItem key={t.id} value={String(t.id)}>{t.name}</SelectItem>)}</SelectContent>
                        </Select>
                    </div>
                    <div className="space-y-2">
                        <Label>状态</Label>
                        <Select onValueChange={(val) => setEditingEmployee(e => e ? {...e, status: val as 'active' | 'inactive'} : null)} value={editingEmployee?.status || 'active'}>
                            <SelectTrigger><SelectValue/></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="active">在职</SelectItem>
                                <SelectItem value="inactive">离职</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                </div>
                <DialogFooter><Button onClick={handleSave}>保存</Button></DialogFooter>
            </DialogContent>
        </Dialog>

        <AlertDialog open={isAlertOpen} onOpenChange={setIsAlertOpen}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>确认删除</AlertDialogTitle>
                    <AlertDialogDescription>
                        您确定要删除这个员工吗？此操作无法撤销。
                    </AlertDialogDescription>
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