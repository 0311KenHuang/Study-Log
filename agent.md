# 用功日志 · 项目说明

## 项目概述

用功日志（Study Log）是一个面向个人自用的全栈学习台账：记录每日学习主题与时长，管理学习笔记和计划任务，通过日历与统计复盘学习节奏，并通过服务端快照或 JSON 文件备份数据。

架构为 **Django + Django REST Framework + SQLite** 后端，**Vue 3 + Vite + TypeScript** 品牌门户，**原生 HTML + Tailwind CSS + Vanilla JavaScript** 学习记录主应用。两类前端都由 Django 单服务提供，API 使用相对路径 `/api`。

## 技术栈

### 后端

| 技术 | 版本 | 说明 |
|------|------|------|
| Python | 3.12（推荐；3.10+ 可用） | 运行环境 |
| Django | 5.2.16 | Web 框架 |
| Django REST Framework | 3.17.1 | REST API |
| django-cors-headers | 4.9.0 | 跨域 |
| django-simpleui | 2026.1.13 | Admin 美化 |
| WhiteNoise | 6.9.0 | 生产静态文件 |
| Gunicorn | 23.0.0 | 生产 WSGI |
| SQLite | 内置 | 数据库 |

### 前端

| 技术 | 版本 | 说明 |
|------|------|------|
| Vue | 3.5 | 门户展示页 |
| TypeScript | 6.0 | 门户类型系统 |
| Vite | 8.1 | 门户构建（base `/static/`） |
| Vue Router | 5.2 | 门户 history 路由（base `/portal/`） |
| Tailwind CSS | CDN | study-tracker 样式 |
| 原生 JavaScript | ES6+ | study-tracker 逻辑与 hash 路由 |

## 目录结构

```text
Study-Log/
├── corporate_site/
│   ├── settings.py              # 环境变量 / DRF / CORS / WhiteNoise / STORAGES
│   ├── urls.py                  # admin + api + study-tracker + portal
│   └── wsgi.py / asgi.py
├── main/
│   ├── models.py                # 7 个模型
│   ├── views.py                 # ViewSet、聚合统计、备份导入导出、健康检查
│   ├── serializers.py           # 序列化与校验
│   ├── urls.py                  # Router + /api/health/
│   ├── tests.py                 # 21 项 API 测试
│   ├── admin.py
│   ├── migrations/
│   │   ├── 0001_initial.py
│   │   └── 0002_studyrecord_start_time.py
│   └── management/commands/seed_demo.py
├── frontend/
│   ├── src/                     # Vue 门户源码
│   ├── dist/                    # Vue 构建产物（已提交）
│   ├── study-tracker/
│   │   ├── index.html
│   │   ├── css/styles.css
│   │   └── js/
│   │       ├── app.js
│   │       ├── router.js
│   │       ├── pages-home.js
│   │       ├── pages-today.js
│   │       ├── pages-calendar.js
│   │       ├── pages-stats.js
│   │       ├── pages-notes.js
│   │       ├── pages-search.js
│   │       ├── pages-tasks.js
│   │       ├── pages-backup.js
│   │       ├── pages-settings.js
│   │       ├── pages-edit.js
│   │       └── data.js
│   ├── package.json
│   ├── package-lock.json
│   └── vite.config.ts
├── .github/workflows/ci.yml
├── .env.example
├── assets/
├── manage.py
├── requirements.txt
├── Procfile
├── render.yaml
└── README.md
```

## 本地开发

```powershell
# 创建虚拟环境
python -m venv .venv
.\.venv\Scripts\Activate.ps1

# 安装依赖
pip install -r requirements.txt

# 迁移
python manage.py migrate

# 可选：演示数据
python manage.py seed_demo --days 30

# 可选：后台管理员（账号密码由开发者本地设置，不写入仓库）
python manage.py createsuperuser

# 启动
python manage.py runserver
```

访问：

| 地址 | 说明 |
|------|------|
| `http://127.0.0.1:8000/` | study-tracker 主应用 |
| `http://127.0.0.1:8000/#today` | 今日学习 |
| `http://127.0.0.1:8000/#stats` | 数据统计 |
| `http://127.0.0.1:8000/#tasks` | 计划任务 |
| `http://127.0.0.1:8000/portal/` | Vue 门户 |
| `http://127.0.0.1:8000/api/` | API 列表 |
| `http://127.0.0.1:8000/api/health/` | 健康检查 |
| `http://127.0.0.1:8000/admin/` | Django Admin |

### 前端构建

只有修改 Vue 门户源码时才需要构建：

```powershell
cd frontend
npm ci
npm run build
cd ..
python manage.py collectstatic --noinput
```

study-tracker 是原生 JS，不需要构建。`frontend/study-tracker/index.html` 中的脚本版本查询串用于避免浏览器缓存旧代码。

## 数据模型

| 模型 | 关键字段 | 说明 |
|------|----------|------|
| `StudyRecord` | `date`, `start_time`, `subject`, `duration`, `content`, `category`, `created_at` | 学习记录；`start_time` 可为空 |
| `StudyNote` | `title`, `content`, `tags`, `created_at`, `updated_at` | 学习笔记；`tags` 为逗号分隔字符串 |
| `StudyTask` | `title`, `description`, `priority`, `due_date`, `completed`, `created_at` | 计划任务 |
| `StudyCategory` | `name`, `color`, `is_default` | 学习分类 |
| `StudyGoal` | `period`, `target_minutes` | 日/周/月目标 |
| `StudyBackup` | `name`, `data`, `file_size`, `created_at` | 服务端快照，`data` 为全量 JSON 字符串 |
| `SearchHistory` | `keyword`, `search_type`, `result_count`, `created_at` | 搜索历史 |

## API 设计要点

- 所有接口前缀 `/api/`，由 DRF `DefaultRouter` 注册。
- 权限为 `AllowAny`，没有用户鉴权；这是个人自用项目的明确限制。
- 日期参数统一 `YYYY-MM-DD`；`_parse_date` 对非法值抛出 400。
- 趋势 `days` 限制 1–365；非法值返回 400，避免无界查询。
- 统计使用数据库 `aggregate` / `values().annotate()`，不在 Python 中按天循环查询。
- 记录支持 `date/category/start_date/end_date/q` 筛选；笔记支持 `tag`；任务支持 `completed/priority/due_date`。
- 备份：
  - `GET /api/backups/export/` 导出全量 JSON；
  - `POST /api/backups/import/` 导入，必须 `confirm=true`；
  - `POST /api/backups/create/` 创建服务端快照；
  - `POST /api/backups/{id}/restore/` 恢复快照，必须 `confirm=true`；
  - 导入/恢复使用序列化器先校验，再在事务中按 payload 存在的 key 删除并重建，避免半写入。
- `GET /api/health/` 执行 `SELECT 1`，数据库异常返回 503。

更完整的端点列表见 `README.md`。

## 前端结构

### `data.js`

- 统一封装 `apiRequest`，处理 204、JSON 和错误信息。
- `formatLocalDate` / `getTodayString` / `parseDateString` 全部按本地时区，禁止用 `toISOString()` 生成日期字符串。
- `normalizeRecord` / `normalizeNote` / `normalizeTask` 把后端 `snake_case` 映射为前端 `camelCase`（如 `created_at → createdAt`、`start_time → startTime`、`due_date → dueDate`）。
- `Cache` 保存记录、笔记、任务、统计和备份；`loadAll()` 并行拉取，写操作后刷新对应缓存。
- `Records` / `Notes` / `Tasks` 的读方法同步读缓存，写方法异步调用 API。
- `Backup` 支持全量导出、导入、快照、恢复和清空；`clearAll()` 会删除后端记录/笔记/任务，并清理本地设置。

### 页面脚本

`pages.js` 已按功能拆分为 10 个页面脚本：`pages-home.js`、`pages-today.js`、`pages-calendar.js`、`pages-stats.js`、`pages-notes.js`、`pages-search.js`、`pages-tasks.js`、`pages-backup.js`、`pages-settings.js`、`pages-edit.js`，按 `index.html` 中的顺序加载，共享全局函数。

- 页面渲染函数按 hash 路由切换。
- 今日时间线读取 `startTime`，未填写归入“未标注时段”。
- 统计页“上周/上月”边界用本地日期构造，避免跨年/跨月错误。
- 饼图在总时长为 0 时使用兜底渐变，避免 `NaN`。
- 任务勾选、删除已完成、标签删除等写操作均 `await` 后刷新。
- 备份页展示服务端快照的 `summary`，不再把完整备份体塞进列表。

### `app.js`

```text
await Cache.loadAll()
await Goals.loadFromBackend()
bindEvents()
Router.init()
```

初始化失败时显示错误页，并提示可运行 `python manage.py seed_demo` 生成演示数据。

## 环境变量

| 变量 | 默认值 | 说明 |
|------|------|------|
| `SECRET_KEY` | 开发内置值 | `DEBUG=False` 时必填，缺失会抛 `ImproperlyConfigured` |
| `DEBUG` | `True` | 生产设为 `False` |
| `ALLOWED_HOSTS` | `localhost,127.0.0.1` | 逗号分隔 |
| `CORS_ALLOW_ALL_ORIGINS` | 跟随 `DEBUG` | 生产默认关闭 |
| `CORS_ALLOWED_ORIGINS` | 空 | 逗号分隔 |
| `CSRF_TRUSTED_ORIGINS` | 空 | 逗号分隔 |

`.env.example` 是模板，Django 不会自动加载 `.env`；请在 shell 或部署平台配置环境变量。

## 测试与持续集成

```powershell
python manage.py check
python manage.py makemigrations --check --dry-run
python manage.py test -v 2
```

当前 21 项测试覆盖：

- 健康检查、根页面、门户页面、API root；
- 记录 CRUD、`start_time`、字段校验、非法筛选、统计、连续打卡、每日趋势；
- 笔记 CRUD、标签筛选、搜索、搜索历史、空标题校验；
- 任务 CRUD、toggle、筛选、统计、批量删除、非法优先级、空标题；
- 分类与目标的 CRUD、唯一约束、非法值；
- 备份导出、快照、恢复、确认参数、损坏 JSON、导入覆盖与事务原子性、列表 summary。

CI 位于 `.github/workflows/ci.yml`：

- 后端：Python 3.12，安装依赖、`check`、迁移检查、测试、`DEBUG=False` 下 `collectstatic`；
- 前端：Node.js 22，`npm ci`、`npm run build`、4 个 JS 文件 `node --check`。

## 生产部署

`render.yaml` 使用：

```text
Build:
  pip install -r requirements.txt
  cd frontend && npm ci && npm run build && cd ..
  python manage.py collectstatic --noinput
  python manage.py migrate

Start:
  gunicorn corporate_site.wsgi:application

Health Check:
  /api/health/
```

注意事项：

- Render 免费层磁盘非持久化，重新部署可能重置 SQLite；重要数据应导出 JSON 或改用 PostgreSQL。
- 当前 API 无鉴权，公开部署前应增加登录、权限或访问限制。
- `DEBUG=False` 时 Secure Cookie、`SECURE_CONTENT_TYPE_NOSNIFF`、`X_FRAME_OPTIONS=DENY` 生效；`SECURE_PROXY_SSL_HEADER` 已适配 HTTPS 反向代理。

## 安全与仓库约定

- 不在仓库中记录任何管理员账号、密码、邮箱或密钥。
- 管理员通过 `python manage.py createsuperuser` 在本地/部署环境创建。
- `.env`、数据库文件和虚拟环境已被 `.gitignore` 忽略；`.env.example` 仅包含占位符。
- 代码注释使用中文；日期处理统一使用本地时区；前端写操作必须等待 API 完成后再刷新界面。
