<div align="center">

# GiftPage · 把心意送给重要的人

**用一个网页，送出一份独一无二的礼物。**

一个注重情绪价值的中文互动电子礼物制作平台。

`Next.js 16` · `React 19` · `TypeScript` · `MIT`

[功能介绍](#核心功能) · [实际效果](#项目截图) · [快速启动](#快速启动) · [技术架构](#技术架构)

</div>

---

## 项目简介

GiftPage 将照片、回忆和祝福组织成专属的互动网页。选择礼物模板、填写心意、添加照片，即可保存作品，并通过独立链接和二维码送给收礼人。

当前为 V0.2 本地开发原型，适用于学习、全栈项目实践和个人作品展示。

## 项目截图

> 以下图片由真实 GiftPage 页面自动截图，使用虚构姓名与祝福。截图中的分享内容仅为本地演示。

### 品牌首页

![GiftPage 首页](docs/screenshots/home.png)

### 礼物模板

![礼物模板中心](docs/screenshots/templates.png)

### 个性化编辑器

![礼物编辑器](docs/screenshots/editor.png)

### 我的作品与移动端收礼体验

<table>
<tr>
<td width="68%" valign="top"><img src="docs/screenshots/dashboard.png" alt="我的作品" /></td>
<td width="32%" valign="top"><img src="docs/screenshots/recipient-mobile.png" alt="手机端礼物体验" /></td>
</tr>
</table>

## 核心功能

| 功能 | 实现内容 |
| --- | --- |
| 原创礼物模板 | 生日、情侣、友情、书信、故事、毕业、惊喜和节日八种场景 |
| 实时编辑 | 自定义收礼人、赠送者、祝福内容与照片 |
| 自动保存 | 防抖保存、版本冲突检查、连接恢复重试 |
| 图片管理 | 上传、替换、删除及排序；JPEG、PNG、WebP 输入 |
| 图片优化 | Sharp 解码、缩放、WebP 转换，重编码移除 EXIF |
| 作品管理 | 创建、编辑、复制和删除自己的作品 |
| 发布与分享 | 独立分享网页、二维码、重新发布和撤销 |
| 发布快照 | 草稿变化与已发布内容相互隔离 |
| 移动端适配 | 响应式页面和触屏体验 |

## 技术架构

```mermaid
flowchart LR
    A[用户与编辑器] --> B[Next.js API]
    B --> C[内容校验与会话权限]
    C --> D[作品仓库]
    D --> E[本地 JSON 持久化]
    D -. 可选适配器 .-> F[Supabase / PostgreSQL]
    B --> G[Sharp 图片处理]
    D --> H[发布快照]
    H --> I[独立分享页与二维码]
```

| 技术 | 用途 |
| --- | --- |
| Next.js App Router / React | 前端页面与服务端路由 |
| TypeScript / Zod | 类型安全与数据校验 |
| CSS 设计系统 | 原创响应式界面 |
| Sharp | 图片验证、压缩及转换 |
| PostgreSQL / Supabase | 可选数据库及对象存储适配器 |
| qrcode | 生成 PNG 二维码 |
| Vitest / Playwright | 单元、接口与浏览器测试 |
| GitHub Actions | 持续集成 |

## 快速启动

环境要求：Node.js 22.12 或以上，推荐 Node.js 24；npm。

```powershell
git clone https://github.com/xiaotianlin717-del/GiftPage.git
cd GiftPage
npm ci
Copy-Item .env.example .env.local
npm run dev
```

浏览器访问 http://localhost:3000。

端口冲突时可运行 `npm run dev -- --port 3017`。默认将作品及图片保存于本地 `data/`，此目录已被 Git 忽略。

### Supabase 可选配置

如需使用云端适配器，先创建私有 Supabase 项目，并执行 [数据库迁移脚本](supabase/migrations/202612170001_gift_persistence.sql)。在私有环境变量中配置：

```env
GIFTPAGE_REPOSITORY=supabase
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_SECRET_KEY=
```

服务端密钥仅存放在私有环境配置中；兼容旧变量 `SUPABASE_SERVICE_ROLE_KEY`。目前真实 Supabase 项目连通性与生产认证仍需验证。服务端密钥可绕过 RLS，正式部署前需完成账号身份映射及权限核验。

## 工程目录

```text
GiftPage/
├── src/app/         页面及 API 路由
├── src/components/  编辑器和礼物预览组件
├── src/lib/         模板注册与校验
├── src/server/      会话、存储和作品仓库
├── supabase/        PostgreSQL 数据库迁移
├── tests/e2e/       浏览器端到端测试
├── scripts/         HTTP 测试与截图脚本
└── docs/            API、架构、教程和审核报告
```

主要路由：`/` 品牌首页、`/dashboard` 作品管理、`/editor/[id]` 编辑器、`/g/[slug]` 独立分享页。

## 测试与安全

截至 2026-12-18，本地修复版通过以下验证（远端 GitHub Actions 结果以仓库实际运行记录为准）：

| 检查项 | 本地结果 |
| --- | --- |
| ESLint / TypeScript | 通过 |
| Vitest | 20/20 通过 |
| HTTP 接口检查 | 46/46 通过 |
| 生产构建 | 通过 |
| npm 全量与生产依赖审计 | 扫描时均为 0 项已知漏洞 |

```powershell
npm run lint
npm run typecheck
npm test
npm run build
npm run test:http
npx playwright install chromium
npm run test:e2e
npm audit --registry=https://registry.npmjs.org
npm audit --omit=dev --registry=https://registry.npmjs.org
```

实现了签名游客会话、作品归属校验、请求体上限、图片签名校验、版本检查及分享撤销。当前默认本地存储供开发使用，持有分享链接的人可访问发布快照；正式商用前需验证真实账号、云端权限、分布式限流、备份、数据删除与隐私合规等。支付、AI 服务和公网部署属于后续计划。

详细说明：[发布审计报告](docs/reports/RELEASE_AUDIT.md) · [安全说明](SECURITY.md) · [API 文档](docs/api/GIFT_API.md) · [架构文档](docs/architecture/SYSTEM_ARCHITECTURE.md) · [技术教程](docs/tutorials/project-overview.md)。

## 更新项目截图

运行下列命令自动生成真实演示截图。截图脚本使用独立临时数据目录，自动启动本地服务、制作品和打开礼物，结束后清理演示数据。

```powershell
npm run build
npx playwright install chromium
node scripts/capture-screenshots.mjs
```

## 许可证

GiftPage 自有原创贡献采用 [MIT 许可证](LICENSE)，第三方依赖和素材保留各自许可义务。参见 [素材授权清单](docs/asset-licenses.md) 与 [第三方许可证](THIRD_PARTY_LICENSES.md)。

<div align="center">

**把日常的心意，变成值得珍藏的瞬间。**

</div>
