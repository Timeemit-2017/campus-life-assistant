# campus-life-assistant

学科实践项目 · 大学生生活小助手

基于 **uni-app（Vue 3 + Vite）** 开发的微信小程序（兼顾 H5 调试预览），覆盖首页概览、生活记账、厦大双校区矢量地图导航、简历排版与投递追踪。

## 功能概览

- **首页概览**：汇总本月支出/结余、月度预算进度、进行中投递与简历评分，提供记一笔、跨校区校车、简历美化、新增投递等快捷入口。
- **生活记账**：支持分类收支录入、按月切换账单、月度预算设置、支出分类占比与文本账单导出。
- **校园导航**：内置厦门大学思明（446 处）与翔安（206 处）双校区 SVG 矢量底图与楼栋清单，支持片区/分类筛选、别名搜索（如“国光11”）、收藏、实时定位投影、校车通知与高德/系统地图步行导航。
- **简历与投递**：支持 3 套 A4 排版模板、实时分页预览与 PDF 导出（H5 端浏览器打印另存为 PDF，小程序端生成图片版 PDF）、内容规则诊断与求职投递状态看板。

## 技术栈

| 项 | 版本 |
| --- | --- |
| uni-app | `3.0.0-alpha-5030820261124002`（Vue3 线，`vue3` dist-tag） |
| Vue | `3.4.21` |
| Vite | `5.2.8`（uni-app 插件锁定的 peer 版本，不要自行升级） |
| CLI | `@dcloudio/vite-plugin-uni` |

> 所有 `@dcloudio/*` 包必须保持**同一构建号**，混用不同版本会编译报错。

## 环境要求

- Node.js ≥ 18.18
- npm ≥ 9
- 微信开发者工具（仅微信小程序端需要）

## 快速开始

```bash
npm install

# H5：浏览器打开 http://localhost:5173
npm run dev:h5

# 微信小程序：产物在 dist/dev/mp-weixin
npm run dev:mp-weixin
```

微信开发者工具 → 导入项目 → 目录选 `dist/dev/mp-weixin`（生产包为 `dist/build/mp-weixin`），AppID 填自己的测试号或正式 AppID。

> 微信开发者工具导入后生成的 `project.private.config.json` 已被 `.gitignore` 忽略，不要提交。

## 常用命令

| 命令 | 说明 |
| --- | --- |
| `npm run dev:h5` | H5 开发服务器（热更新） |
| `npm run dev:mp-weixin` | 微信小程序开发编译（watch） |
| `npm run dev:app` | App 端开发编译 |
| `npm run build:h5` | H5 生产构建 |
| `npm run build:mp-weixin` | 微信小程序生产构建 |
| `npm run build:app` | App 生产构建 |

## 目录结构

```
.
├── index.html                   # H5 入口模板
├── vite.config.js               # Vite 配置（uni 插件注册）
├── package.json
├── src/
│   ├── main.js                  # createSSRApp 入口
│   ├── App.vue                  # 应用生命周期与全局样式
│   ├── pages.json               # 页面路由与窗口样式
│   ├── manifest.json            # 应用配置：AppID、权限与各端设置
│   ├── uni.scss                 # 全局 SCSS 变量（莫兰迪雾霾蓝色板）
│   ├── api/                     # 预留接口目录
│   ├── store/                   # 预留状态目录
│   ├── pages/
│   │   ├── index/               # 首页概览
│   │   ├── ledger/              # 生活记账
│   │   ├── map/                 # 厦大校园导航
│   │   └── resume/              # 简历排版、诊断与投递追踪
│   ├── components/              # 导航栏、地图组件与简历面板
│   ├── composables/             # 页面状态与定位/地图交互逻辑
│   ├── data/campus/             # 思明/翔安校区地点与矢量映射数据
│   ├── static/                  # 图标、插画、校区底图与开源署名许可
│   └── utils/                   # 本地存储、统计、排版导出与地图计算
└── dist/                        # 构建产物，已忽略不入库
```

## 配置要点

- `src/manifest.json` 的 `appid`：DCloud AppID，留空也能跑 H5 与小程序，申请后填入。
- `src/manifest.json` 的 `mp-weixin.appid`：填微信小程序 AppID；本地调试可留空并用开发者工具的测试号。
- **AppSecret 等密钥不要写进任何前端文件**，小程序包可被反编译，只放云函数环境变量或服务端。

## 开发规范

协作前必读[Git 工作流与管理规范](docs/GIT-WORKFLOW.md)：分支模型、提交格式、PR 流程、发布与回滚规则。
