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

  function selectAllInEditor(target) {
    target.focus();
    document.execCommand("selectAll", false, null);
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || !target.contains(selection.anchorNode)) {
      const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
      let first = null;
      let last = null;
      let node;
      while ((node = walker.nextNode())) {
        if (!first) first = node;
        last = node;
      }
      const range = document.createRange();
      if (first && last) {
        range.setStart(first, 0);
        range.setEnd(last, last.nodeValue.length);
      } else {
        range.selectNodeContents(target);
      }
      selection.removeAllRanges();
      selection.addRange(range);
    }
    document.dispatchEvent(new Event("selectionchange"));
  }

  const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));

  async function replaceEditorText(target, text) {
    if (!target) return false;
    // 1. Focus first and let Lexical finish restoring its saved caret.
    target.focus();
    await nextFrame();

    // 2. Select all text and let Lexical sync its internal RangeSelection.
    selectAllInEditor(target);
    await nextFrame();

    // 3. Explicitly clear existing draft text before inserting new text.
    if (extractPlainText(target)) {
      document.execCommand("delete", false, null);
      await nextFrame();
      if (extractPlainText(target)) {
        selectAllInEditor(target);
        await nextFrame();
        target.dispatchEvent(
          new InputEvent("beforeinput", { inputType: "deleteContentBackward", bubbles: true, cancelable: true })
        );
        document.execCommand("delete", false, null);
        await nextFrame();
      }
    }

    // 4. Insert the replacement text into the cleared editor.
    const transfer = new DataTransfer();
    transfer.setData("text/plain", text);
    const paste = new ClipboardEvent("paste", { clipboardData: transfer, bubbles: true, cancelable: true });
    target.dispatchEvent(paste);
    await nextFrame();

    if (!extractPlainText(target)) {
      document.execCommand("insertText", false, text);
      await nextFrame();
    }
    return extractPlainText(target) === text;
  }

  function voiceAnchorOf(row) {
    if (!row || row.closest(SELECTORS.sidePanel)) return null;
    const marker = row.querySelector(
      'audio, [data-testid="ptt-player"], [data-testid="audio-player"], [data-testid="audio-play"], [data-icon="audio-play"], [data-icon="audio-pause"], button[aria-label*="voice" i], button[aria-label*="audio" i], button[aria-label*="语音"]'
    );
    if (!marker || marker.closest(SELECTORS.messageExcluded)) return null;
    return marker.closest('[data-testid="ptt-player"], [data-testid="audio-player"], [data-testid="msg-container"]') || marker.parentElement;
  }

  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || "");
        const idx = result.indexOf(",");
        resolve(idx >= 0 ? result.slice(idx + 1) : result);
      };
      reader.onerror = () => reject(new Error("Failed to read audio stream."));
      reader.readAsDataURL(blob);
    });
  }

  async function captureVoiceAudio(row) {
    const findAudio = () => {
      const local = row.querySelector("audio[src]");
      if (local?.src) return local;
      // WhatsApp sometimes mounts a single shared <audio> element outside the row while playing
      const playing = [...document.querySelectorAll("audio[src]")].find(a => a.src && !a.paused);
      return playing || null;
    };

    let audio = findAudio();
    let clickedPlay = false;
    if (!audio) {
      const playBtn =
        row.querySelector('[data-testid="audio-play"], button[aria-label*="Play" i], button[aria-label*="播放"]') ||
        row.querySelector('[data-icon="audio-play"]')?.closest("button");
      if (playBtn) {
        playBtn.click();
        clickedPlay = true;
        for (let i = 0; i < 15; i++) {
          await new Promise(r => setTimeout(r, 120));
          audio = findAudio();
          if (audio?.src) break;
        }
      }
    }

    if (!audio?.src) {
      throw new Error("未能捕获语音音频流。请先手动点一下播放键加载该语音，再点「转文字并翻译」。");
    }

    const src = audio.src;
    if (clickedPlay) {
      try {
        audio.pause();
      } catch {}
    }

    const res = await fetch(src);
    if (!res.ok) throw new Error("Unable to read voice audio blob.");
    const blob = await res.blob();
    if (blob.size > 12 * 1024 * 1024) {
      throw new Error("Voice message is larger than 12 MB.");
    }
    const audioBase64 = await blobToBase64(blob);
    return {
      audioBase64,
      mimeType: blob.type || "audio/ogg"
    };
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
    getRecentMessages,
    replaceEditorText,
    voiceAnchorOf,
    captureVoiceAudio
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = WAT.wa;
  }
})(typeof globalThis !== "undefined" ? globalThis : self);
