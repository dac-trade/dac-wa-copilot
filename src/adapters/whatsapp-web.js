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

  function parseRgbLuminance(color) {
    const m = String(color || "").match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)/i);
    if (!m) return null;
    const alpha = m[4] !== undefined ? parseFloat(m[4]) : 1;
    if (alpha === 0) return null;
    const r = Number(m[1]);
    const g = Number(m[2]);
    const b = Number(m[3]);
    return 0.299 * r + 0.587 * g + 0.114 * b;
  }

  function isDarkMode() {
    if (typeof document === "undefined") return false;
    if (document.body?.classList.contains("dark") || document.documentElement?.classList.contains("dark")) {
      return true;
    }
    if (typeof getComputedStyle === "function") {
      const candidates = [
        document.querySelector("#main header"),
        document.querySelector("#main footer"),
        document.querySelector("#app"),
        document.body,
        document.documentElement
      ];
      for (const el of candidates) {
        if (!el) continue;
        const lum = parseRgbLuminance(getComputedStyle(el).backgroundColor);
        if (lum !== null) return lum < 128;
      }
    }
    return Boolean(typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches);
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
    const titleEl =
      main?.querySelector('header [data-testid="conversation-info-header-chat-title"], header [data-testid="conversation-header-title"]') ||
      main?.querySelector("header span[title][dir], header span[title]");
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

  function queryCapturedAudio({ minTs = 0, pause = false } = {}) {
    return new Promise(resolve => {
      const requestId = "wat-aud-" + Math.random().toString(36).slice(2) + "-" + Date.now();
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        window.removeEventListener("message", onMessage);
        resolve(null);
      }, 1500);

      function onMessage(event) {
        if (event.source !== window || !event.data) return;
        if (event.data.type !== "WAT_CAPTURED_AUDIO_RESULT" || event.data.requestId !== requestId) return;
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        window.removeEventListener("message", onMessage);
        resolve(event.data);
      }

      window.addEventListener("message", onMessage);
      window.postMessage({ type: "WAT_GET_CAPTURED_AUDIO", requestId, minTs, pause }, "*");
    });
  }

  async function captureVoiceAudio(row) {
    const getAudioSrc = el => (el ? el.currentSrc || el.src || el.querySelector("source[src]")?.src || "" : "");

    const findLocalAudio = () => {
      const local = row.querySelector("audio");
      const src = getAudioSrc(local);
      return src ? { el: local, src } : null;
    };

    const findGlobalAudio = () => {
      const list = [...document.querySelectorAll("audio")];
      const playing = list.find(a => getAudioSrc(a) && !a.paused);
      if (playing) return { el: playing, src: getAudioSrc(playing) };
      const any = list.reverse().find(a => getAudioSrc(a));
      return any ? { el: any, src: getAudioSrc(any) } : null;
    };

    const findPlayButton = () =>
      row.querySelector(
        '[data-testid="audio-play"], [data-testid="ptt-play"], button[aria-label*="Play" i], button[aria-label*="播放"]'
      ) ||
      row.querySelector('[data-icon="audio-play"], [data-icon="ptt-play"], [data-icon="play"]')?.closest("button");

    const isAlreadyPlayingInRow = Boolean(
      row.querySelector('[data-testid="audio-pause"], [data-icon="audio-pause"], button[aria-label*="Pause" i], button[aria-label*="暂停"]')
    );

    const readFromDomAudio = async (audioHit, shouldPause) => {
      if (shouldPause) {
        try {
          audioHit.el.pause();
        } catch {}
      }
      const res = await fetch(audioHit.src);
      if (!res.ok) throw new Error("Unable to read voice audio blob.");
      const blob = await res.blob();
      if (blob.size > 12 * 1024 * 1024) {
        throw new Error("Voice message is larger than 12 MB.");
      }
      const audioBase64 = await blobToBase64(blob);
      return { audioBase64, mimeType: blob.type || "audio/ogg" };
    };

    // 1. Direct <audio> inside this message row
    const localAudio = findLocalAudio();
    if (localAudio) {
      return readFromDomAudio(localAudio, false);
    }

    // 2. If this row isn't currently playing, click its play button to trigger decryption & capture
    let clickedPlay = false;
    const beforeClick = Date.now() - 50;
    if (!isAlreadyPlayingInRow) {
      const playBtn = findPlayButton();
      if (playBtn) {
        playBtn.click();
        clickedPlay = true;
        for (let i = 0; i < 18; i++) {
          await new Promise(r => setTimeout(r, 140));
          const hitLocal = findLocalAudio();
          if (hitLocal) return readFromDomAudio(hitLocal, true);

          const captured = await queryCapturedAudio({ minTs: beforeClick, pause: true });
          if (captured?.ok && captured.audioBase64) {
            return { audioBase64: captured.audioBase64, mimeType: captured.mimeType || "audio/ogg" };
          }
          if (captured?.error) throw new Error(captured.error);
        }
      }
    }

    // 3. Fallback: check latest audio captured by MAIN-world hook (e.g. already playing or just played)
    const fallbackCaptured = await queryCapturedAudio({ minTs: 0, pause: clickedPlay });
    if (fallbackCaptured?.ok && fallbackCaptured.audioBase64) {
      return { audioBase64: fallbackCaptured.audioBase64, mimeType: fallbackCaptured.mimeType || "audio/ogg" };
    }
    if (fallbackCaptured?.error) throw new Error(fallbackCaptured.error);

    // 4. Final fallback: global DOM <audio>
    const globalAudio = findGlobalAudio();
    if (globalAudio) {
      return readFromDomAudio(globalAudio, clickedPlay);
    }

    throw new Error("未能捕获语音音频流。请先手动点一下播放键加载该语音，再点「转文字并翻译」。");
  }

  function getShadowSelectionText(shadowRoot, win = typeof window !== "undefined" ? window : null, doc = typeof document !== "undefined" ? document : null) {
    if (!shadowRoot) return "";

    const active = shadowRoot.activeElement;
    if (
      active &&
      (active.tagName === "TEXTAREA" || (active.tagName === "INPUT" && active.type !== "password")) &&
      typeof active.selectionStart === "number" &&
      typeof active.selectionEnd === "number" &&
      active.selectionEnd > active.selectionStart
    ) {
      return String(active.value || "").slice(active.selectionStart, active.selectionEnd);
    }

    if (typeof shadowRoot.getSelection === "function") {
      try {
        const sel = shadowRoot.getSelection();
        if (sel && !sel.isCollapsed && sel.rangeCount > 0) {
          const anchorRoot = sel.anchorNode?.getRootNode?.();
          const focusRoot = sel.focusNode?.getRootNode?.();
          if (anchorRoot === shadowRoot && focusRoot === shadowRoot) {
            const text = sel.toString() || sel.getRangeAt?.(0)?.toString?.() || "";
            if (text) return text;
          }
        }
      } catch {}
    }

    const docSel = win?.getSelection?.();
    if (docSel && typeof docSel.getComposedRanges === "function") {
      let ranges = null;
      try {
        ranges = docSel.getComposedRanges({ shadowRoots: [shadowRoot] });
      } catch {
        try {
          ranges = docSel.getComposedRanges(shadowRoot);
        } catch {}
      }
      if (Array.isArray(ranges) && ranges.length > 0 && typeof doc?.createRange === "function") {
        const parts = [];
        for (const sr of ranges) {
          if (!sr || sr.collapsed) continue;
          const startRoot = sr.startContainer?.getRootNode?.();
          const endRoot = sr.endContainer?.getRootNode?.();
          if (startRoot === shadowRoot && endRoot === shadowRoot) {
            try {
              const range = doc.createRange();
              range.setStart(sr.startContainer, sr.startOffset);
              range.setEnd(sr.endContainer, sr.endOffset);
              const text = range.toString();
              if (text) parts.push(text);
            } catch {}
          }
        }
        if (parts.length) return parts.join("\n");
      }
    }

    return "";
  }

  function isCopyShortcut(event) {
    if (!event || event.isComposing) return false;
    const hasPrimaryModifier = Boolean(event.metaKey) !== Boolean(event.ctrlKey);
    if (!hasPrimaryModifier || event.altKey || event.shiftKey) return false;
    return event.code === "KeyC" || String(event.key || "").toLowerCase() === "c";
  }

  function createShadowCopyController({
    win = typeof window !== "undefined" ? window : null,
    doc = typeof document !== "undefined" ? document : null,
    clipboard = typeof navigator !== "undefined" ? navigator.clipboard : null,
    setTimer = typeof setTimeout === "function" ? setTimeout : null
  } = {}) {
    const hosts = new Set();
    const rootsByHost = new WeakMap();
    const handledCopyEvents = new WeakSet();
    let lastActiveHost = null;
    let copySeq = 0;

    function findSelectedText(eventTarget, preferredRoot = null) {
      if (preferredRoot) {
        const text = getShadowSelectionText(preferredRoot, win, doc);
        if (text) return text;
      }
      if (eventTarget && rootsByHost.has(eventTarget)) {
        const text = getShadowSelectionText(rootsByHost.get(eventTarget), win, doc);
        if (text) return text;
      }
      if (lastActiveHost) {
        if (lastActiveHost.isConnected === false) {
          hosts.delete(lastActiveHost);
          lastActiveHost = null;
        } else if (rootsByHost.has(lastActiveHost)) {
          const text = getShadowSelectionText(rootsByHost.get(lastActiveHost), win, doc);
          if (text) return text;
        }
      }
      for (const host of hosts) {
        if (host.isConnected === false) {
          hosts.delete(host);
          continue;
        }
        const text = getShadowSelectionText(rootsByHost.get(host), win, doc);
        if (text) return text;
      }
      return "";
    }

    function writeClipboardFallback(text) {
      try {
        clipboard?.writeText?.(text)?.catch?.(() => {});
      } catch {}
    }

    function handleCopyEvent(event, preferredRoot = null) {
      if (!event || handledCopyEvents.has(event)) return false;
      const text = findSelectedText(event.target, preferredRoot);
      if (!text) return false;
      handledCopyEvents.add(event);
      copySeq++;
      if (event.clipboardData && typeof event.clipboardData.setData === "function") {
        event.clipboardData.setData("text/plain", text);
      } else {
        writeClipboardFallback(text);
      }
      event.preventDefault?.();
      if (typeof event.stopImmediatePropagation === "function") {
        event.stopImmediatePropagation();
      } else {
        event.stopPropagation?.();
      }
      return true;
    }

    function handleKeyDown(event) {
      if (!isCopyShortcut(event)) return false;
      const text = findSelectedText(event.target);
      if (!text) return false;
      const seqBefore = copySeq;
      if (event.defaultPrevented) {
        writeClipboardFallback(text);
        return true;
      }
      event.stopPropagation?.();
      if (typeof setTimer === "function") {
        setTimer(() => {
          if (copySeq !== seqBefore) return;
          writeClipboardFallback(text);
        }, 60);
      }
      return true;
    }

    const onWindowCopy = event => handleCopyEvent(event);
    const onWindowKeyDown = event => handleKeyDown(event);

    win?.addEventListener?.("copy", onWindowCopy, true);
    win?.addEventListener?.("keydown", onWindowKeyDown, true);

    function register(host, shadowRoot) {
      if (!host || !shadowRoot) return;
      hosts.add(host);
      rootsByHost.set(host, shadowRoot);
      const markActive = () => {
        lastActiveHost = host;
      };
      shadowRoot.addEventListener?.("pointerdown", markActive, true);
      shadowRoot.addEventListener?.("mousedown", markActive, true);
      shadowRoot.addEventListener?.("focusin", markActive, true);
      shadowRoot.addEventListener?.("copy", event => handleCopyEvent(event, shadowRoot));
    }

    function dispose() {
      win?.removeEventListener?.("copy", onWindowCopy, true);
      win?.removeEventListener?.("keydown", onWindowKeyDown, true);
      hosts.clear();
      lastActiveHost = null;
    }

    return { register, handleCopyEvent, handleKeyDown, findSelectedText, dispose };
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
    captureVoiceAudio,
    getShadowSelectionText,
    isCopyShortcut,
    createShadowCopyController
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = WAT.wa;
  }
})(typeof globalThis !== "undefined" ? globalThis : self);
