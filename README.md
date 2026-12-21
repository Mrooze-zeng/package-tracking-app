# 速递聚合（Tauri v2 多平台中国大陆快递追踪 App）

基于 **Tauri v2 + React + TypeScript + Vite + Tailwind CSS + Leaflet** 构建的中国大陆快递聚合应用，支持一套代码打包生成 **PWA / Windows / macOS / Linux / Android / iOS** 多平台应用。

## 在线体验与下载

- **PWA 在线版（GitHub Pages）**：https://mrooze-zeng.github.io/package-tracking-app/
- **桌面端 / Android 安装包（GitHub Releases）**：https://github.com/Mrooze-zeng/package-tracking-app/releases

## 核心功能

- **多快递聚合查询与自动识别**：支持顺丰速运、京东物流、中通、圆通、韵达、申通、极兔、EMS、德邦、丹鸟等单号自动识别，支持填写手机号后四位校验。
- **开放接口适配器（Rust 后端安全签名）**：
  - **演示模式（默认）**：内置 5 个跨省真实感演示包裹，覆盖待取件、派送中、运输中、异常件、已签收全部状态。
  - **快递100 实时查询**：`https://poll.kuaidi100.com/poll/query.do`（Rust 后端计算 `MD5(param + key + customer)` 大写签名）。
  - **快递鸟 即时查询**：`https://api.kdniao.com/Ebusiness/EbusinessOrderHandle.aspx`（`RequestType=1002`，Rust 后端生成 `Base64(MD5(RequestData + AppKey))`）。
  - **自定义聚合代理**：可对接自建后端、阿里云市场或聚合数据接口（`POST JSON`）。
- **快递进度时间轴**：倒序展示全链路节点、城市标签、异常提醒、快递公司客服电话一键复制。
- **交互式路径地图**：内置中国大陆主要城市/转运枢纽坐标库，自动解析轨迹节点绘制运输路径与当前位置脉动标记；支持 **高德底图 / OpenStreetMap / 离线矢量拓扑示意图** 三模式切换。
- **领取情况与取件中心**：自动提取丰巢/菜鸟驿站/快递柜名称与取件码，支持手动补充/编辑、一键复制取件码、一键“标记已领取 / 撤回”。
- **桌面 & 移动自适应布局**：宽屏桌面端采用左侧栏 + 双栏分屏，手机端（Android / iOS）采用底部导航 + 全屏详情页。

## 本地开发与多平台构建

### 1. 安装前端依赖

```bash
npm install
```

### 2. 浏览器快速预览（前端 UI + 演示模式）

```bash
npm run dev
```

### 3. PWA 打包与本地预览

```bash
npm run build:pwa      # 生成 dist/（含 manifest.webmanifest、sw.js 与 PNG 图标）
npm run preview:pwa    # 在 http://localhost:4173 预览安装与离线缓存效果
```

> - 打包产物已包含 `manifest.webmanifest`、`sw.js`、`workbox-*.js`、`pwa-192x192.png`、`pwa-512x512.png`、`pwa-maskable-512x512.png`、`apple-touch-icon.png`。
> - Workbox 默认缓存应用静态资源及已浏览过的高德 / OSM 地图瓦片；离线时也可切换至纯矢量“离线拓扑示意图”。
> - 部署到任意 **HTTPS** 静态托管服务（Nginx / Cloudflare Pages / Vercel / Netlify）后即可在 Chrome、Edge、Android、iOS Safari 一键安装到桌面/主屏幕。
> - 当执行 `tauri build` 原生打包时，`vite.config.ts` 会自动禁用 PWA Service Worker，避免干扰原生 WebView。

### 4. Tauri 桌面端联调与打包

```bash
npm run tauri:dev      # 桌面端开发调试
npm run tauri:build    # 打包当前平台安装包 (exe/msi, dmg/app, deb/AppImage)
```

> 首次打包前建议用 Tauri CLI 从 `src-tauri/icons/icon.svg` 生成全平台图标集：
> ```bash
> npx tauri icon src-tauri/icons/icon.svg
> ```

### 4. Tauri 移动端打包（Android / iOS）

```bash
# Android（需安装 Android SDK / NDK）
npm run tauri:android:init
npm run tauri:android:build

# iOS（需 macOS + Xcode）
npm run tauri:ios:init
npm run tauri:ios:build
```

## 开放接口说明

- 快递100 / 快递鸟官方接口需要开发者账号凭证，且存在跨域限制。本应用在 **Tauri 运行时** 中通过 `src-tauri/src/lib.rs` 的 `query_shipment` 命令直接由 Rust 发起 HTTPS 请求并完成签名，密钥不会暴露在前端网络请求中。
- 在纯浏览器预览模式下，演示模式和允许 CORS 的自定义代理接口可直接使用。
