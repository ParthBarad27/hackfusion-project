"""
Piper TTS HTTP Server
Runs on: http://localhost:5500
Used by: MediSync Node.js backend (ollamaTTSService.js)

Endpoints:
  POST /synthesize  { "text": "...", "voice": "en_US-lessac-medium", "speed": 1.0 }
  GET  /voices      list available downloaded voices
  GET  /health      health check
"""

import os
import io
import wave
import tempfile
import subprocess
import glob
from flask import Flask, request, send_file, jsonify

app = Flask(__name__)

# ── Config ────────────────────────────────────────────────────────────────────
BASE_DIR    = os.path.dirname(os.path.abspath(__file__))
VOICES_DIR  = os.path.join(BASE_DIR, "piper-voices")
PIPER_EXE   = os.path.join(
    os.path.expanduser("~"),
    "AppData", "Local", "Programs", "Python", "Python311", "Scripts", "piper.exe"
)
DEFAULT_VOICE = os.environ.get("TTS_VOICE", "en_US-lessac-medium")
PORT          = int(os.environ.get("TTS_PORT", 5002))
# ─────────────────────────────────────────────────────────────────────────────


def get_model_path(voice_name: str) -> str | None:
    """Return .onnx path for a voice name, or None if not downloaded."""
    # exact match first
    exact = os.path.join(VOICES_DIR, f"{voice_name}.onnx")
    if os.path.isfile(exact):
        return exact
    # fuzzy search
    matches = glob.glob(os.path.join(VOICES_DIR, f"*{voice_name}*.onnx"))
    return matches[0] if matches else None


def synthesize_wav(text: str, voice_name: str, speed: float = 1.0) -> bytes:
    """Run piper.exe and return WAV bytes."""
    model_path = get_model_path(voice_name)
    if not model_path:
        raise FileNotFoundError(
            f"Voice model '{voice_name}' not found in {VOICES_DIR}. "
            f"Run: python automation/download_voice.py"
        )

    config_path = model_path + ".json"

    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        out_path = tmp.name

    cmd = [
        PIPER_EXE,
        "--model", model_path,
        "--output_file", out_path,
        "--length_scale", str(1.0 / speed),  # length_scale inverse of speed
    ]
    if os.path.isfile(config_path):
        cmd += ["--config", config_path]

    result = subprocess.run(
        cmd,
        input=text.encode("utf-8"),
        capture_output=True,
        timeout=30
    )

    if result.returncode != 0:
        raise RuntimeError(f"Piper failed: {result.stderr.decode()}")

    with open(out_path, "rb") as f:
        wav_bytes = f.read()

    os.unlink(out_path)
    return wav_bytes


# ── Routes ────────────────────────────────────────────────────────────────────

@app.route("/health", methods=["GET"])
def health():
    voices = [
        os.path.splitext(os.path.basename(f))[0]
        for f in glob.glob(os.path.join(VOICES_DIR, "*.onnx"))
    ]
    return jsonify({
        "status": "ok",
        "piper_exe": os.path.isfile(PIPER_EXE),
        "voices_dir": VOICES_DIR,
        "downloaded_voices": voices,
        "default_voice": DEFAULT_VOICE
    })


@app.route("/voices", methods=["GET"])
def list_voices():
    voices = [
        os.path.splitext(os.path.basename(f))[0]
        for f in glob.glob(os.path.join(VOICES_DIR, "*.onnx"))
    ]
    return jsonify({"voices": voices, "count": len(voices)})


@app.route("/synthesize", methods=["POST"])
def synthesize():
    body  = request.get_json(force=True)
    text  = body.get("text", "").strip()
    voice = body.get("voice", DEFAULT_VOICE)
    speed = float(body.get("speed", 1.0))

    if not text:
        return jsonify({"error": "text field is required"}), 400

    try:
        wav_bytes = synthesize_wav(text, voice, speed)
    except FileNotFoundError as e:
        return jsonify({"error": str(e), "fix": "python automation/download_voice.py"}), 404
    except Exception as e:
        return jsonify({"error": str(e)}), 500

    return send_file(
        io.BytesIO(wav_bytes),
        mimetype="audio/wav",
        as_attachment=False
    )


if __name__ == "__main__":
    os.makedirs(VOICES_DIR, exist_ok=True)
    print(f"🔊 Piper TTS Server starting on http://localhost:{PORT}")
    print(f"   Voices dir : {VOICES_DIR}")
    print(f"   Piper exe  : {PIPER_EXE}  ({'found' if os.path.isfile(PIPER_EXE) else 'NOT FOUND'})")
    voices = glob.glob(os.path.join(VOICES_DIR, "*.onnx"))
    if voices:
        print(f"   Voices     : {[os.path.basename(v) for v in voices]}")
    else:
        print("   ⚠  No voices downloaded yet — run: python automation/download_voice.py")
    app.run(host="0.0.0.0", port=PORT, debug=False)
