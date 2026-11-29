# 大C外贸助手（DaC WA Copilot）· 开源 WhatsApp 网页版 AI 翻译与客户记忆插件

[📖 图文使用教程](./docs/GUIDE.md) | [English](./README_EN.md) | [安全说明](./SECURITY.md) | [隐私声明](./PRIVACY.md) | [贡献指南](./CONTRIBUTING.md) | [下载安装包](https://github.com/dac-trade/dac-wa-copilot/releases/latest)

一款专为外贸与跨境团队打造的轻量级、零构建依赖 **Manifest V3** 浏览器扩展：提供 **WhatsApp Web** 消息内联翻译、回复草稿实时翻译、**AI 客户记忆（报价/需求提取）** 以及可选的通用客户建档能力。

![WhatsApp Web 中的消息内联译文与草稿随输随译预览](./docs/images/03-wa-inline-translate.png)

## 核心特性

- **内置 11 个 AI 与翻译平台选项（自带 Key，零中转）**
  - 打开设置页直接下拉选平台与模型，填 Key 即用（同时支持自定义模型 ID 与自定义 Base URL）：
    - **豆包 Doubao（火山方舟）**（默认 `doubao-seed-2-0-lite-260215`、`doubao-seed-2-0-mini-260215`、`doubao-seed-2-0-pro-260215`）
    - **DeepSeek**（`deepseek-flash`、`deepseek-v4-pro`）
    - **OpenAI**（`gpt-6.2-sol`、`gpt-6-luna`、`gpt-6.1-terra`、`gpt-6.2-astra`）
    - **通义千问 Qwen**（`qwen3.5-flash`、`qwen3.7-plus`、`qwen3.8-max`）
    - **Kimi / Moonshot**（`kimi-k3.1-pro-highspeed`、`kimi-k3.1-pro`、`kimi-k3`）
    - **Google Gemini**（`gemini-3.8-flash`、`gemini-3.5-flash-lite`、`gemini-4-hydrogen`、`gemini-4-neon`）
    - **Anthropic Claude**（`claude-haiku-5-5`、`claude-sonnet-5-5`、`claude-opus-5-5`）
    - **OpenRouter**、**DeepL（Free / Pro）**、**Ollama（本地模型）** 及 **自定义 OpenAI 兼容接口**
  - 每家平台独立保存 API Key，支持一键「测试翻译」和自定义外贸语气/术语表。
- **AI 回复建议（结合聊天上下文与报价记忆）**
  - 自动读取当前聊天最近 30 条收发消息 + 已保存的客户记忆（历史报价、底价备注）与术语表，一次性生成 **3 种风格的自然外贸回复**（如专业推进 / 灵活协商 / 简短礼貌），每条附带**中文释义**防小语种误发。
  - 支持输入补充意图（如「最低 $14，不包邮，7 天交货」）定向重新生成，点击**「填入输入框」**一键覆盖写入。
- **AI 客户记忆（再也不忘给客户报过什么价）**
  - 一键从当前聊天记录提取结构化信息：**跟进阶段**、**报价记录（高亮展示）**、**聊单摘要**、**意向产品与规格**、**客户需求与顾虑**、**下一步跟进建议** 及识别到的公司/邮箱/国家。
  - 按客户本地持久化保存：几天后再点开这个客户，工具栏自动亮起阶段标签（如 `客户记忆 · 已报价`），点开**秒看历史报价、不耗 Token**。
  - 后续更新自动合并旧记忆与新消息，且内置独立的**「人工备注」**字段（AI 更新绝不覆盖）。
  - 支持**一键带入客户建档**，自动填充公司、邮箱、国家和整理好的询盘报价记录。
- **🎙️ 语音消息转文字并翻译**
  - 在 WhatsApp 语音气泡下方直接点击 **「🎙 转文字并翻译」**，自动识别语音内容并同时输出原文转写与译文（支持 Google Gemini 原生音频识别及 OpenAI 音频转写接口）。
- **📌 待跟进客户看板 & 🌍 客户当地时间提示**
  - 设置页内置独立 **「跟进看板」**，集中汇总所有已记忆客户，支持按阶段筛选、筛选「超 3 天未跟进」、显示距今天数、报价与待办，支持搜索与分页。
  - 工具栏与客户记忆卡片自动根据客户国家/区号显示 **实时当地时间** 与时段状态（工作时段 / 早晚时段 / 深夜勿扰，纯本地计算零消耗）。
- **📦 一键备份与迁移**
  - 设置页支持一键导出/合并导入客户记忆、本地客户档案、术语表与按会话语言设置（**绝不导出 API Key 与令牌**），换电脑或团队共享零风险。
- **贴合 WhatsApp 原生质感的体验**
  - 收发双侧消息内联翻译（支持手动点击或可视区域自动翻译）。
  - 底部草稿翻译栏支持停顿自动译、译文上下位置切换与一键覆盖填入草稿。
  - **按会话自动记住翻译语言**，**自动跟随深浅色主题**，全组件 Shadow DOM 隔离。
- **可选的通用客户建档（CRM）**
  - 设置页可一键开关；输入国际号码时**实时自动识别并填写国家/地区**（覆盖 100+ 国家区号）。
  - **零后端本地档案**：按国际区号手机号自动去重，一键导出 **CSV**（防公式注入、UTF-8 BOM 兼容 Excel）与 **JSON**。
  - **通用 Webhook / 自定义 REST**：支持 Bearer、自定义请求头（如 `X-API-Key`）或无认证，支持 `Idempotency-Key` 与自定义 JSON 模板映射（轻松对接 n8n、Make、Zapier、飞书多维表格或自建 ERP）。
- **隐私与安全优先**
  - 零遥测、零中转服务器，所有请求仅由浏览器直连你配置的接口。
  - 支持本地持久化（默认）或「仅本次会话（高安全）」两种密钥存储策略，按需申请对应域名的 `optional_host_permissions`。

## 🔒 数据安全与隐私承诺（外贸人最关心的问题）

客户资料、报价记录和聊天记录是外贸人最核心的资产，本插件从架构第一天起就遵循 **「本地优先、零中转、源码全透明」** 原则：

1. **绝不偷偷上传，没有任何作者服务器**：本插件没有开发者运营的后端或中转服务器，**零统计、零埋点、零遥测**，不会也无法向作者或任何无关第三方发送你的客户资料、手机号、报价或聊天记录。
2. **所有数据保存在你自己的电脑本地**：客户建档记录、AI 客户记忆、人工备注、API Key 与语言设置全部存在你本机浏览器的隔离存储（`chrome.storage`）中，卸载或清空即彻底删除。
3. **清晰透明的数据流向（仅在你主动操作时发起直连）**：
   - **翻译与 AI 客户记忆**：仅在你点击翻译、开启自动翻译或点击「AI 生成摘要」时，由浏览器**直连**你自己在设置里填写的 AI 官方接口（若使用本机 **Ollama**，聊天内容全程不出本机外网）。
   - **客户建档**：默认仅存本机浏览器，支持随时导出 CSV / JSON；仅当你自己配置了 Webhook / CRM 接口并点击「确认建档」时，表单字段才会直连提交到你指定的 HTTPS 地址。
   - **检查更新**：仅在你手动点击设置页「检查更新」时，向 GitHub 公开 Releases 接口查询最新版本号，不携带任何个人信息。
4. **代码级安全防护**：
   - 100% 开源纯原生代码，**无混淆、无加密壳、零第三方 npm 依赖**，任何人可直接审计全部源码；
   - 所有网络请求强制 `credentials: "omit"`（不带浏览器 Cookie）和 `redirect: "error"`（防止重定向劫持）；
   - 远程接口强制 HTTPS，禁止在 URL 参数里拼接密钥；
   - 严格校验 `https://web.whatsapp.com` 顶层来源与 `event.isTrusted` 真实用户点击；
   - 导出 CSV 内置防表格公式注入处理，密钥支持切换为「仅本次会话（高安全）」纯内存模式。
5. **随时可自行核验**：在 WhatsApp 网页按 `F12` 打开浏览器开发者工具 → 切到 **Network（网络）** 面板，即可亲眼看到插件只会向你配置的 AI/CRM 接口发请求，绝无任何隐藏后台上报。

详细技术细节请见 [安全说明 (SECURITY.md)](./SECURITY.md) 与 [隐私声明 (PRIVACY.md)](./PRIVACY.md)。

## 安装与使用

1. 前往 [Releases 页面](https://github.com/dac-trade/dac-wa-copilot/releases/latest) 下载最新的 `dac-wa-copilot-v*.zip` 并解压（或直接克隆本仓库）。
2. 打开 Chrome `chrome://extensions` 或 Edge `edge://extensions`，开启右上角 **开发者模式**。
3. 点击 **加载已解压的扩展程序**，选择解压后的文件夹（包含 `manifest.json`）。
4. 点击浏览器工具栏扩展图标打开设置页，选择 AI 平台与模型，填入 API Key，点 **测试翻译** 验证连通性。
5. 刷新 `https://web.whatsapp.com` 即可开始使用。

### 如何无损更新版本（保留 Key 与客户记忆）

1. 在插件设置页底部点击 **「检查更新」** 或前往 [Releases 页面](https://github.com/dac-trade/dac-wa-copilot/releases/latest) 下载最新 zip；
2. **直接解压覆盖原来的同一个文件夹**（请勿在扩展管理页点「移除」，否则会重置扩展 ID 并清空本地数据）；
3. 打开 `chrome://extensions` 点击扩展卡片上的 **重新加载（🔄）**，刷新 WhatsApp 网页即可。

## 目录结构

```text
├── manifest.json                 # Chrome MV3 扩展清单（多语言 + 动态域名权限）
├── _locales/                     # zh_CN、en 双语界面文案
├── icons/                        # 扩展图标（16 / 48 / 128）
├── src/
│   ├── adapters/whatsapp-web.js  # WhatsApp Web DOM 集中适配层
│   ├── providers/                # 可插拔 AI 与翻译引擎适配器
│   ├── crm/                      # 可插拔客户建档适配器（本地 CSV/JSON、通用 Webhook）
│   ├── background/worker.js      # MV3 Service Worker 消息调度
│   ├── content/                  # Shadow DOM 注入界面（消息译文、草稿栏、客户记忆、建档弹窗）
│   ├── options/                  # 三栏式设置页
│   └── shared/                   # 国际化、配置、AI 摘要解析、号码/国家识别、密钥存储
├── scripts/                      # 零依赖图标生成与发布打包脚本
└── tests/                        # Node.js 原生单元测试
```

## 本地开发与测试

仅需 Node.js >= 20（无需安装任何第三方 `npm` 依赖）：

```bash
npm test       # 运行单元测试
npm run pack   # 打包发布版 zip 到 dist/
```

## 免责声明与开源协议

本项目为独立开源工具，与 WhatsApp LLC 无关。基于 [MIT License](./LICENSE) 协议开源。
