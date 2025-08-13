"use client"

import { useState, useRef, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog"
import { Upload, FileText, Download, AlertCircle, CheckCircle, XCircle, Trash2 } from "lucide-react"

interface ImportHistory {
  id: number
  file_name: string
  created_at: string
  total_records: number
  success_records: number
  error_records: number
  status: string
}

export default function TimetableImportPage() {
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [importHistory, setImportHistory] = useState<ImportHistory[]>([])
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [deleting, setDeleting] = useState<number | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // 处理文件选择
  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      setSelectedFile(file)
    }
  }

  // 处理文件上传
  const handleUpload = async () => {
    if (!selectedFile) return

    setUploading(true)
    setUploadProgress(0)

    try {
      const formData = new FormData()
      formData.append('file', selectedFile)

      const response = await fetch('/api/timetable/import', {
        method: 'POST',
        body: formData,
      })

      if (response.ok) {
        const result = await response.json()
        console.log('Upload successful:', result)
        
        // 重置状态
        setSelectedFile(null)
        if (fileInputRef.current) {
          fileInputRef.current.value = ''
        }
        
        // 刷新导入历史
        fetchImportHistory()
      } else {
        console.error('Upload failed')
      }
    } catch (error) {
      console.error('Error uploading file:', error)
    } finally {
      setUploading(false)
      setUploadProgress(0)
    }
  }

  // 获取导入历史
  const fetchImportHistory = async () => {
    try {
      const response = await fetch('/api/timetable/import/history')
      if (response.ok) {
        const data = await response.json()
        setImportHistory(data.history || [])
      }
    } catch (error) {
      console.error('Error fetching import history:', error)
    }
  }

  // 删除导入批次
  const handleDeleteBatch = async (batchId: number) => {
    setDeleting(batchId)
    try {
      const response = await fetch(`/api/timetable/import/${batchId}`, {
        method: 'DELETE',
      })

      if (response.ok) {
        const result = await response.json()
        console.log('Delete successful:', result)

        // 刷新导入历史
        fetchImportHistory()
      } else {
        const error = await response.json()
        console.error('Delete failed:', error)
        alert('删除失败: ' + (error.error || '未知错误'))
      }
    } catch (error) {
      console.error('Error deleting batch:', error)
      alert('删除失败: 网络错误')
    } finally {
      setDeleting(null)
    }
  }

  // 格式化文件大小
  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  // 获取状态图标
  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'success':
        return <CheckCircle className="w-4 h-4 text-green-600" />
      case 'failed':
        return <XCircle className="w-4 h-4 text-red-600" />
      case 'processing':
        return <AlertCircle className="w-4 h-4 text-yellow-600" />
      default:
        return <AlertCircle className="w-4 h-4 text-gray-600" />
    }
  }

  // 获取状态颜色
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'success':
        return 'bg-green-100 text-green-800'
      case 'failed':
        return 'bg-red-100 text-red-800'
      case 'processing':
        return 'bg-yellow-100 text-yellow-800'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  // 页面加载时获取导入历史
  useEffect(() => {
    fetchImportHistory()
  }, [])

  return (
    <div className="w-full">
          <Tabs defaultValue="upload" className="w-full">
            <TabsList>
              <TabsTrigger value="upload">文件上传</TabsTrigger>
              <TabsTrigger value="history">导入历史</TabsTrigger>
              <TabsTrigger value="template">模板下载</TabsTrigger>
            </TabsList>

            {/* 文件上传 */}
            <TabsContent value="upload">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <Upload className="w-5 h-5 mr-2" />
                    上传列车时刻表文件
                  </CardTitle>
                  <CardDescription>
                    支持Excel格式(.xls, .xlsx)，请确保文件格式符合模板要求
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  {/* 文件选择区域 */}
                  <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center">
                    <Upload className="w-12 h-12 mx-auto text-gray-400 mb-4" />
                    <div className="space-y-2">
                      <p className="text-lg font-medium">选择要上传的文件</p>
                      <p className="text-sm text-gray-600">
                        拖拽文件到此处，或点击选择文件
                      </p>
                    </div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".xls,.xlsx"
                      onChange={handleFileSelect}
                      className="hidden"
                    />
                    <Button
                      variant="outline"
                      className="mt-4"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      选择文件
                    </Button>
                  </div>

                  {/* 选中的文件信息 */}
                  {selectedFile && (
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center">
                          <FileText className="w-8 h-8 text-blue-600 mr-3" />
                          <div>
                            <p className="font-medium">{selectedFile.name}</p>
                            <p className="text-sm text-gray-600">
                              {formatFileSize(selectedFile.size)}
                            </p>
                          </div>
                        </div>
                        <Button
                          onClick={handleUpload}
                          disabled={uploading}
                          className="bg-blue-600 hover:bg-blue-700"
                        >
                          {uploading ? '上传中...' : '开始上传'}
                        </Button>
                      </div>
                      
                      {uploading && (
                        <div className="mt-4">
                          <Progress value={uploadProgress} className="w-full" />
                          <p className="text-sm text-gray-600 mt-2">
                            上传进度: {uploadProgress}%
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* 上传说明 */}
                  <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                    <h4 className="font-medium text-yellow-800 mb-2">上传说明</h4>
                    <ul className="text-sm text-yellow-700 space-y-1">
                      <li>• 文件格式：支持.xls和.xlsx格式</li>
                      <li>• 文件大小：建议不超过10MB</li>
                      <li>• 数据格式：请参考模板格式，确保列名和数据类型正确</li>
                      <li>• 重复数据：系统会自动检测并处理重复的车次信息</li>
                    </ul>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* 导入历史 */}
            <TabsContent value="history">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <FileText className="w-5 h-5 mr-2" />
                    导入历史记录
                  </CardTitle>
                  <CardDescription>
                    查看历史导入记录和处理结果
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>文件名</TableHead>
                        <TableHead>导入时间</TableHead>
                        <TableHead>总记录数</TableHead>
                        <TableHead>成功导入</TableHead>
                        <TableHead>失败</TableHead>
                        <TableHead>状态</TableHead>
                        <TableHead className="w-20">操作</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {importHistory.map((record) => (
                        <TableRow key={record.id}>
                          <TableCell className="font-medium">
                            {record.file_name}
                          </TableCell>
                          <TableCell>
                            {new Date(record.created_at).toLocaleString()}
                          </TableCell>
                          <TableCell>{record.total_records}</TableCell>
                          <TableCell className="text-green-600">
                            <div className="space-y-1">
                              <div>{record.success_records}个列车计划</div>
                              <div className="text-xs text-gray-500">
                                包含约{Math.round(record.success_records * 4.6)}个站点
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="text-red-600">
                            {record.error_records}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center">
                              {getStatusIcon(record.status)}
                              <Badge className={`ml-2 ${getStatusColor(record.status)}`}>
                                {record.status === 'success' ? '成功' :
                                 record.status === 'failed' ? '失败' : '处理中'}
                              </Badge>
                            </div>
                          </TableCell>
                          <TableCell>
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-8 w-8 p-0 text-red-600 hover:text-red-700 hover:bg-red-50"
                                  disabled={deleting === record.id}
                                >
                                  {deleting === record.id ? (
                                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-red-600"></div>
                                  ) : (
                                    <Trash2 className="h-4 w-4" />
                                  )}
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>确认删除</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    您确定要删除导入批次 "{record.file_name}" 吗？
                                    <br />
                                    <br />
                                    <strong className="text-red-600">警告：</strong>
                                    这将删除该批次导入的所有列车数据和站点信息，此操作不可撤销。
                                    <br />
                                    <br />
                                    <span className="text-sm text-gray-600">
                                      • 成功导入的记录数：{record.success_records}
                                      <br />
                                      • 导入时间：{new Date(record.created_at).toLocaleString()}
                                    </span>
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>取消</AlertDialogCancel>
                                  <AlertDialogAction
                                    onClick={() => handleDeleteBatch(record.id)}
                                    className="bg-red-600 hover:bg-red-700"
                                  >
                                    确认删除
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  
                  {importHistory.length === 0 && (
                    <div className="text-center py-8 text-gray-500">
                      暂无导入记录
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* 模板下载 */}
            <TabsContent value="template">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <Download className="w-5 h-5 mr-2" />
                    模板下载
                  </CardTitle>
                  <CardDescription>
                    下载标准的Excel模板文件
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="border rounded-lg p-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <h4 className="font-medium">列车时刻表导入模板</h4>
                          <p className="text-sm text-gray-600 mt-1">
                            包含所有必需字段的标准模板
                          </p>
                        </div>
                        <Button variant="outline">
                          <Download className="w-4 h-4 mr-2" />
                          下载模板
                        </Button>
                      </div>
                    </div>
                    
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                      <h4 className="font-medium text-blue-800 mb-2">模板说明</h4>
                      <div className="text-sm text-blue-700 space-y-1">
                        <p>模板包含以下主要字段：</p>
                        <ul className="list-disc list-inside ml-4 space-y-1">
                          <li>车次、担当日期、车队信息</li>
                          <li>始发站、终到站、时刻信息</li>
                          <li>车型、编组、技术参数</li>
                          <li>停靠站详细时刻表</li>
                        </ul>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
    </div>
  )
}
