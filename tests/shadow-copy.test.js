const test = require("node:test");
const assert = require("node:assert/strict");

const wa = require("../src/adapters/whatsapp-web.js");

function makeNode(root, text = "") {
  return {
    nodeValue: text,
    getRootNode() {
      return root;
    }
  };
}

function makeFakeWindow() {
  const listeners = new Map();
  return {
    listeners,
    addEventListener(type, fn, capture) {
      const key = `${type}:${Boolean(capture)}`;
      if (!listeners.has(key)) listeners.set(key, []);
      listeners.get(key).push(fn);
    },
    removeEventListener(type, fn, capture) {
      const key = `${type}:${Boolean(capture)}`;
      const list = listeners.get(key);
      if (!list) return;
      const idx = list.indexOf(fn);
      if (idx >= 0) list.splice(idx, 1);
    },
    dispatch(type, event, capture = true) {
      const key = `${type}:${Boolean(capture)}`;
      for (const fn of [...(listeners.get(key) || [])]) {
        fn(event);
      }
    }
  };
}

test("getShadowSelectionText extracts selection via shadowRoot.getSelection() when scoped to shadowRoot", () => {
  const shadowRoot = {
    getSelection() {
      return {
        isCollapsed: false,
        rangeCount: 1,
        anchorNode: makeNode(shadowRoot),
        focusNode: makeNode(shadowRoot),
        toString: () => "于 SD 卡，"
      };
    }
  };
  assert.equal(wa.getShadowSelectionText(shadowRoot, null, null), "于 SD 卡，");

  // Ignore light-DOM selections whose root is document rather than shadowRoot
  const lightDoc = {};
  const shadowWithLightSel = {
    getSelection() {
      return {
        isCollapsed: false,
        rangeCount: 1,
        anchorNode: makeNode(lightDoc),
        focusNode: makeNode(lightDoc),
        toString: () => "original whatsapp text"
      };
    }
  };
  assert.equal(wa.getShadowSelectionText(shadowWithLightSel, null, null), "");
});

test("getShadowSelectionText falls back to Selection.getComposedRanges() for modern browsers", () => {
  const shadowRoot = {};
  const textNode = makeNode(shadowRoot, "关于 SD 卡，具体是什么规格？");
  const fakeWin = {
    getSelection() {
      return {
        getComposedRanges(opts) {
          assert.deepEqual(opts, { shadowRoots: [shadowRoot] });
          return [
            {
              collapsed: false,
              startContainer: textNode,
              startOffset: 1,
              endContainer: textNode,
              endOffset: 8
            }
          ];
        }
      };
    }
  };
  const fakeDoc = {
    createRange() {
      let startNode;
      let startOffset;
      let endOffset;
      return {
        setStart(n, o) {
          startNode = n;
          startOffset = o;
        },
        setEnd(_n, o) {
          endOffset = o;
        },
        toString() {
          return startNode.nodeValue.slice(startOffset, endOffset);
        }
      };
    }
  };
  assert.equal(wa.getShadowSelectionText(shadowRoot, fakeWin, fakeDoc), "于 SD 卡，");
});

test("getShadowSelectionText reads selected text from textarea/input and ignores password inputs", () => {
  const textareaRoot = {
    activeElement: { tagName: "TEXTAREA", value: "Hello buyer!", selectionStart: 6, selectionEnd: 11 }
  };
  assert.equal(wa.getShadowSelectionText(textareaRoot, null, null), "buyer");

  const passwordRoot = {
    activeElement: { tagName: "INPUT", type: "password", value: "secret", selectionStart: 0, selectionEnd: 6 }
  };
  assert.equal(wa.getShadowSelectionText(passwordRoot, null, null), "");
});

test("isCopyShortcut matches Cmd+C / Ctrl+C and ignores modified or composing shortcuts", () => {
  assert.equal(wa.isCopyShortcut({ metaKey: true, ctrlKey: false, altKey: false, shiftKey: false, code: "KeyC", key: "c" }), true);
  assert.equal(wa.isCopyShortcut({ metaKey: false, ctrlKey: true, altKey: false, shiftKey: false, code: "KeyC", key: "C" }), true);
  assert.equal(wa.isCopyShortcut({ metaKey: true, ctrlKey: false, altKey: false, shiftKey: false, code: "KeyC", key: "Process" }), true);
  assert.equal(wa.isCopyShortcut({ metaKey: true, ctrlKey: false, altKey: false, shiftKey: true, code: "KeyC", key: "C" }), false);
  assert.equal(wa.isCopyShortcut({ metaKey: true, ctrlKey: true, altKey: false, shiftKey: false, code: "KeyC", key: "c" }), false);
  assert.equal(wa.isCopyShortcut({ metaKey: true, ctrlKey: false, altKey: false, shiftKey: false, code: "KeyC", key: "c", isComposing: true }), false);
  assert.equal(wa.isCopyShortcut({ metaKey: true, ctrlKey: false, altKey: false, shiftKey: false, code: "KeyV", key: "v" }), false);
});

test("createShadowCopyController intercepts copy for shadow DOM selection and leaves light DOM copy untouched", () => {
  const win = makeFakeWindow();
  const host = { isConnected: true };
  let selectedText = "于 SD 卡，";
  const shadowRoot = {
    getSelection() {
      if (!selectedText) return { isCollapsed: true, rangeCount: 0 };
      return {
        isCollapsed: false,
        rangeCount: 1,
        anchorNode: makeNode(shadowRoot),
        focusNode: makeNode(shadowRoot),
        toString: () => selectedText
      };
    }
  };

  const controller = wa.createShadowCopyController({ win, doc: null, clipboard: null, setTimer: null });
  controller.register(host, shadowRoot);

  // 1. Copy event targeting shadow host writes exact selected text and stops propagation to WhatsApp Web
  const written = {};
  let prevented = false;
  let stoppedImmediate = false;
  const copyEvent = {
    target: host,
    clipboardData: {
      setData(type, val) {
        written[type] = val;
      }
    },
    preventDefault() {
      prevented = true;
    },
    stopImmediatePropagation() {
      stoppedImmediate = true;
    }
  };
  win.dispatch("copy", copyEvent, true);
  assert.equal(written["text/plain"], "于 SD 卡，");
  assert.equal(prevented, true);
  assert.equal(stoppedImmediate, true);

  // 2. When nothing is selected in shadow DOM, light-DOM WhatsApp copy is untouched
  selectedText = "";
  let lightPrevented = false;
  let lightStopped = false;
  win.dispatch(
    "copy",
    {
      target: { tagName: "SPAN" },
      clipboardData: { setData() { throw new Error("should not write"); } },
      preventDefault() {
        lightPrevented = true;
      },
      stopImmediatePropagation() {
        lightStopped = true;
      }
    },
    true
  );
  assert.equal(lightPrevented, false);
  assert.equal(lightStopped, false);

  controller.dispose();
});

test("createShadowCopyController keydown stops propagation and uses clipboard fallback only if copy event never fires", () => {
  const win = makeFakeWindow();
  const host = { isConnected: true };
  const shadowRoot = {
    getSelection() {
      return {
        isCollapsed: false,
        rangeCount: 1,
        anchorNode: makeNode(shadowRoot),
        focusNode: makeNode(shadowRoot),
        toString: () => "于 SD 卡，"
      };
    }
  };

  const fallbackWrites = [];
  const timers = [];
  const controller = wa.createShadowCopyController({
    win,
    doc: null,
    clipboard: {
      writeText(text) {
        fallbackWrites.push(text);
        return Promise.resolve();
      }
    },
    setTimer(fn) {
      timers.push(fn);
    }
  });
  controller.register(host, shadowRoot);

  // Case A: keydown followed by native copy event -> no duplicate fallback write
  let keyStopped = false;
  let keyPrevented = false;
  win.dispatch(
    "keydown",
    {
      target: host,
      metaKey: true,
      ctrlKey: false,
      altKey: false,
      shiftKey: false,
      code: "KeyC",
      key: "c",
      defaultPrevented: false,
      stopPropagation() {
        keyStopped = true;
      },
      preventDefault() {
        keyPrevented = true;
      }
    },
    true
  );
  assert.equal(keyStopped, true);
  assert.equal(keyPrevented, false);

  win.dispatch(
    "copy",
    {
      target: host,
      clipboardData: { setData() {} },
      preventDefault() {},
      stopImmediatePropagation() {}
    },
    true
  );
  timers.shift()();
  assert.deepEqual(fallbackWrites, []);

  // Case B: keydown where copy event is swallowed and never fires -> fallback writes selected text
  win.dispatch(
    "keydown",
    {
      target: host,
      metaKey: false,
      ctrlKey: true,
      altKey: false,
      shiftKey: false,
      code: "KeyC",
      key: "c",
      defaultPrevented: false,
      stopPropagation() {}
    },
    true
  );
  timers.shift()();
  assert.deepEqual(fallbackWrites, ["于 SD 卡，"]);

  controller.dispose();
});
