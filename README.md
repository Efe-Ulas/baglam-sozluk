# Bağlam Sözlük — Reklamsız İngilizce–Türkçe Sözlük & Cümle Çevirisi

**%100 reklamsız**, sıfır takipçili, hem **Android (.apk)** hem **Windows (.exe)** için hazırlanmış kapsamlı İngilizce–Türkçe bağlamsal sözlük, deyim/atasözü kütüphanesi ve cümle çeviri uygulaması.

---

## İndirme (Hazır Kurulum Dosyaları)

En güncel sürümü [**Releases (Sürümler)**](https://github.com/Efe-Ulas/baglam-sozluk/releases/latest) sayfasından doğrudan indirebilirsiniz:

- **Android Telefon İçin:** `BaglamSozluk.apk` *(Android 7.0+ uyumlu, ~1,1 MB, reklamsız)*
- **Windows Bilgisayar İçin:** `BaglamSozluk.exe` *(Kurulum gerektirmez, çift tıklayıp çalıştırın)*

---

## Öne Çıkan Özellikler

- **%100 Reklamsız ve Göz Yormayan Tasarım:** Banner, açılır pencere veya reklam izleyicisi yoktur. Ayarlanabilir yazı boyutu (`A-` / `A+`) ve Aydınlık / Koyu tema desteği sunar.
- **33.000+ Kelimelik Çevrimdışı Sözlük (İnternetsiz Çalışır):**
  - **32.951 İngilizce ↔ Türkçe** kelime ve **1.022 ek Türkçe madde** uygulama içine gömülüdür.
  - Çekim eki ve kök kelime çözümleme (ör. `opportunities → opportunity`, `understood → understand`, `kitaplar → kitap`, `anladım → anlamak`) ile çevrimdışı otomatik tamamlama destekler.
- **Tureng Tarzı Bağlamlı Anlamlar & Otomatik Deyim Tespiti:**
  - İsim, fiil, sıfat, zarf gibi türlere göre ayrılmış tüm alternatif karşılıklar, nüans ipuçları, kullanım sıklığı ve eş/zıt anlamlılar.
  - **443 özenle seçilmiş deyim, atasözü, phrasal verb ve günlük kalıp** çevrimdışı erişilebilir (ör. `go platinum` → *satış rekorları kırmak / zirveye çıkmak*).
  - Listede olmayan çok kelimeli İngilizce deyimler için canlı **Wiktionary Deyim Motoru** düz kelime çevirisi hatalarını önler.
- **Doğal Sesli Telaffuz & Durdurma Kontrolü:**
  - 🇺🇸 Amerikan İngilizcesi (`en-US`), 🇬🇧 İngiliz İngilizcesi (`en-GB`), 🐢 Yavaş Telaffuz (`0.65x`) ve 🇹🇷 Türkçe seslendirme.
  - Windows sürümünde Türkçe seslendirmeler için yerel **Pocket TTS (`female_3`)** desteği dâhildir.
  - Cümle çevirisinde seslendirmeyi anında kesen **`⏹ Durdur`** butonu bulunur.
- **Cümle & Paragraf Çevirisi:** Doğal çeviri, alternatif söyleyişler, cümle içinde geçen deyimleri otomatik yakalama, tıklanabilir kelime analizi ve internetsiz kelime-bazlı çözümleme.
- **Kelime Defterim & Çalışma Kartları (Flashcards):** Beğenilen kelime ve deyimleri kaydetme ve kart çevirme moduyla tekrar etme.

---

## Android Telefona Kurulum

1. [Releases](https://github.com/Efe-Ulas/baglam-sozluk/releases/latest) sayfasından `BaglamSozluk.apk` dosyasını indirin veya telefona aktarın.
2. Dosyaya dokunun; *"Bu kaynaktan uygulama yüklemeye izin ver"* uyarısı çıkarsa izin verip **Yükle** deyin.
3. Uygulama yalnızca çevrimiçi sözlük ve çeviri sorguları için `INTERNET` izni ister; kamera, rehber veya konum izni talep etmez.

---

## Kaynak Koddan Derleme

```powershell
# 1. Uygulama simgelerini üret (Android mipmap PNG + Windows BMP ICO)
python scripts/generate_icons.py

# 2. Windows masaüstü uygulamasını derle (dist/BaglamSozluk.exe)
python windows/build_windows.py

# 3. Android imzalı APK derle (dist/BaglamSozluk.apk)
python android/build_apk.py
```

---

## Proje Yapısı

```text
├── web/                        # Ortak arayüz (HTML, CSS, JS) ve çevrimdışı sözlük verileri
│   ├── index.html
│   ├── css/styles.css
│   └── js/
│       ├── api.js              # Çevrimiçi + 33k çevrimdışı sözlük & Wiktionary deyim motoru
│       ├── app.js              # Sözlük, Cümle Çevirisi, Deyim Rehberi, Kelime Defteri
│       ├── bridge.js           # Android / Windows / Web ortak ses ve ağ köprüsü
│       ├── data_offline_dict.js
│       ├── data_idioms.js
│       ├── data_proverbs.js
│       └── data_phrasal.js
├── android/                    # Native Android WebView + TTS uygulaması ve APK derleyici
├── windows/                    # Windows Edge WebView2 + Pocket TTS (female_3) sarmalayıcı
└── scripts/                    # Simge üretici, çevrimdışı sözlük derleyici ve doğrulama araçları
```
