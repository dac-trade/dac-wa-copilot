# 大C外贸助手（DaC WA Copilot）· 开源 WhatsApp 网页版 AI 翻译与客户记忆插件

[English](./README_EN.md) | [隐私声明](./PRIVACY.md) | [贡献指南](./CONTRIBUTING.md) | [下载安装包](https://github.com/dac-trade/dac-wa-copilot/releases/latest)

一款专为外贸与跨境团队打造的轻量级、零构建依赖 **Manifest V3** 浏览器扩展：提供 **WhatsApp Web** 消息内联翻译、回复草稿实时翻译、**AI 客户记忆（报价/需求提取）** 以及可选的通用客户建档能力。

## 核心特性

- **内置 10 家主流 AI 平台与最新模型（自带 Key，零中转）**
  - 打开设置页直接下拉选平台与模型，填 Key 即用（同时支持自定义模型 ID 与自定义 Base URL）：
    - **DeepSeek**（`deepseek-flash`、`deepseek-v4-pro`）
    - **OpenAI**（`gpt-6.2-sol`、`gpt-6-luna`、`gpt-6.1-terra`、`gpt-6.2-astra`）
    - **通义千问 Qwen**（`qwen3.5-flash`、`qwen3.7-plus`、`qwen3.8-max`）
    - **Kimi / Moonshot**（`kimi-k3.1-pro-highspeed`、`kimi-k3.1-pro`、`kimi-k3`）
    - **Google Gemini**（`gemini-3.8-flash`、`gemini-3.5-flash-lite`、`gemini-4-hydrogen`、`gemini-4-neon`）
    - **Anthropic Claude**（`claude-haiku-5-5`、`claude-sonnet-5-5`、`claude-opus-5-5`）
    - **OpenRouter**、**DeepL（Free / Pro）**、**Ollama（本地模型）** 及 **自定义 OpenAI 兼容接口**
  - 每家平台独立保存 API Key，支持一键「测试翻译」和自定义外贸语气/术语表。
- **AI 客户记忆（再也不忘给客户报过什么价）**
  - 一键从当前聊天记录提取结构化信息：**跟进阶段**、**报价记录（高亮展示）**、**聊单摘要**、**意向产品与规格**、**客户需求与顾虑**、**下一步跟进建议** 及识别到的公司/邮箱/国家。
  - 按客户本地持久化保存：几天后再点开这个客户，工具栏自动亮起阶段标签（如 `客户记忆 · 已报价`），点开**秒看历史报价、不耗 Token**。
  - 后续更新自动合并旧记忆与新消息，且内置独立的**「人工备注」**字段（AI 更新绝不覆盖）。
  - 支持**一键带入客户建档**，自动填充公司、邮箱、国家和整理好的询盘报价记录。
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
