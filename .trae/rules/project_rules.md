# Astra Core — 项目规则

## 项目概述

愿景驱动的个人任务池系统。从"池子"里捞任务，做完升天变星星。

三个页面：池子（主页）、目标（树状图）、繁星（成就展示）。

## 启动方式

```bash
# 后端（端口 5001）
cd backend
source venv/bin/activate
python run.py

# 前端（端口 3000，代理 /api → localhost:5001）
cd frontend
npm run dev
```

## 端口配置

| 服务 | 端口 | 配置位置 |
|------|------|---------|
| Flask 后端 | 5001 | backend/run.py:10 |
| Vite 前端 | 3000 | frontend/vite.config.ts:37 |
| 前端代理目标 | 5001 | frontend/vite.config.ts:39 |

## 测试后注意事项

测试完成后，若需恢复初始数据，删除数据库文件 `backend/astra_core.db` 后重启后端即可自动重新 seed。

## 技术栈

后端：Flask + SQLAlchemy + SQLite
前端：React + Vite + Tailwind + Framer Motion
