// Multi-Source + 33,000+ Word Offline Bidirectional Dictionary, Idiom/Proverb & Sentence Engine
(function () {
  const lookupCache = new Map();

  const POS_TR = {
    noun: "İsim",
    verb: "Fiil",
    adjective: "Sıfat",
    adverb: "Zarf",
    preposition: "Edat",
    conjunction: "Bağlaç",
    pronoun: "Zamir",
    interjection: "Ünlem",
    exclamation: "Ünlem",
    abbreviation: "Kısaltma",
    phrase: "İfade / Kalıp",
    idiom: "Deyim",
    proverb: "Atasözü",
    article: "Tanımlık",
    determiner: "Belirteç",
    auxiliary: "Yardımcı Fiil",
    prefix: "Ön Ek",
    suffix: "Son Ek",
    n: "İsim",
    v: "Fiil",
    a: "Sıfat",
    i: "Ünlem / İfade",
    g: "Genel",
  };

  const REGISTER_TR = {
    informal: "Günlük Konuşma",
    formal: "Resmî",
    slang: "Argo",
    archaic: "Eski Kullanım",
    literary: "Edebî",
    figurative: "Mecazi",
    dated: "Eskimiş",
    humorous: "Esprili",
    technical: "Teknik",
    medical: "Tıbbi",
    legal: "Hukuki",
    vulgar: "Kaba",
    idiomatic: "Deyimsel",
    "north american": "Amerikan İng.",
    british: "İngiliz İng.",
    us: "Amerikan İng.",
    uk: "İngiliz İng.",
  };

  const IRREGULAR_FORMS = {
    went: "go", gone: "go", going: "go", goes: "go",
    broke: "break", broken: "break", breaking: "break", breaks: "break",
    took: "take", taken: "take", taking: "take", takes: "take",
    made: "make", making: "make", makes: "make",
    got: "get", gotten: "get", getting: "get", gets: "get",
    gave: "give", given: "give", giving: "give", gives: "give",
    ran: "run", running: "run", runs: "run",
    came: "come", coming: "come", comes: "come",
    saw: "see", seen: "see", seeing: "see", sees: "see",
    held: "hold", holding: "hold", holds: "hold",
    fell: "fall", fallen: "fall", falling: "fall", falls: "fall",
    kept: "keep", keeping: "keep", keeps: "keep",
    left: "leave", leaving: "leave", leaves: "leave",
    lost: "lose", losing: "lose", loses: "lose",
    paid: "pay", paying: "pay", pays: "pay",
    sat: "sit", sitting: "sit", sits: "sit",
    slept: "sleep", sleeping: "sleep", sleeps: "sleep",
    spoke: "speak", spoken: "speak", speaking: "speak", speaks: "speak",
    stood: "stand", standing: "stand", stands: "stand",
    stuck: "stick", sticking: "stick", sticks: "stick",
    threw: "throw", thrown: "throw", throwing: "throw", throws: "throw",
    wore: "wear", worn: "wear", wearing: "wear", wears: "wear",
    wound: "wind", winding: "wind",
    bit: "bite", bitten: "bite", biting: "bite", bites: "bite",
    caught: "catch", catching: "catch", catches: "catch",
    flew: "fly", flown: "fly", flying: "fly", flies: "fly",
    knew: "know", known: "know", knowing: "know", knows: "know",
    met: "meet", meeting: "meet", meets: "meet",
    rang: "ring", rung: "ring", ringing: "ring", rings: "ring",
    sold: "sell", selling: "sell", sells: "sell",
    stole: "steal", stolen: "steal", stealing: "steal", steals: "steal",
    struck: "strike", striking: "strike", strikes: "strike",
    burnt: "burn", burned: "burn", burning: "burn", burns: "burn",
    kicked: "kick", kicking: "kick", kicks: "kick",
    spilled: "spill", spilt: "spill", spilling: "spill", spills: "spill",
    understood: "understand", bought: "buy", brought: "bring", taught: "teach",
    thought: "think", fought: "fight", built: "build", felt: "feel",
    meant: "mean", sent: "send", spent: "spend", lent: "lend",
    wrote: "write", written: "write", drove: "drive", driven: "drive",
    rode: "ride", ridden: "ride", rose: "rise", risen: "rise",
    chose: "choose", chosen: "choose", froze: "freeze", frozen: "freeze",
    woke: "wake", woken: "wake", ate: "eat", eaten: "eat",
    drank: "drink", drunk: "drink", sang: "sing", sung: "sing",
    swam: "swim", swum: "swim", began: "begin", begun: "begin",
    drew: "draw", drawn: "draw", grew: "grow", grown: "grow",
    blew: "blow", blown: "blow", said: "say", told: "tell",
    found: "find", heard: "hear", won: "win", led: "lead",
    fed: "feed", became: "become", forgot: "forget", forgotten: "forget",
    forgave: "forgive", forgiven: "forgive", hid: "hide", hidden: "hide",
    shook: "shake", shaken: "shake", tore: "tear", torn: "tear",
    children: "child", men: "man", women: "woman", people: "person",
    feet: "foot", teeth: "tooth", mice: "mouse", geese: "goose",
    better: "good", best: "good", worse: "bad", worst: "bad",
    was: "be", were: "be", been: "be", am: "be", is: "be", are: "be",
    has: "have", had: "have", having: "have", does: "do", did: "do", done: "do",
  };

  function normalizeText(str) {
    return (str || "")
      .toLocaleLowerCase("tr-TR")
      .replace(/ı/g, "i")
      .replace(/ğ/g, "g")
      .replace(/ü/g, "u")
      .replace(/ş/g, "s")
      .replace(/ö/g, "o")
      .replace(/ç/g, "c")
      .replace(/[’'`]/g, "'")
      .replace(/[^\w\s'-]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function lemmatizeEnglishPhrase(str) {
    const clean = normalizeText(str).replace(/^to\s+/, "");
    return clean
      .split(/\s+/)
      .map((w) => IRREGULAR_FORMS[w] || w)
      .join(" ")
      .trim();
  }

  function stripHtml(html) {
    return (html || "")
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/\s+/g, " ")
      .trim();
  }

  // ================= 33,000+ WORD OFFLINE DICTIONARY ENGINE =================
  let offlineReady = false;
  let enKeys = [];
  let trIndex = new Map(); // normalized Turkish term -> [{ en, trDisplay, pos, rank }]
  let trKeys = [];

  function ensureOfflineIndexes() {
    if (offlineReady) return;
    offlineReady = true;
    const dict = window.OFFLINE_DICT || {};
    enKeys = Object.keys(dict); // already sorted alphabetically

    const addTr = (trRaw, enWord, pos, rank) => {
      const cleaned = trRaw.replace(/\([^)]*\)/g, "").trim();
      if (!cleaned || cleaned.length < 2) return;
      const norm = normalizeText(cleaned);
      if (!norm || norm.length < 2) return;
      let list = trIndex.get(norm);
      if (!list) {
        list = [];
        trIndex.set(norm, list);
      }
      if (list.length < 18 && !list.some((x) => x.en === enWord)) {
        list.push({ en: enWord, tr: cleaned, pos, rank });
      }
    };

    for (let i = 0; i < enKeys.length; i++) {
      const en = enKeys[i];
      const senses = dict[en];
      if (!Array.isArray(senses)) continue;
      for (let s = 0; s < senses.length; s++) {
        const pipe = senses[s].indexOf("|");
        const pos = pipe > 0 ? senses[s].slice(0, pipe) : "g";
        const body = pipe > 0 ? senses[s].slice(pipe + 1) : senses[s];
        const parts = body.split(";");
        for (let p = 0; p < parts.length; p++) {
          const item = parts[p].trim();
          if (!item) continue;
          // Rank primary meanings & shorter common English words higher
          const rank = p * 10 + (en.includes(" ") ? 15 : 0) + Math.min(en.length, 15);
          addTr(item, en, pos, rank);
          // Also index first single word if phrase like "yemek pişirmek" or "uygun zaman"
          const sub = item.replace(/\([^)]*\)/g, "").trim();
          if (sub.includes(",")) {
            sub.split(",").forEach((c) => addTr(c, en, pos, rank + 2));
          }
        }
      }
    }

    // Merge extra TR->EN entries
    const extra = window.OFFLINE_TR_EXTRA || {};
    for (const trKey of Object.keys(extra)) {
      const enList = extra[trKey];
      if (!Array.isArray(enList)) continue;
      enList.forEach((enVal, idx) => addTr(trKey, enVal, "g", idx * 5));
    }

    trIndex.forEach((list) => list.sort((a, b) => a.rank - b.rank));
    trKeys = Array.from(trIndex.keys()).sort();
  }

  function binarySearchPrefix(sortedArr, prefix, limit = 6) {
    let lo = 0;
    let hi = sortedArr.length - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >>> 1;
      if (sortedArr[mid] < prefix) lo = mid + 1;
      else hi = mid - 1;
    }
    const res = [];
    for (let i = lo; i < sortedArr.length && res.length < limit; i++) {
      if (sortedArr[i].startsWith(prefix)) res.push(sortedArr[i]);
      else break;
    }
    return res;
  }

  function parseOfflineEnEntry(headword) {
    const dict = window.OFFLINE_DICT || {};
    const raw = dict[headword];
    if (!raw || !Array.isArray(raw) || !raw.length) return null;

    const contexts = [];
    let primary = "";
    const allTerms = [];

    for (const sense of raw) {
      const pipe = sense.indexOf("|");
      const posCode = pipe > 0 ? sense.slice(0, pipe) : "g";
      const body = pipe > 0 ? sense.slice(pipe + 1) : sense;
      const meanings = body
        .split(";")
        .map((m) => m.trim())
        .filter(Boolean);
      if (!meanings.length) continue;

      if (!primary) primary = meanings[0];
      meanings.forEach((m) => {
        if (!allTerms.includes(m)) allTerms.push(m);
      });

      contexts.push({
        posRaw: posCode,
        posTr: translatePos(posCode),
        items: meanings.map((w, idx) => ({
          word: w,
          nuances: [headword],
          freq: { label: idx === 0 ? "Çok Yaygın" : idx <= 2 ? "Yaygın" : "Bağlamsal", bars: idx === 0 ? 3 : idx <= 2 ? 2 : 1 },
        })),
      });
    }

    return {
      headword,
      primary,
      alternatives: allTerms.slice(1, 6),
      contexts,
    };
  }

  function resolveEnglishOffline(rawQuery) {
    ensureOfflineIndexes();
    const dict = window.OFFLINE_DICT || {};
    const q = (rawQuery || "").trim().toLowerCase().replace(/^to\s+/, "");
    if (!q) return null;

    if (dict[q]) {
      return { ...parseOfflineEnEntry(q), matchedViaStem: false };
    }

    // Try irregular forms & regular English suffix stemming
    const candidates = [];
    if (IRREGULAR_FORMS[q]) candidates.push(IRREGULAR_FORMS[q]);

    if (q.length > 4 && q.endsWith("ies")) candidates.push(q.slice(0, -3) + "y");
    if (q.length > 4 && q.endsWith("ves")) {
      candidates.push(q.slice(0, -3) + "f", q.slice(0, -3) + "fe");
    }
    if (q.length > 3 && q.endsWith("es")) candidates.push(q.slice(0, -2), q.slice(0, -1));
    if (q.length > 3 && q.endsWith("s") && !q.endsWith("ss")) candidates.push(q.slice(0, -1));

    if (q.length > 4 && q.endsWith("ied")) candidates.push(q.slice(0, -3) + "y");
    if (q.length > 4 && q.endsWith("ed")) {
      const base = q.slice(0, -2);
      candidates.push(base, base + "e");
      if (base.length > 2 && base[base.length - 1] === base[base.length - 2]) {
        candidates.push(base.slice(0, -1));
      }
    }
    if (q.length > 5 && q.endsWith("ing")) {
      const base = q.slice(0, -3);
      candidates.push(base, base + "e", base + "y");
      if (base.length > 2 && base[base.length - 1] === base[base.length - 2]) {
        candidates.push(base.slice(0, -1));
      }
    }
    if (q.length > 4 && q.endsWith("ier")) candidates.push(q.slice(0, -3) + "y");
    if (q.length > 5 && q.endsWith("iest")) candidates.push(q.slice(0, -4) + "y");
    if (q.length > 4 && q.endsWith("er")) {
      const base = q.slice(0, -2);
      candidates.push(base, base + "e");
      if (base.length > 2 && base[base.length - 1] === base[base.length - 2]) candidates.push(base.slice(0, -1));
    }
    if (q.length > 5 && q.endsWith("est")) {
      const base = q.slice(0, -3);
      candidates.push(base, base + "e");
    }
    if (q.length > 4 && q.endsWith("ily")) candidates.push(q.slice(0, -3) + "y");
    if (q.length > 4 && q.endsWith("ly")) candidates.push(q.slice(0, -2), q.slice(0, -2) + "le");

    for (const cand of candidates) {
      if (cand && dict[cand]) {
        return { ...parseOfflineEnEntry(cand), matchedViaStem: true };
      }
    }

    return null;
  }

  function resolveTurkishOffline(rawQuery) {
    ensureOfflineIndexes();
    const norm = normalizeText(rawQuery);
    if (!norm || norm.length < 2) return null;

    let hits = trIndex.get(norm);
    let matchedStem = norm;
    let viaStem = false;

    if (!hits || !hits.length) {
      // Strip common Turkish plural/case/possessive/verb suffixes to recover root
      const suffixes = [
        "lari", "leri", "lar", "ler",
        "ndan", "nden", "dan", "den", "tan", "ten",
        "nda", "nde", "da", "de", "ta", "te",
        "nin", "nin", "nun", "nun", "in", "un",
        "yim", "im", "um", "miz", "muz",
        "yor", "yorum", "dim", "dum", "tim", "tum", "di", "du", "ti", "tu",
        "lik", "luk", "siz", "suz", "li", "lu",
        "yi", "yu", "ya", "ye", "i", "u", "a", "e",
      ];
      const stems = [];
      for (const suf of suffixes) {
        if (norm.length > suf.length + 2 && norm.endsWith(suf)) {
          const s = norm.slice(0, -suf.length);
          stems.push(s, s + "mak", s + "mek");
        }
      }
      // Also try appending mak/mek directly (e.g. "anla" -> "anlamak")
      stems.push(norm + "mak", norm + "mek");

      for (const st of stems) {
        const found = trIndex.get(st);
        if (found && found.length) {
          hits = found;
          matchedStem = st;
          viaStem = true;
          break;
        }
      }
    }

    // Prefix fallback for Turkish stems (e.g. "mutlul" -> "mutluluk")
    if ((!hits || !hits.length) && norm.length >= 4) {
      const prefKeys = binarySearchPrefix(trKeys, norm, 4);
      if (prefKeys.length) {
        hits = trIndex.get(prefKeys[0]);
        matchedStem = prefKeys[0];
        viaStem = true;
      }
    }

    if (!hits || !hits.length) return null;

    const byPos = new Map();
    for (const h of hits.slice(0, 14)) {
      const posTr = translatePos(h.pos);
      if (!byPos.has(posTr)) byPos.set(posTr, []);
      const enEntry = parseOfflineEnEntry(h.en);
      const nuances = enEntry ? [enEntry.primary, ...enEntry.alternatives].slice(0, 4) : [h.tr];
      byPos.get(posTr).push({
        word: h.en,
        nuances,
        freq: { label: h.rank < 12 ? "Çok Yaygın" : h.rank < 28 ? "Yaygın" : "Bağlamsal", bars: h.rank < 12 ? 3 : h.rank < 28 ? 2 : 1 },
      });
    }

    const contexts = [];
    byPos.forEach((items, posTr) => contexts.push({ posRaw: posTr, posTr, items }));

    return {
      headword: hits[0].en,
      matchedStem,
      matchedViaStem: viaStem,
      primary: hits[0].en,
      alternatives: hits.slice(1, 6).map((h) => h.en),
      contexts,
    };
  }

  function detectDirection(text, forcedMode) {
    if (forcedMode === "en-tr") return { sl: "en", tl: "tr" };
    if (forcedMode === "tr-en") return { sl: "tr", tl: "en" };
    const clean = (text || "").trim();
    if (/[çğıöşüÇĞİÖŞÜ]/.test(clean)) return { sl: "tr", tl: "en" };
    const trWords = /\b(ve|bir|bu|ile|icin|ama|fakat|nasil|neden|nerede|degil|var|yok|ben|sen|biz|siz|onlar|cok|daha|gibi|kadar|olarak|ancak|falan|evet|hayir|merhaba|tesekkur|lutfen|gunaydin|sabah|aksam|gece|kitap|zaman|kalp|anne|baba|ev|su|yemek|mutlu|uzgun|guzel|kolay|zor|anlamak|bilmek)\b/i;
    if (trWords.test(normalizeText(clean))) return { sl: "tr", tl: "en" };

    // Also consult offline dictionary if single ASCII word exists ONLY in Turkish index and not in English!
    ensureOfflineIndexes();
    const low = clean.toLowerCase();
    const dict = window.OFFLINE_DICT || {};
    if (!low.includes(" ") && !dict[low] && trIndex.has(normalizeText(clean))) {
      return { sl: "tr", tl: "en" };
    }
    return { sl: "auto", tl: "tr" };
  }

  function isLikelySentence(text) {
    const clean = (text || "").trim();
    const words = clean.split(/\s+/).filter(Boolean);
    return words.length >= 6 || /[.?!;]\s+\S/.test(clean) || clean.length >= 48;
  }

  function getAllLocalEntries() {
    const idioms = (window.DATA_IDIOMS || []).map((x) => ({ ...x, kind: "idiom" }));
    const proverbs = (window.DATA_PROVERBS || []).map((x) => ({ ...x, kind: "proverb" }));
    const phrasal = (window.DATA_PHRASAL || []).map((x) => ({
      ...x,
      kind: x.cat === "Günlük Kalıp" ? "expression" : "phrasal",
    }));
    return { idioms, proverbs, phrasal, all: [...idioms, ...phrasal, ...proverbs] };
  }

  function searchLocalDatabase(query, extraEnglishTerms = []) {
    const { all } = getAllLocalEntries();
    const qNorm = normalizeText(query);
    const qLemma = lemmatizeEnglishPhrase(query);
    if (!qNorm || qNorm.length < 2) {
      return { exactMatch: null, idioms: [], proverbs: [], phrasal: [], expressions: [] };
    }

    const searchTerms = [qNorm];
    if (qLemma && qLemma !== qNorm) searchTerms.push(qLemma);
    for (const t of extraEnglishTerms) {
      const nt = normalizeText(t);
      if (nt && nt.length >= 3 && !searchTerms.includes(nt)) searchTerms.push(nt);
    }

    const scored = [];
    let exactMatch = null;

    for (const item of all) {
      const enNorm = normalizeText(item.en);
      const enClean = enNorm.replace(/\(.*?\)/g, "").replace(/\.\.\./g, "").replace(/\s+/g, " ").trim();
      const enLemma = lemmatizeEnglishPhrase(enClean);
      const trNorm = normalizeText(item.tr);
      const altArr = Array.isArray(item.alt) ? item.alt : item.alt ? [item.alt] : [];
      const altNorm = altArr.map(normalizeText).join(" | ");
      const tagsNorm = (item.tags || []).map(normalizeText);
      const baseNorm = normalizeText(item.base || "");

      let score = 0;

      if (enNorm === qNorm || enClean === qNorm || enLemma === qLemma || trNorm === qNorm) {
        score = 100;
        if (!exactMatch || enClean.length <= normalizeText(exactMatch.en).length) {
          exactMatch = item;
        }
      }

      for (let ti = 0; ti < searchTerms.length; ti++) {
        const term = searchTerms[ti];
        const weight = ti <= 1 ? 1.0 : 0.72;
        const wordRe = new RegExp("(^|\\s)" + term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(\\s|$)");

        if (enNorm === term || enClean === term || trNorm === term) {
          score = Math.max(score, 100 * weight);
        } else if (baseNorm && baseNorm === term) {
          score = Math.max(score, 92 * weight);
        } else if (wordRe.test(enNorm) || wordRe.test(trNorm)) {
          score = Math.max(score, 85 * weight);
        } else if (tagsNorm.includes(term)) {
          score = Math.max(score, 78 * weight);
        } else if (wordRe.test(altNorm)) {
          score = Math.max(score, 72 * weight);
        } else if (term.length >= 3 && (enNorm.includes(term) || trNorm.includes(term) || altNorm.includes(term))) {
          score = Math.max(score, 55 * weight);
        } else if (term.length >= 4 && tagsNorm.some((tg) => tg.startsWith(term) || term.startsWith(tg))) {
          score = Math.max(score, 45 * weight);
        }
      }

      if (score > 0) scored.push({ ...item, _score: score });
    }

    scored.sort((a, b) => b._score - a._score);

    return {
      exactMatch,
      idioms: scored.filter((x) => x.kind === "idiom").slice(0, 12),
      phrasal: scored.filter((x) => x.kind === "phrasal").slice(0, 12),
      expressions: scored.filter((x) => x.kind === "expression").slice(0, 8),
      proverbs: scored.filter((x) => x.kind === "proverb").slice(0, 10),
    };
  }

  function detectPhrasesInSentence(sentence) {
    const sNorm = " " + normalizeText(sentence) + " ";
    const sLemma = " " + lemmatizeEnglishPhrase(sentence) + " ";
    const { all } = getAllLocalEntries();
    const hits = [];
    for (const item of all) {
      const enClean = normalizeText(item.en).replace(/\(.*?\)/g, "").replace(/\.\.\./g, "").replace(/\s+/g, " ").trim();
      const enLemma = lemmatizeEnglishPhrase(enClean);
      const trClean = normalizeText(item.tr.split("•")[0].split("/")[0]);
      if (enClean.length >= 5 && (sNorm.includes(" " + enClean + " ") || sLemma.includes(" " + enLemma + " "))) {
        hits.push(item);
      } else if (trClean.length >= 6 && sNorm.includes(" " + trClean + " ")) {
        hits.push(item);
      }
    }
    return hits.slice(0, 6);
  }

  function translatePos(pos) {
    const key = (pos || "").toLowerCase().trim();
    return POS_TR[key] || pos || "Genel";
  }

  function translateRegister(reg) {
    const key = (reg || "").toLowerCase().trim();
    return REGISTER_TR[key] || reg;
  }

  function freqLevel(score) {
    if (typeof score !== "number") return { label: "Yaygın", bars: 2 };
    if (score >= 0.05) return { label: "Çok Yaygın", bars: 3 };
    if (score >= 0.006) return { label: "Yaygın", bars: 2 };
    return { label: "Bağlamsal", bars: 1 };
  }

  async function fetchGoogleTranslate(text, sl, tl) {
    const q = encodeURIComponent(text);
    const url =
      `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sl}&tl=${tl}` +
      `&dt=t&dt=bd&dt=ex&dt=md&dt=ss&dt=at&dt=rm&q=${q}`;
    const raw = await window.NativeBridge.httpGet(url);
    const d = JSON.parse(raw);

    let primaryTranslation = "";
    const sentencePairs = [];
    if (Array.isArray(d[0])) {
      for (const seg of d[0]) {
        if (Array.isArray(seg) && typeof seg[0] === "string") {
          primaryTranslation += seg[0];
          if (seg[1]) sentencePairs.push({ src: seg[1].trim(), tgt: seg[0].trim() });
        }
      }
    }
    primaryTranslation = primaryTranslation.trim();

    const detectedLang = typeof d[2] === "string" ? d[2] : sl === "auto" ? "en" : sl;
    if (sl === "auto" && detectedLang === "tr" && tl === "tr") {
      return await fetchGoogleTranslate(text, "tr", "en");
    }

    const alternatives = [];
    if (Array.isArray(d[5])) {
      for (const grp of d[5]) {
        if (Array.isArray(grp) && Array.isArray(grp[2])) {
          for (const opt of grp[2]) {
            if (opt && typeof opt[0] === "string") {
              const cand = opt[0].trim();
              if (cand && cand.toLowerCase() !== primaryTranslation.toLowerCase() && !alternatives.includes(cand)) {
                alternatives.push(cand);
              }
            }
          }
        }
      }
    }

    const contexts = [];
    if (Array.isArray(d[1])) {
      for (const block of d[1]) {
        const posRaw = block[0] || "Genel";
        const entriesRaw = Array.isArray(block[2]) ? block[2] : [];
        const items = entriesRaw.map((row) => ({
          word: row[0] || "",
          nuances: Array.isArray(row[1]) ? row[1].slice(0, 6) : [],
          freq: freqLevel(row[3]),
        }));
        if (items.length) contexts.push({ posRaw, posTr: translatePos(posRaw), items });
      }
    }

    const synonyms = [];
    if (Array.isArray(d[11])) {
      for (const block of d[11]) {
        const posTr = translatePos(block[0]);
        const groups = [];
        if (Array.isArray(block[1])) {
          for (const grp of block[1]) {
            const words = Array.isArray(grp[0]) ? grp[0].slice(0, 8) : [];
            const regs = [];
            if (Array.isArray(grp[2])) {
              for (const r of grp[2]) {
                if (Array.isArray(r) && r[0]) regs.push(translateRegister(r[0]));
                else if (typeof r === "string") regs.push(translateRegister(r));
              }
            }
            if (words.length) groups.push({ words, registers: regs });
          }
        }
        if (groups.length) synonyms.push({ posTr, groups: groups.slice(0, 5) });
      }
    }

    const definitions = [];
    if (Array.isArray(d[12])) {
      for (const block of d[12]) {
        const posTr = translatePos(block[0]);
        const defs = [];
        if (Array.isArray(block[1])) {
          for (const item of block[1].slice(0, 4)) {
            if (item && item[0]) {
              defs.push({ text: item[0], example: typeof item[2] === "string" ? item[2] : "" });
            }
          }
        }
        if (defs.length) definitions.push({ posTr, defs });
      }
    }

    const usageExamples = [];
    if (Array.isArray(d[13]) && Array.isArray(d[13][0])) {
      for (const ex of d[13][0].slice(0, 6)) {
        if (ex && typeof ex[0] === "string") usageExamples.push(ex[0].replace(/<\/?b>/g, "**"));
      }
    }

    return {
      primaryTranslation,
      detectedLang,
      targetLang: detectedLang === "tr" ? "en" : "tr",
      alternatives: alternatives.slice(0, 6),
      contexts,
      synonyms,
      definitions,
      usageExamples,
      sentencePairs,
    };
  }

  async function fetchWiktionaryIdiom(phrase) {
    const clean = (phrase || "").trim();
    const words = clean.split(/\s+/).filter(Boolean);
    if (words.length < 2 || words.length > 6) return null;

    const candidates = Array.from(
      new Set([
        clean.toLowerCase().replace(/\s+/g, "_"),
        lemmatizeEnglishPhrase(clean).replace(/\s+/g, "_"),
        clean.toLowerCase().replace(/^(to|a|an|the)\s+/, "").replace(/\s+/g, "_"),
      ])
    ).filter(Boolean);

    let data = null;
    let matchedSlug = "";
    for (const slug of candidates) {
      try {
        const url = `https://en.wiktionary.org/api/rest_v1/page/definition/${encodeURIComponent(slug)}`;
        const raw = await window.NativeBridge.httpGet(url);
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.en) && parsed.en.length) {
          data = parsed.en;
          matchedSlug = slug.replace(/_/g, " ");
          break;
        }
      } catch (_) {}
    }

    if (!data) return null;

    const senses = [];
    for (const entry of data) {
      const posTr = translatePos(entry.partOfSpeech || "İfade / Kalıp");
      const defs = Array.isArray(entry.definitions) ? entry.definitions : [];
      for (const d of defs) {
        const enDef = stripHtml(d.definition || "");
        if (!enDef || enDef.length < 6) continue;
        const exRaw = Array.isArray(d.examples) && d.examples[0] ? stripHtml(d.examples[0]) : "";
        senses.push({ posTr, enDef, exEn: exRaw });
        if (senses.length >= 3) break;
      }
      if (senses.length >= 3) break;
    }

    if (!senses.length) return null;

    try {
      const joined = senses.map((s) => s.enDef).join("\n");
      const trRes = await fetchGoogleTranslate(joined, "en", "tr");
      const trLines = (trRes.primaryTranslation || "").split("\n").map((l) => l.trim()).filter(Boolean);
      senses.forEach((s, idx) => {
        s.trDef = trLines[idx] || trLines[0] || "";
      });
    } catch (_) {
      senses.forEach((s) => {
        s.trDef = "";
      });
    }

    return {
      headword: matchedSlug,
      senses,
      primaryTr: (senses[0] && senses[0].trDef) || "",
    };
  }

  async function fetchFreeDictionary(englishWord) {
    const clean = (englishWord || "").trim().toLowerCase();
    if (!clean || (clean.includes(" ") && clean.split(/\s+/).length > 2)) return null;
    try {
      const url = `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(clean)}`;
      const raw = await window.NativeBridge.httpGet(url);
      const arr = JSON.parse(raw);
      if (!Array.isArray(arr) || !arr.length) return null;

      let ipa = "";
      let audioUS = "";
      let audioUK = "";
      let audioAny = "";
      const antonyms = new Set();
      const extraSynonyms = new Set();
      const enDefs = [];

      for (const entry of arr) {
        if (!ipa && entry.phonetic) ipa = entry.phonetic;
        if (Array.isArray(entry.phonetics)) {
          for (const ph of entry.phonetics) {
            if (!ipa && ph.text) ipa = ph.text;
            if (ph.audio) {
              const aUrl = ph.audio.startsWith("//") ? "https:" + ph.audio : ph.audio;
              if (!audioAny) audioAny = aUrl;
              if (/-us\.mp3/i.test(aUrl) && !audioUS) audioUS = aUrl;
              if (/-uk\.mp3/i.test(aUrl) && !audioUK) audioUK = aUrl;
            }
          }
        }
        if (Array.isArray(entry.meanings)) {
          for (const m of entry.meanings) {
            (m.antonyms || []).forEach((a) => antonyms.add(a));
            (m.synonyms || []).forEach((s) => extraSynonyms.add(s));
            const defs = (m.definitions || []).slice(0, 3).map((d) => {
              (d.antonyms || []).forEach((a) => antonyms.add(a));
              (d.synonyms || []).forEach((s) => extraSynonyms.add(s));
              return { text: d.definition, example: d.example || "" };
            });
            if (defs.length) enDefs.push({ posTr: translatePos(m.partOfSpeech), defs });
          }
        }
      }

      return {
        ipa,
        audioUS: audioUS || audioAny,
        audioUK: audioUK || audioAny,
        antonyms: Array.from(antonyms).slice(0, 10),
        extraSynonyms: Array.from(extraSynonyms).slice(0, 12),
        enDefs: enDefs.slice(0, 4),
      };
    } catch (_) {
      return null;
    }
  }

  async function fetchTatoebaExamples(term, isTurkish) {
    const clean = (term || "").trim();
    if (!clean || clean.split(/\s+/).length > 4) return [];
    try {
      const from = isTurkish ? "tur" : "eng";
      const to = isTurkish ? "eng" : "tur";
      const url = `https://tatoeba.org/en/api_v0/search?from=${from}&to=${to}&query=${encodeURIComponent(clean)}&trans_filter=limit&trans_to=${to}`;
      const raw = await window.NativeBridge.httpGet(url);
      const data = JSON.parse(raw);
      const results = Array.isArray(data.results) ? data.results : [];
      const pairs = [];
      const seen = new Set();

      for (const r of results) {
        const srcText = (r.text || "").trim();
        if (!srcText || srcText.length < 10 || srcText.length > 130) continue;
        let tgtText = "";
        if (Array.isArray(r.translations)) {
          for (const grp of r.translations) {
            if (Array.isArray(grp)) {
              const found = grp.find((t) => t && t.lang === to && t.text);
              if (found) {
                tgtText = found.text.trim();
                break;
              }
            }
          }
        }
        if (!tgtText) continue;
        const key = srcText.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);

        pairs.push(isTurkish ? { en: tgtText, tr: srcText } : { en: srcText, tr: tgtText });
        if (pairs.length >= 6) break;
      }
      return pairs;
    } catch (_) {
      return [];
    }
  }

  async function fetchMyMemoryFallback(text, sl, tl) {
    try {
      const pair = `${sl === "auto" ? "en" : sl}|${tl}`;
      const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${encodeURIComponent(pair)}`;
      const raw = await window.NativeBridge.httpGet(url);
      const d = JSON.parse(raw);
      const primary = (d.responseData && d.responseData.translatedText) || "";
      const alts = [];
      if (Array.isArray(d.matches)) {
        for (const m of d.matches) {
          if (m.translation && m.translation.toLowerCase() !== primary.toLowerCase() && !alts.includes(m.translation)) {
            alts.push(m.translation);
          }
        }
      }
      return { primaryTranslation: primary, alternatives: alts.slice(0, 5) };
    } catch (_) {
      return null;
    }
  }

  async function lookupWord(rawQuery, forcedMode = "auto") {
    const query = (rawQuery || "").trim();
    if (!query) return null;

    const isNavigatorOffline = typeof navigator !== "undefined" && navigator.onLine === false;
    const cacheKey = `${isNavigatorOffline ? "off" : "on"}::${forcedMode}::${query.toLowerCase()}`;
    if (lookupCache.has(cacheKey)) {
      return lookupCache.get(cacheKey);
    }

    const dir = detectDirection(query, forcedMode);
    const localInitial = searchLocalDatabase(query);

    // Always resolve against our 33,000+ word offline dictionary immediately (instant!)
    let offlineHit = null;
    let offlineLang = dir.sl === "tr" ? "tr" : "en";
    if (forcedMode === "en-tr") {
      offlineHit = resolveEnglishOffline(query);
      offlineLang = "en";
    } else if (forcedMode === "tr-en") {
      offlineHit = resolveTurkishOffline(query);
      offlineLang = "tr";
    } else if (dir.sl === "tr") {
      offlineHit = resolveTurkishOffline(query) || resolveEnglishOffline(query);
      offlineLang = resolveTurkishOffline(query) ? "tr" : "en";
    } else {
      const enHit = resolveEnglishOffline(query);
      if (enHit) {
        offlineHit = enHit;
        offlineLang = "en";
      } else {
        const trHit = resolveTurkishOffline(query);
        if (trHit) {
          offlineHit = trHit;
          offlineLang = "tr";
        }
      }
    }

    let gRes = null;
    let offline = isNavigatorOffline;

    if (!offline) {
      try {
        gRes = await fetchGoogleTranslate(query, dir.sl, dir.tl);
      } catch (_) {
        const mm = await fetchMyMemoryFallback(query, dir.sl, dir.tl);
        if (mm && mm.primaryTranslation) {
          gRes = {
            primaryTranslation: mm.primaryTranslation,
            detectedLang: dir.sl === "tr" ? "tr" : "en",
            targetLang: dir.sl === "tr" ? "en" : "tr",
            alternatives: mm.alternatives,
            contexts: [],
            synonyms: [],
            definitions: [],
            usageExamples: [],
            sentencePairs: [],
          };
        } else {
          offline = true;
        }
      }
    }

    const detectedLang = gRes ? gRes.detectedLang : offlineLang;
    const isTurkish = detectedLang === "tr";
    const englishHeadword = isTurkish
      ? (gRes && gRes.primaryTranslation) || (offlineHit && offlineHit.headword) || ""
      : (offlineHit && offlineHit.headword) || query;

    const extraTerms = [];
    if (gRes && gRes.primaryTranslation) extraTerms.push(gRes.primaryTranslation);
    if (offlineHit && offlineHit.primary) extraTerms.push(offlineHit.primary);
    if (offlineHit && offlineHit.headword) extraTerms.push(offlineHit.headword);
    if (gRes && gRes.contexts && gRes.contexts.length) {
      for (const c of gRes.contexts.slice(0, 2)) {
        for (const it of c.items.slice(0, 3)) extraTerms.push(it.word);
      }
    }
    const local = searchLocalDatabase(query, extraTerms);
    const exactMatch = local.exactMatch || localInitial.exactMatch;

    let dictInfo = null;
    let tatoebaExamples = [];
    let wiktionaryIdiom = null;

    if (!offline) {
      const shouldCheckWiktionary = !isTurkish && query.split(/\s+/).length >= 2 && query.split(/\s+/).length <= 6;
      const [dictOut, tatOut, wikiOut] = await Promise.allSettled([
        englishHeadword ? fetchFreeDictionary(englishHeadword) : Promise.resolve(null),
        fetchTatoebaExamples(query, isTurkish),
        shouldCheckWiktionary ? fetchWiktionaryIdiom(query) : Promise.resolve(null),
      ]);
      if (dictOut.status === "fulfilled") dictInfo = dictOut.value;
      if (tatOut.status === "fulfilled") tatoebaExamples = tatOut.value || [];
      if (wikiOut.status === "fulfilled") wiktionaryIdiom = wikiOut.value;
    }

    const combinedExamples = [...tatoebaExamples];
    const localPool = [...local.idioms, ...local.phrasal, ...local.expressions, ...local.proverbs];
    for (const item of localPool) {
      if (combinedExamples.length >= 8) break;
      if (item.exEn && item.exTr && !combinedExamples.some((e) => e.en === item.exEn)) {
        combinedExamples.push({ en: item.exEn, tr: item.exTr, source: item.cat });
      }
    }

    // Merge contexts: use online contexts if available, otherwise rich 33,000+ offline dictionary contexts!
    const finalContexts =
      gRes && gRes.contexts && gRes.contexts.length
        ? gRes.contexts
        : (offlineHit && offlineHit.contexts) || [];

    let finalPrimary = (gRes && gRes.primaryTranslation) || (offlineHit && offlineHit.primary) || "";
    let finalAlternatives =
      gRes && gRes.alternatives && gRes.alternatives.length
        ? gRes.alternatives
        : (offlineHit && offlineHit.alternatives) || [];
    let idiomOverride = null;
    let literalNote = "";

    if (exactMatch) {
      const curatedMeaning = isTurkish ? exactMatch.en : exactMatch.tr;
      if (finalPrimary && normalizeText(finalPrimary) !== normalizeText(curatedMeaning)) {
        literalNote = finalPrimary;
      }
      finalPrimary = curatedMeaning;
      idiomOverride = {
        source: "curated",
        label:
          exactMatch.kind === "proverb"
            ? "Atasözü (Bağlamsal Karşılık)"
            : exactMatch.kind === "phrasal"
            ? "Deyimsel Fiil (Phrasal Verb)"
            : exactMatch.kind === "expression"
            ? "Günlük Konuşma Kalıbı"
            : "Deyim (Bağlamsal Karşılık)",
        note: exactMatch.lit || "",
        alt: Array.isArray(exactMatch.alt) ? exactMatch.alt : exactMatch.alt ? [exactMatch.alt] : [],
      };
    } else if (wiktionaryIdiom && wiktionaryIdiom.primaryTr) {
      if (finalPrimary && normalizeText(finalPrimary) !== normalizeText(wiktionaryIdiom.primaryTr)) {
        literalNote = finalPrimary;
      }
      finalPrimary = wiktionaryIdiom.primaryTr;
      idiomOverride = {
        source: "wiktionary",
        label: "Deyimsel / Bağlamsal Anlam (Wiktionary)",
        note: wiktionaryIdiom.senses[0] ? wiktionaryIdiom.senses[0].enDef : "",
        alt: [],
      };
    } else if (!finalPrimary && localPool[0]) {
      finalPrimary = isTurkish ? localPool[0].en : localPool[0].tr;
    }

    const stemNote =
      offlineHit && offlineHit.matchedViaStem
        ? isTurkish
          ? `Kök eşleşmesi: "${offlineHit.matchedStem}"`
          : `Kök kelime: "${offlineHit.headword}"`
        : "";

    const result = {
      query,
      offline,
      offlineSourceUsed: offline || !(gRes && gRes.contexts && gRes.contexts.length) && Boolean(offlineHit),
      stemNote,
      detectedLang,
      targetLang: isTurkish ? "en" : "tr",
      isSentence: isLikelySentence(query),
      primaryTranslation: finalPrimary,
      idiomOverride,
      literalNote,
      wiktionaryIdiom,
      englishHeadword: isTurkish ? (exactMatch ? exactMatch.en : englishHeadword) : query,
      turkishText: isTurkish ? query : finalPrimary,
      alternatives: finalAlternatives,
      contexts: finalContexts,
      synonyms: (gRes && gRes.synonyms) || [],
      definitions:
        gRes && gRes.definitions && gRes.definitions.length
          ? gRes.definitions
          : (dictInfo && dictInfo.enDefs) || [],
      usageExamples: (gRes && gRes.usageExamples) || [],
      ipa: (dictInfo && dictInfo.ipa) || "",
      audioUS: (dictInfo && dictInfo.audioUS) || "",
      audioUK: (dictInfo && dictInfo.audioUK) || "",
      antonyms: (dictInfo && dictInfo.antonyms) || [],
      extraSynonyms: (dictInfo && dictInfo.extraSynonyms) || [],
      bilingualExamples: combinedExamples,
      idioms: local.idioms.length ? local.idioms : localInitial.idioms,
      phrasal: local.phrasal.length ? local.phrasal : localInitial.phrasal,
      expressions: local.expressions.length ? local.expressions : localInitial.expressions,
      proverbs: local.proverbs.length ? local.proverbs : localInitial.proverbs,
      sentencePairs: (gRes && gRes.sentencePairs) || [],
    };

    if (lookupCache.size > 100) {
      const firstKey = lookupCache.keys().next().value;
      lookupCache.delete(firstKey);
    }
    lookupCache.set(cacheKey, result);
    return result;
  }

  // Offline sentence word-by-word + phrase analysis when internet is unavailable!
  function buildOfflineSentenceFallback(text, sl) {
    ensureOfflineIndexes();
    const isTr = sl === "tr" || /[çğıöşüÇĞİÖŞÜ]/.test(text);
    const detectedPhrases = detectPhrasesInSentence(text);
    const rawWords = text.match(/[A-Za-zÇĞİÖŞÜçğıöşü'-]{2,}/g) || [];
    const glossary = [];
    const translatedPieces = [];

    for (const w of rawWords) {
      const hit = isTr ? resolveTurkishOffline(w) : resolveEnglishOffline(w);
      if (hit && hit.primary) {
        translatedPieces.push(hit.primary);
        if (!glossary.some((g) => g.src.toLowerCase() === w.toLowerCase())) {
          glossary.push({ src: w, tgt: hit.primary, alt: (hit.alternatives || []).slice(0, 2) });
        }
      } else {
        translatedPieces.push(w);
      }
    }

    return {
      offlineFallback: true,
      sourceText: text,
      translatedText: translatedPieces.join(" "),
      detectedLang: isTr ? "tr" : "en",
      targetLang: isTr ? "en" : "tr",
      alternatives: [],
      sentencePairs: [],
      detectedPhrases,
      offlineGlossary: glossary.slice(0, 20),
    };
  }

  async function translateSentence(text, sl = "auto", tl = "tr") {
    const clean = (text || "").trim();
    if (!clean) return null;

    let actualSl = sl;
    let actualTl = tl;
    if (sl === "auto") {
      const det = detectDirection(clean, "auto");
      actualSl = det.sl;
      actualTl = det.tl;
    }

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      return buildOfflineSentenceFallback(clean, actualSl);
    }

    let res = null;
    try {
      res = await fetchGoogleTranslate(clean, actualSl, actualTl);
    } catch (_) {
      const mm = await fetchMyMemoryFallback(clean, actualSl, actualTl);
      if (mm && mm.primaryTranslation) {
        res = {
          primaryTranslation: mm.primaryTranslation,
          detectedLang: actualSl === "tr" ? "tr" : "en",
          targetLang: actualTl,
          alternatives: mm.alternatives,
          sentencePairs: [{ src: clean, tgt: mm.primaryTranslation }],
        };
      } else {
        return buildOfflineSentenceFallback(clean, actualSl);
      }
    }

    const detectedPhrases = detectPhrasesInSentence(clean + " " + (res.primaryTranslation || ""));

    return {
      offlineFallback: false,
      sourceText: clean,
      translatedText: res.primaryTranslation,
      detectedLang: res.detectedLang,
      targetLang: res.targetLang,
      alternatives: res.alternatives || [],
      sentencePairs: res.sentencePairs || [],
      detectedPhrases,
      offlineGlossary: [],
    };
  }

  function getSuggestions(prefix) {
    const q = normalizeText(prefix);
    const qL = lemmatizeEnglishPhrase(prefix);
    if (!q || q.length < 2) return [];

    const out = [];
    const seen = new Set();

    // 1. Curated idioms/proverbs/phrasal verbs (top 3)
    const { all } = getAllLocalEntries();
    for (const item of all) {
      const enN = normalizeText(item.en);
      const trN = normalizeText(item.tr);
      if (enN.startsWith(q) || enN.includes(" " + q) || enN.startsWith(qL) || trN.startsWith(q)) {
        const text = enN.includes(q) || enN.startsWith(qL) ? item.en : item.tr.split("•")[0].split("/")[0].trim();
        const key = text.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          out.push({
            text,
            sub: enN.includes(q) || enN.startsWith(qL) ? item.tr.split("•")[0].trim() : item.en,
            badge:
              item.kind === "proverb"
                ? "Atasözü"
                : item.kind === "phrasal"
                ? "Deyimsel Fiil"
                : item.kind === "expression"
                ? "Kalıp"
                : "Deyim",
          });
        }
      }
      if (out.length >= 3) break;
    }

    // 2. 33,000+ Offline English & Turkish Dictionary prefix matches (instant O(log N) binary search!)
    ensureOfflineIndexes();
    const enPref = binarySearchPrefix(enKeys, q, 6);
    for (const w of enPref) {
      if (out.length >= 8) break;
      if (seen.has(w)) continue;
      seen.add(w);
      const parsed = parseOfflineEnEntry(w);
      if (parsed) {
        out.push({
          text: w,
          sub: [parsed.primary, ...parsed.alternatives.slice(0, 2)].join(", "),
          badge: "Sözlük",
        });
      }
    }

    if (out.length < 8) {
      const trPref = binarySearchPrefix(trKeys, q, 5);
      for (const tk of trPref) {
        if (out.length >= 8) break;
        const hits = trIndex.get(tk);
        if (!hits || !hits.length) continue;
        const disp = hits[0].tr;
        if (seen.has(disp.toLowerCase())) continue;
        seen.add(disp.toLowerCase());
        out.push({
          text: disp,
          sub: hits.slice(0, 3).map((h) => h.en).join(", "),
          badge: "Tr → İng",
        });
      }
    }

    return out;
  }

  function getOfflineStats() {
    ensureOfflineIndexes();
    const { all } = getAllLocalEntries();
    return {
      words: enKeys.length,
      phrases: all.length,
      turkishTerms: trIndex.size,
    };
  }

  window.DictEngine = {
    lookupWord,
    translateSentence,
    searchLocalDatabase,
    getAllLocalEntries,
    getSuggestions,
    getOfflineStats,
    normalizeText,
  };
})();
