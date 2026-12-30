"""Build a clean, compact, bidirectional 35,000+ word offline EN-TR dictionary (web/js/data_offline_dict.js)
from FreeDict eng-tur.tei and tur-eng.tei.
"""
import json
import os
import re
from collections import defaultdict
import lxml.etree as ET

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_DIR = r"C:\Users\Efe Ulaş\.gemini\antigravity\brain\9354cd0e-e68f-4d18-8163-96ae683d4067\scratch\dict_src"
OUT_JS = os.path.join(BASE_DIR, "web", "js", "data_offline_dict.js")

# Essential modern/everyday words to guarantee crisp top-tier meanings offline
CURATED_ESSENTIALS = {
    "hello": ["i|merhaba;selam"],
    "goodbye": ["i|hoşça kal;güle güle;elveda"],
    "please": ["g|lütfen;rica ederim", "v|memnun etmek;hoşnut etmek"],
    "thank": ["v|teşekkür etmek;şükretmek"],
    "thanks": ["i|teşekkürler;sağ ol"],
    "sorry": ["a|üzgün;özür dilerim;kusura bakma"],
    "yes": ["g|evet;olur"],
    "no": ["g|hayır;yok"],
    "computer": ["n|bilgisayar"],
    "internet": ["n|internet;genel ağ"],
    "phone": ["n|telefon", "v|telefon etmek;aramak"],
    "smartphone": ["n|akıllı telefon"],
    "email": ["n|e-posta", "v|e-posta göndermek"],
    "password": ["n|şifre;parola"],
    "download": ["v|indirmek (dosya)", "n|indirme"],
    "upload": ["v|yüklemek (internete)", "n|yükleme"],
    "application": ["n|uygulama;başvuru;müracaat"],
    "software": ["n|yazılım"],
    "website": ["n|web sitesi;internet sitesi"],
    "search": ["v|aramak;araştırmak", "n|arama;araştırma"],
    "dictionary": ["n|sözlük;lügat"],
    "translate": ["v|çevirmek;tercüme etmek"],
    "translation": ["n|çeviri;tercüme"],
    "pronunciation": ["n|telaffuz;söyleyiş"],
    "sentence": ["n|cümle;tümce;hüküm (hukuk)"],
    "idiom": ["n|deyim"],
    "proverb": ["n|atasözü;özdeyiş"],
    "context": ["n|bağlam;içerik;çerçeve"],
    "meaning": ["n|anlam;mana"],
    "language": ["n|dil;lisan"],
    "english": ["n|İngilizce;İngiliz", "a|İngiliz"],
    "turkish": ["n|Türkçe;Türk", "a|Türk"],
    "airport": ["n|havalimanı;havaalanı"],
    "hospital": ["n|hastane"],
    "pharmacy": ["n|eczane"],
    "medicine": ["n|ilaç;tıp"],
    "doctor": ["n|doktor;hekim"],
    "teacher": ["n|öğretmen;hoca"],
    "student": ["n|öğrenci;talebe"],
    "family": ["n|aile"],
    "mother": ["n|anne;ana;valide"],
    "father": ["n|baba;peder"],
    "sister": ["n|kız kardeş;abla"],
    "brother": ["n|erkek kardeş;ağabey"],
    "friend": ["n|arkadaş;dost"],
    "neighbor": ["n|komşu"],
    "neighbour": ["n|komşu"],
    "breakfast": ["n|kahvaltı"],
    "lunch": ["n|öğle yemeği"],
    "dinner": ["n|akşam yemeği"],
    "kitchen": ["n|mutfak"],
    "recipe": ["n|yemek tarifi;tarif"],
    "weather": ["n|hava durumu;hava"],
    "tomorrow": ["n|yarın"],
    "yesterday": ["n|dün"],
    "today": ["n|bugün"],
    "morning": ["n|sabah"],
    "evening": ["n|akşam"],
    "night": ["n|gece"],
    "weekend": ["n|hafta sonu"],
    "holiday": ["n|tatil;bayram"],
    "vacation": ["n|tatil"],
    "travel": ["v|seyahat etmek;yolculuk yapmak", "n|seyahat;yolculuk"],
    "ticket": ["n|bilet;ceza makbuzu"],
    "hotel": ["n|otel"],
    "market": ["n|pazar;market;piyasa"],
    "price": ["n|fiyat;bedel;ücret"],
    "expensive": ["a|pahalı"],
    "cheap": ["a|ucuz"],
    "healthy": ["a|sağlıklı;sıhhatli"],
    "delicious": ["a|lezzetli;çok güzel (yemek)"],
    "important": ["a|önemli;mühim"],
    "necessary": ["a|gerekli;lazım;zorunlu"],
    "possible": ["a|mümkün;olası"],
    "impossible": ["a|imkânsız;olanaksız"],
    "different": ["a|farklı;değişik"],
    "difficult": ["a|zor;güç"],
    "easy": ["a|kolay;basit"],
    "beautiful": ["a|güzel;hoş;zarif"],
    "wonderful": ["a|harika;muhteşem"],
    "amazing": ["a|inanılmaz;şaşırtıcı;harika"],
    "comfortable": ["a|rahat;konforlu"],
    "tired": ["a|yorgun"],
    "hungry": ["a|aç"],
    "thirsty": ["a|susamış"],
    "happy": ["a|mutlu;sevinçli;neşeli"],
    "sad": ["a|üzgün;hüzünlü"],
    "angry": ["a|kızgın;öfkeli;sinirli"],
    "excited": ["a|heyecanlı"],
    "worried": ["a|endişeli;kaygılı"],
    "patient": ["a|sabırlı", "n|hasta"],
    "patience": ["n|sabır;tahammül"],
    "success": ["n|başarı"],
    "opportunity": ["n|fırsat;imkân"],
    "experience": ["n|deneyim;tecrübe", "v|deneyimlemek;yaşamak"],
    "understand": ["v|anlamak;kavramak"],
    "remember": ["v|hatırlamak;anımsamak"],
    "forget": ["v|unutmak"],
    "learn": ["v|öğrenmek"],
    "study": ["v|ders çalışmak;incelemek", "n|çalışma;araştırma"],
    "practice": ["n|pratik;alıştırma;uygulama", "v|pratik yapmak;alıştırma yapmak"],
    "improve": ["v|geliştirmek;ilerletmek;iyileşmek"],
    "explain": ["v|açıklamak;anlatmak"],
    "decide": ["v|karar vermek"],
    "believe": ["v|inanmak"],
    "hope": ["v|ummak;ümit etmek", "n|umut;ümit"],
    "love": ["v|sevmek;âşık olmak", "n|sevgi;aşk"],
    "help": ["v|yardım etmek", "n|yardım"],
    "need": ["v|ihtiyaç duymak;gerekmek", "n|ihtiyaç;gereksinim"],
    "want": ["v|istemek", "n|istek;ihtiyaç"],
    "think": ["v|düşünmek;sanmak"],
    "know": ["v|bilmek;tanımak"],
    "speak": ["v|konuşmak"],
    "listen": ["v|dinlemek"],
    "read": ["v|okumak"],
    "write": ["v|yazmak"],
    "buy": ["v|satın almak"],
    "sell": ["v|satmak"],
    "pay": ["v|ödemek", "n|ücret;maaş"],
    "save": ["v|biriktirmek;tasarruf etmek;kaydetmek;kurtarmak"],
    "spend": ["v|harcamak;vakit geçirmek"],
    "cook": ["v|yemek pişirmek", "n|aşçı"],
    "clean": ["a|temiz", "v|temizlemek"],
    "open": ["v|açmak", "a|açık"],
    "close": ["v|kapatmak", "a|yakın"],
    "start": ["v|başlamak;başlatmak", "n|başlangıç"],
    "finish": ["v|bitirmek;tamamlamak", "n|bitiş;son"],
    "wait": ["v|beklemek", "n|bekleme"],
    "arrive": ["v|varmak;ulaşmak"],
    "leave": ["v|ayrılmak;bırakmak;terk etmek"],
    "return": ["v|dönmek;geri vermek", "n|dönüş;iade"],
    "change": ["v|değiştirmek;değişmek", "n|değişim;bozuk para"],
    "choose": ["v|seçmek;tercih etmek"],
    "check": ["v|kontrol etmek", "n|kontrol;hesap;çek"],
    "share": ["v|paylaşmak", "n|pay;hisse"],
    "enjoy": ["v|keyif almak;hoşlanmak;tadını çıkarmak"],
    "relax": ["v|rahatlamak;dinlenmek"],
    "sleep": ["v|uyumak", "n|uyku"],
    "wake": ["v|uyanmak;uyandırmak"],
    "walk": ["v|yürümek", "n|yürüyüş"],
    "run": ["v|koşmak;çalıştırmak;işletmek", "n|koşu"],
    "drive": ["v|araba sürmek;kullanmak", "n|sürüş"],
    "fly": ["v|uçmak", "n|sinek"],
    "watch": ["v|izlemek;seyretmek", "n|kol saati"],
    "look": ["v|bakmak;görünmek", "n|bakış;görünüş"],
    "see": ["v|görmek;anlamak"],
    "hear": ["v|duymak;işitmek"],
    "feel": ["v|hissetmek;duymak"],
    "smile": ["v|gülümsemek", "n|gülümseme;tebessüm"],
    "laugh": ["v|gülmek;kahkaha atmak", "n|kahkaha"],
    "cry": ["v|ağlamak;bağırmak", "n|ağlama;çığlık"],
}


def clean_quote(q: str) -> str:
    s = (q or "").strip()
    if not s:
        return ""
    # Remove leading irregular tense hint like "(-stood) anlamak" or "(broke, broken) kırmak"
    s = re.sub(r"^\(\s*-[a-zA-Z,\s-]+\)\s*", "", s)
    # Remove trailing derivative sub-entries glued after period + english word (e.g. "zarif. beautifully güzel bir şekilde.")
    s = re.sub(r"\.\s+[a-zA-Z][a-zA-Z'-]{2,}\s+.*$", "", s)
    # Remove stray leading/trailing punctuation
    s = re.sub(r"^[\s.,;:•-]+|[\s.,;:]+$", "", s)
    s = re.sub(r"\s+", " ", s)
    # Drop broken/garbage entries
    if len(s) < 2 or len(s) > 75:
        return ""
    if s.startswith("bkz.") or s.startswith("bak.") or s.startswith("="):
        return ""
    return s


def guess_pos_tag(quotes: list[str]) -> str:
    """Infer compact POS tag: v=Fiil, n=İsim/Genel, g=Genel."""
    if not quotes:
        return "g"
    verb_count = 0
    for q in quotes[:5]:
        base = re.sub(r"\([^)]*\)", "", q).strip().lower()
        words = base.split()
        if words and (words[-1].endswith("mak") or words[-1].endswith("mek")):
            verb_count += 1
    if verb_count >= max(1, (min(len(quotes), 5) + 1) // 2):
        return "v"
    return "g"


def parse_eng_tur(path: str) -> dict[str, list[str]]:
    tree = ET.parse(path)
    entries = tree.xpath('//*[local-name()="entry"]')
    merged: dict[str, dict[str, list[str]]] = defaultdict(lambda: defaultdict(list))

    for e in entries:
        orths = e.xpath('.//*[local-name()="orth"]/text()')
        if not orths:
            continue
        head = orths[0].strip().lower()
        # Keep clean English words & short common phrases (skip noisy punctuation/abbreviations)
        if not head or len(head) < 2 or len(head) > 36:
            continue
        if not re.match(r"^[a-z][a-z0-9' -]*$", head):
            continue
        if len(head.split()) > 3:
            continue

        raw_quotes = e.xpath('.//*[local-name()="quote"]/text()')
        cleaned = []
        seen_q = set()
        for rq in raw_quotes:
            c = clean_quote(rq)
            if c and c.lower() not in seen_q:
                seen_q.add(c.lower())
                cleaned.append(c)
                if len(cleaned) >= 6:
                    break
        if not cleaned:
            continue

        pos = guess_pos_tag(cleaned)
        bucket = merged[head][pos]
        existing_low = {x.lower() for x in bucket}
        for c in cleaned:
            if c.lower() not in existing_low and len(bucket) < 7:
                bucket.append(c)
                existing_low.add(c.lower())

    out: dict[str, list[str]] = {}
    for head, pos_map in merged.items():
        senses = []
        # Order: g/n first, then v
        for pos in ("n", "a", "g", "v", "i"):
            if pos in pos_map and pos_map[pos]:
                senses.append(f"{pos}|" + ";".join(pos_map[pos]))
        if senses:
            out[head] = senses
    return out


def parse_tur_eng(path: str) -> dict[str, list[str]]:
    tree = ET.parse(path)
    entries = tree.xpath('//*[local-name()="entry"]')
    tr_map: dict[str, list[str]] = defaultdict(list)
    for e in entries:
        orths = e.xpath('.//*[local-name()="orth"]/text()')
        if not orths:
            continue
        tr_word = orths[0].strip().lower()
        if not tr_word or len(tr_word) < 2 or len(tr_word) > 36:
            continue
        raw_quotes = e.xpath('.//*[local-name()="quote"]/text()')
        for rq in raw_quotes:
            c = clean_quote(rq)
            if c and c not in tr_map[tr_word] and len(tr_map[tr_word]) < 6:
                tr_map[tr_word].append(c)
    return dict(tr_map)


def main():
    en_tr = parse_eng_tur(os.path.join(SRC_DIR, "eng-tur.tei"))
    tr_extra = parse_tur_eng(os.path.join(SRC_DIR, "tur-eng.tei"))

    # Merge curated high-frequency essentials cleanly (deduplicating meanings into curated POS slots)
    for word, curated_senses in CURATED_ESSENTIALS.items():
        if word in en_tr:
            merged_senses = []
            seen_terms = set()
            for cs in curated_senses:
                p, rest = cs.split("|", 1)
                terms = [t.strip() for t in rest.split(";") if t.strip()]
                for t in terms:
                    seen_terms.add(t.lower())
                merged_senses.append([p, terms])
            for fs in en_tr[word]:
                fp, frest = fs.split("|", 1)
                fterms = [t.strip() for t in frest.split(";") if t.strip() and t.strip().lower() not in seen_terms]
                if not fterms:
                    continue
                if fp == "v":
                    v_slot = next((x for x in merged_senses if x[0] == "v"), None)
                    if v_slot:
                        for t in fterms:
                            if len(v_slot[1]) < 6:
                                v_slot[1].append(t)
                                seen_terms.add(t.lower())
                    else:
                        merged_senses.append(["v", fterms[:5]])
                        for t in fterms[:5]:
                            seen_terms.add(t.lower())
                else:
                    # Append extra distinct nuances into the first non-verb curated slot
                    nv_slot = next((x for x in merged_senses if x[0] != "v"), None)
                    if nv_slot:
                        for t in fterms:
                            if len(nv_slot[1]) < 6:
                                nv_slot[1].append(t)
                                seen_terms.add(t.lower())
                    else:
                        merged_senses.append([fp, fterms[:5]])
                        for t in fterms[:5]:
                            seen_terms.add(t.lower())
            en_tr[word] = [f"{p}|" + ";".join(ts) for p, ts in merged_senses]
        else:
            en_tr[word] = curated_senses

    # Sort deterministically for optimal gzip/DEFLATE compression!
    sorted_en_tr = dict(sorted(en_tr.items()))
    sorted_tr_extra = dict(sorted(tr_extra.items()))

    js_content = (
        "// Compact Offline English-Turkish Dictionary (FreeDict + Curated Essentials)\n"
        f"// Total EN->TR headwords: {len(sorted_en_tr)} | Extra TR->EN entries: {len(sorted_tr_extra)}\n"
        "window.OFFLINE_DICT = "
        + json.dumps(sorted_en_tr, ensure_ascii=False, separators=(",", ":"))
        + ";\n"
        "window.OFFLINE_TR_EXTRA = "
        + json.dumps(sorted_tr_extra, ensure_ascii=False, separators=(",", ":"))
        + ";\n"
    )

    with open(OUT_JS, "w", encoding="utf-8") as f:
        f.write(js_content)

    raw_mb = os.path.getsize(OUT_JS) / (1024 * 1024)
    import zlib
    comp_kb = len(zlib.compress(js_content.encode("utf-8"), 9)) / 1024.0
    print(f"Generated {OUT_JS}")
    print(f"  EN->TR headwords: {len(sorted_en_tr)}")
    print(f"  Extra TR->EN entries: {len(sorted_tr_extra)}")
    print(f"  Raw size: {raw_mb:.2f} MB | Compressed in APK/EXE: ~{comp_kb:.1f} KB")
    for sample in ["break", "water", "opportunity", "understand", "book", "beautiful", "doctor", "patience", "hospital", "umbrella"]:
        print(f"  [{sample}] -> {sorted_en_tr.get(sample)}")


if __name__ == "__main__":
    main()
