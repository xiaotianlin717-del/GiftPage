# Next.js 全栈实战：从零实现 GiftPage 互动电子礼物网页

## 1. 项目简介

GiftPage 是一个中文互动礼物网页原型。用户从八类模板中选择场景，编辑姓名和祝福，上传照片，保存草稿并发布独立链接及二维码。收礼人可以打开已发布的快照。当前演示采用本地文件持久化，生产认证、云端存储和公网部署另行验证。

## 2. 技术栈和架构

Next.js 16.5.3 App Router、React 19.3.1、TypeScript、Zod、Sharp、qrcode、Vitest 和 Playwright。可选 Supabase REST/Storage 适配器提供迁移脚本，尚待真实项目验证。

```mermaid
flowchart LR
    A[创作者/编辑器] --> B[Next.js API]
    B --> C[Gift Repository]
    C --> D[本地 JSON 持久化]
    C -. 可选 .-> E[Supabase]
    B --> F[Sharp 图片处理]
    B --> G[发布快照]
    G --> H[收礼人独立页面]
    G --> I[二维码]
```

## 3. 核心技术

- 模板注册：`src/lib/templates.ts` 定义场景与默认祝福。
- 自动保存：编辑器使用约 500ms 防抖，服务端使用 expectedVersion 拒绝过期修改，避免覆盖新版本。
- 发布快照：保存草稿和对外发布分离；更新草稿不会立即改变现有链接，重新发布生成新链接，撤销后旧内容及关联资源停止访问。
- 图片上传：`src/app/api/assets/upload/route.ts` 校验大小、MIME、真实签名，Sharp 解码、旋转、缩放并统一输出 WebP，重编码清理不必要的图片元数据。

## 4. 安全与工程优化

本轮补充了流式请求体上限：JSON 32 KiB，multipart 10 MiB 加 128 KiB 开销。存储和数据仓库统一配置判断。TypeScript 检查先运行 next typegen，再执行 tsc，从干净工作区可复现。接口采用签名匿名会话、同源检查、所有者隔离和随机分享链接。持有链接的收礼人可阅读发布内容，分享地址应谨慎转发。

## 5. 实测

2026-12-18，Linux、Node 24.24.0、npm 11.21.3：ESLint、类型检查、生产构建成功；20/20 Vitest 用例和 46/46 真实 HTTP 检查通过。官方 npm 全量及生产依赖审计均报告当时 0 项已知漏洞。Chromium 浏览器测试须在可安装浏览器环境复测。

## 6. 本地复现

```powershell
npm ci
Copy-Item .env.example .env.local
npm run dev -- --port 3017
```

打开 http://localhost:3017，使用合成示例尝试创建作品、上传图片、发布和撤销。

```powershell
npm run lint
npm run typecheck
npm test
npm run build
npm run test:http
npx playwright install chromium
npm run test:e2e
```

## 7. 项目边界

当前为本地开发原型，真实 Supabase、账号认证、密码保护、分布式限流、真实公网和商业运营需另行验证。GitHub 和 CSDN 正式地址在发布验证后填写。使用真实产品截图时需先审核个人信息。

**AI 辅助说明：** 本文根据项目真实源码及本轮运行结果整理，部分文本和代码优化由 AI 辅助完成；发布前需由项目所有者确认实际权属和平台标识。
