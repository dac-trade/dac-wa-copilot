(function (root) {
  const WAT = (root.WAT = root.WAT || {});
  const OWN_ATTR = "data-wat-ui";

  const SELECTORS = {
    mainPanel: '#main, [data-testid="conversation-panel-wrapper"]',
    sidePanel: '#pane-side, #side, [data-testid="chat-list"]',
    messageRow:
      ".message-in, .message-out, [data-id^='false_'], [data-id^='true_'], [data-testid='msg-container'], [data-testid^='conv-msg-'], #main [role='row']",
    messageExcluded:
      '[data-testid*="quoted"], [data-testid*="replied"], [data-testid*="link-preview"], [aria-hidden="true"]',
    messageTextCandidates: [
      '[data-testid="msg-text"], .selectable-text, [data-testid="selectable-text"]',
      "[data-pre-plain-text]"
    ],
    messagePanel:
      '[data-testid="conversation-panel-messages"], [role="grid"], #main, [data-testid="conversation-panel-wrapper"]',
    composerFooter:
      '#main footer, [data-testid="conversation-panel-wrapper"] footer, [data-testid="conversation-compose-box-container"]'
  };

  function isDarkMode() {
    if (typeof document === "undefined") return false;
    if (document.body?.classList.contains("dark")) return true;
    if (document.documentElement?.classList.contains("dark")) return true;
    return typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches;
  }

  function extractPlainText(el) {
    if (!el) return "";
    function read(node) {
      if (node.nodeType === Node.TEXT_NODE) return node.nodeValue;
      if (
        node.nodeType !== Node.ELEMENT_NODE ||
        node.hasAttribute(OWN_ATTR) ||
        node.getAttribute("aria-hidden") === "true"
      ) {
        return "";
      }
      if (node.tagName === "IMG") return node.alt || "";
      if (node.tagName === "BR") return "\n";
      if (node.childNodes.length === 1 && node.firstChild.nodeName === "BR") return "";
      let text = "";
      let previousBlock = false;
      for (const [index, child] of Array.from(node.childNodes).entries()) {
        const block = child.nodeName === "DIV" || child.nodeName === "P";
        if (index && (previousBlock || block)) text += "\n";
        text += read(child);
        previousBlock = block;
      }
      return text;
    }
    return read(el).replace(/\u00a0/g, " ").trim();
  }

  function rowOf(el) {
    let row = el?.closest?.(SELECTORS.messageRow);
    if (!row) return null;
    let outer;
    while ((outer = row.parentElement?.closest?.(SELECTORS.messageRow))) row = outer;
    return row;
  }

  function messageBodyOf(row) {
    if (!row || row.closest(SELECTORS.sidePanel)) return null;
    for (const sel of SELECTORS.messageTextCandidates) {
      const parts = [...row.querySelectorAll(sel)].filter(el => !el.closest(SELECTORS.messageExcluded));
      const body = parts.filter(el => !parts.some(other => other !== el && other.contains(el))).at(-1);
      if (body) return body;
    }
    return null;
  }

  function messageDirectionOf(row, body, id) {
    if (id.startsWith("false_")) return "in";
    if (id.startsWith("true_")) return "out";
    const legacy = body.closest(".message-in, .message-out");
    if (legacy) return legacy.matches(".message-in") ? "in" : "out";
    const bubble = body.closest('[data-testid="msg-container"]') || row;
    const markers = bubble.querySelectorAll(
      '[data-icon="tail-in"], [data-icon="tail-out"], [data-icon^="msg-check"], [data-icon^="msg-dblcheck"]'
    );
    for (const marker of markers) {
      if (!marker.closest(SELECTORS.messageExcluded)) {
        return marker.getAttribute("data-icon") === "tail-in" ? "in" : "out";
      }
    }
    return "";
  }

  function isIncomingMessage(entry) {
    if (entry.direction) return entry.direction === "in";
    const bubble = entry.body.closest('[data-testid="msg-container"]');
    const panel = bubble?.closest(SELECTORS.messagePanel);
    if (!panel) return false;
    const box = bubble.getBoundingClientRect();
    const column = panel.getBoundingClientRect();
    const difference = (column.right - box.right) - (box.left - column.left);
    if (!box.width || Math.abs(difference) < 12) return false;
    return getComputedStyle(panel).direction === "rtl" ? difference < 0 : difference > 0;
  }

  function getComposerElements() {
    const footer =
      document.querySelector("#main footer, [data-testid='conversation-panel-wrapper'] footer") ||
      document.querySelector('[data-testid="conversation-compose-box-container"]');
    const editor =
      footer?.querySelector(
        '[data-testid="conversation-compose-box-input"][contenteditable="true"], [data-testid="conversation-compose-box-input"] [contenteditable="true"]'
      ) ||
      footer?.querySelector(
        '[contenteditable="true"][role="textbox"], [contenteditable="true"][data-lexical-editor="true"]'
      ) ||
      footer?.querySelector('[contenteditable="true"]') ||
      null;
    const main = footer?.closest(SELECTORS.mainPanel);
    const titleEl = main?.querySelector('header [data-testid="conversation-info-header-chat-title"], header [title]');
    const title = (titleEl?.getAttribute("title") || titleEl?.textContent || "").trim();
    const message = main?.querySelector('[data-id^="false_"], [data-id^="true_"]');
    const jid =
      (message?.getAttribute("data-id") || "").match(/^(?:true|false)_([^_]+@(?:c\.us|s\.whatsapp\.net|g\.us|lid))_/)?.[1] ||
      "";
    const chatKey = jid || title;
    return { footer, editor, title, jid, chatKey };
  }

  function getActiveChatInfo() {
    const panel = document.querySelector(SELECTORS.mainPanel);
    const header = panel?.querySelector("header");
    if (!header) return null;
    const label =
      header.querySelector('[data-testid="conversation-info-header-chat-title"], [data-testid="conversation-header-title"]') ||
      header.querySelector("span[title][dir], span[title]");
    const title = (label?.getAttribute("title") || label?.textContent || "").trim();
    const message = panel.querySelector('[data-id^="false_"], [data-id^="true_"]');
    const jid =
      (message?.getAttribute("data-id") || "").match(/^(?:true|false)_([^_]+@(?:c\.us|s\.whatsapp\.net|g\.us|lid))_/)?.[1] ||
      "";
    const group =
      jid.endsWith("@g.us") || Boolean(header.querySelector('[data-icon="default-group"], [data-testid="default-group"]'));
    return { header, title, jid, chatKey: jid || title, group };
  }

  function getSelectedMessageText() {
    const selection = window.getSelection();
    const row = selection?.anchorNode?.parentElement?.closest(
      '[data-testid="msg-container"], .message-in, .message-out, [role="row"]'
    );
    return row && row.closest(SELECTORS.mainPanel) && row.contains(selection.focusNode)
      ? selection.toString().trim()
      : "";
  }

  function getRecentMessages(limit = 45) {
    const panel = document.querySelector(SELECTORS.mainPanel);
    if (!panel) return [];
    const seen = new Set();
    const collected = [];
    for (const item of panel.querySelectorAll(SELECTORS.messageRow)) {
      const row = rowOf(item);
      if (!row || seen.has(row)) continue;
      seen.add(row);
      const body = messageBodyOf(row);
      if (!body) continue;
      const text = extractPlainText(body);
      if (!text) continue;
      const id = row.getAttribute("data-id") || row.querySelector("[data-id]")?.getAttribute("data-id") || "";
      const rawDir = messageDirectionOf(row, body, id);
      const direction = rawDir || (isIncomingMessage({ row, body, direction: "" }) ? "in" : "out");
      const pre =
        body.closest("[data-pre-plain-text]")?.getAttribute("data-pre-plain-text") ||
        row.querySelector("[data-pre-plain-text]")?.getAttribute("data-pre-plain-text") ||
        "";
      const time = pre.match(/^\[([^\]]+)\]/)?.[1]?.trim() || "";
      collected.push({ direction, time, text });
    }
    return collected.slice(-limit);
  }

  WAT.wa = {
    OWN_ATTR,
    SELECTORS,
    isDarkMode,
    extractPlainText,
    rowOf,
    messageBodyOf,
    messageDirectionOf,
    isIncomingMessage,
    getComposerElements,
    getActiveChatInfo,
    getSelectedMessageText,
    getRecentMessages
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = WAT.wa;
  }
})(typeof globalThis !== "undefined" ? globalThis : self);
