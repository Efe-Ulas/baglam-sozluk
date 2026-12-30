"""Bağlam Sözlük — Windows Masaüstü Uygulaması (Edge WebView2 + Pocket TTS female-3 + Doğal EN Telaffuz)."""
import atexit
import base64
import glob
import json
import os
import subprocess
import sys
import threading
import urllib.parse
import urllib.request
import webview


def get_resource_path(rel_path: str) -> str:
    if hasattr(sys, "_MEIPASS"):
        return os.path.join(sys._MEIPASS, rel_path)
    base = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    return os.path.join(base, rel_path)


def get_storage_dir() -> str:
    appdata = os.environ.get("APPDATA") or os.path.expanduser("~")
    folder = os.path.join(appdata, "BaglamSozluk")
    os.makedirs(folder, exist_ok=True)
    return folder


def find_pocket_tts_python() -> str | None:
    """Locate a Python interpreter that has pocket_tts_turkish installed (e.g. uv cache env)."""
    candidates = []
    localapp = os.environ.get("LOCALAPPDATA", "")
    if localapp:
        uv_envs = glob.glob(os.path.join(localapp, "uv", "cache", "environments-v2", "*"))
        for env_dir in uv_envs:
            py = os.path.join(env_dir, "Scripts", "python.exe")
            pkg = os.path.join(env_dir, "Lib", "site-packages", "pocket_tts_turkish")
            if os.path.isfile(py) and os.path.isdir(pkg):
                candidates.append(py)
    if candidates:
        return candidates[0]
    # Also check current Python if running unfrozen
    if not getattr(sys, "frozen", False):
        try:
            import importlib.util
            if importlib.util.find_spec("pocket_tts_turkish"):
                return sys.executable
        except Exception:
            pass
    return None


class PocketTtsManager:
    """Manages a persistent warm Pocket TTS Turkish (female_3) worker process."""

    def __init__(self):
        self._lock = threading.Lock()
        self._proc = None
        self._ready = False
        self._voice = "female_3"
        self._failed = False
        self._cache = {}
        self._worker_script = get_resource_path(os.path.join("windows", "pocket_tts_worker.py"))
        atexit.register(self.shutdown)

    def start_background_warmup(self):
        t = threading.Thread(target=self._warmup, daemon=True)
        t.start()

    def _warmup(self):
        py = find_pocket_tts_python()
        if not py or not os.path.isfile(self._worker_script):
            self._failed = True
            return
        try:
            creationflags = subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0
            env = os.environ.copy()
            env["PYTHONIOENCODING"] = "utf-8"
            proc = subprocess.Popen(
                [py, self._worker_script],
                stdin=subprocess.PIPE,
                stdout=subprocess.PIPE,
                stderr=subprocess.DEVNULL,
                text=True,
                encoding="utf-8",
                bufsize=1,
                env=env,
                creationflags=creationflags,
            )
            ready_line = proc.stdout.readline()
            if ready_line:
                info = json.loads(ready_line)
                if info.get("ready"):
                    with self._lock:
                        self._proc = proc
                        self._voice = info.get("voice", "female_3")
                        self._ready = True
                    return
            proc.terminate()
            self._failed = True
        except Exception:
            self._failed = True

    def status(self) -> dict:
        return {
            "pocketReady": self._ready,
            "pocketVoice": self._voice if self._ready else None,
            "pocketFailed": self._failed,
        }

    def speak(self, text: str) -> dict:
        clean = (text or "").strip()
        if not clean:
            return {"ok": False, "error": "empty"}
        key = clean.lower()
        if key in self._cache:
            return {"ok": True, "dataUrl": self._cache[key], "voice": self._voice}
        if not self._ready or self._proc is None or self._proc.poll() is not None:
            return {"ok": False, "error": "Pocket TTS hazırlanıyor"}
        with self._lock:
            try:
                payload = json.dumps({"text": clean[:400], "voice": "female_3"}, ensure_ascii=False)
                self._proc.stdin.write(payload + "\n")
                self._proc.stdin.flush()
                resp_line = self._proc.stdout.readline()
                if not resp_line:
                    self._ready = False
                    return {"ok": False, "error": "Worker yanıt vermedi"}
                res = json.loads(resp_line)
                if res.get("ok") and res.get("dataUrl"):
                    if len(self._cache) > 64:
                        self._cache.pop(next(iter(self._cache)))
                    self._cache[key] = res["dataUrl"]
                return res
            except Exception as exc:
                return {"ok": False, "error": str(exc)}

    def shutdown(self):
        proc = self._proc
        self._proc = None
        self._ready = False
        if proc and proc.poll() is None:
            try:
                proc.stdin.write('{"cmd":"quit"}\n')
                proc.stdin.flush()
                proc.wait(timeout=2)
            except Exception:
                try:
                    proc.terminate()
                except Exception:
                    pass


class DesktopApi:
    """CORS-free HTTP, Pocket TTS (female_3) for TR, native EN-US/EN-GB audio, and storage."""

    def __init__(self, pocket_mgr: PocketTtsManager):
        self._store_dir = get_storage_dir()
        self._pocket = pocket_mgr

    def http_get(self, url: str) -> dict:
        try:
            req = urllib.request.Request(
                url,
                headers={
                    "User-Agent": "BaglamSozluk/1.1 (Windows Desktop; https://github.com/baglamsozluk)",
                    "Accept": "application/json, text/plain, */*",
                    "Accept-Language": "tr-TR,tr;q=0.9,en-US;q=0.8,en;q=0.7",
                },
            )
            with urllib.request.urlopen(req, timeout=11) as resp:
                raw = resp.read().decode("utf-8", errors="replace")
                return {"ok": True, "body": raw}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def speak_pocket_tr(self, text: str) -> dict:
        return self._pocket.speak(text)

    def get_tts_status(self) -> dict:
        return self._pocket.status()

    def fetch_tts_audio(self, text: str, lang: str = "en-US") -> dict:
        """Fetch crisp native-accent MP3 audio for en-US, en-GB, or tr."""
        try:
            low = (lang or "en-US").lower().replace("_", "-")
            if low.startswith("tr"):
                tl = "tr"
            elif low.startswith("en-gb"):
                tl = "en-GB"
            else:
                tl = "en-US"
            q = urllib.parse.quote((text or "").strip()[:190])
            url = f"https://translate.googleapis.com/translate_tts?client=gtx&ie=UTF-8&tl={tl}&q={q}"
            req = urllib.request.Request(
                url,
                headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"},
            )
            with urllib.request.urlopen(req, timeout=10) as resp:
                mp3_bytes = resp.read()
                b64 = base64.b64encode(mp3_bytes).decode("ascii")
                return {"ok": True, "dataUrl": "data:audio/mpeg;base64," + b64, "lang": tl}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def save_data(self, key: str, value: str) -> dict:
        try:
            safe_key = "".join(c for c in str(key) if c.isalnum() or c in ("_", "-"))
            path = os.path.join(self._store_dir, f"{safe_key}.json")
            with open(path, "w", encoding="utf-8") as f:
                f.write(value)
            return {"ok": True}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def load_data(self, key: str):
        try:
            safe_key = "".join(c for c in str(key) if c.isalnum() or c in ("_", "-"))
            path = os.path.join(self._store_dir, f"{safe_key}.json")
            if os.path.exists(path):
                with open(path, "r", encoding="utf-8") as f:
                    return f.read()
            return None
        except Exception:
            return None

    def copy_text(self, text: str) -> dict:
        try:
            import tkinter as tk
            root = tk.Tk()
            root.withdraw()
            root.clipboard_clear()
            root.clipboard_append(text)
            root.update()
            root.destroy()
            return {"ok": True}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}


def main():
    web_index = get_resource_path(os.path.join("web", "index.html"))
    icon_path = get_resource_path(os.path.join("windows", "icon.ico"))

    pocket_mgr = PocketTtsManager()
    pocket_mgr.start_background_warmup()

    api = DesktopApi(pocket_mgr)
    webview.create_window(
        title="Bağlam Sözlük — Reklamsız İngilizce-Türkçe Sözlük & Çeviri",
        url=web_index,
        js_api=api,
        width=1140,
        height=760,
        min_size=(420, 620),
        background_color="#F7F4EE",
        text_select=True,
    )
    start_kwargs = {"http_server": True, "debug": False}
    if os.path.exists(icon_path):
        start_kwargs["icon"] = icon_path
    try:
        webview.start(**start_kwargs)
    finally:
        pocket_mgr.shutdown()


if __name__ == "__main__":
    main()
