# 用功日志 · Study Log

[![CI](https://github.com/0311KenHuang/Study-Log/actions/workflows/ci.yml/badge.svg)](https://github.com/0311KenHuang/Study-Log/actions/workflows/ci.yml)

> 记下每一段用功的时光 —— 一个可自托管的个人学习台账。

用功日志是一个 **Django + DRF + Vue 3** 的全栈学习记录应用：记录每日学习时长与内容，管理笔记和待办任务，用日历与统计看清学习节奏，并把数据保存在自己的服务端 SQLite 数据库中。

## 功能特性

- **今日学习**：记录学习主题、分类、开始时间、时长和详细内容；按上午/下午/晚间时间线整理，自动汇总今日目标进度。
- **日历档案**：按月查看学习热力图，点击日期查看当天记录与总时长。
- **数据统计**：今日 / 本周 / 本月汇总、连续打卡天数、分类占比、近 14/30 天趋势，以及周同比。
- **笔记资料库**：笔记 CRUD、标签筛选、全文搜索、标签统计。
- **计划任务**：优先级、截止日期、完成状态切换、本周任务概览、批量删除已完成任务。
- **全局检索**：跨学习记录、笔记、任务搜索，并记录搜索历史。
- **数据备份**：服务端快照、全量 JSON 导出、JSON 导入、按快照恢复；覆盖前必须显式确认。
- **演示数据**：`seed_demo` 管理命令可生成一段时间的示例数据，方便本地预览。
- **健康检查**：`/api/health/` 同时检查 Web 服务与数据库连接，已接入 Render 健康检查。

> 数据存储说明：学习记录、笔记、任务、分类、目标、备份和搜索历史保存在服务端 SQLite；浏览器 `localStorage` 只保存字号、目标等个性化设置和导出历史，不再是主数据源。

## 技术栈

| 层级 | 技术 | 说明 |
|------|------|------|
| 后端 | Django 5.2 + Django REST Framework 3.17 | RESTful API |
| 数据库 | SQLite | 单机轻量存储 |
| 后台 | django-simpleui | Django Admin 美化 |
| 跨域 | django-cors-headers | 开发环境默认放行，生产环境按需配置 |
| 静态文件 | WhiteNoise | 生产环境静态文件服务与压缩 |
| 应用服务器 | Gunicorn | 生产环境 WSGI |
| 门户前端 | Vue 3 + Vite + TypeScript | 品牌门户，构建后由 Django 服务 |
| 主应用前端 | 原生 HTML + Tailwind CSS + Vanilla JS | 学习记录核心界面，hash 路由 |
| 部署 | Render.com | 免费层可一键部署 |

## 项目结构

```text
Study-Log/
├── corporate_site/                  # Django 项目配置
│   ├── settings.py                  # 环境变量 / DRF / CORS / WhiteNoise / 静态文件
│   ├── urls.py                      # admin + api + study-tracker + portal
│   └── wsgi.py / asgi.py
│
├── main/                            # 核心业务 App
│   ├── models.py                    # 7 个模型：记录/笔记/任务/分类/目标/备份/搜索历史
│   ├── views.py                     # ViewSet、统计聚合、备份导入导出、健康检查
│   ├── serializers.py               # 序列化与字段校验
│   ├── urls.py                      # DRF Router 与 /api/health/
│   ├── tests.py                     # 21 项 API 测试
│   ├── admin.py                     # Admin 注册
│   ├── migrations/                  # 数据库迁移（含 start_time 字段）
│   └── management/commands/
│       └── seed_demo.py             # 演示数据命令
│
├── frontend/
│   ├── src/                         # Vue 3 门户源码
│   ├── dist/                        # Vue 构建产物（已提交，部署时使用）
│   ├── study-tracker/               # 原生 JS 主应用
│   │   ├── index.html
│   │   ├── css/styles.css
│   │   └── js/
│   │       ├── app.js               # 初始化、事件绑定、错误页
│   │       ├── router.js            # hash 路由
│   │       ├── pages-home.js        # 首页
│   │       ├── pages-today.js       # 今日学习
│   │       ├── pages-calendar.js    # 日历视图
│   │       ├── pages-stats.js       # 数据统计
│   │       ├── pages-notes.js       # 笔记资料库
│   │       ├── pages-search.js      # 全局检索
│   │       ├── pages-tasks.js       # 计划任务
│   │       ├── pages-backup.js      # 数据备份
│   │       ├── pages-settings.js    # 设置
│   │       ├── pages-edit.js        # 编辑弹窗
│   │       └── data.js              # API 封装、缓存、日期与备份逻辑
│   ├── package.json
│   ├── package-lock.json
│   └── vite.config.ts
│
├── .github/workflows/ci.yml         # 后端测试 + 前端构建 + JS 语法检查
├── .env.example                     # 环境变量模板（不会自动加载）
├── assets/                          # 品牌素材
├── manage.py
├── requirements.txt
├── Procfile                         # Gunicorn 启动命令
├── render.yaml                      # Render 部署配置
└── README.md
```

## 快速开始

环境要求：Python 3.10+（推荐 3.12）、Node.js 20+（推荐 22；仅修改 Vue 门户或重新构建时需要）。

```bash
# 1. 创建并激活虚拟环境
python -m venv .venv

# Windows PowerShell
.\.venv\Scripts\Activate.ps1
# macOS / Linux
source .venv/bin/activate

# 2. 安装后端依赖
pip install -r requirements.txt

# 3. 执行数据库迁移
python manage.py migrate

# 4. 可选：生成演示数据（默认数据库已有记录时跳过）
python manage.py seed_demo --days 30

# 5. 可选：创建后台管理员
python manage.py createsuperuser

# 6. 启动
python manage.py runserver
```

打开 <http://127.0.0.1:8000/> 即可使用主应用。

### 主要访问地址

| 地址 | 说明 |
|------|------|
| `/` | study-tracker 主应用 |
| `/#today` | 今日学习 |
| `/#calendar` | 日历档案 |
| `/#stats` | 数据统计 |
| `/#notes` | 笔记资料库 |
| `/#search` | 全局检索 |
| `/#tasks` | 计划任务 |
| `/#backup` | 数据备份 |
| `/#settings` | 设置 |
| `/portal/` | Vue 品牌门户 |
| `/api/` | DRF API 列表 |
| `/api/health/` | 健康检查 |
| `/admin/` | Django Admin |

### 演示数据命令

```bash
# 生成最近 30 天数据；数据库已有学习记录时默认跳过
python manage.py seed_demo --days 30

# 强制追加一批数据
python manage.py seed_demo --days 30 --force

# 固定随机种子，便于复现
python manage.py seed_demo --days 30 --force --seed 42
```

### 修改 Vue 门户后重新构建

```bash
cd frontend
npm ci
npm run build
cd ..
python manage.py collectstatic --noinput
```

study-tracker 使用原生 JS，不需要构建；修改后刷新浏览器即可。`index.html` 中的脚本带有版本查询串，发布前可统一更新以避免缓存。

## 测试与 CI

```bash
# Django 配置检查
python manage.py check

# 检查是否有未生成的迁移
python manage.py makemigrations --check --dry-run

# 运行后端测试（当前 21 项）
python manage.py test -v 2

# 前端依赖、构建与 JS 语法检查
cd frontend
npm ci
npm run build
cd ..
for f in frontend/study-tracker/js/*.js; do node --check "$f"; done
```

`.github/workflows/ci.yml` 会在 push / PR 到 `main` 时执行：

- Python 3.12：安装依赖、`manage.py check`、迁移检查、21 项测试、`DEBUG=False` 下的 `collectstatic`。
- Node.js 22：`npm ci`、`npm run build`、4 个 study-tracker 脚本的 `node --check`。

## API 概览

所有接口前缀为 `/api/`。当前 API 使用 `AllowAny`，没有用户鉴权，适合个人自用或内网部署。

| 端点 | 方法 | 说明 |
|------|------|------|
| `/api/health/` | GET | 健康检查，数据库异常时返回 503 |
| `/api/records/` | GET/POST/PATCH/DELETE | 学习记录 CRUD |
| `/api/records/?date=&category=&start_date=&end_date=&q=` | GET | 按日期、分类、区间、关键词筛选 |
| `/api/records/today/` | GET | 今日记录与总时长 |
| `/api/records/stats/?days=14` | GET | 今日/本周/本月汇总、连续打卡、分类统计、趋势；`days` 上限 365 |
| `/api/records/daily_stats/?days=30` | GET | 每日时长趋势 |
| `/api/notes/` | GET/POST/PATCH/DELETE | 笔记 CRUD；支持 `?tag=` |
| `/api/notes/search/?q=&record=1` | GET | 笔记全文搜索；`record=1` 时写入搜索历史 |
| `/api/notes/all_tags/` | GET | 全部标签（去重排序） |
| `/api/tasks/` | GET/POST/PATCH/DELETE | 任务 CRUD；支持 `?completed=&priority=&due_date=` |
| `/api/tasks/{id}/toggle/` | POST | 切换完成状态 |
| `/api/tasks/stats/` | GET | 任务总数、已完成、完成率 |
| `/api/tasks/completed/` | DELETE | 批量删除已完成任务 |
| `/api/categories/` | GET/POST/PATCH/DELETE | 学习分类 CRUD |
| `/api/goals/` | GET/POST/PATCH/DELETE | 学习目标 CRUD |
| `/api/search-history/` | GET/POST/PATCH/DELETE | 搜索历史 CRUD |
| `/api/backups/` | GET/POST/PATCH/DELETE | 备份元数据 CRUD |
| `/api/backups/export/` | GET | 导出全量 JSON（记录/笔记/任务/分类/目标/设置） |
| `/api/backups/import/` | POST | 导入并覆盖，需 `{"confirm": true, "data": {...}}` |
| `/api/backups/create/` | POST | 把当前数据保存为服务端快照 |
| `/api/backups/{id}/restore/` | POST | 用快照覆盖当前数据，需 `{"confirm": true}` |

日期参数格式为 `YYYY-MM-DD`；非法日期、非法 `days`、非法优先级会返回 400，而不是 500。

## 环境变量

Django 直接读取进程环境变量，**不会自动加载 `.env` 文件**。`.env.example` 只是模板；本地可在 PowerShell 中 `$env:SECRET_KEY="..."`，Render 则在控制台配置。

| 变量 | 默认值 | 说明 |
|------|--------|------|
| `SECRET_KEY` | 开发用内置值 | `DEBUG=False` 时必须显式设置，否则启动失败 |
| `DEBUG` | `True` | 生产环境设为 `False` |
| `ALLOWED_HOSTS` | `localhost,127.0.0.1` | 逗号分隔 |
| `CORS_ALLOW_ALL_ORIGINS` | 跟随 `DEBUG` | 生产默认 `False`；仅前后端分离时需要 |
| `CORS_ALLOWED_ORIGINS` | 空 | 逗号分隔的允许来源 |
| `CSRF_TRUSTED_ORIGINS` | 空 | 逗号分隔，例如 `https://study-log.example.com` |

`DEBUG=False` 时还会启用 Secure Cookie、`SECURE_CONTENT_TYPE_NOSNIFF` 和 `X_FRAME_OPTIONS=DENY`；`SECURE_PROXY_SSL_HEADER` 已适配 Render 等反向代理。

## 生产部署（Render.com）

`render.yaml` 已包含构建、启动、健康检查与环境变量配置：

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

部署步骤：

1. 把仓库推送到 GitHub；
2. 在 Render 创建 Web Service 并连接仓库；
3. 确认 `SECRET_KEY` 使用 `generateValue` 或手动设置随机值；
4. 设置 `DEBUG=False`、`ALLOWED_HOSTS` 为实际域名；
5. 如需自定义域名，补充 `CSRF_TRUSTED_ORIGINS`；
6. 部署完成后访问 `/api/health/`，应返回 `{"status": "ok", "database": true, ...}`。

### 部署限制

- Render 免费实例 15 分钟无访问会休眠，首次唤醒需要几十秒。
- 免费层磁盘不是持久化存储，重新部署可能重置 SQLite 数据。重要数据请定期使用“导出数据”下载 JSON，或改用 PostgreSQL / 持久化磁盘。
- 当前没有登录与权限控制，所有 API 对访问者开放。请不要把包含真实个人数据的实例直接公开到公网；如需公开，先加认证与访问限制。

## 开发说明

- 时区为 `Asia/Shanghai`，语言为简体中文；后端统计使用 `timezone.localdate()`。
- 前端所有“日期字符串”按本地时区格式化，避免 `toISOString()` 在凌晨出现前一天的问题。
- 记录表单支持 `start_time`（`HH:MM`），未填写时在今日时间线归入“未标注时段”，不再默认落到 12:00。
- 删除、恢复、导入等写操作在前端均 `await` 后端响应后再刷新缓存，避免界面状态回跳。
- 备份导出会并行拉取记录、笔记、任务、分类、目标与本地设置；导入只提交 payload 中实际存在的字段。
- 新增或修改模型后运行 `python manage.py makemigrations`，并提交迁移文件；CI 会检查遗漏迁移。
- 生产静态文件使用 Django 5.2 的 `STORAGES` 配置与 WhiteNoise 压缩存储，不再使用已移除的 `STATICFILES_STORAGE`。

## 已知限制

- 单用户设计，没有账号体系、权限隔离和多租户。
- SQLite 适合单实例、小数据量；高并发或多实例部署应迁移 PostgreSQL。
- Tailwind 通过 CDN 引入，浏览器控制台会出现“不建议生产使用”的警告；对性能有要求时可改为本地构建。
- API 暂未分页，数据量很大时需要补充分页与索引优化。

## 许可证

本项目仅用于学习实践用途。
