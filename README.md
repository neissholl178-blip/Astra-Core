# Astra Core

从池子里捞星星，做完升上天。

## 快速启动

```bash
# 后端
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python run.py
# http://localhost:5001

# 前端
cd frontend
npm install
npm run dev
# http://localhost:3000
```

浏览器打开 `http://localhost:3000`（前端代理将 /api 请求转发到后端 5001）。

## 三个页面

- **池子** — 主页。星空中每颗星是一个可做的任务，点击打开详情，完成后星星消失/+1。支持标签筛选。
- **目标** — 树状视图。愿景→领域→项目→任务，每层显示累计完成数。
- **繁星** — 成就展示。所有完成的任务变成星星，同领域星星之间有星座连线。

## API

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | /api/pool | 池子数据 |
| POST | /api/tasks/:id/complete | 完成任务 |
| POST | /api/projects/:id/complete | 项目+1 |
| GET | /api/goals | 目标树 |
| PATCH | /api/projects/:id/status | 改项目状态 |
| GET | /api/stars | 已完成星星 |
| GET | /api/stars/stats | 统计 |

## 添加新任务

通过 Claude 拆解目标，生成 SQL 导入。记得给 `short_name` 字段填个2-4字简称。

## 技术栈

后端：Flask + SQLAlchemy + SQLite
前端：React + Vite + Tailwind + Framer Motion
