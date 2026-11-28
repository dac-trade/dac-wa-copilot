# 参与贡献（Contributing）

欢迎向 **大C外贸助手（DaC WA Copilot）** 提交 Issue 或 Pull Request！本项目刻意保持**零第三方构建/运行依赖**，任何人克隆仓库即可直接加载调试并运行单元测试。

## 本地开发流程

1. 克隆仓库到本地。
2. 打开 Chrome `chrome://extensions`（或 Edge `edge://extensions`），开启**开发者模式**，点击**加载已解压的扩展程序**并选择仓库根目录。
3. 修改代码后在终端运行单元测试（需 Node.js >= 20）：
   ```bash
   npm test
   ```

## 常见贡献方向

### 1. 适配 WhatsApp Web 新版 DOM
WhatsApp Web 偶尔会调整页面结构。所有 DOM 选择器与页面提取逻辑都集中在单文件中：
- `src/adapters/whatsapp-web.js`

只需修复该文件即可同步修复全插件的消息识别、输入框停靠与消息采集。

### 2. 新增 AI 平台 / 翻译引擎
- 如果是 OpenAI 兼容接口，直接在 `src/providers/openai-compatible.js` 的 `BUILTIN_COMPAT` 数组中补充配置，并在 `src/shared/preferences.js` 加上默认项即可；
- 如果是独立协议，在 `src/providers/` 下新增适配器文件并通过 `WAT.providers.register(...)` 注册，再在 `src/background/worker.js` 和 `src/options/settings.html` 引入，并补充 `tests/providers.test.js` 单测。

### 3. 新增客户建档（CRM）适配器
1. 在 `src/crm/` 下新增适配器实现 `{ id, name, saveCustomer }` 并通过 `WAT.crm.register(...)` 注册；
2. 在 `src/background/worker.js` 和 `src/options/settings.html` 引入；
3. 在 `tests/crm.test.js` 补充单测。

### 4. 新增界面语言
复制 `_locales/zh_CN/messages.json` 或 `_locales/en/messages.json` 到 `_locales/<locale>/messages.json` 并翻译其中的 `message` 字段即可。
