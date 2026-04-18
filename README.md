# 国学风水主题网站

## 项目概述
这是一个包含前台展示、管理后台和AI咨询接口的完整网站。

## 技术栈
- 前端：HTML5, CSS3, JavaScript
- 后端：Node.js + Express
- 数据库：SQLite
- 部署：Vercel

## 本地开发
```bash
# 安装依赖
npm install

# 启动开发服务器
npm start

# 初始化管理员账户
npm run init-admin
```

## 环境变量
复制 `.env.example` 为 `.env` 并配置：
```
SESSION_SECRET=your-secret-key-here
PORT=3000
```

## 部署到Vercel
1. 将代码推送到GitHub
2. 在Vercel导入GitHub仓库
3. 添加环境变量
4. 部署

## 项目结构
```
├── index.html          # 首页
├── about.html          # 关于页面
├── css/               # 样式文件
├── js/                # 脚本文件
├── admin/             # 管理后台
├── server/            # 后端API
│   ├── index.js       # 主服务器文件
│   ├── routes/        # 路由
│   └── scripts/       # 脚本
├── data/              # 数据库文件
├── uploads/           # 上传文件
└── package.json       # 依赖配置
```

## 功能特性
- 响应式设计
- 用户认证系统
- 文章管理
- 案例展示
- AI风水咨询
- 文件上传
- 管理后台