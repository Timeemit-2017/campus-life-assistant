# campus-life-assistant

学科实践项目 · 大学生生活小助手

基于 **uni-app（Vue 3 + Vite）** 开发的微信小程序（兼顾 H5 调试预览），覆盖首页概览、生活记账、厦大双校区矢量地图导航、日程课表与教务导入、简历排版与投递追踪；课表可选备份到 uniCloud。

## 功能概览

启动后默认进入「世界」。四项主导航为「世界」「账单管理」「日程课表」「设置」。原来的「首页概览」和「简历投递」位于地图顶部横向筛选栏的「更多」菜单中。

- **世界**：思明、翔安双校区地图。全景优先显示校门、地标、餐厅和图书馆，放大查看楼号、宿舍和周边服务。支持别名、拼音和首字母搜索、收藏、定位和校车信息。点地图记账或添加日程，长按地点直接记账，长按空白处查周边。选择起终点后显示步行或骑行路线，也可以打开外部导航。
- **账单管理**：自定义分类、日期筛选、月度及分类预算、趋势、分类占比、商户排名与月报长图。微信/支付宝 CSV 和截图文字在本机解析，逐行核对后导入，支持去重及商户分类、位置记忆。
- **账单地图**：点账单地点回到地图。地点气泡可查看最近三笔和全部明细；「消费热力」按支出金额或笔数聚合，支持本周、本月、本学期、全部时间及自定义日期。点格网可查看跨月账单。
- **日程课表**：课表与考试导入、手动添加活动、调课、月历、周课表、当日清单、冲突检查与提醒。点「地图查看」定位到所选日期的安排。「日程设置 → 账号与数据」可导出或删除本机数据。微信、手机号登录及课表备份需配置 uniCloud，详见[日程说明](docs/SCHEDULE.md)。
- **设置**：切换浅色 / 深色 / 跟随系统主题；选择地图日程列表横向或纵向排列；自定义地图地点气泡快速记账的支出、收入分类。
- **首页概览与简历**：下一个日程、月度收支、预算、投递进度和快捷入口。保留三套 A4 模板、分页预览、PDF 导出与投递追踪。

[原始需求](docs/需求文档.md) · [当前实现、未完成项及验证记录](docs/需求实施状态.md)

## 技术栈

| 项 | 版本 |
| --- | --- |
| uni-app | `3.0.0-alpha-5030820261124002`（Vue3 线，`vue3` dist-tag） |
| Vue | `3.4.21` |
| Vite | `5.2.8`（uni-app 插件锁定的 peer 版本，不要自行升级） |
| CLI | `@dcloudio/vite-plugin-uni` |
| uniCloud | 可选：`uniCloud-aliyun` 云函数 `schedule-backup`（课表云备份）与 `user-login`（微信小程序登录）、`phone-profile`（可选手机账号核验） |

> 所有 `@dcloudio/*` 包必须保持**同一构建号**，混用不同版本会编译报错。

## 环境要求

- Node.js ≥ 18.18；单元测试和 CI 使用 Node.js 24
- npm ≥ 9
- 微信开发者工具（仅微信小程序端需要）

## 快速开始

```bash
npm ci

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
| `npm test` | 运行日程、账单、导入、地图与跨页导航测试（node:test） |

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
│   ├── uni.scss                 # 全局 SCSS 变量（厦大蓝及浅色/深色主题）
│   ├── api/                     # 预留接口目录
│   ├── store/                   # 预留状态目录
│   ├── pages/
│   │   ├── index/               # 首页概览
│   │   ├── ledger/              # 生活记账
│   │   ├── schedule/            # 日程课表与教务导入
│   │   ├── map/                 # 厦大校园导航
│   │   ├── settings/            # 外观主题、地图日程方向与气泡分类
│   │   └── resume/              # 简历排版、诊断与投递追踪
│   ├── components/              # 导航栏、地图组件、日程面板与简历面板
│   ├── composables/             # 页面状态与定位/地图/日程交互逻辑
│   ├── data/campus/             # 思明/翔安校区地点与矢量映射数据
│   ├── static/                  # 图标、插画、校区底图与开源署名许可
│   └── utils/                   # 本地存储、账号、提醒、统计、日程/导入解析、排版导出与地图计算
├── tests/                       # node:test 单元测试（节次、周次、导入、冲突、提醒）
├── uniCloud-aliyun/             # 可选云函数与数据库 schema（课表备份、微信登录）
└── dist/                        # 构建产物，已忽略不入库
```

## 配置要点

- `src/manifest.json` 的 `appid`：DCloud AppID，留空也能跑 H5 与小程序，申请后填入。
- `src/manifest.json` 的 `mp-weixin.appid`：填微信小程序 AppID；本地调试可留空并用开发者工具的测试号。
- **AppSecret 等密钥不要写进任何前端文件**，小程序包可被反编译，只放云函数环境变量或服务端。
- **uniCloud（可选）**：登录和加密备份的部署依赖、数据库权限及环境变量见[日程说明](docs/SCHEDULE.md#5-unicloud-备份可选)。未配置时仍可使用本机数据。
- **高德查询（可选）**：先配置微信或手机登录，部署 `campus-map`，在云函数环境设置 `AMAP_WEB_KEY`，构建客户端时启用 `VITE_ONLINE_MAP=true`。默认使用本地路网和地点词典。主动查询在线路线会发送起终点坐标；查询商户只发送用户确认的关键词，不发送整笔账单。
- **本机识图**：Windows 开发预览使用本机中文 OCR；生产 H5 依赖浏览器 TextDetector，其他环境可粘贴识别文字。
- **地点维护**：按[地点导入与校准说明](docs/POI.md)启动本机打点工具。调整地点名称或别名后用 `node scripts/build-place-pinyin.mjs` 更新拼音表。
- **依赖与体积**：`xlsx` 0.20.3 用于 H5 读取教务 Excel 与本机地点管理，H5 按需加载的解析模块约 347 KiB（未压缩），微信端不加载。开发依赖 `pinyin-pro` 只参与生成搜索表，不随应用发布。

## 开发规范

协作前必读[Git 工作流与管理规范](docs/GIT-WORKFLOW.md)：分支模型、提交格式、PR 流程、发布与回滚规则。
