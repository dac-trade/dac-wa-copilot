# 安全说明（Security Policy）

**大C外贸助手（DaC WA Copilot）** 专为处理外贸客户沟通与询盘资料设计，核心安全原则是：**客户数据永远只掌握在用户自己手里**。

## 核心安全承诺

| 关注点 | 本插件的实现方式 |
| :--- | :--- |
| **是否会偷偷收集/上传客户资料？** | **绝对不会。** 本项目无任何开发者后端服务器、无中转代理、无分析埋点（Zero Telemetry）。 |
| **客户档案与报价记忆存在哪？** | **100% 保存在你的本机浏览器**（`chrome.storage.local`），不经过任何云端同步；你可随时导出 CSV / JSON 或一键清空。 |
| **聊天记录会发给谁？** | 仅在你主动翻译、开启自动翻译或点击「AI 生成摘要」时，由你的浏览器**直连**你在设置中配置的 AI 平台接口（使用本机 **Ollama** 时数据完全离线、不出本机）。 |
| **API Key 安全吗？** | 仅存于你本机浏览器中，仅在请求你指定的对应 AI 接口时通过请求头发送，绝不上传至他处。支持在「通用与安全」中切换为 **仅本次会话（`chrome.storage.session`）**，关闭浏览器自动销毁。 |
| **代码是否可审计？** | **100% 开源原生代码**，无代码混淆、无打包黑盒、无第三方运行时依赖，可直接阅读 [src/](./src/) 目录下的全部源码。 |

## 工程级安全防护细节

1. **最小权限与按需授权**：仅申请 `storage` 权限；对于各类 AI 平台及自定义 CRM 接口，使用 Chrome MV3 `optional_host_permissions`，仅在用户保存配置时按单个域名向用户显式申请访问权限。
2. **禁止携带 Cookie 与防重定向劫持**：所有外部 `fetch` 请求均显式指定 `credentials: "omit"` 与 `redirect: "error"`，绝不泄露浏览器登录态，也防止服务端重定向窃取认证头。
3. **强制加密传输与防凭据泄露**：所有远程 AI 与 CRM 接口强制 `https://`（仅本机模型明确放行 `http://localhost` / `http://127.0.0.1`），并拦截在 URL 路径或查询参数中明文携带 `token` / `api_key` 的配置。
4. **防网页脚本伪造调用**：后台 Service Worker 严格验证消息发送方为本扩展且来自 `https://web.whatsapp.com/` 顶层主框架（`frameId === 0`）；所有关键点击动作校验 `event.isTrusted`。
5. **Shadow DOM 隔离**：注入到 WhatsApp Web 的所有界面均使用 `attachShadow({ mode: "closed" })`，避免页面脚本读取或篡改插件 UI。
6. **幂等防重与 CSV 注入防护**：Webhook 建档自动附带 `Idempotency-Key` UUID 防止重复建档；本地导出 CSV 自动转义以 `=`、`+`、`-`、`@` 开头的单元格，防止 Excel 公式注入攻击。

## 用户自行核验方法

如果你希望亲自确认插件没有偷发任何数据，可以随时进行以下检查：
1. 在 WhatsApp Web 页面按 `F12`（Mac：`Cmd + Option + I`）打开开发者工具，切到 **Network（网络）** 面板，勾选 **Preserve log**；
2. 正常使用翻译、客户记忆和本地建档，观察发出的网络请求——你只会看到发往你自己在设置里填写的 AI/CRM 域名的请求；
3. 也可以点击 `chrome://extensions` 中本插件卡片的 **「检查视图：Service Worker」**，实时查看后台所有网络活动。

## 安全漏洞反馈

如你发现任何潜在安全问题，请通过 [GitHub Issues](https://github.com/dac-trade/dac-wa-copilot/issues) 或 GitHub Security Advisory 反馈，我们会第一时间核查并修复。
