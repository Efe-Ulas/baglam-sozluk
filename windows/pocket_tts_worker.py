"""Persistent warm worker for Pocket TTS Turkish (female_3) over JSON stdin/stdout.

Runs inside the cached uv environment containing pocket-tts-turkish + torch so
BaglamSozluk.exe stays compact (~15 MB) while speaking Turkish in Pocket TTS female_3.
"""
import base64
import io
import json
import sys
import wave
import numpy as np


def patch_sentencepiece_utf8():
    """Work around Windows non-ASCII paths (e.g. 'Ulaş') in C++ SentencePieceProcessor."""
    import sentencepiece

    orig_load = sentencepiece.SentencePieceProcessor.LoadFromFile

    def _safe_load(self, filename):
        try:
            with open(filename, "rb") as f:
                data = f.read()
            return self.LoadFromSerializedProto(data)
        except Exception:
            return orig_load(self, filename)

    sentencepiece.SentencePieceProcessor.LoadFromFile = _safe_load


def float32_to_wav_b64(audio: np.ndarray, sample_rate: int) -> str:
    clipped = np.clip(audio, -1.0, 1.0)
    pcm16 = (clipped * 32767.0).astype(np.int16)
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(int(sample_rate))
        wf.writeframes(pcm16.tobytes())
    return "data:audio/wav;base64," + base64.b64encode(buf.getvalue()).decode("ascii")


def emit(obj: dict):
    sys.stdout.write(json.dumps(obj, ensure_ascii=False) + "\n")
    sys.stdout.flush()


def main():
    try:
        patch_sentencepiece_utf8()
        from pocket_tts_turkish import TurkishTTS

        tts = TurkishTTS.from_pretrained()
        voice = "female_3" if "female_3" in tts.voices else tts.default_voice
        # Pre-warm voice prompt encoding so first user click is fast
        tts._voice_state(voice)
        emit({"ready": True, "voice": voice, "sample_rate": tts.sample_rate})
    except Exception as exc:
        emit({"ready": False, "error": f"{type(exc).__name__}: {exc}"})
        return

    for raw_line in sys.stdin:
        line = raw_line.strip()
        if not line:
            continue
        try:
            req = json.loads(line)
            if req.get("cmd") == "quit":
                break
            text = (req.get("text") or "").strip()
            req_voice = req.get("voice") or voice
            if not text:
                emit({"ok": False, "error": "empty text"})
                continue
            wav = tts.generate(text, voice=req_voice, seed=42)
            data_url = float32_to_wav_b64(wav, tts.sample_rate)
            emit({"ok": True, "dataUrl": data_url, "voice": req_voice})
        except Exception as exc:
            emit({"ok": False, "error": f"{type(exc).__name__}: {exc}"})


if __name__ == "__main__":
    main()
