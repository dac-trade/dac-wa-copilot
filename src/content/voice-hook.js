(function () {
  if (window.__WAT_VOICE_HOOK_INSTALLED__) return;
  window.__WAT_VOICE_HOOK_INSTALLED__ = true;

  const MAX_BYTES = 12 * 1024 * 1024;
  const MAX_ITEMS = 6;
  const blobByUrl = new Map();
  let latestAudio = null; // { blob, mimeType, url, ts, audioEl? }

  function isAudioBlob(obj) {
    if (!(obj instanceof Blob) || !obj.size || obj.size > MAX_BYTES) return false;
    const type = String(obj.type || "").toLowerCase();
    return type.startsWith("audio/") || type === "application/ogg" || type === "video/ogg";
  }

  function rememberBlob(url, blob, mimeType) {
    const entry = {
      blob,
      mimeType: mimeType || blob.type || "audio/ogg",
      url: url || "",
      ts: Date.now()
    };
    if (url) {
      blobByUrl.set(url, entry);
      if (blobByUrl.size > MAX_ITEMS) {
        const oldestKey = blobByUrl.keys().next().value;
        blobByUrl.delete(oldestKey);
      }
    }
    latestAudio = entry;
  }

  // 1. Intercept URL.createObjectURL to capture decrypted WhatsApp voice Blobs directly
  const origCreateObjectURL = URL.createObjectURL.bind(URL);
  URL.createObjectURL = function (obj) {
    const url = origCreateObjectURL(obj);
    try {
      if (isAudioBlob(obj)) {
        rememberBlob(url, obj, obj.type);
      }
    } catch {}
    return url;
  };

  // 2. Intercept HTMLMediaElement.prototype.play to catch off-DOM `new Audio()` playback
  const origPlay = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function (...args) {
    try {
      if (this instanceof HTMLAudioElement) {
        const src = this.currentSrc || this.src || "";
        if (src) {
          const cached = blobByUrl.get(src);
          if (cached) {
            latestAudio = { ...cached, ts: Date.now(), audioEl: this };
          } else {
            latestAudio = { blob: null, mimeType: "audio/ogg", url: src, ts: Date.now(), audioEl: this };
          }
        }
      }
    } catch {}
    return origPlay.apply(this, args);
  };

  // 3. Intercept AudioContext.decodeAudioData as fallback for Web Audio API playback
  const AudioCtx = window.BaseAudioContext || window.AudioContext || window.webkitAudioContext;
  if (AudioCtx && AudioCtx.prototype && typeof AudioCtx.prototype.decodeAudioData === "function") {
    const origDecode = AudioCtx.prototype.decodeAudioData;
    AudioCtx.prototype.decodeAudioData = function (audioData, ...rest) {
      try {
        if (audioData && audioData.byteLength > 0 && audioData.byteLength <= MAX_BYTES) {
          const copy = audioData.slice(0);
          rememberBlob("", new Blob([copy], { type: "audio/ogg" }), "audio/ogg");
        }
      } catch {}
      return origDecode.call(this, audioData, ...rest);
    };
  }

  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || "");
        const idx = result.indexOf(",");
        resolve(idx >= 0 ? result.slice(idx + 1) : result);
      };
      reader.onerror = () => reject(new Error("Failed to read captured audio blob."));
      reader.readAsDataURL(blob);
    });
  }

  window.addEventListener("message", async event => {
    if (event.source !== window || !event.data || event.data.type !== "WAT_GET_CAPTURED_AUDIO") return;
    const { requestId, minTs = 0, pause = false } = event.data;
    const respond = payload => window.postMessage({ type: "WAT_CAPTURED_AUDIO_RESULT", requestId, ...payload }, "*");

    try {
      const entry = latestAudio;
      if (!entry || entry.ts < minTs) {
        respond({ ok: false });
        return;
      }
      if (pause && entry.audioEl && !entry.audioEl.paused) {
        try {
          entry.audioEl.pause();
        } catch {}
      }
      let blob = entry.blob;
      if (!blob && entry.url) {
        const res = await fetch(entry.url);
        if (res.ok) blob = await res.blob();
      }
      if (!blob || !blob.size) {
        respond({ ok: false });
        return;
      }
      if (blob.size > MAX_BYTES) {
        respond({ ok: false, error: "Voice message is larger than 12 MB." });
        return;
      }
      const audioBase64 = await blobToBase64(blob);
      respond({
        ok: true,
        audioBase64,
        mimeType: blob.type || entry.mimeType || "audio/ogg",
        ts: entry.ts
      });
    } catch (error) {
      respond({ ok: false, error: error?.message || "Failed to capture audio." });
    }
  });
})();
