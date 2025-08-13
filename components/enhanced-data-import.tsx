"use client"

import type React from "react"

import { useState, useCallback, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Upload, FileText, CheckCircle, AlertCircle, Download, Eye, X, Trash2 } from "lucide-react"
import { parseExcelFile, AttendanceRecord, ParseResult } from "@/lib/excel-parser"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

type EnhancedDataImportProps = {}

interface ImportHistoryRecord {
  id: string;
  fileName: string;
  importTime: string;
  totalRecords: number;
  successRecords: number;
  errorRecords: number;
  warningRecords: number;
  status: 'success' | 'partial' | 'failed';
}

export function EnhancedDataImport({}: EnhancedDataImportProps = {}) {
  const [uploadProgress, setUploadProgress] = useState(0)
  const [isUploading, setIsUploading] = useState(false)
  const [uploadedFile, setUploadedFile] = useState<File | null>(null)
  const [previewData, setPreviewData] = useState<AttendanceRecord[]>([])
  const [showPreview, setShowPreview] = useState(false)
  const [parseResult, setParseResult] = useState<ParseResult | null>(null)
  const [importResult, setImportResult] = useState<{
    success: number
    warnings: number
    errors: number
    total: number
  } | null>(null)
  const [importHistory, setImportHistory] = useState<ImportHistoryRecord[]>([])
  const [duplicateHandling, setDuplicateHandling] = useState('skip')
  const [validationLevel, setValidationLevel] = useState('strict')
  const [errorHandling, setErrorHandling] = useState('stop')
  const [isImporting, setIsImporting] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [batchToDelete, setBatchToDelete] = useState<ImportHistoryRecord | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [importErrors, setImportErrors] = useState<any[]>([])
  const [showErrorDetails, setShowErrorDetails] = useState(false)
  const [latestBatchId, setLatestBatchId] = useState<number | null>(null)

  const handleFileUpload = useCallback(async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      setUploadedFile(file)
      setIsUploading(true)
      setShowPreview(false)
      setParseResult(null)
      setImportResult(null)
      setUploadProgress(0)

      try {
        // 模拟进度更新
        const progressInterval = setInterval(() => {
          setUploadProgress(prev => Math.min(prev + 10, 90))
        }, 100)

        // 解析Excel文件
        const result = await parseExcelFile(file)
        
        clearInterval(progressInterval)
        setUploadProgress(100)
        setIsUploading(false)
        setParseResult(result)
        
        if (result.data.length > 0) {
          setPreviewData(result.data.slice(0, 10)) // 只显示前10条预览
          setShowPreview(true)
        }
      } catch (error) {
        setIsUploading(false)
        setParseResult({
          success: false,
          data: [],
          errors: ['文件解析失败: ' + (error instanceof Error ? error.message : '未知错误')],
          warnings: [],
          totalRows: 0,
          validRows: 0
        })
      }
    }
  }, [])

  // 加载导入历史
  useEffect(() => {
    fetchImportHistory()
  }, [])

  const fetchImportHistory = async () => {
    try {
      const response = await fetch('/api/import/history')
      const result = await response.json()
      if (response.ok) {
        setImportHistory(result.data)
      }
    } catch (error) {
      console.error('获取导入历史失败:', error)
    }
  }

  const fetchImportErrors = async (batchId: number) => {
    try {
      const response = await fetch(`/api/import/errors?batchId=${batchId}`)
      const result = await response.json()
      if (response.ok) {
        setImportErrors(result.errors)
        setShowErrorDetails(true)
      }
    } catch (error) {
      console.error('获取导入错误详情失败:', error)
    }
  }

  const handleDeleteClick = (batch: ImportHistoryRecord) => {
    setBatchToDelete(batch)
    setDeleteDialogOpen(true)
  }

  const handleDeleteConfirm = async () => {
    if (!batchToDelete) return

    setIsDeleting(true)
    try {
      const response = await fetch(`/api/import/history?id=${batchToDelete.id}`, {
        method: 'DELETE',
      })
      
      const result = await response.json()
      
      if (response.ok) {
        // 刷新导入历史
        await fetchImportHistory()
        setDeleteDialogOpen(false)
        setBatchToDelete(null)
      } else {
        console.error('删除失败:', result.error, result.details)
        // 显示错误提示
        alert(`删除失败: ${result.error}\n${result.details || ''}`)
      }
    } catch (error) {
      console.error('删除过程中发生错误:', error)
      alert('删除过程中发生错误，请稍后重试')
    } finally {
      setIsDeleting(false)
    }
  }

  const handleImport = async () => {
    if (!parseResult || parseResult.data.length === 0) {
      return
    }

    setIsImporting(true)
    setImportResult(null)

    try {
      const response = await fetch('/api/import', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          records: parseResult.data,
          fileName: uploadedFile?.name,
        }),
      })

      const result = await response.json()
      
      setIsImporting(false)

      if (response.ok) {
        setLatestBatchId(result.batchId)
        setImportResult({
          success: result.successRecords,
          warnings: 0,
          errors: result.errorRecords,
          total: result.totalRecords,
        })
        
        // 如果有错误，获取错误详情
        if (result.errorRecords > 0) {
          fetchImportErrors(result.batchId)
        }
        
        fetchImportHistory()
        setUploadedFile(null)
        setShowPreview(false)
        setParseResult(null)
      } else {
        console.error('导入失败:', result.error, result.details)
        setImportResult({
          success: 0,
          warnings: 0,
          errors: parseResult.data.length,
          total: parseResult.data.length,
        })
      }
    } catch (error) {
      setIsImporting(false)
      console.error('导入过程中发生错误:', error)
    }
  }

  const handleDownloadTemplate = async () => {
    try {
      const response = await fetch('/api/attendance/template')
      if (response.ok) {
        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = '考勤数据导入模板.xlsx'
        document.body.appendChild(a)
        a.click()
        window.URL.revokeObjectURL(url)
        document.body.removeChild(a)
      }
    } catch (error) {
      console.error('下载模板失败:', error)
    }
  }

  const handleCancelUpload = () => {
    setUploadedFile(null)
    setShowPreview(false)
    setParseResult(null)
    setImportResult(null)
    setUploadProgress(0)
  }

  const getSequenceBadge = (sequence: number) => {
    const labels: { [key: number]: string } = { 1: "出乘", 2: "途中", 3: "退乘" }
    const colors: { [key: number]: string } = {
      1: "bg-blue-100 text-blue-800",
      2: "bg-yellow-100 text-yellow-800",
      3: "bg-green-100 text-green-800",
    }
    return <Badge className={colors[sequence] || ''}>{labels[sequence] || '未知'}</Badge>
  }

  const getResultBadge = (result: string) => {
    switch (result) {
      case "正常":
        return <Badge className="bg-green-100 text-green-800">正常</Badge>
      case "异常时段打卡":
        return <Badge className="bg-yellow-100 text-yellow-800">异常时段打卡</Badge>
      case "缺勤":
        return <Badge className="bg-red-100 text-red-800">缺勤</Badge>
      default:
        return <Badge variant="outline">{result}</Badge>
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'success':
        return <Badge className="bg-green-100 text-green-800">成功</Badge>
      case 'partial':
        return <Badge className="bg-yellow-100 text-yellow-800">部分成功</Badge>
      case 'failed':
        return <Badge className="bg-red-100 text-red-800">失败</Badge>
      default:
        return <Badge variant="outline">{status}</Badge>
    }
  }

  return (
    <>
      <Tabs defaultValue="upload" className="w-full">
        <TabsList>
          <TabsTrigger value="upload">文件上传</TabsTrigger>
          <TabsTrigger value="history">导入历史</TabsTrigger>
          <TabsTrigger value="templates">模板下载</TabsTrigger>
        </TabsList>

        <TabsContent value="upload" className="space-y-6">
          {/* File Upload Area */}
          <Card>
            <CardHeader>
              <CardTitle>考勤数据导入</CardTitle>
              <CardDescription>
                支持标准考勤Excel格式，包含车队、班组、考勤人员、工号、考勤日期、考勤主体、考勤序号、考勤时间范围、考勤类型、考勤次数、考勤结果、打卡时间等字段
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center">
                <Upload className="mx-auto h-12 w-12 text-gray-400 mb-4" />
                <div className="text-lg font-medium mb-2">拖拽Excel文件到此处或点击选择</div>
                <div className="text-sm text-muted-foreground mb-4">
                  支持的格式: Excel (.xls, .xlsx) | 最大文件大小: 50MB
                </div>
                <Input id="file-upload" type="file" className="hidden" onChange={handleFileUpload} accept=".xlsx, .xls" />
                <Button asChild>
                  <Label htmlFor="file-upload">选择文件</Label>
                </Button>
              </div>
              {isUploading && (
                <div className="mt-4">
                  <Progress value={uploadProgress} />
                  <div className="text-center text-sm mt-2">{uploadProgress}%</div>
                </div>
              )}
              {uploadedFile && !isUploading && (
                <div className="mt-4 flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div className="flex items-center space-x-3">
                    <FileText className="h-6 w-6 text-gray-600" />
                    <span className="font-medium">{uploadedFile.name}</span>
                    <Badge variant={parseResult?.success ? "secondary" : "destructive"}>
                      {parseResult?.success ? "校验通过" : "存在错误"}
                    </Badge>
                  </div>
                  <Button variant="ghost" size="sm" onClick={handleCancelUpload}>
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Validation Result Area */}
          {parseResult && !isUploading && (
              <div className="space-y-4">
                <Card>
                  <CardHeader>
                      <CardTitle>数据校验结果</CardTitle>
                      <CardDescription>
                          检测到 {parseResult.totalRows} 条数据, 其中 {parseResult.validRows} 条有效。
                      </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                      <div className="flex items-center space-x-4">
                          <div className={`flex items-center ${parseResult.errors.length === 0 ? 'text-green-600' : 'text-red-600'}`}>
                              {parseResult.errors.length === 0 ? <CheckCircle className="mr-2"/> : <AlertCircle className="mr-2"/>}
                              数据完整性: {parseResult.errors.length === 0 ? '通过' : `${parseResult.errors.length}个错误`}
                          </div>
                          <div className={`flex items-center ${parseResult.warnings.length === 0 ? 'text-green-600' : 'text-yellow-600'}`}>
                              {parseResult.warnings.length === 0 ? <CheckCircle className="mr-2"/> : <AlertCircle className="mr-2"/>}
                              格式规范: {parseResult.warnings.length === 0 ? '通过' : `${parseResult.warnings.length}个警告`}
                          </div>
                      </div>
                      {parseResult.errors.length > 0 && (
                          <div className="bg-red-50 border border-red-200 p-4 rounded-md">
                          <div className="text-lg font-semibold text-red-600 flex items-center">
                              <AlertCircle className="mr-2 h-5 w-5" />
                              发现 {parseResult.errors.length} 个错误
                          </div>
                          <ul className="list-disc pl-5 mt-2 max-h-40 overflow-y-auto">
                              {parseResult.errors.map((error: string, index: number) => (
                              <li key={index} className="text-sm text-red-700">{error}</li>
                              ))}
                          </ul>
                          </div>
                      )}
                      {parseResult.warnings.length > 0 && (
                          <div className="bg-yellow-50 border border-yellow-200 p-4 rounded-md">
                          <div className="text-lg font-semibold text-yellow-600 flex items-center">
                              <AlertCircle className="mr-2 h-5 w-5" />
                              发现 {parseResult.warnings.length} 个警告
                          </div>
                          <ul className="list-disc pl-5 mt-2 max-h-40 overflow-y-auto">
                              {parseResult.warnings.map((warning: string, index: number) => (
                              <li key={index} className="text-sm text-yellow-700">{warning}</li>
                              ))}
                          </ul>
                          </div>
                      )}
                  </CardContent>
                </Card>
              </div>
            )}

          {/* Preview and Action Area */}
          {showPreview && previewData.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>数据预览</CardTitle>
                <CardDescription>
                  显示前10条记录。请检查数据是否正确，确认无误后开始导入。
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-72 w-full">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>行号</TableHead>
                        <TableHead>车队</TableHead>
                        <TableHead>班组</TableHead>
                        <TableHead>考勤人员</TableHead>
                        <TableHead>工号</TableHead>
                        <TableHead>考勤日期</TableHead>
                        <TableHead>考勤主体</TableHead>
                        <TableHead>考勤序号</TableHead>
                        <TableHead>考勤时间范围</TableHead>
                        <TableHead>考勤结果</TableHead>
                        <TableHead>打卡时间</TableHead>
                        <TableHead>状态</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {previewData.map((row: AttendanceRecord, index: number) => (
                        <TableRow key={index} className={row.errors ? "bg-red-50" : ""}>
                          <TableCell>{row.originalRow.rowNum || index + 2}</TableCell>
                          <TableCell>{row.squad}</TableCell>
                          <TableCell>{row.team}</TableCell>
                          <TableCell>{row.employeeName}</TableCell>
                          <TableCell>{row.employeeId}</TableCell>
                          <TableCell>{row.attendanceDate}</TableCell>
                          <TableCell>{row.attendanceSubject}</TableCell>
                          <TableCell>{getSequenceBadge(row.sequence)}</TableCell>
                          <TableCell>{row.timeRange}</TableCell>
                          <TableCell>{getResultBadge(row.result)}</TableCell>
                          <TableCell>{row.clockInTime || 'N/A'}</TableCell>
                          <TableCell>
                            {row.errors ? (
                              <div className="text-red-500">错误: {row.errors.join(', ')}</div>
                            ) : (
                              <div className="text-green-500">有效</div>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </ScrollArea>
              </CardContent>
              <CardFooter className="justify-end space-x-2">
                <Button variant="outline" onClick={() => setShowPreview(false)}>取消</Button>
                <Button onClick={handleImport} disabled={isImporting || !parseResult?.success}>
                  {isImporting ? '导入中...' : '确认导入'}
                </Button>
              </CardFooter>
            </Card>
          )}

          {/* Import result area */}
          {importResult && (
            <Card>
              <CardHeader>
                <CardTitle>导入完成</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex justify-around items-center p-4">
                    <div className="text-center">
                        <div className="text-3xl font-bold text-green-600">{importResult.success}</div>
                        <div className="text-sm text-muted-foreground">成功</div>
                    </div>
                    <div className="text-center">
                        <div className="text-3xl font-bold text-yellow-600">{importResult.warnings}</div>
                        <div className="text-sm text-muted-foreground">警告</div>
                    </div>
                    <div className="text-center">
                        <div className="text-3xl font-bold text-red-600">{importResult.errors}</div>
                        <div className="text-sm text-muted-foreground">失败</div>
                    </div>
                    <div className="text-center">
                        <div className="text-xl font-bold">{importResult.total}</div>
                        <div className="text-sm text-muted-foreground">总计</div>
                    </div>
                </div>
                {importResult.errors > 0 && (
                  <div className="mt-4">
                    <Button 
                      variant="outline" 
                      onClick={() => setShowErrorDetails(!showErrorDetails)}
                      className="w-full"
                    >
                      {showErrorDetails ? '隐藏错误详情' : '查看错误详情'}
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Error details */}
          {showErrorDetails && importErrors.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>错误详情</CardTitle>
                <CardDescription>以下记录在导入时发生错误</CardDescription>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-96 w-full">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>行号</TableHead>
                        <TableHead>工号</TableHead>
                        <TableHead>姓名</TableHead>
                        <TableHead>车队</TableHead>
                        <TableHead>班组</TableHead>
                        <TableHead>错误类型</TableHead>
                        <TableHead>错误信息</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {importErrors.map((error: any, index: number) => (
                        <TableRow key={index}>
                          <TableCell>{error.row_number}</TableCell>
                          <TableCell>{error.employee_id || '-'}</TableCell>
                          <TableCell>{error.employee_name || '-'}</TableCell>
                          <TableCell>{error.squad || '-'}</TableCell>
                          <TableCell>{error.team || '-'}</TableCell>
                          <TableCell>
                            <Badge variant="destructive">
                              {error.error_type === 'validation_error' ? '数据验证错误' :
                               error.error_type === 'missing_employee_id' ? '工号缺失' :
                               error.error_type === 'employee_creation_failed' ? '创建员工失败' :
                               error.error_type}
                            </Badge>
                          </TableCell>
                          <TableCell className="max-w-xs truncate" title={error.error_message}>
                            {error.error_message}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </ScrollArea>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="history" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>导入历史</CardTitle>
              <CardDescription>最近10次导入记录</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>文件名</TableHead>
                    <TableHead>导入时间</TableHead>
                    <TableHead>状态</TableHead>
                    <TableHead>总记录</TableHead>
                    <TableHead>成功</TableHead>
                    <TableHead>失败</TableHead>
                    <TableHead>警告</TableHead>
                    <TableHead className="text-center">操作</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {importHistory.map((item: ImportHistoryRecord) => (
                    <TableRow key={item.id}>
                      <TableCell>{item.fileName}</TableCell>
                      <TableCell>{new Date(item.importTime).toLocaleString()}</TableCell>
                      <TableCell>{getStatusBadge(item.status)}</TableCell>
                      <TableCell>{item.totalRecords}</TableCell>
                      <TableCell className="text-green-600">{item.successRecords}</TableCell>
                      <TableCell className="text-red-600">{item.errorRecords}</TableCell>
                      <TableCell className="text-yellow-600">{item.warningRecords}</TableCell>
                      <TableCell className="text-center">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteClick(item)}
                          className="text-red-600 hover:text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="templates">
          <Card>
            <CardHeader>
              <CardTitle>模板下载</CardTitle>
              <CardDescription>
                下载标准Excel模板以确保数据格式正确。
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center space-x-4">
                <FileText className="h-10 w-10 text-green-600"/>
                <div>
                  <div className="font-semibold">考勤数据导入模板.xlsx</div>
                  <div className="text-sm text-muted-foreground">标准格式，包含所有必需字段</div>
                </div>
              </div>
            </CardContent>
            <CardFooter>
              <Button onClick={handleDownloadTemplate}>
                <Download className="mr-2 h-4 w-4" />
                下载模板
              </Button>
            </CardFooter>
          </Card>
        </TabsContent>
      </Tabs>

      {/* 删除确认对话框 */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确认删除</AlertDialogTitle>
            <AlertDialogDescription>
              您确定要删除这个导入批次吗？
              <br />
              <br />
              <strong>文件名：</strong>{batchToDelete?.fileName}
              <br />
              <strong>导入时间：</strong>{batchToDelete ? new Date(batchToDelete.importTime).toLocaleString() : ''}
              <br />
              <strong>记录数：</strong>{batchToDelete?.totalRecords} 条
              <br />
              <br />
              <span className="text-red-600">
                警告：此操作将永久删除该批次的所有考勤记录，且无法恢复！
              </span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>取消</AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleDeleteConfirm} 
              disabled={isDeleting}
              className="bg-red-600 hover:bg-red-700"
            >
              {isDeleting ? '删除中...' : '确认删除'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
