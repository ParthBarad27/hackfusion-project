"""
Download Piper TTS voice models from HuggingFace (rhasspy/piper-voices).

Usage:
  python automation/download_voice.py                    # downloads default (en_US-lessac-medium)
  python automation/download_voice.py en_US-ryan-medium  # specific voice
  python automation/download_voice.py --list             # show all available voices

Models are saved to: automation/piper-voices/
"""

import os
import sys
import urllib.request

BASE_DIR   = os.path.dirname(os.path.abspath(__file__))
VOICES_DIR = os.path.join(BASE_DIR, "piper-voices")
HF_BASE    = "https://huggingface.co/rhasspy/piper-voices/resolve/main"

# ── Popular voices ────────────────────────────────────────────────────────────
VOICES = {
    # English
    "en_US-lessac-medium":    "en/en_US/lessac/medium",     # female, clear — DEFAULT
    "en_US-ryan-medium":      "en/en_US/ryan/medium",       # male, natural
    "en_US-amy-medium":       "en/en_US/amy/medium",        # female, warm
    "en_US-joe-medium":       "en/en_US/joe/medium",        # male, deep
    "en_US-kathleen-low":     "en/en_US/kathleen/low",      # female, fast (low quality)
    "en_GB-alan-medium":      "en/en_GB/alan/medium",       # British male
    # Hindi
    "hi-inltts-medium":       "hi/hi_IN/inltts/medium",     # Hindi (India)
}

DEFAULT_VOICE = "en_US-lessac-medium"


def download_voice(voice_name: str):
    if voice_name not in VOICES:
        print(f"❌ Unknown voice: {voice_name}")
        print(f"   Available: {', '.join(VOICES.keys())}")
        sys.exit(1)

    voice_path = VOICES[voice_name]
    os.makedirs(VOICES_DIR, exist_ok=True)

    # Two files needed: .onnx model + .onnx.json config
    files_to_download = [
        (f"{HF_BASE}/{voice_path}/{voice_name}.onnx",      f"{voice_name}.onnx"),
        (f"{HF_BASE}/{voice_path}/{voice_name}.onnx.json", f"{voice_name}.onnx.json"),
    ]

    for url, filename in files_to_download:
        dest = os.path.join(VOICES_DIR, filename)
        if os.path.isfile(dest):
            print(f"   ✅ Already exists: {filename}")
            continue

        print(f"   ⬇  Downloading {filename} ...")
        print(f"      from: {url}")
        try:
            urllib.request.urlretrieve(url, dest, reporthook=_progress)
            print(f"\n   ✅ Saved to: {dest}")
        except Exception as e:
            print(f"\n   ❌ Failed: {e}")
            if os.path.isfile(dest):
                os.remove(dest)
            sys.exit(1)


def _progress(block_num, block_size, total_size):
    downloaded = block_num * block_size
    if total_size > 0:
        pct = min(100, downloaded * 100 / total_size)
        mb  = downloaded / 1_048_576
        print(f"\r      {pct:.1f}%  ({mb:.1f} MB)", end="", flush=True)


def list_voices():
    print("\nAvailable Piper voices for this project:\n")
    print(f"  {'Voice Name':<30} {'Path':<40} {'Downloaded'}")
    print(f"  {'-'*30} {'-'*40} {'-'*10}")
    for name, path in VOICES.items():
        onnx = os.path.join(VOICES_DIR, f"{name}.onnx")
        downloaded = "✅ yes" if os.path.isfile(onnx) else "⬇  no"
        default = " ← DEFAULT" if name == DEFAULT_VOICE else ""
        print(f"  {name:<30} {path:<40} {downloaded}{default}")
    print()


if __name__ == "__main__":
    args = sys.argv[1:]

    if "--list" in args:
        list_voices()
        sys.exit(0)

    voice = args[0] if args else DEFAULT_VOICE

    print(f"\n🎙  Downloading Piper voice: {voice}")
    print(f"   Destination: {VOICES_DIR}\n")
    download_voice(voice)
    print(f"\n✅ Done! Start the TTS server with:")
    print(f"   python automation/piper_server.py\n")
