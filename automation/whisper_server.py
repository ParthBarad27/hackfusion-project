"""
Faster-Whisper STT HTTP Server
Runs on: http://localhost:9000
Used by: MediSync Node.js backend (ollamaTTSService.js)

Endpoints:
  POST /asr          multipart/form-data  { audio: <file> }   → { text, language, duration }
  POST /asr/json     application/json     { audio_b64: "..." } → { text, language, duration }
  GET  /health       health check
  GET  /models       list available model sizes

Model sizes (auto-downloaded on first use from HuggingFace):
  tiny   ~75 MB  — fastest, least accurate
  base   ~145 MB — good balance          ← DEFAULT
  small  ~466 MB — more accurate, slower
  medium ~1.5 GB — high accuracy
"""

import os
import io
import base64
import tempfile
import time
from flask import Flask, request, jsonify
from faster_whisper import WhisperModel

app = Flask(__name__)

# ── Config ────────────────────────────────────────────────────────────────────
MODEL_SIZE   = os.environ.get("WHISPER_MODEL", "base")
DEVICE       = "cpu"
COMPUTE_TYPE = "int8"       # int8 = fastest on CPU, float16 needs GPU
LANGUAGE     = os.environ.get("WHISPER_LANGUAGE", "en")   # set "hi" for Hindi
PORT         = int(os.environ.get("WHISPER_PORT", 5003))
# ─────────────────────────────────────────────────────────────────────────────

print(f"⏳ Loading Whisper model '{MODEL_SIZE}' (downloading if first time)...")
_model = WhisperModel(MODEL_SIZE, device=DEVICE, compute_type=COMPUTE_TYPE)
print(f"✅ Whisper model '{MODEL_SIZE}' loaded on {DEVICE.upper()}")


def do_transcribe(audio_path: str, language: str = None) -> dict:
    """Run transcription and return result dict."""
    t0 = time.time()
    segments, info = _model.transcribe(
        audio_path,
        language=language or LANGUAGE,
        beam_size=5,
        vad_filter=True,         # skip silent sections
        vad_parameters={"min_silence_duration_ms": 300}
    )
    text = " ".join(seg.text.strip() for seg in segments).strip()
    elapsed = round(time.time() - t0, 2)

    return {
        "text": text,
        "language": info.language,
        "language_probability": round(info.language_probability, 3),
        "duration": round(info.duration, 2),
        "processing_time_sec": elapsed
    }


# ── Routes ────────────────────────────────────────────────────────────────────

@app.route("/", methods=["GET"])
def index():
    return jsonify({
        "service": "Faster-Whisper STT Server",
        "status": "ok",
        "model": MODEL_SIZE,
        "device": DEVICE,
        "endpoints": ["/health", "/models", "/asr", "/asr/json"]
    })


@app.route("/health", methods=["GET"])
def health():
    return jsonify({
        "status": "ok",
        "model": MODEL_SIZE,
        "device": DEVICE,
        "compute_type": COMPUTE_TYPE,
        "default_language": LANGUAGE
    })


@app.route("/models", methods=["GET"])
def models():
    return jsonify({
        "available": ["tiny", "base", "small", "medium", "large-v3"],
        "active": MODEL_SIZE,
        "note": "Change WHISPER_MODEL env var and restart to switch models"
    })


@app.route("/asr", methods=["POST"])
def transcribe_file():
    """
    Accepts multipart/form-data with an 'audio' file field.
    Supports: .webm, .mp3, .wav, .ogg, .m4a, .flac
    """
    if "audio" not in request.files:
        return jsonify({"error": "No 'audio' file in request"}), 400

    audio_file = request.files["audio"]
    language   = request.form.get("language", None)

    # Preserve original extension so ffmpeg/av decodes correctly
    filename  = audio_file.filename or "audio.webm"
    suffix    = os.path.splitext(filename)[-1] or ".webm"

    with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
        audio_file.save(tmp.name)
        tmp_path = tmp.name

    try:
        result = do_transcribe(tmp_path, language)
    except Exception as e:
        return jsonify({"error": str(e)}), 500
    finally:
        os.unlink(tmp_path)

    return jsonify(result)


@app.route("/asr/json", methods=["POST"])
def transcribe_base64():
    """
    Accepts JSON body: { "audio_b64": "<base64 encoded audio>", "format": "webm", "language": "en" }
    Useful when sending audio from browser as base64 string.
    """
    body      = request.get_json(force=True)
    audio_b64 = body.get("audio_b64", "")
    fmt       = body.get("format", "webm")
    language  = body.get("language", None)

    if not audio_b64:
        return jsonify({"error": "audio_b64 field is required"}), 400

    audio_bytes = base64.b64decode(audio_b64)

    with tempfile.NamedTemporaryFile(suffix=f".{fmt}", delete=False) as tmp:
        tmp.write(audio_bytes)
        tmp_path = tmp.name

    try:
        result = do_transcribe(tmp_path, language)
    except Exception as e:
        return jsonify({"error": str(e)}), 500
    finally:
        os.unlink(tmp_path)

    return jsonify(result)


if __name__ == "__main__":
    print(f"🎙  Faster-Whisper STT Server starting on http://localhost:{PORT}")
    print(f"   Model   : {MODEL_SIZE}  ({DEVICE.upper()} / {COMPUTE_TYPE})")
    print(f"   Language: {LANGUAGE}  (override per-request with ?language= param)")
    print(f"   Endpoint: POST http://localhost:{PORT}/asr   (multipart file upload)")
    app.run(host="0.0.0.0", port=PORT, debug=False)
