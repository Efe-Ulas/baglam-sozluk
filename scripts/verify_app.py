"""Verify all deliverables: database audit, web assets integrity, Windows EXE, and Android APK."""
import os
import re
import zipfile

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST_DIR = os.path.join(BASE_DIR, "dist")


def check_js_data():
    files = {
        "idioms": os.path.join(BASE_DIR, "web", "js", "data_idioms.js"),
        "proverbs": os.path.join(BASE_DIR, "web", "js", "data_proverbs.js"),
        "phrasal": os.path.join(BASE_DIR, "web", "js", "data_phrasal.js"),
    }
    seen = {}
    issues = []
    total = 0
    for name, path in files.items():
        with open(path, "r", encoding="utf-8") as f:
            txt = f.read()
        entries = re.findall(r'\{\s*en:\s*"([^"]+)",\s*tr:\s*"([^"]+)",([^\n]+)\}', txt)
        print(f"Dataset {name}: {len(entries)} entries")
        assert len(entries) >= 75, f"Dataset {name} too small!"
        for en, tr, rest in entries:
            total += 1
            k = en.lower().strip()
            if k in seen:
                issues.append(("DUP", en, name, seen[k]))
            seen[k] = name
            if 'alt: "' in rest:
                issues.append(("ALT_STR", en, name))
            if "exEn:" not in rest or "exTr:" not in rest:
                issues.append(("NO_EX", en, name))
            if "tags:" not in rest:
                issues.append(("NO_TAGS", en, name))
    assert "go platinum" in seen, "go platinum missing!"
    assert not issues, f"Database audit issues: {issues}"
    print(f"Database audit PASSED: {total} unique phrase entries, 0 duplicates, 0 malformed rows.")

    offline_path = os.path.join(BASE_DIR, "web", "js", "data_offline_dict.js")
    assert os.path.exists(offline_path), "data_offline_dict.js missing!"
    with open(offline_path, "r", encoding="utf-8") as f:
        head = f.read(300)
    m = re.search(r"Total EN->TR headwords:\s*(\d+)", head)
    en_count = int(m.group(1)) if m else 0
    assert en_count >= 30000, f"Offline dictionary too small: {en_count}"
    print(f"Offline dictionary verified: {en_count} EN->TR headwords ({os.path.getsize(offline_path)/(1024*1024):.2f} MB raw)")


def check_windows_exe():
    exe = os.path.join(DIST_DIR, "BaglamSozluk.exe")
    assert os.path.exists(exe), "BaglamSozluk.exe missing!"
    size_mb = os.path.getsize(exe) / (1024 * 1024)
    print(f"Windows EXE verified: {exe} ({size_mb:.2f} MB)")


def check_android_apk():
    apk = os.path.join(DIST_DIR, "BaglamSozluk.apk")
    assert os.path.exists(apk), "BaglamSozluk.apk missing!"
    size_kb = os.path.getsize(apk) / 1024.0
    with zipfile.ZipFile(apk, "r") as zf:
        names = set(zf.namelist())
    required = [
        "AndroidManifest.xml",
        "classes.dex",
        "resources.arsc",
        "assets/web/index.html",
        "assets/web/css/styles.css",
        "assets/web/js/app.js",
        "assets/web/js/api.js",
        "assets/web/js/bridge.js",
        "assets/web/js/data_offline_dict.js",
        "assets/web/js/data_idioms.js",
        "assets/web/js/data_proverbs.js",
        "assets/web/js/data_phrasal.js",
        "assets/web/assets/icon.png",
    ]
    missing = [r for r in required if r not in names]
    assert not missing, f"APK missing required files: {missing}"
    has_sig = any(n.startswith("META-INF/") and n.endswith(".RSA") for n in names)
    print(f"Android APK verified: {apk} ({size_kb:.1f} KB), entries={len(names)}, v1_sig={has_sig}")


if __name__ == "__main__":
    check_js_data()
    check_windows_exe()
    check_android_apk()
    print("ALL VERIFICATIONS PASSED!")
