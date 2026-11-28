# 隐私声明（Privacy Policy）

**大C外贸助手（DaC WA Copilot）** 是一款完全开源、本地优先（Local-First）的浏览器扩展。

## 零遥测、零中转服务器
- 本扩展**不收集**任何埋点、统计、日志或聊天记录。
- 本扩展**没有**任何开发者运营的后端或中转代理服务器。
- 所有翻译与 AI 客户记忆请求，均由你的浏览器**直连**你在设置中配置的接口（如 DeepSeek、OpenAI、通义千问、Kimi、Gemini、Claude、DeepL 或本机 Ollama）。
- 所有客户建档与客户记忆数据，默认仅保存在你本机浏览器中（`chrome.storage.local`）；只有当你主动配置了自定义 Webhook / CRM 接口并确认提交时，表单字段才会直连发送到你指定的 HTTPS 地址。

## 密钥与令牌保存策略
- 默认采用 `chrome.storage.local` 保存在你本机浏览器中，方便日常使用免重复填写。
- 如对安全性有更高要求，可在 **设置 → 通用与安全** 中切换为「**仅本次会话**」（`chrome.storage.session`，仅存于内存，关闭浏览器自动清空）。

## 最小权限原则
- `storage`：用于保存你的翻译偏好、按会话语言记忆、AI 客户记忆与本地客户档案。
- `host_permissions` / `optional_host_permissions`：仅在你保存 AI 接口或自定义 CRM 接口时，按需申请对应域名的访问权限。
