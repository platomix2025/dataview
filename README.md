# AI Dashboard OS

智能数据可视化仪表盘平台，基于自然语言驱动的数据分析与图表生成系统。

## 技术栈

- **前端**: React 19 + TypeScript + Tailwind CSS 4 + ECharts
- **后端**: Node.js + Express + tRPC 11
- **数据库**: MySQL / TiDB (Drizzle ORM)
- **AI**: Manus Forge API (LLM) — 支持 NL2SQL、图表推荐、叙事报告
- **认证**: Manus OAuth

## 核心功能

1. **仪表盘主页** — ECharts 12列网格布局，支持折线图、柱状图、饼图、散点图
2. **智能分析对话** — 自然语言输入 → 自动生成 SQL → 执行查询 → ECharts 图表 → 叙事报告
3. **图表保存** — 分析结果一键保存到指定仪表盘
4. **数据源管理** — MySQL 连接配置、连接测试、Schema 扫描
5. **元数据管理** — 表结构浏览、字段语义索引
6. **布局编辑器** — 贪心装箱自动布局、尺寸调整、持久化保存
7. **历史记录** — 分析会话列表、重放历史分析
8. **管理后台** — 用户列表、平台统计数据
9. **主题切换** — 深色科技感 / 浅色优雅 / 暖色三种色调
10. **认证** — Manus OAuth 登录、Admin/User 角色权限

## 快速开始

```bash
# 安装依赖
pnpm install

# 开发模式
pnpm dev

# 构建
pnpm build

# 运行测试
pnpm test
```

## 环境变量

参考 `.env.example` 配置以下环境变量：

```
DATABASE_URL=mysql://user:password@host:3306/dbname
JWT_SECRET=your-jwt-secret
VITE_APP_ID=your-manus-app-id
OAUTH_SERVER_URL=https://api.manus.im
VITE_OAUTH_PORTAL_URL=https://manus.im
BUILT_IN_FORGE_API_URL=https://api.manus.im
BUILT_IN_FORGE_API_KEY=your-forge-api-key
VITE_FRONTEND_FORGE_API_KEY=your-frontend-forge-key
VITE_FRONTEND_FORGE_API_URL=https://api.manus.im
```

## 项目结构

```
client/
  src/
    pages/          ← 页面组件
    components/     ← 可复用组件（含 EChartWrapper、DashboardLayout）
    contexts/       ← React 上下文
    lib/            ← tRPC 客户端
    App.tsx         ← 路由配置
drizzle/            ← 数据库 Schema 与迁移
server/
  _core/            ← 框架核心（OAuth、LLM、存储）
  routers/          ← tRPC 路由（数据源、分析、图表、仪表盘）
  db.ts             ← 数据库查询辅助函数
  routers.ts        ← 主路由注册
shared/             ← 前后端共享类型与常量
```

## 数据库表结构

- `users` — 用户信息（Manus OAuth）
- `datasources` — MySQL 数据源配置
- `table_metadata` — 表结构元数据
- `field_metadata` — 字段语义索引
- `dashboards` — 仪表盘配置
- `charts` — 图表配置（ECharts option JSON）
- `analysis_sessions` — 分析会话
- `analysis_messages` — 分析消息历史

## 部署

本项目设计为在 [Manus](https://manus.im) 平台上运行，支持一键部署。

若需自部署，请参考 `server/_core/` 目录下的配置文件，替换 Manus OAuth 和 Forge API 为自有服务。
