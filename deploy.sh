#!/bin/bash
echo "=== 部署脚本 ==="
echo "1. 初始化Git仓库"
git init
git add .
git commit -m "初始提交：国学风水网站"

echo "2. 添加远程仓库"
git remote add origin https://github.com/amwipai3302/110.git

echo "3. 推送到GitHub"
git branch -M main
git push -u origin main

echo "=== 部署完成 ==="
echo "请到Vercel控制台："
echo "1. 导入GitHub仓库 https://github.com/amwipai3302/110"
echo "2. 添加环境变量："
echo "   - SESSION_SECRET (随机字符串)"
echo "   - NODE_ENV=production"
echo "3. 点击部署"