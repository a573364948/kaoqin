"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Separator } from "@/components/ui/separator"
import {
  Download,
  Upload,
  Database,
  Shield,
  Bell,
  Palette,
  Clock,
  Users,
  FileText,
  AlertTriangle,
  CheckCircle,
  RefreshCw,
  Trash2,
  Settings,
  Save,
  ArrowLeft,
} from "lucide-react"
import { toast } from "sonner"
import { useRouter } from "next/navigation"

import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { User, ChevronDown } from "lucide-react"

export default function SettingsPage() {
  const router = useRouter()
  const [lastUpdated, setLastUpdated] = useState(new Date())
  const [backupProgress, setBackupProgress] = useState(0)
  const [restoreProgress, setRestoreProgress] = useState(0)
  const [isBackingUp, setIsBackingUp] = useState(false)
  const [isRestoring, setIsRestoring] = useState(false)
  const [autoBackup, setAutoBackup] = useState(true)
  const [backupFrequency, setBackupFrequency] = useState("daily")

  const handleRefresh = () => {
    setLastUpdated(new Date())
  }

  // 真实备份过程
  const handleBackup = async () => {
    setIsBackingUp(true)
    setBackupProgress(0)

    try {
      // 开始备份进度模拟
      const progressInterval = setInterval(() => {
        setBackupProgress((prev) => Math.min(prev + 15, 90))
      }, 200)

      const response = await fetch('/api/backup', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ backupType: 'full' })
      })

      clearInterval(progressInterval)
      setBackupProgress(100)

      if (response.ok) {
        const result = await response.json()

        // 触发文件下载
        const downloadUrl = `/api/backup/download?filename=${result.backup.filename}`
        const link = document.createElement('a')
        link.href = downloadUrl
        link.download = result.backup.filename
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)

        toast.success(`数据备份完成！已备份 ${result.backup.total_records} 条记录，文件大小 ${result.backup.size}`)

        // 刷新备份历史
        fetchBackupHistory()
      } else {
        const error = await response.json()
        toast.error(`备份失败: ${error.error}`)
      }
    } catch (error) {
      console.error('Backup error:', error)
      toast.error('备份过程中发生错误')
    } finally {
      setIsBackingUp(false)
      setBackupProgress(0)
    }
  }

  // 真实恢复过程
  const handleRestore = async (file: File) => {
    setIsRestoring(true)
    setRestoreProgress(0)

    try {
      // 开始恢复进度模拟
      const progressInterval = setInterval(() => {
        setRestoreProgress((prev) => Math.min(prev + 12, 85))
      }, 300)

      const formData = new FormData()
      formData.append('file', file)

      const response = await fetch('/api/backup/restore', {
        method: 'POST',
        body: formData
      })

      clearInterval(progressInterval)
      setRestoreProgress(100)

      if (response.ok) {
        const result = await response.json()

        if (result.restore.errors.length > 0) {
          toast.warning(`数据恢复完成，但有 ${result.restore.errors.length} 个警告。已恢复 ${result.restore.restored_records} 条记录。`)
          console.warn('Restore warnings:', result.restore.errors)
        } else {
          toast.success(`数据恢复完成！已恢复 ${result.restore.restored_tables} 个表，${result.restore.restored_records} 条记录。系统将在3秒后刷新。`)
        }

        setTimeout(() => window.location.reload(), 3000)
      } else {
        const error = await response.json()
        toast.error(`恢复失败: ${error.error}`)
      }
    } catch (error) {
      console.error('Restore error:', error)
      toast.error('恢复过程中发生错误')
    } finally {
      setIsRestoring(false)
      setRestoreProgress(0)
    }
  }

  const [backupHistory, setBackupHistory] = useState<any[]>([])

  // 获取备份历史
  const fetchBackupHistory = async () => {
    try {
      const response = await fetch('/api/backup')
      if (response.ok) {
        const result = await response.json()
        const formattedHistory = result.backups.map((backup: any, index: number) => ({
          id: index + 1,
          date: new Date(backup.created_at).toLocaleString('zh-CN'),
          size: backup.size,
          type: "手动备份",
          status: "成功",
          filename: backup.filename
        }))
        setBackupHistory(formattedHistory)
      }
    } catch (error) {
      console.error('Failed to fetch backup history:', error)
    }
  }

  // 页面加载时获取备份历史
  useEffect(() => {
    fetchBackupHistory()
  }, [])

  return (
    <div className="w-full">

      <div className="p-6">
          <div className="container mx-auto space-y-6">

      <Tabs defaultValue="backup" className="space-y-6">
        <TabsList className="grid w-full grid-cols-6">
          <TabsTrigger value="backup" className="flex items-center gap-2">
            <Database className="h-4 w-4" />
            数据管理
          </TabsTrigger>
          <TabsTrigger value="security" className="flex items-center gap-2">
            <Shield className="h-4 w-4" />
            安全设置
          </TabsTrigger>
          <TabsTrigger value="notifications" className="flex items-center gap-2">
            <Bell className="h-4 w-4" />
            通知设置
          </TabsTrigger>
          <TabsTrigger value="appearance" className="flex items-center gap-2">
            <Palette className="h-4 w-4" />
            外观设置
          </TabsTrigger>
          <TabsTrigger value="system" className="flex items-center gap-2">
            <Clock className="h-4 w-4" />
            系统配置
          </TabsTrigger>
          <TabsTrigger value="users" className="flex items-center gap-2">
            <Users className="h-4 w-4" />
            用户管理
          </TabsTrigger>
        </TabsList>

        {/* 数据管理 */}
        <TabsContent value="backup" className="space-y-6">
          <div className="grid gap-6 md:grid-cols-2">
            {/* 数据备份 */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Download className="h-5 w-5 text-blue-600" />
                  数据备份
                </CardTitle>
                <CardDescription>备份考勤数据、报表模板和系统配置</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="auto-backup">自动备份</Label>
                    <Switch id="auto-backup" checked={autoBackup} onCheckedChange={setAutoBackup} />
                  </div>

                  {autoBackup && (
                    <div className="space-y-2">
                      <Label>备份频率</Label>
                      <Select value={backupFrequency} onValueChange={setBackupFrequency}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="daily">每日备份</SelectItem>
                          <SelectItem value="weekly">每周备份</SelectItem>
                          <SelectItem value="monthly">每月备份</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>

                <Separator />

                <div className="space-y-3">
                  <Label>备份内容选择</Label>
                  <div className="space-y-2">
                    <div className="flex items-center space-x-2">
                      <input type="checkbox" id="attendance-data" defaultChecked />
                      <Label htmlFor="attendance-data">考勤数据</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <input type="checkbox" id="report-templates" defaultChecked />
                      <Label htmlFor="report-templates">报表模板</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <input type="checkbox" id="system-config" defaultChecked />
                      <Label htmlFor="system-config">系统配置</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <input type="checkbox" id="user-settings" />
                      <Label htmlFor="user-settings">用户设置</Label>
                    </div>
                  </div>
                </div>

                {isBackingUp && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span>备份进度</span>
                      <span>{backupProgress}%</span>
                    </div>
                    <Progress value={backupProgress} className="h-2" />
                  </div>
                )}

                <Button onClick={handleBackup} disabled={isBackingUp} className="w-full">
                  {isBackingUp ? (
                    <>
                      <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                      备份中...
                    </>
                  ) : (
                    <>
                      <Download className="h-4 w-4 mr-2" />
                      立即备份
                    </>
                  )}
                </Button>
              </CardContent>
            </Card>

            {/* 数据恢复 */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Upload className="h-5 w-5 text-green-600" />
                  数据恢复
                </CardTitle>
                <CardDescription>从备份文件恢复系统数据</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
                  <Upload className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <div className="space-y-2">
                    <p className="text-sm text-gray-600">选择备份文件进行恢复</p>
                    <Input
                      type="file"
                      accept=".backup,.json,.zip"
                      onChange={(e) => {
                        const file = e.target.files?.[0]
                        if (file) {
                          handleRestore(file)
                        }
                      }}
                      className="max-w-xs mx-auto"
                    />
                  </div>
                </div>

                {isRestoring && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span>恢复进度</span>
                      <span>{restoreProgress}%</span>
                    </div>
                    <Progress value={restoreProgress} className="h-2" />
                    <p className="text-xs text-gray-500">正在恢复数据，请勿关闭页面...</p>
                  </div>
                )}

                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="h-4 w-4 text-yellow-600 mt-0.5" />
                    <div className="text-sm text-yellow-800">
                      <p className="font-medium">注意事项：</p>
                      <ul className="mt-1 space-y-1 text-xs">
                        <li>• 恢复操作将覆盖现有数据</li>
                        <li>• 建议在恢复前先进行备份</li>
                        <li>• 恢复过程中请勿关闭浏览器</li>
                      </ul>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* 备份历史 */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-purple-600" />
                备份历史
              </CardTitle>
              <CardDescription>查看和管理历史备份记录</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {backupHistory.map((backup) => (
                  <div key={backup.id} className="flex items-center justify-between p-3 border rounded-lg">
                    <div className="flex items-center gap-3">
                      <Database className="h-4 w-4 text-gray-500" />
                      <div>
                        <p className="font-medium text-sm">{backup.date}</p>
                        <p className="text-xs text-gray-500">
                          {backup.type} • {backup.size}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={backup.status === "成功" ? "default" : "destructive"}>
                        {backup.status === "成功" ? (
                          <CheckCircle className="h-3 w-3 mr-1" />
                        ) : (
                          <AlertTriangle className="h-3 w-3 mr-1" />
                        )}
                        {backup.status}
                      </Badge>
                      {backup.filename && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            const link = document.createElement('a')
                            link.href = `/api/backup/download?filename=${backup.filename}`
                            link.download = backup.filename
                            document.body.appendChild(link)
                            link.click()
                            document.body.removeChild(link)
                          }}
                        >
                          <Download className="h-3 w-3 mr-1" />
                          下载
                        </Button>
                      )}
                      <Button variant="outline" size="sm">
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 安全设置 */}
        <TabsContent value="security" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>安全设置</CardTitle>
              <CardDescription>管理系统安全和访问控制</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label>会话超时时间</Label>
                  <Select defaultValue="30">
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="15">15分钟</SelectItem>
                      <SelectItem value="30">30分钟</SelectItem>
                      <SelectItem value="60">1小时</SelectItem>
                      <SelectItem value="120">2小时</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>密码复杂度要求</Label>
                  <Select defaultValue="medium">
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">低</SelectItem>
                      <SelectItem value="medium">中</SelectItem>
                      <SelectItem value="high">高</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <Label>启用双因素认证</Label>
                  <p className="text-sm text-gray-500">增强账户安全性</p>
                </div>
                <Switch />
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <Label>登录失败锁定</Label>
                  <p className="text-sm text-gray-500">连续失败5次后锁定账户</p>
                </div>
                <Switch defaultChecked />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 通知设置 */}
        <TabsContent value="notifications" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>通知设置</CardTitle>
              <CardDescription>配置系统通知和提醒</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <Label>异常考勤提醒</Label>
                    <p className="text-sm text-gray-500">发现异常考勤时发送通知</p>
                  </div>
                  <Switch defaultChecked />
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <Label>报表生成完成通知</Label>
                    <p className="text-sm text-gray-500">报表生成完成后发送通知</p>
                  </div>
                  <Switch defaultChecked />
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <Label>系统维护通知</Label>
                    <p className="text-sm text-gray-500">系统维护前发送提醒</p>
                  </div>
                  <Switch />
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <Label>数据备份通知</Label>
                    <p className="text-sm text-gray-500">自动备份完成后发送通知</p>
                  </div>
                  <Switch />
                </div>
              </div>

              <Separator />

              <div className="space-y-2">
                <Label>通知方式</Label>
                <div className="space-y-2">
                  <div className="flex items-center space-x-2">
                    <input type="checkbox" id="email-notify" defaultChecked />
                    <Label htmlFor="email-notify">邮件通知</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <input type="checkbox" id="browser-notify" defaultChecked />
                    <Label htmlFor="browser-notify">浏览器通知</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <input type="checkbox" id="sms-notify" />
                    <Label htmlFor="sms-notify">短信通知</Label>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 外观设置 */}
        <TabsContent value="appearance" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>外观设置</CardTitle>
              <CardDescription>自定义系统外观和主题</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label>主题模式</Label>
                  <Select defaultValue="light">
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="light">浅色模式</SelectItem>
                      <SelectItem value="dark">深色模式</SelectItem>
                      <SelectItem value="auto">跟随系统</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>主题色彩</Label>
                  <Select defaultValue="blue">
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="blue">蓝色</SelectItem>
                      <SelectItem value="green">绿色</SelectItem>
                      <SelectItem value="purple">紫色</SelectItem>
                      <SelectItem value="orange">橙色</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label>字体大小</Label>
                <Select defaultValue="medium">
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="small">小</SelectItem>
                    <SelectItem value="medium">中</SelectItem>
                    <SelectItem value="large">大</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <Label>紧凑模式</Label>
                  <p className="text-sm text-gray-500">减少界面间距，显示更多内容</p>
                </div>
                <Switch />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 系统配置 */}
        <TabsContent value="system" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>系统配置</CardTitle>
              <CardDescription>系统运行参数和性能设置</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label>数据保留期限</Label>
                  <Select defaultValue="365">
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="90">3个月</SelectItem>
                      <SelectItem value="180">6个月</SelectItem>
                      <SelectItem value="365">1年</SelectItem>
                      <SelectItem value="730">2年</SelectItem>
                      <SelectItem value="unlimited">永久保留</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>报表生成并发数</Label>
                  <Select defaultValue="3">
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">1个</SelectItem>
                      <SelectItem value="3">3个</SelectItem>
                      <SelectItem value="5">5个</SelectItem>
                      <SelectItem value="10">10个</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label>系统时区</Label>
                <Select defaultValue="asia-shanghai">
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="asia-shanghai">中国标准时间 (UTC+8)</SelectItem>
                    <SelectItem value="utc">协调世界时 (UTC+0)</SelectItem>
                    <SelectItem value="america-new-york">美国东部时间 (UTC-5)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <Label>启用系统日志</Label>
                  <p className="text-sm text-gray-500">记录系统操作和错误日志</p>
                </div>
                <Switch defaultChecked />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 用户管理 */}
        <TabsContent value="users" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>用户管理</CardTitle>
              <CardDescription>管理系统用户和权限</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="font-medium">用户注册</h3>
                  <p className="text-sm text-gray-500">允许新用户注册账户</p>
                </div>
                <Switch />
              </div>

              <div className="flex justify-between items-center">
                <div>
                  <h3 className="font-medium">邮箱验证</h3>
                  <p className="text-sm text-gray-500">新用户需要验证邮箱</p>
                </div>
                <Switch defaultChecked />
              </div>

              <div className="space-y-2">
                <Label>默认用户角色</Label>
                <Select defaultValue="viewer">
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="viewer">查看者</SelectItem>
                    <SelectItem value="editor">编辑者</SelectItem>
                    <SelectItem value="admin">管理员</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Button className="w-full">
                <Users className="h-4 w-4 mr-2" />
                管理用户列表
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* 保存按钮 */}
      <div className="flex justify-end gap-3 pt-6 border-t">
        <Button variant="outline">重置设置</Button>
        <Button onClick={() => toast.success("设置已保存！")}>
          <Save className="h-4 w-4 mr-2" />
          保存设置
        </Button>
      </div>
          </div>
      </div>
    </div>
  )
}
