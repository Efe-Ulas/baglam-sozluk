// Bağlam Sözlük — Main SPA Controller (Dictionary, Translator, Explore Library, Vocabulary Flashcards)
(function () {
  const FONT_STEPS = ["sm", "md", "lg", "xl"];
  const QUICK_SAMPLES = [
    "go platinum",
    "break",
    "take care of",
    "piece of cake",
    "look forward to",
    "göz",
    "zaman",
    "make up",
    "kick the bucket",
    "sabır",
  ];

  const state = {
    activeTab: "dict",
    dirMode: "auto",
    theme: "light",
    fontSize: "md",
    favorites: [],
    history: [],
    lastResult: null,
    activeResultFilter: "all",
    exploreKind: "all",
    exploreTopic: "Hepsi",
    exploreQuery: "",
    notebookSubtab: "favs",
    flashcards: { active: false, list: [], idx: 0, flipped: false, known: 0 },
  };

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function esc(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = $("#toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add("hidden"), 2300);
  }

  // ================= PERSISTENCE =================
  async function loadUserPrefs() {
    await window.NativeBridge.waitForPywebview(1200);
    const prefs = await window.NativeBridge.loadStore("prefs", { theme: "light", fontSize: "md" });
    state.theme = prefs.theme || "light";
    state.fontSize = FONT_STEPS.includes(prefs.fontSize) ? prefs.fontSize : "md";
    state.favorites = (await window.NativeBridge.loadStore("favorites", [])) || [];
    state.history = (await window.NativeBridge.loadStore("history", [])) || [];
    applyThemeAndFont();
    updateFavCounters();
    renderRecentHistory();
  }

  function savePrefs() {
    window.NativeBridge.saveStore("prefs", { theme: state.theme, fontSize: state.fontSize });
  }

  function saveFavorites() {
    window.NativeBridge.saveStore("favorites", state.favorites);
    updateFavCounters();
  }

  function saveHistory() {
    window.NativeBridge.saveStore("history", state.history);
    renderRecentHistory();
  }

  function applyThemeAndFont() {
    document.body.setAttribute("data-theme", state.theme);
    document.body.setAttribute("data-font", state.fontSize);
    const sideBtn = $("#themeToggleSide");
    const mobBtn = $("#themeToggleMob");
    if (sideBtn) sideBtn.textContent = state.theme === "dark" ? "☀️ Açık" : "🌙 Koyu";
    if (mobBtn) mobBtn.textContent = state.theme === "dark" ? "☀️" : "🌙";
  }

  function updateFavCounters() {
    const n = state.favorites.length;
    const s = $("#sideFavCount");
    const f = $("#favTabCount");
    if (s) s.textContent = n;
    if (f) f.textContent = n;
  }

  function isFavorite(enText) {
    const key = (enText || "").trim().toLowerCase();
    return state.favorites.some((item) => (item.en || "").toLowerCase() === key);
  }

  function toggleFavorite(entry) {
    const key = (entry.en || "").trim().toLowerCase();
    if (!key) return false;
    const idx = state.favorites.findIndex((i) => (i.en || "").toLowerCase() === key);
    if (idx >= 0) {
      state.favorites.splice(idx, 1);
      saveFavorites();
      showToast("Kelime defterinden çıkarıldı");
      return false;
    } else {
      state.favorites.unshift({
        en: entry.en.trim(),
        tr: (entry.tr || "").trim(),
        kind: entry.kind || "word",
        exEn: entry.exEn || "",
        exTr: entry.exTr || "",
        savedAt: Date.now(),
      });
      saveFavorites();
      showToast("Kelime Defterim'e kaydedildi ⭐");
      return true;
    }
  }

  function addHistory(term, translation) {
    const clean = (term || "").trim();
    if (!clean) return;
    state.history = state.history.filter((h) => h.term.toLowerCase() !== clean.toLowerCase());
    state.history.unshift({ term: clean, translation: translation || "", ts: Date.now() });
    if (state.history.length > 40) state.history = state.history.slice(0, 40);
    saveHistory();
  }

  // ================= NAVIGATION & BACK HANDLER =================
  function switchTab(tab) {
    state.activeTab = tab;
    $$(".tab-panel").forEach((p) => p.classList.toggle("active", p.id === "tab-" + tab));
    $$(".nav-btn, .bottom-nav-btn").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (tab === "explore") renderExploreList();
    if (tab === "notebook") renderNotebook();
  }

  // Called by Android physical/gesture Back button! Returns "handled" or "exit"
  window.__handleBackPress = function () {
    const modal = $("#quickModal");
    if (modal && !modal.classList.contains("hidden")) {
      closeQuickModal();
      return "handled";
    }
    if (state.flashcards.active) {
      state.flashcards.active = false;
      renderNotebook();
      return "handled";
    }
    if (state.activeTab !== "dict") {
      switchTab("dict");
      return "handled";
    }
    if (!$("#dictResults").classList.contains("hidden")) {
      clearDictionarySearch();
      return "handled";
    }
    return "exit";
  };

  // ================= HOME & DAILY DISCOVERY =================
  function renderHomeDiscovery() {
    const chipsEl = $("#quickChips");
    chipsEl.innerHTML = QUICK_SAMPLES.map(
      (q) => `<button class="chip" data-lookup="${esc(q)}">${esc(q)}</button>`
    ).join("");

    // Deterministic "Word/Idiom of the Day" based on calendar date
    const daySeed = Math.floor(Date.now() / 86400000);
    const idioms = window.DATA_IDIOMS || [];
    const proverbs = window.DATA_PROVERBS || [];
    const dailyIdiom = idioms[daySeed % idioms.length];
    const dailyProverb = proverbs[daySeed % proverbs.length];

    const dailyEl = $("#dailyCards");
    const cards = [];
    if (dailyIdiom) {
      cards.push(renderPhraseCard({ ...dailyIdiom, kind: "idiom" }, "Günün Deyimi"));
    }
    if (dailyProverb) {
      cards.push(renderPhraseCard({ ...dailyProverb, kind: "proverb" }, "Günün Atasözü"));
    }
    dailyEl.innerHTML = cards.join("");
  }

  function renderRecentHistory() {
    const wrap = $("#recentHistoryWrap");
    const chips = $("#recentHistoryChips");
    if (!wrap || !chips) return;
    if (!state.history.length) {
      wrap.classList.add("hidden");
      return;
    }
    wrap.classList.remove("hidden");
    chips.innerHTML = state.history
      .slice(0, 10)
      .map((h) => `<button class="chip" data-lookup="${esc(h.term)}">${esc(h.term)}</button>`)
      .join("");
  }

  // ================= PHRASE CARD COMPONENT =================
  function renderPhraseCard(item, customTag) {
    const kind = item.kind || "idiom";
    const kindLabel =
      customTag ||
      (kind === "proverb"
        ? "Atasözü"
        : kind === "phrasal"
        ? "Deyimsel Fiil"
        : kind === "expression"
        ? "Günlük Kalıp"
        : "Deyim");
    const badgeClass =
      kind === "proverb"
        ? "badge-proverb"
        : kind === "phrasal"
        ? "badge-phrasal"
        : kind === "expression"
        ? "badge-expression"
        : "badge-idiom";
    const altStr = Array.isArray(item.alt) ? item.alt.join(" • ") : item.alt || "";
    const saved = isFavorite(item.en);

    return `
      <article class="phrase-card kind-${kind}">
        <div class="phrase-header">
          <div>
            <div class="phrase-badges">
              <span class="badge ${badgeClass}">${esc(kindLabel)}</span>
              ${item.cat && item.cat !== kindLabel ? `<span class="badge badge-cat">${esc(item.cat)}</span>` : ""}
            </div>
            <div class="phrase-en" data-lookup="${esc(item.en)}">${esc(item.en)}</div>
          </div>
          <div class="phrase-actions">
            <button class="mini-speak-btn" title="Dinle (US)" data-speak="${esc(item.en)}" data-lang="en-US" data-rate="1">🔊</button>
            <button class="mini-speak-btn" title="Yavaş Dinle" data-speak="${esc(item.en)}" data-lang="en-US" data-rate="0.68">🐢</button>
            <button class="mini-speak-btn ${saved ? "saved" : ""}" title="Kaydet" data-save-en="${esc(item.en)}" data-save-tr="${esc(item.tr)}" data-save-kind="${kind}" data-save-exen="${esc(item.exEn || "")}" data-save-extr="${esc(item.exTr || "")}">${saved ? "★" : "☆"}</button>
          </div>
        </div>
        <div class="phrase-tr">${esc(item.tr)}</div>
        ${altStr ? `<div class="phrase-alt"><strong>Alternatifler:</strong> ${esc(altStr)}</div>` : ""}
        ${item.lit ? `<div class="phrase-lit">💬 ${esc(item.lit)}</div>` : ""}
        ${
          item.exEn
            ? `<div class="phrase-example">
                 <div class="phrase-example-en">${esc(item.exEn)}
                   <button class="text-btn" style="padding:0 4px;" data-speak="${esc(item.exEn)}" data-lang="en-US" data-rate="1" title="Örneği dinle">🔊</button>
                 </div>
                 <div class="phrase-example-tr">${esc(item.exTr || "")}</div>
               </div>`
            : ""
        }
      </article>
    `;
  }

  // ================= DICTIONARY SEARCH =================
  async function performLookup(rawText) {
    const query = (rawText || "").trim();
    if (!query) return;

    switchTab("dict");
    const input = $("#dictSearchInput");
    input.value = query;
    $("#dictClearBtn").classList.remove("hidden");
    $("#suggestionsBox").classList.add("hidden");

    $("#dictHome").classList.add("hidden");
    $("#dictResults").classList.add("hidden");
    $("#dictLoading").classList.remove("hidden");

    try {
      const res = await window.DictEngine.lookupWord(query, state.dirMode);
      state.lastResult = res;
      state.activeResultFilter = "all";
      $("#offlineBadge").classList.toggle("hidden", !res.offline);
      addHistory(query, res.primaryTranslation);
      renderDictionaryResult(res);
    } catch (e) {
      $("#dictResults").innerHTML = `<div class="card"><strong>Arama tamamlanamadı:</strong> ${esc(e.message)}</div>`;
      $("#dictResults").classList.remove("hidden");
    } finally {
      $("#dictLoading").classList.add("hidden");
    }
  }

  function clearDictionarySearch() {
    $("#dictSearchInput").value = "";
    $("#dictClearBtn").classList.add("hidden");
    $("#suggestionsBox").classList.add("hidden");
    $("#dictResults").classList.add("hidden");
    $("#dictHome").classList.remove("hidden");
    $("#dictSearchInput").focus();
  }

  function renderDictionaryResult(res) {
    const container = $("#dictResults");
    const filter = state.activeResultFilter;
    const isTrSource = res.detectedLang === "tr";
    const speakTarget = res.englishHeadword || res.query;
    const saved = isFavorite(speakTarget);

    const hasContexts = res.contexts && res.contexts.length > 0;
    const hasIdioms = res.idioms && res.idioms.length > 0;
    const hasPhrasal = (res.phrasal && res.phrasal.length > 0) || (res.expressions && res.expressions.length > 0);
    const hasProverbs = res.proverbs && res.proverbs.length > 0;
    const hasExamples = res.bilingualExamples && res.bilingualExamples.length > 0;
    const hasSynonyms = (res.synonyms && res.synonyms.length > 0) || (res.extraSynonyms && res.extraSynonyms.length > 0) || (res.antonyms && res.antonyms.length > 0);
    const hasDefs = res.definitions && res.definitions.length > 0;

    let html = "";

    // 1. Hero Card
    html += `
      <div class="card hero-card">
        <div class="hero-top">
          <div>
            <div style="font-size:0.78rem;font-weight:800;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.05em;">
              ${isTrSource ? "Türkçe → İngilizce" : "İngilizce → Türkçe"}
              ${res.offline ? " • Çevrimdışı Sonuç" : ""}
            </div>
            ${
              res.idiomOverride
                ? `<div style="margin-top:6px;"><span class="badge badge-idiom">💡 ${esc(res.idiomOverride.label)}</span></div>`
                : ""
            }
            <h2 class="hero-word">${esc(res.query)}</h2>
            ${res.ipa ? `<span class="hero-ipa">${esc(res.ipa)}</span>` : ""}
            ${res.stemNote ? `<span class="hero-ipa" style="margin-left:6px;">${esc(res.stemNote)}</span>` : ""}
          </div>
          <div style="display:flex;gap:6px;">
            <button class="audio-btn ${saved ? "saved" : ""}"
              data-save-en="${esc(speakTarget)}"
              data-save-tr="${esc(isTrSource ? res.query : res.primaryTranslation)}"
              data-save-kind="word"
              data-save-exen="${esc((res.bilingualExamples[0] && res.bilingualExamples[0].en) || "")}"
              data-save-extr="${esc((res.bilingualExamples[0] && res.bilingualExamples[0].tr) || "")}">
              ${saved ? "★ Kayıtlı" : "☆ Kaydet"}
            </button>
            <button class="audio-btn" data-copy="${esc(res.primaryTranslation || res.query)}">📋 Kopyala</button>
          </div>
        </div>

        <div class="hero-translation">
          ${res.primaryTranslation ? esc(res.primaryTranslation) : '<span style="color:var(--text-muted);font-size:1rem;">Bu kelime çevrimdışı sözlükte bulunamadı; internet bağlantısıyla tekrar deneyebilirsiniz.</span>'}
        </div>

        ${
          res.idiomOverride && res.idiomOverride.note
            ? `<div style="font-size:0.9rem;color:var(--text-muted);margin-bottom:6px;">💬 ${esc(res.idiomOverride.note)}</div>`
            : ""
        }

        ${
          res.literalNote
            ? `<div style="font-size:0.84rem;color:var(--amber);background:var(--amber-bg);padding:6px 10px;border-radius:8px;margin-bottom:8px;">
                 ℹ️ Düz kelime çevirisi "${esc(res.literalNote)}" olsa da bu ifade deyimseldir; yukarıdaki bağlamsal anlamı kullanılır.
               </div>`
            : ""
        }

        <div class="audio-bar">
          <button class="audio-btn primary-audio" data-speak="${esc(speakTarget)}" data-lang="en-US" data-rate="1" data-audiourl="${esc(res.audioUS || "")}">🇺🇸 Amerikan (US)</button>
          <button class="audio-btn" data-speak="${esc(speakTarget)}" data-lang="en-GB" data-rate="1" data-audiourl="${esc(res.audioUK || "")}">🇬🇧 İngiliz (UK)</button>
          <button class="audio-btn" data-speak="${esc(speakTarget)}" data-lang="en-US" data-rate="0.65" data-audiourl="${esc(res.audioUS || "")}">🐢 Yavaş (EN)</button>
          ${
            res.turkishText
              ? `<button class="audio-btn" data-speak="${esc(res.turkishText.split("•")[0].split("/")[0].trim())}" data-lang="tr-TR" data-rate="1">🇹🇷 Türkçe</button>`
              : ""
          }
        </div>

        ${
          (res.idiomOverride && res.idiomOverride.alt && res.idiomOverride.alt.length) || (res.alternatives && res.alternatives.length)
            ? `<div class="alt-strip">
                 <span class="alt-label">Alternatif Karşılıklar:</span>
                 ${[
                   ...((res.idiomOverride && res.idiomOverride.alt) || []),
                   ...(res.alternatives || []).filter(
                     (a) => !res.literalNote || a.toLowerCase() !== res.literalNote.toLowerCase()
                   ),
                 ]
                   .slice(0, 6)
                   .map((a) => `<button class="chip" data-lookup="${esc(a)}">${esc(a)}</button>`)
                   .join("")}
               </div>`
            : ""
        }
      </div>
    `;

    // 1b. Wiktionary Idiom / Set Phrase Explanation Card (if found!)
    if (res.wiktionaryIdiom && res.wiktionaryIdiom.senses && res.wiktionaryIdiom.senses.length && (filter === "all" || filter === "contexts" || filter === "idioms")) {
      html += `<div class="card" style="border-left:4px solid var(--amber);">
        <h3 class="section-title">📚 Wiktionary Deyim & Bağlam Tanımları</h3>
        ${res.wiktionaryIdiom.senses
          .map(
            (s) => `
            <div style="padding:8px 0;border-bottom:1px solid var(--border);">
              <span class="pos-badge">${esc(s.posTr)}</span>
              ${s.trDef ? `<div style="font-weight:750;color:var(--primary-text);margin-top:4px;">${esc(s.trDef)}</div>` : ""}
              <div style="font-size:0.9rem;color:var(--text-muted);margin-top:2px;">${esc(s.enDef)}</div>
              ${
                s.exEn
                  ? `<div style="font-size:0.88rem;font-style:italic;margin-top:4px;">"${esc(s.exEn)}"
                       <button class="text-btn" style="padding:0 4px;" data-speak="${esc(s.exEn)}" data-lang="en-US" data-rate="1">🔊</button>
                     </div>`
                  : ""
              }
            </div>`
          )
          .join("")}
      </div>`;
    }

    // 2. Section Filter Pills
    const filterButtons = [
      { id: "all", label: "Hepsi" },
      hasContexts ? { id: "contexts", label: "Bağlamlı Anlamlar" } : null,
      hasIdioms ? { id: "idioms", label: `Deyimler (${res.idioms.length})` } : null,
      hasPhrasal ? { id: "phrasal", label: `Deyimsel Fiil & Kalıp (${res.phrasal.length + res.expressions.length})` } : null,
      hasProverbs ? { id: "proverbs", label: `Atasözleri (${res.proverbs.length})` } : null,
      hasExamples ? { id: "examples", label: `Örnek Cümleler (${res.bilingualExamples.length})` } : null,
      hasSynonyms ? { id: "synonyms", label: "Eş / Zıt Anlam" } : null,
    ].filter(Boolean);

    if (filterButtons.length > 2) {
      html += `<div class="result-nav-pills">
        ${filterButtons
          .map(
            (b) =>
              `<button class="filter-pill ${filter === b.id ? "active" : ""}" data-resfilter="${b.id}">${esc(b.label)}</button>`
          )
          .join("")}
      </div>`;
    }

    // 3. Tureng-style Contextual Meanings Table
    if (hasContexts && (filter === "all" || filter === "contexts")) {
      html += `<div class="card">
        <h3 class="section-title">📚 Bağlama Göre Alternatif Anlamlar</h3>
        ${res.contexts
          .map(
            (grp) => `
            <div class="pos-group">
              <span class="pos-badge">${esc(grp.posTr)}</span>
              <div class="ctx-table">
                ${grp.items
                  .map((it) => {
                    const listenText = isTrSource ? it.word : (it.nuances[0] || res.query);
                    return `
                      <div class="ctx-row">
                        <span class="ctx-word" data-lookup="${esc(it.word)}">${esc(it.word)}</span>
                        <div class="ctx-nuances">
                          ${it.nuances
                            .map((n) => `<span class="nuance-chip" data-lookup="${esc(n)}">${esc(n)}</span>`)
                            .join("")}
                        </div>
                        <div class="ctx-meta">
                          <div class="freq-bars" title="${esc(it.freq.label)}">
                            <span class="freq-bar ${it.freq.bars >= 1 ? "on" : ""}"></span>
                            <span class="freq-bar ${it.freq.bars >= 2 ? "on" : ""}"></span>
                            <span class="freq-bar ${it.freq.bars >= 3 ? "on" : ""}"></span>
                          </div>
                          ${
                            isTrSource
                              ? `<button class="mini-speak-btn" title="İngilizce telaffuz" data-speak="${esc(listenText)}" data-lang="en-US" data-rate="1">🔊</button>`
                              : ""
                          }
                        </div>
                      </div>
                    `;
                  })
                  .join("")}
              </div>
            </div>
          `
          )
          .join("")}
      </div>`;
    }

    // 4. Idioms
    if (hasIdioms && (filter === "all" || filter === "idioms")) {
      html += `<div class="section-label">💡 İlgili Deyimler (Idioms)</div>`;
      html += res.idioms.map((item) => renderPhraseCard(item)).join("");
    }

    // 5. Phrasal Verbs & Expressions
    if (hasPhrasal && (filter === "all" || filter === "phrasal")) {
      html += `<div class="section-label">🔗 Deyimsel Fiiller & Günlük Kalıplar</div>`;
      html += [...res.phrasal, ...res.expressions].map((item) => renderPhraseCard(item)).join("");
    }

    // 6. Proverbs
    if (hasProverbs && (filter === "all" || filter === "proverbs")) {
      html += `<div class="section-label">🌿 İlgili Atasözleri (Proverbs)</div>`;
      html += res.proverbs.map((item) => renderPhraseCard(item)).join("");
    }

    // 7. Bilingual Example Sentences
    if (hasExamples && (filter === "all" || filter === "examples")) {
      html += `<div class="card">
        <h3 class="section-title">💬 Bağlam İçinde Örnek Cümleler</h3>
        ${res.bilingualExamples
          .map(
            (ex) => `
            <div class="example-row">
              <div>
                <div class="example-en">${esc(ex.en)}</div>
                <div class="example-tr">${esc(ex.tr)}</div>
              </div>
              <div style="display:flex;gap:5px;flex-shrink:0;">
                <button class="mini-speak-btn" title="Dinle" data-speak="${esc(ex.en)}" data-lang="en-US" data-rate="1">🔊</button>
                <button class="mini-speak-btn" title="Yavaş dinle" data-speak="${esc(ex.en)}" data-lang="en-US" data-rate="0.68">🐢</button>
              </div>
            </div>
          `
          )
          .join("")}
      </div>`;
    }

    // 8. Synonyms, Register & Antonyms
    if (hasSynonyms && (filter === "all" || filter === "synonyms")) {
      html += `<div class="card">
        <h3 class="section-title">✨ Eş Anlamlılar, Kullanım Düzeyi & Zıt Anlamlılar</h3>
        ${(res.synonyms || [])
          .map(
            (block) => `
            <div class="pos-group">
              <span class="pos-badge">${esc(block.posTr)}</span>
              ${block.groups
                .map(
                  (g) => `
                  <div class="syn-group">
                    ${g.registers.map((r) => `<span class="reg-badge">${esc(r)}</span>`).join("")}
                    <div class="quick-chips" style="margin:6px 0 0;">
                      ${g.words.map((w) => `<button class="chip" data-lookup="${esc(w)}">${esc(w)}</button>`).join("")}
                    </div>
                  </div>
                `
                )
                .join("")}
            </div>
          `
          )
          .join("")}
        ${
          res.extraSynonyms && res.extraSynonyms.length && !(res.synonyms && res.synonyms.length)
            ? `<div class="quick-chips">${res.extraSynonyms
                .map((w) => `<button class="chip" data-lookup="${esc(w)}">${esc(w)}</button>`)
                .join("")}</div>`
            : ""
        }
        ${
          res.antonyms && res.antonyms.length
            ? `<div style="margin-top:12px;">
                 <div class="alt-label" style="margin-bottom:6px;">Zıt Anlamlılar (Antonyms):</div>
                 <div class="quick-chips" style="margin-bottom:0;">
                   ${res.antonyms.map((a) => `<button class="chip ant-chip" data-lookup="${esc(a)}">${esc(a)}</button>`).join("")}
                 </div>
               </div>`
            : ""
        }
      </div>`;
    }

    // 9. Monolingual English Definitions
    if (hasDefs && filter === "all") {
      html += `<div class="card">
        <h3 class="section-title">📖 İngilizce Tanımlar</h3>
        ${res.definitions
          .map(
            (block) => `
            <div class="pos-group">
              <span class="pos-badge">${esc(block.posTr)}</span>
              <ol style="margin:6px 0 0 18px;padding:0;">
                ${block.defs
                  .map(
                    (d) => `<li style="margin-bottom:8px;">
                      <div>${esc(d.text)}</div>
                      ${d.example ? `<div style="color:var(--text-muted);font-style:italic;font-size:0.9rem;">"${esc(d.example)}"</div>` : ""}
                    </li>`
                  )
                  .join("")}
              </ol>
            </div>
          `
          )
          .join("")}
      </div>`;
    }

    // Nothing found at all (offline + unknown word)
    if (!res.primaryTranslation && !hasIdioms && !hasPhrasal && !hasProverbs) {
      html += `<div class="empty-state">
        <p><strong>Sonuç bulunamadı.</strong></p>
        <p>İnternet bağlantınızı kontrol edip tekrar deneyebilir veya <strong>Deyim & Atasözü</strong> sekmesinden çevrimdışı kütüphaneye göz atabilirsiniz.</p>
      </div>`;
    }

    container.innerHTML = html;
    container.classList.remove("hidden");
  }

  // ================= SENTENCE TRANSLATOR =================
  async function performTranslation() {
    const input = ($("#transInput").value || "").trim();
    if (!input) {
      showToast("Lütfen çevirmek için bir cümle yazın.");
      return;
    }

    const sl = $("#transSourceLang").value;
    const tl = $("#transTargetLang").value;

    $("#transLoading").classList.remove("hidden");
    $("#transOutputWrap").classList.add("hidden");

    try {
      const res = await window.DictEngine.translateSentence(input, sl, tl);
      renderTranslationResult(res);
    } catch (e) {
      $("#transOutputWrap").innerHTML = `<div class="card"><strong>Hata:</strong> ${esc(e.message)}</div>`;
      $("#transOutputWrap").classList.remove("hidden");
    } finally {
      $("#transLoading").classList.add("hidden");
    }
  }

  function tokenizeEnglishWords(text) {
    const matches = (text || "").match(/[A-Za-z][A-Za-z'-]{1,}/g) || [];
    const seen = new Set();
    const out = [];
    for (const w of matches) {
      const low = w.toLowerCase();
      if (!seen.has(low)) {
        seen.add(low);
        out.push(w);
      }
    }
    return out.slice(0, 28);
  }

  function renderTranslationResult(res) {
    const wrap = $("#transOutputWrap");
    const isOutEnglish = res.targetLang === "en";
    const outLangTag = isOutEnglish ? "en-US" : "tr-TR";
    const englishText = isOutEnglish ? res.translatedText : res.sourceText;
    const tokens = tokenizeEnglishWords(englishText);
    const saved = isFavorite(englishText.slice(0, 80));

    let html = `
      <div class="card hero-card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <span class="pos-badge">${res.detectedLang === "tr" ? "Türkçe → İngilizce" : "İngilizce → Türkçe"}${res.offlineFallback ? " • Çevrimdışı Kelime Çözümleme" : ""}</span>
          <div style="display:flex;gap:6px;">
            <button class="audio-btn ${saved ? "saved" : ""}"
              data-save-en="${esc(englishText)}"
              data-save-tr="${esc(isOutEnglish ? res.sourceText : res.translatedText)}"
              data-save-kind="sentence">
              ${saved ? "★ Kayıtlı" : "☆ Deftere Kaydet"}
            </button>
            <button class="audio-btn" data-copy="${esc(res.translatedText)}">📋 Kopyala</button>
          </div>
        </div>

        ${
          res.offlineFallback
            ? `<div style="font-size:0.86rem;color:var(--amber);background:var(--amber-bg);padding:8px 11px;border-radius:9px;margin:10px 0 6px;">
                 📶 İnternet bağlantısı yok — 33.000+ kelimelik çevrimdışı sözlükle kelime bazlı analiz yapıldı. Tam akıcı cümle çevirisi için internet gereklidir.
               </div>`
            : ""
        }

        <div class="trans-result-text">${esc(res.translatedText)}</div>

        ${
          res.offlineFallback && res.offlineGlossary && res.offlineGlossary.length
            ? `<div class="clickable-words-box" style="margin-top:8px;">
                 <div class="alt-label" style="margin-bottom:8px;">📖 Cümledeki Kelimelerin Çevrimdışı Karşılıkları:</div>
                 <div class="ctx-table">
                   ${res.offlineGlossary
                     .map(
                       (g) => `
                       <div class="ctx-row" style="padding:6px 4px;">
                         <span class="ctx-word" data-quickword="${esc(g.src)}">${esc(g.src)}</span>
                         <div class="ctx-nuances">
                           <strong>${esc(g.tgt)}</strong>
                           ${g.alt && g.alt.length ? `<span>(${esc(g.alt.join(", "))})</span>` : ""}
                         </div>
                         <div class="ctx-meta"></div>
                       </div>`
                     )
                     .join("")}
                 </div>
               </div>`
            : ""
        }

        <div class="audio-bar">
          ${
            isOutEnglish
              ? `<button class="audio-btn primary-audio" data-speak="${esc(res.translatedText)}" data-lang="en-US" data-rate="1">🇺🇸 Dinle (US)</button>
                 <button class="audio-btn" data-speak="${esc(res.translatedText)}" data-lang="en-GB" data-rate="1">🇬🇧 Dinle (UK)</button>
                 <button class="audio-btn" data-speak="${esc(res.translatedText)}" data-lang="en-US" data-rate="0.68">🐢 Yavaş Dinle</button>`
              : `<button class="audio-btn primary-audio" data-speak="${esc(res.translatedText)}" data-lang="tr-TR" data-rate="1">🇹🇷 Türkçeyi Dinle</button>
                 <button class="audio-btn" data-speak="${esc(res.sourceText)}" data-lang="en-US" data-rate="1">🇺🇸 İngilizceyi Dinle</button>
                 <button class="audio-btn" data-speak="${esc(res.sourceText)}" data-lang="en-US" data-rate="0.68">🐢 İngilizce Yavaş</button>`
          }
          <button class="audio-btn stop-audio-btn" data-stop-speak title="Seslendirmeyi durdur">⏹ Durdur</button>
        </div>

        ${
          res.alternatives && res.alternatives.length
            ? `<div class="alt-strip">
                 <span class="alt-label">Alternatif Söyleyişler:</span>
                 ${res.alternatives.map((a) => `<span class="nuance-chip" data-copy="${esc(a)}" title="Kopyalamak için dokun">${esc(a)}</span>`).join("")}
               </div>`
            : ""
        }

        ${
          tokens.length
            ? `<div class="clickable-words-box">
                 <div class="alt-label" style="margin-bottom:6px;">🔍 Anlamını ve telaffuzunu görmek için herhangi bir kelimeye dokunun:</div>
                 <div>
                   ${tokens.map((w) => `<button class="word-token" data-quickword="${esc(w)}">${esc(w)}</button>`).join("")}
                 </div>
               </div>`
            : ""
        }
      </div>
    `;

    if (res.detectedPhrases && res.detectedPhrases.length) {
      html += `<div class="section-label">💡 Bu Cümlede Yakalanan Deyim / Kalıplar</div>`;
      html += res.detectedPhrases.map((p) => renderPhraseCard(p)).join("");
    }

    wrap.innerHTML = html;
    wrap.classList.remove("hidden");
  }

  // ================= QUICK WORD MODAL =================
  async function openQuickWordModal(word) {
    const modal = $("#quickModal");
    const title = $("#quickModalTitle");
    const body = $("#quickModalBody");
    title.textContent = `"${word}" — Hızlı Sözlük`;
    body.innerHTML = `<div class="loading-card" style="border:none;margin:0;"><div class="spinner"></div><span>Yükleniyor...</span></div>`;
    modal.classList.remove("hidden");

    try {
      const res = await window.DictEngine.lookupWord(word, "en-tr");
      const firstContexts = (res.contexts || [])
        .slice(0, 2)
        .map(
          (g) => `
          <div style="margin-top:10px;">
            <span class="pos-badge">${esc(g.posTr)}</span>
            <div style="margin-top:4px;">${g.items
              .slice(0, 5)
              .map((i) => `<span class="nuance-chip" style="display:inline-block;margin:2px;">${esc(i.word)}</span>`)
              .join("")}</div>
          </div>`
        )
        .join("");

      body.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
          <div>
            <div style="font-size:1.35rem;font-weight:850;">${esc(res.query)} ${res.ipa ? `<span class="hero-ipa">${esc(res.ipa)}</span>` : ""}</div>
            <div style="font-size:1.15rem;font-weight:750;color:var(--primary-text);margin-top:4px;">${esc(res.primaryTranslation || "—")}</div>
          </div>
          <div style="display:flex;gap:6px;">
            <button class="audio-btn primary-audio" data-speak="${esc(res.query)}" data-lang="en-US" data-rate="1" data-audiourl="${esc(res.audioUS || "")}">🇺🇸 US</button>
            <button class="audio-btn" data-speak="${esc(res.query)}" data-lang="en-GB" data-rate="1" data-audiourl="${esc(res.audioUK || "")}">🇬🇧 UK</button>
            <button class="audio-btn" data-speak="${esc(res.query)}" data-lang="en-US" data-rate="0.65">🐢 Yavaş</button>
          </div>
        </div>
        ${firstContexts}
        <div style="margin-top:16px;display:flex;justify-content:flex-end;gap:8px;">
          <button class="ghost-btn" data-save-en="${esc(res.query)}" data-save-tr="${esc(res.primaryTranslation || "")}" data-save-kind="word">☆ Deftere Kaydet</button>
          <button class="primary-btn" id="openFullWordBtn" data-fullword="${esc(res.query)}">Tüm Detayları Aç →</button>
        </div>
      `;
    } catch (e) {
      body.innerHTML = `<p>Kelime bilgisi alınamadı.</p>`;
    }
  }

  function closeQuickModal() {
    $("#quickModal").classList.add("hidden");
  }

  // ================= EXPLORE OFFLINE LIBRARY =================
  function initExploreTopics() {
    const { all } = window.DictEngine.getAllLocalEntries();
    const cats = ["Hepsi", ...Array.from(new Set(all.map((x) => x.cat).filter(Boolean)))];
    $("#exploreTopicChips").innerHTML = cats
      .map(
        (c) =>
          `<button class="topic-chip ${state.exploreTopic === c ? "active" : ""}" data-topic="${esc(c)}">${esc(c)}</button>`
      )
      .join("");
  }

  function renderExploreList() {
    const { all } = window.DictEngine.getAllLocalEntries();
    const q = window.DictEngine.normalizeText(state.exploreQuery);

    const filtered = all.filter((item) => {
      if (state.exploreKind !== "all" && item.kind !== state.exploreKind) return false;
      if (state.exploreTopic !== "Hepsi" && item.cat !== state.exploreTopic) return false;
      if (q) {
        const hay = window.DictEngine.normalizeText(
          `${item.en} ${item.tr} ${Array.isArray(item.alt) ? item.alt.join(" ") : item.alt || ""} ${(item.tags || []).join(" ")}`
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    $("#exploreCountLabel").textContent = `${filtered.length} kayıt gösteriliyor (çevrimdışı erişilebilir)`;
    const listEl = $("#exploreList");
    if (!filtered.length) {
      listEl.innerHTML = `<div class="empty-state">Aramanıza uyan deyim veya atasözü bulunamadı.</div>`;
      return;
    }
    listEl.innerHTML = filtered.map((item) => renderPhraseCard(item)).join("");
  }

  // ================= NOTEBOOK & FLASHCARDS =================
  function renderNotebook() {
    updateFavCounters();
    const fcWrap = $("#flashcardSection");
    if (state.flashcards.active && state.flashcards.list.length) {
      const card = state.flashcards.list[state.flashcards.idx];
      fcWrap.classList.remove("hidden");
      fcWrap.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <span class="pos-badge">Kart ${state.flashcards.idx + 1} / ${state.flashcards.list.length} • Bildiklerim: ${state.flashcards.known}</span>
          <button class="text-btn" id="closeFlashcardsBtn">Kapat ✕</button>
        </div>
        <div class="flashcard-box" id="flipFlashcardBox">
          <div class="flashcard-front">${esc(card.en)}</div>
          <div style="display:flex;gap:8px;">
            <button class="mini-speak-btn" data-speak="${esc(card.en)}" data-lang="en-US" data-rate="1" title="Dinle">🔊</button>
            <button class="mini-speak-btn" data-speak="${esc(card.en)}" data-lang="en-US" data-rate="0.68" title="Yavaş dinle">🐢</button>
          </div>
          ${
            state.flashcards.flipped
              ? `<div class="flashcard-back">${esc(card.tr)}</div>
                 ${card.exEn ? `<div style="font-size:0.9rem;color:var(--text-muted);margin-top:6px;">"${esc(card.exEn)}"<br/>${esc(card.exTr || "")}</div>` : ""}`
              : `<div style="font-size:0.86rem;color:var(--text-muted);">Türkçe anlamını görmek için karta dokunun</div>`
          }
        </div>
        <div class="flashcard-controls">
          <button class="ghost-btn" id="fcFlipBtn">${state.flashcards.flipped ? "Ön Yüzü Göster" : "Anlamı Göster 👀"}</button>
          <button class="ghost-btn" id="fcRepeatBtn">Tekrar Et ↻</button>
          <button class="primary-btn" id="fcKnownBtn">Bildim ✓</button>
        </div>
      `;
    } else {
      fcWrap.classList.add("hidden");
    }

    const favEl = $("#notebookFavList");
    const histEl = $("#notebookHistoryList");
    favEl.classList.toggle("hidden", state.notebookSubtab !== "favs");
    histEl.classList.toggle("hidden", state.notebookSubtab !== "history");

    if (!state.favorites.length) {
      favEl.innerHTML = `<div class="empty-state">
        <p><strong>Henüz kayıtlı kelimeniz yok.</strong></p>
        <p>Sözlükte, çeviride veya deyimler sekmesinde <strong>☆</strong> simgesine dokunarak kendi kelime defterinizi oluşturabilirsiniz.</p>
      </div>`;
    } else {
      favEl.innerHTML = state.favorites
        .map(
          (item) => `
          <div class="phrase-card kind-${item.kind === "proverb" ? "proverb" : item.kind === "phrasal" ? "phrasal" : "expression"}">
            <div class="phrase-header">
              <div>
                <div class="phrase-en" data-lookup="${esc(item.en)}">${esc(item.en)}</div>
                <div class="phrase-tr">${esc(item.tr)}</div>
              </div>
              <div class="phrase-actions">
                <button class="mini-speak-btn" data-speak="${esc(item.en)}" data-lang="en-US" data-rate="1" title="Dinle">🔊</button>
                <button class="mini-speak-btn" data-speak="${esc(item.en)}" data-lang="en-US" data-rate="0.68" title="Yavaş dinle">🐢</button>
                <button class="mini-speak-btn saved" data-save-en="${esc(item.en)}" data-save-tr="${esc(item.tr)}" title="Defterden çıkar">✕</button>
              </div>
            </div>
            ${
              item.exEn
                ? `<div class="phrase-example">
                     <div class="phrase-example-en">${esc(item.exEn)}</div>
                     <div class="phrase-example-tr">${esc(item.exTr || "")}</div>
                   </div>`
                : ""
            }
          </div>`
        )
        .join("");
    }

    if (!state.history.length) {
      histEl.innerHTML = `<div class="empty-state">Arama geçmişiniz boş.</div>`;
    } else {
      histEl.innerHTML =
        `<div style="text-align:right;margin-bottom:8px;"><button class="text-btn" id="clearHistoryNotebook">Tüm Geçmişi Temizle</button></div>` +
        state.history
          .map(
            (h) => `
          <div class="card" style="padding:12px 15px;display:flex;justify-content:space-between;align-items:center;cursor:pointer;" data-lookup="${esc(h.term)}">
            <div>
              <strong>${esc(h.term)}</strong>
              ${h.translation ? `<div style="font-size:0.88rem;color:var(--text-muted);">${esc(h.translation)}</div>` : ""}
            </div>
            <span style="color:var(--primary);font-weight:700;">Aç →</span>
          </div>`
          )
          .join("");
    }
  }

  function startFlashcards() {
    let pool = state.favorites.slice();
    if (!pool.length) {
      // Offer curated practice cards even before user saves words!
      const { all } = window.DictEngine.getAllLocalEntries();
      pool = all.slice(0, 15).map((x) => ({ en: x.en, tr: x.tr, exEn: x.exEn, exTr: x.exTr }));
      showToast("Defteriniz boş olduğu için 15 seçkin deyimle alıştırma başlatıldı!");
    }
    // Shuffle
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    state.flashcards = { active: true, list: pool, idx: 0, flipped: false, known: 0 };
    renderNotebook();
  }

  // ================= EVENT WIRING =================
  function bindEvents() {
    // Tab navigation
    $$(".nav-btn, .bottom-nav-btn").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    // Theme toggle
    $$(".theme-toggle-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.theme = state.theme === "dark" ? "light" : "dark";
        applyThemeAndFont();
        savePrefs();
      });
    });

    // Font size controls
    const changeFont = (delta) => {
      const idx = FONT_STEPS.indexOf(state.fontSize);
      const next = Math.max(0, Math.min(FONT_STEPS.length - 1, idx + delta));
      state.fontSize = FONT_STEPS[next];
      applyThemeAndFont();
      savePrefs();
      showToast("Yazı boyutu güncellendi");
    };
    ["#fontDecSide", "#fontDecMob"].forEach((id) => $(id)?.addEventListener("click", () => changeFont(-1)));
    ["#fontIncSide", "#fontIncMob"].forEach((id) => $(id)?.addEventListener("click", () => changeFont(1)));

    // Direction pills
    $$(".dir-pill").forEach((pill) => {
      pill.addEventListener("click", () => {
        $$(".dir-pill").forEach((p) => p.classList.remove("active"));
        pill.classList.add("active");
        state.dirMode = pill.dataset.dir;
        if (state.lastResult && !$("#dictResults").classList.contains("hidden")) {
          performLookup($("#dictSearchInput").value);
        }
      });
    });

    // Dictionary search input & autocomplete
    const searchInput = $("#dictSearchInput");
    searchInput.addEventListener("input", () => {
      const val = searchInput.value;
      $("#dictClearBtn").classList.toggle("hidden", !val.length);
      if (!val.trim()) {
        $("#suggestionsBox").classList.add("hidden");
        return;
      }
      const suggs = window.DictEngine.getSuggestions(val);
      const box = $("#suggestionsBox");
      if (!suggs.length) {
        box.classList.add("hidden");
        return;
      }
      box.innerHTML = suggs
        .map(
          (s) => `
          <button class="suggestion-item" data-lookup="${esc(s.text)}">
            <div>
              <div class="suggestion-main">${esc(s.text)}</div>
              <div class="suggestion-sub">${esc(s.sub)}</div>
            </div>
            <span class="badge badge-cat">${esc(s.badge)}</span>
          </button>`
        )
        .join("");
      box.classList.remove("hidden");
    });

    searchInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        performLookup(searchInput.value);
      }
    });

    $("#dictSearchBtn").addEventListener("click", () => performLookup(searchInput.value));
    $("#dictClearBtn").addEventListener("click", clearDictionarySearch);
    $("#clearHistoryQuick")?.addEventListener("click", () => {
      state.history = [];
      saveHistory();
      showToast("Arama geçmişi temizlendi");
    });

    // Translator events
    const transInput = $("#transInput");
    transInput.addEventListener("input", () => {
      $("#transCharCount").textContent = `${transInput.value.length} karakter`;
    });
    transInput.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        performTranslation();
      }
    });
    $("#transGoBtn").addEventListener("click", performTranslation);
    $("#transClearBtn").addEventListener("click", () => {
      transInput.value = "";
      $("#transCharCount").textContent = "0 karakter";
      $("#transOutputWrap").classList.add("hidden");
      transInput.focus();
    });
    $("#transSwapBtn").addEventListener("click", () => {
      const s = $("#transSourceLang");
      const t = $("#transTargetLang");
      if (s.value === "auto") {
        s.value = t.value;
        t.value = t.value === "tr" ? "en" : "tr";
      } else {
        const tmp = s.value;
        s.value = t.value;
        t.value = tmp;
      }
    });
    $("#transListenSrcBtn").addEventListener("click", () => {
      const txt = transInput.value.trim();
      if (!txt) return;
      const lang = $("#transSourceLang").value === "tr" || /[çğıöşüÇĞİÖŞÜ]/.test(txt) ? "tr-TR" : "en-US";
      window.NativeBridge.speak(txt, lang, 1.0);
    });
    $("#transSlowSrcBtn").addEventListener("click", () => {
      const txt = transInput.value.trim();
      if (!txt) return;
      const lang = $("#transSourceLang").value === "tr" || /[çğıöşüÇĞİÖŞÜ]/.test(txt) ? "tr-TR" : "en-US";
      window.NativeBridge.speak(txt, lang, 0.68);
    });

    // Explore library events
    $("#exploreSearchInput").addEventListener("input", (e) => {
      state.exploreQuery = e.target.value;
      renderExploreList();
    });
    $("#exploreKindPills").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-kind]");
      if (!btn) return;
      $$("#exploreKindPills .filter-pill").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.exploreKind = btn.dataset.kind;
      renderExploreList();
    });
    $("#exploreTopicChips").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-topic]");
      if (!btn) return;
      $$("#exploreTopicChips .topic-chip").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.exploreTopic = btn.dataset.topic;
      renderExploreList();
    });

    // Notebook subtabs & flashcards
    $$(".subtab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        $$(".subtab-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.notebookSubtab = btn.dataset.subtab;
        renderNotebook();
      });
    });
    $("#startFlashcardBtn").addEventListener("click", startFlashcards);

    // Quick modal close
    $("#quickModalClose").addEventListener("click", closeQuickModal);
    $("#quickModal").addEventListener("click", (e) => {
      if (e.target === $("#quickModal")) closeQuickModal();
    });

    // Global delegated click handler (speak, stop, lookup, save, copy, filters, flashcards)
    document.addEventListener("click", async (e) => {
      // Stop speaking button
      const stopBtn = e.target.closest("[data-stop-speak]");
      if (stopBtn) {
        e.stopPropagation();
        window.NativeBridge.stopSpeaking();
        showToast("Seslendirme durduruldu ⏹");
        return;
      }

      // Speak button
      const speakBtn = e.target.closest("[data-speak]");
      if (speakBtn) {
        e.stopPropagation();
        const text = speakBtn.dataset.speak;
        const lang = speakBtn.dataset.lang || "en-US";
        const rate = parseFloat(speakBtn.dataset.rate || "1.0");
        const audioUrl = speakBtn.dataset.audiourl || null;
        window.NativeBridge.speak(text, lang, rate, audioUrl);
        return;
      }

      // Save / Unsave favorite
      const saveBtn = e.target.closest("[data-save-en]");
      if (saveBtn) {
        e.stopPropagation();
        const nowSaved = toggleFavorite({
          en: saveBtn.dataset.saveEn,
          tr: saveBtn.dataset.saveTr,
          kind: saveBtn.dataset.saveKind || "word",
          exEn: saveBtn.dataset.saveExen || "",
          exTr: saveBtn.dataset.saveExtr || "",
        });
        if (saveBtn.classList.contains("mini-speak-btn")) {
          saveBtn.classList.toggle("saved", nowSaved);
          saveBtn.textContent = nowSaved ? "★" : "☆";
        } else {
          saveBtn.classList.toggle("saved", nowSaved);
          saveBtn.textContent = nowSaved ? "★ Kayıtlı" : "☆ Kaydet";
        }
        if (state.activeTab === "notebook") renderNotebook();
        return;
      }

      // Copy button
      const copyBtn = e.target.closest("[data-copy]");
      if (copyBtn) {
        e.stopPropagation();
        await window.NativeBridge.copyText(copyBtn.dataset.copy);
        showToast("Panoya kopyalandı 📋");
        return;
      }

      // Result section filter
      const rfBtn = e.target.closest("[data-resfilter]");
      if (rfBtn && state.lastResult) {
        state.activeResultFilter = rfBtn.dataset.resfilter;
        renderDictionaryResult(state.lastResult);
        return;
      }

      // Quick word modal trigger (in sentence translator)
      const qwBtn = e.target.closest("[data-quickword]");
      if (qwBtn) {
        openQuickWordModal(qwBtn.dataset.quickword);
        return;
      }

      // Open full dictionary from modal
      const fullBtn = e.target.closest("[data-fullword]");
      if (fullBtn) {
        closeQuickModal();
        performLookup(fullBtn.dataset.fullword);
        return;
      }

      // Flashcard buttons
      if (e.target.closest("#closeFlashcardsBtn")) {
        state.flashcards.active = false;
        renderNotebook();
        return;
      }
      if (e.target.closest("#fcFlipBtn") || e.target.closest("#flipFlashcardBox")) {
        state.flashcards.flipped = !state.flashcards.flipped;
        renderNotebook();
        return;
      }
      if (e.target.closest("#fcKnownBtn")) {
        state.flashcards.known++;
        state.flashcards.idx++;
        state.flashcards.flipped = false;
        if (state.flashcards.idx >= state.flashcards.list.length) {
          showToast(`Harika! ${state.flashcards.known}/${state.flashcards.list.length} kartı bildiniz 🎉`);
          state.flashcards.active = false;
        }
        renderNotebook();
        return;
      }
      if (e.target.closest("#fcRepeatBtn")) {
        const cur = state.flashcards.list[state.flashcards.idx];
        state.flashcards.list.push(cur);
        state.flashcards.idx++;
        state.flashcards.flipped = false;
        renderNotebook();
        return;
      }
      if (e.target.closest("#clearHistoryNotebook")) {
        state.history = [];
        saveHistory();
        renderNotebook();
        showToast("Arama geçmişi temizlendi");
        return;
      }

      // Direct dictionary lookup trigger
      const lookupEl = e.target.closest("[data-lookup]");
      if (lookupEl) {
        performLookup(lookupEl.dataset.lookup);
        return;
      }
    });
  }

  // ================= BOOTSTRAP =================
  async function init() {
    bindEvents();
    if (typeof window.NativeBridge.onSpeakingChange === "function") {
      window.NativeBridge.onSpeakingChange((active) => {
        $$(".stop-audio-btn").forEach((btn) => btn.classList.toggle("is-playing", active));
      });
    }
    renderHomeDiscovery();
    initExploreTopics();
    await loadUserPrefs();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
