"""
Whisper STT HTTP server (port 5003)
Uses faster-whisper for speech-to-text.

POST /transcribe   multipart/form-data  file=<wav>  → {"text": "..."}
POST /transcribe   application/json     {"audio": "<base64>"}  → {"text": "..."}
GET  /             health check
"""

import base64
import io
import logging
import os
import tempfile

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from faster_whisper import WhisperModel

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

MODEL_SIZE   = os.getenv("WHISPER_MODEL", "base")
LANGUAGE     = os.getenv("WHISPER_LANGUAGE", "en")
PORT         = int(os.getenv("WHISPER_PORT", 5003))

logger.info(f"Loading Whisper model '{MODEL_SIZE}' (downloads on first run) …")
model = WhisperModel(MODEL_SIZE, device="cpu", compute_type="int8")
logger.info("Whisper model loaded.")

app = FastAPI(title="Whisper STT Server")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


def transcribe_audio_bytes(audio_bytes: bytes) -> str:
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as f:
        f.write(audio_bytes)
        tmp_path = f.name
    try:
        segments, _ = model.transcribe(tmp_path, language=LANGUAGE, beam_size=5)
        return " ".join(seg.text.strip() for seg in segments)
    finally:
        os.unlink(tmp_path)


@app.get("/")
def health():
    return {"status": "Whisper STT running", "model": MODEL_SIZE, "language": LANGUAGE}


@app.post("/transcribe")
async def transcribe(
    file: UploadFile = File(None),
    language: str = Form(None),
):
    """Accept multipart audio file upload."""
    if file is None:
        raise HTTPException(status_code=400, detail="No audio file provided")

    audio_bytes = await file.read()
    lang = language or LANGUAGE
    text = transcribe_audio_bytes(audio_bytes)
    logger.info(f"Transcribed: {text!r}")
    return {"text": text, "language": lang}


class AudioPayload(BaseModel):
    audio: str  # base64-encoded WAV
    language: str | None = None


@app.post("/transcribe/base64")
def transcribe_base64(payload: AudioPayload):
    """Accept base64-encoded audio (used by the avatar backend)."""
    try:
        audio_bytes = base64.b64decode(payload.audio)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid base64 audio")
    text = transcribe_audio_bytes(audio_bytes)
    logger.info(f"Transcribed (base64): {text!r}")
    return {"text": text}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=PORT)
