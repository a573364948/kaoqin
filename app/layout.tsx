import type React from "react"
import type { Metadata } from "next"
import localFont from "next/font/local"
import { UnifiedLayout } from "@/components/unified-layout"
import "./globals.css"

// 使用本地可变字体，避免外部字体构建异常
const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
})
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
})

export const metadata: Metadata = {
  title: "考勤分析系统",
  description: "铁路乘务人员考勤分析系统",
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="zh-CN">
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        <UnifiedLayout>
          {children}
        </UnifiedLayout>
      </body>
    </html>
  )
}
