// Unified Native Bridge: Strict EN/TR pronunciation (Pocket TTS female-3 for TR on Windows, genuine EN-US/EN-GB for English)
(function () {
  const pendingHttp = new Map();
  const pendingAudio = new Map();
  const audioCache = new Map();
  let reqCounter = 1;
  let currentAudio = null;
  let speakSeq = 0;
  const speakingListeners = new Set();

  function notifySpeaking(active) {
    speakingListeners.forEach((fn) => {
      try {
        fn(Boolean(active));
      } catch (_) {}
    });
  }

  function onSpeakingChange(fn) {
    if (typeof fn === "function") speakingListeners.add(fn);
  }

  // Callbacks invoked from Android Java MainActivity on UI thread
  window.__onNativeHttp = function (reqId, ok, payload) {
    const entry = pendingHttp.get(reqId);
    if (!entry) return;
    pendingHttp.delete(reqId);
    if (ok) entry.resolve(payload);
    else entry.reject(new Error(payload || "Ağ isteği başarısız"));
  };

  window.__onNativeAudio = function (reqId, ok, dataUrlOrErr) {
    const entry = pendingAudio.get(reqId);
    if (!entry) return;
    pendingAudio.delete(reqId);
    if (ok) entry.resolve(dataUrlOrErr);
    else entry.reject(new Error(dataUrlOrErr || "Ses indirilemedi"));
  };

  function isAndroid() {
    return typeof window.AndroidBridge !== "undefined" && window.AndroidBridge !== null;
  }

  function isWindowsApp() {
    return typeof window.pywebview !== "undefined" && window.pywebview !== null && window.pywebview.api;
  }

  function waitForPywebview(timeoutMs = 1500) {
    if (isWindowsApp()) return Promise.resolve(true);
    return new Promise((resolve) => {
      let done = false;
      const onReady = () => {
        if (!done) {
          done = true;
          resolve(true);
        }
      };
      window.addEventListener("pywebviewready", onReady, { once: true });
      setTimeout(() => {
        if (!done) {
          done = true;
          resolve(isWindowsApp());
        }
      }, timeoutMs);
    });
  }

  async function httpGet(url) {
    if (isAndroid()) {
      return new Promise((resolve, reject) => {
        const id = "r" + reqCounter++;
        const timer = setTimeout(() => {
          if (pendingHttp.has(id)) {
            pendingHttp.delete(id);
            reject(new Error("İstek zaman aşımına uğradı"));
          }
        }, 12000);
        pendingHttp.set(id, {
          resolve: (val) => {
            clearTimeout(timer);
            resolve(val);
          },
          reject: (err) => {
            clearTimeout(timer);
            reject(err);
          },
        });
        try {
          window.AndroidBridge.httpGetAsync(id, url);
        } catch (e) {
          clearTimeout(timer);
          pendingHttp.delete(id);
          reject(e);
        }
      });
    }

    if (isWindowsApp() && typeof window.pywebview.api.http_get === "function") {
      const res = await window.pywebview.api.http_get(url);
      if (res && res.ok) return res.body;
      throw new Error((res && res.error) || "Ağ isteği başarısız");
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const resp = await fetch(url, { signal: controller.signal });
      if (!resp.ok) throw new Error("HTTP " + resp.status);
      return await resp.text();
    } finally {
      clearTimeout(timer);
    }
  }

  function fetchAndroidAudioBase64(url) {
    return new Promise((resolve, reject) => {
      const id = "a" + reqCounter++;
      const timer = setTimeout(() => {
        if (pendingAudio.has(id)) {
          pendingAudio.delete(id);
          reject(new Error("Ses indirme zaman aşımı"));
        }
      }, 10000);
      pendingAudio.set(id, {
        resolve: (val) => {
          clearTimeout(timer);
          resolve(val);
        },
        reject: (err) => {
          clearTimeout(timer);
          reject(err);
        },
      });
      try {
        window.AndroidBridge.fetchAudioBase64Async(id, url);
      } catch (e) {
        clearTimeout(timer);
        pendingAudio.delete(id);
        reject(e);
      }
    });
  }

  function stopSpeaking() {
    speakSeq++;
    if (currentAudio) {
      try {
        currentAudio.pause();
        currentAudio.currentTime = 0;
      } catch (_) {}
      currentAudio = null;
    }
    if (isAndroid() && typeof window.AndroidBridge.stopSpeaking === "function") {
      try {
        window.AndroidBridge.stopSpeaking();
      } catch (_) {}
    }
    if (typeof window.speechSynthesis !== "undefined") {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
    }
    notifySpeaking(false);
  }

  function playAudioUrl(url, rate = 1.0, seq = null) {
    return new Promise((resolve, reject) => {
      if (seq !== null && seq !== speakSeq) {
        resolve(false);
        return;
      }
      if (currentAudio) {
        try {
          currentAudio.pause();
          currentAudio.currentTime = 0;
        } catch (_) {}
        currentAudio = null;
      }
      try {
        const audio = new Audio(url);
        audio.playbackRate = Math.max(0.5, Math.min(1.5, Number(rate) || 1.0));
        currentAudio = audio;
        notifySpeaking(true);
        audio.onended = () => {
          if (currentAudio === audio) {
            currentAudio = null;
            notifySpeaking(false);
          }
          resolve(true);
        };
        audio.onerror = () => {
          if (currentAudio === audio) {
            currentAudio = null;
            notifySpeaking(false);
          }
          reject(new Error("Ses dosyası çalınamadı"));
        };
        const p = audio.play();
        if (p && typeof p.catch === "function") {
          p.catch((err) => {
            if (currentAudio === audio) {
              currentAudio = null;
              notifySpeaking(false);
            }
            reject(err);
          });
        }
      } catch (e) {
        notifySpeaking(false);
        reject(e);
      }
    });
  }

  // Strictly match requested language family (NEVER return a Turkish voice for English or vice versa!)
  function pickStrictWebVoice(lang) {
    if (typeof window.speechSynthesis === "undefined") return null;
    const voices = window.speechSynthesis.getVoices() || [];
    if (!voices.length) return null;
    const lower = (lang || "en-US").toLowerCase().replace("_", "-");
    const prefix = lower.split("-")[0];

    const exact = voices.filter((v) => v.lang && v.lang.toLowerCase().replace("_", "-") === lower);
    const naturalExact = exact.find((v) => /natural|online|neural|google/i.test(v.name));
    if (naturalExact) return naturalExact;
    if (exact.length) return exact[0];

    const broad = voices.filter((v) => v.lang && v.lang.toLowerCase().replace("_", "-").startsWith(prefix));
    const naturalBroad = broad.find((v) => /natural|online|neural|google/i.test(v.name));
    if (naturalBroad) return naturalBroad;
    if (broad.length) return broad[0];

    // STRICT: return null if the OS does not have a voice for this language!
    return null;
  }

  function cacheAudio(key, dataUrl) {
    if (audioCache.size > 64) {
      const first = audioCache.keys().next().value;
      audioCache.delete(first);
    }
    audioCache.set(key, dataUrl);
  }

  async function speakWithStrictWebSpeech(text, lang, rate, seq) {
    if (seq !== speakSeq) return false;
    const voice = pickStrictWebVoice(lang);
    if (!voice) return false;
    try {
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = voice.lang || lang;
      utter.voice = voice;
      utter.rate = Math.max(0.5, Math.min(1.5, Number(rate) || 1.0));
      notifySpeaking(true);
      utter.onend = () => notifySpeaking(false);
      utter.onerror = () => notifySpeaking(false);
      window.speechSynthesis.speak(utter);
      return true;
    } catch (_) {
      notifySpeaking(false);
      return false;
    }
  }

  function buildOnlineTtsUrl(text, lang) {
    let tl = "en-US";
    const low = (lang || "en-US").toLowerCase();
    if (low.startsWith("tr")) tl = "tr";
    else if (low.startsWith("en-gb") || low.startsWith("en_gb")) tl = "en-GB";
    else tl = "en-US";
    return `https://translate.googleapis.com/translate_tts?client=gtx&ie=UTF-8&tl=${tl}&q=${encodeURIComponent(text.slice(0, 190))}`;
  }

  async function speak(text, lang = "en-US", rate = 1.0, optionalAudioUrl = null) {
    const clean = (text || "").trim();
    if (!clean) return;
    stopSpeaking();
    const mySeq = speakSeq;

    const isTurkish = (lang || "").toLowerCase().startsWith("tr");
    const normRate = Math.max(0.5, Math.min(1.5, Number(rate) || 1.0));
    const cacheKey = `${lang.toLowerCase()}::${clean.toLowerCase()}`;

    // 1. Verified human dictionary recording (for English single words!)
    if (!isTurkish && optionalAudioUrl) {
      try {
        await playAudioUrl(optionalAudioUrl, normRate, mySeq);
        return;
      } catch (_) {}
    }
    if (mySeq !== speakSeq) return;

    // 2. Check in-memory audio cache (instant replay!)
    if (audioCache.has(cacheKey)) {
      try {
        await playAudioUrl(audioCache.get(cacheKey), normRate, mySeq);
        return;
      } catch (_) {}
    }
    if (mySeq !== speakSeq) return;

    // 3. WINDOWS DESKTOP APP
    if (isWindowsApp()) {
      notifySpeaking(true);
      // 3a. Turkish -> Pocket TTS kadın-3 (female_3) first!
      if (isTurkish && typeof window.pywebview.api.speak_pocket_tr === "function") {
        try {
          const pRes = await window.pywebview.api.speak_pocket_tr(clean);
          if (mySeq !== speakSeq) return;
          if (pRes && pRes.ok && pRes.dataUrl) {
            cacheAudio(cacheKey, pRes.dataUrl);
            await playAudioUrl(pRes.dataUrl, normRate, mySeq);
            return;
          }
        } catch (_) {}
      }
      if (mySeq !== speakSeq) return;

      // 3b. English (en-US / en-GB) or Turkish fallback -> Native language MP3 via Python backend
      if (typeof window.pywebview.api.fetch_tts_audio === "function") {
        try {
          const res = await window.pywebview.api.fetch_tts_audio(clean, lang);
          if (mySeq !== speakSeq) return;
          if (res && res.ok && res.dataUrl) {
            cacheAudio(cacheKey, res.dataUrl);
            await playAudioUrl(res.dataUrl, normRate, mySeq);
            return;
          }
        } catch (_) {}
      }
      if (mySeq !== speakSeq) return;

      // 3c. Offline fallback: ONLY if Windows actually has a matching voice for that exact language!
      const ok = await speakWithStrictWebSpeech(clean, lang, normRate, mySeq);
      if (!ok) notifySpeaking(false);
      return;
    }

    // 4. ANDROID APP
    if (isAndroid()) {
      if (typeof window.AndroidBridge.speakStrict === "function") {
        try {
          const ok = window.AndroidBridge.speakStrict(clean, lang, normRate);
          if (ok) {
            notifySpeaking(true);
            return;
          }
        } catch (_) {}
      }
      if (mySeq !== speakSeq) return;

      if (typeof window.AndroidBridge.fetchAudioBase64Async === "function") {
        try {
          notifySpeaking(true);
          const ttsUrl = buildOnlineTtsUrl(clean, lang);
          const dataUrl = await fetchAndroidAudioBase64(ttsUrl);
          if (mySeq !== speakSeq) return;
          if (dataUrl) {
            cacheAudio(cacheKey, dataUrl);
            await playAudioUrl(dataUrl, normRate, mySeq);
            return;
          }
        } catch (_) {
          notifySpeaking(false);
        }
      }
      notifySpeaking(false);
      return;
    }

    // 5. Standard browser fallback (strict language check)
    await speakWithStrictWebSpeech(clean, lang, normRate, mySeq);
  }

  async function getTtsStatus() {
    if (isWindowsApp() && typeof window.pywebview.api.get_tts_status === "function") {
      try {
        return await window.pywebview.api.get_tts_status();
      } catch (_) {}
    }
    return { pocketReady: false, pocketVoice: null };
  }

  async function saveStore(key, value) {
    const str = typeof value === "string" ? value : JSON.stringify(value);
    try {
      localStorage.setItem("bs_" + key, str);
    } catch (_) {}
    if (isAndroid() && typeof window.AndroidBridge.saveData === "function") {
      try {
        window.AndroidBridge.saveData(key, str);
      } catch (_) {}
    } else if (isWindowsApp() && typeof window.pywebview.api.save_data === "function") {
      try {
        await window.pywebview.api.save_data(key, str);
      } catch (_) {}
    }
  }

  async function loadStore(key, fallback) {
    try {
      if (isAndroid() && typeof window.AndroidBridge.loadData === "function") {
        const raw = window.AndroidBridge.loadData(key);
        if (raw) return JSON.parse(raw);
      } else if (isWindowsApp() && typeof window.pywebview.api.load_data === "function") {
        const raw = await window.pywebview.api.load_data(key);
        if (raw) return JSON.parse(raw);
      }
    } catch (_) {}
    try {
      const local = localStorage.getItem("bs_" + key);
      if (local) return JSON.parse(local);
    } catch (_) {}
    return fallback;
  }

  async function copyText(text) {
    if (!text) return false;
    if (isAndroid() && typeof window.AndroidBridge.copyToClipboard === "function") {
      try {
        window.AndroidBridge.copyToClipboard(text);
        return true;
      } catch (_) {}
    }
    if (isWindowsApp() && typeof window.pywebview.api.copy_text === "function") {
      try {
        await window.pywebview.api.copy_text(text);
        return true;
      } catch (_) {}
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (_) {}
    }
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      return true;
    } catch (_) {
      return false;
    }
  }

  function getPlatform() {
    if (isAndroid()) return "android";
    if (isWindowsApp()) return "windows";
    return "web";
  }

  if (typeof window.speechSynthesis !== "undefined") {
    try {
      window.speechSynthesis.getVoices();
      window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
    } catch (_) {}
  }

  window.NativeBridge = {
    httpGet,
    speak,
    stopSpeaking,
    onSpeakingChange,
    getTtsStatus,
    saveStore,
    loadStore,
    copyText,
    getPlatform,
    waitForPywebview,
  };
})();
