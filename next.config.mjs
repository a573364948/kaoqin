/** @type {import('next').NextConfig} */
const nextConfig = {
  // 移除静态导出配置，因为API路由需要服务器端运行
  // output: 'export',
  images: {
    unoptimized: true
  },
  trailingSlash: false,
  skipTrailingSlashRedirect: true,
  // 配置Electron环境的静态文件路径
  assetPrefix: process.env.NODE_ENV === 'production' && process.env.ELECTRON_BUILD ? './' : '',
  // 禁用自动重定向
  async redirects() {
    return []
  },
  // 禁用重写规则
  async rewrites() {
    return []
  }
};

export default nextConfig;
