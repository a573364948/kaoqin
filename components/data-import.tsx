"use client"

import type React from "react"

import { useState, useCallback } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Upload, FileText, CheckCircle, AlertCircle, Download } from "lucide-react"

export function DataImport() {
  const [uploadProgress, setUploadProgress] = useState(0)
  const [isUploading, setIsUploading] = useState(false)
  const [uploadedFile, setUploadedFile] = useState<File | null>(null)

  const handleFileUpload = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      setUploadedFile(file)
      setIsUploading(true)

      // Simulate upload progress
      let progress = 0
      const interval = setInterval(() => {
        progress += 10
        setUploadProgress(progress)
        if (progress >= 100) {
          clearInterval(interval)
          setIsUploading(false)
        }
      }, 200)
    }
  }, [])

  const importHistory = [
    {
      id: 1,
      fileName: "考勤数据_2024-12-16.xlsx",
      date: "2024-12-16 09:30",
      records: 2847,
      status: "成功",
      errors: 0,
    },
    {
      id: 2,
      fileName: "考勤数据_2024-12-15.xlsx",
      date: "2024-12-15 08:45",
      records: 2834,
      status: "成功",
      errors: 3,
    },
    {
      id: 3,
      fileName: "考勤数据_2024-12-14.xlsx",
      date: "2024-12-14 10:15",
      records: 2856,
      status: "失败",
      errors: 156,
    },
  ]

  return (
    <div className="space-y-6">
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
              <CardTitle>文件上传</CardTitle>
              <CardDescription>支持 .xls 和 .xlsx 格式，最大文件大小 50MB</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center">
                <Upload className="mx-auto h-12 w-12 text-gray-400 mb-4" />
                <div className="text-lg font-medium mb-2">拖拽文件到此处或点击选择</div>
                <div className="text-sm text-muted-foreground mb-4">支持的格式: Excel (.xls, .xlsx)</div>
                <Input
                  type="file"
                  accept=".xls,.xlsx"
                  onChange={handleFileUpload}
                  className="hidden"
                  id="file-upload"
                />
                <Label htmlFor="file-upload">
                  <Button variant="outline" className="cursor-pointer">
                    选择文件
                  </Button>
                </Label>
              </div>

              {uploadedFile && (
                <div className="mt-4 p-4 bg-gray-50 rounded-lg">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center space-x-2">
                      <FileText className="h-4 w-4" />
                      <span className="font-medium">{uploadedFile.name}</span>
                      <Badge variant="outline">{(uploadedFile.size / 1024 / 1024).toFixed(2)} MB</Badge>
                    </div>
                    {!isUploading && <CheckCircle className="h-5 w-5 text-green-600" />}
                  </div>
                  {isUploading && (
                    <div className="space-y-2">
                      <Progress value={uploadProgress} />
                      <div className="text-sm text-muted-foreground">上传进度: {uploadProgress}%</div>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Import Settings */}
          <Card>
            <CardHeader>
              <CardTitle>导入设置</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="import-date">数据日期</Label>
                  <Input type="date" id="import-date" defaultValue="2024-12-16" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="data-type">数据类型</Label>
                  <Select defaultValue="attendance">
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="attendance">按乘务考勤</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="duplicate-strategy">重复数据处理</Label>
                  <Select defaultValue="overwrite">
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="overwrite">覆盖</SelectItem>
                      <SelectItem value="append">追加</SelectItem>
                      <SelectItem value="skip">跳过</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex space-x-4">
                <Button disabled={!uploadedFile || isUploading}>开始导入</Button>
                <Button variant="outline">取消</Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="history">
          <Card>
            <CardHeader>
              <CardTitle>导入历史</CardTitle>
              <CardDescription>查看最近的数据导入记录</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {importHistory.map((record) => (
                  <div key={record.id} className="flex items-center justify-between p-4 border rounded-lg">
                    <div className="flex items-center space-x-4">
                      <FileText className="h-8 w-8 text-blue-600" />
                      <div>
                        <div className="font-medium">{record.fileName}</div>
                        <div className="text-sm text-muted-foreground">
                          {record.date} • {record.records} 条记录
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center space-x-4">
                      <Badge variant={record.status === "成功" ? "default" : "destructive"}>{record.status}</Badge>
                      {record.errors > 0 && (
                        <Badge variant="secondary">
                          <AlertCircle className="w-3 h-3 mr-1" />
                          {record.errors} 错误
                        </Badge>
                      )}
                      <Button size="sm" variant="outline">
                        查看详情
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="templates">
          <Card>
            <CardHeader>
              <CardTitle>模板下载</CardTitle>
              <CardDescription>下载标准的数据导入模板</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="flex items-center space-x-4">
                    <Download className="h-8 w-8 text-green-600" />
                    <div>
                      <div className="font-medium">考勤数据导入模板</div>
                      <div className="text-sm text-muted-foreground">包含所有必需字段的标准模板</div>
                    </div>
                  </div>
                  <Button>
                    <Download className="w-4 h-4 mr-2" />
                    下载模板
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
