import os, sys, argparse
from pathlib import Path
from core.groq_client import GroqClient

SUPPORTED_FORMATS = [".wav", ".mp3", ".m4a", ".webm", ".ogg", ".flac"]
MAX_FILE_SIZE_MB = 25


class VoiceProcessor:
    def __init__(self):
        self.groq = GroqClient()
        print(f"[VoiceProcessor] Ready. Supported formats: {SUPPORTED_FORMATS}")

    def transcribe_file(self, file_path: str) -> str:
        if not os.path.exists(file_path):
            print(f"[VoiceProcessor] File not found: {file_path}")
            return ""
        ext = os.path.splitext(file_path)[1].lower()
        if ext not in SUPPORTED_FORMATS:
            print(f"[VoiceProcessor] Unsupported file type: {ext}")
            return ""
        size = os.path.getsize(file_path) / (1024 * 1024)
        if size > MAX_FILE_SIZE_MB:
            print(f"[VoiceProcessor] File too large: {size:.2f}MB (max {MAX_FILE_SIZE_MB}MB)")
            return ""
        audio_bytes = open(file_path, "rb").read()
        text = self.groq.transcribe(audio_bytes, filename=Path(file_path).name)
        print(f"[VoiceProcessor] Transcribed: {text[:100]}...")
        return text

    def transcribe_bytes(self, audio_bytes: bytes, filename: str = "recording.webm") -> str:
        if len(audio_bytes) == 0:
            return ""
        try:
            return self.groq.transcribe(audio_bytes, filename=filename)
        except Exception as e:
            print(f"[VoiceProcessor] Transcription failed: {e}")
            return ""

    def process_voice_intent(self, audio_bytes: bytes, filename: str = "recording.webm") -> dict:
        transcribed_text = self.transcribe_bytes(audio_bytes, filename)
        if not transcribed_text:
            return {
                "transcribed_text": "",
                "intent": "",
                "confidence": 0.0,
                "params": {},
                "error": "Could not transcribe audio",
            }
        intent_result = self.groq.classify_intent(transcribed_text)
        intent = intent_result.get("intent", "")
        confidence = intent_result.get("confidence", 0.0)
        print(f"[VoiceProcessor] Voice → '{transcribed_text[:50]}...' → Intent: {intent} ({confidence:.0%})")
        return {
            "transcribed_text": transcribed_text,
            "intent": intent,
            "confidence": confidence,
            "params": intent_result.get("params", {}),
        }

    def process_text_intent(self, text: str) -> dict:
        intent_result = self.groq.classify_intent(text)
        return {
            "transcribed_text": text,
            "intent": intent_result.get("intent", ""),
            "confidence": intent_result.get("confidence", 0.0),
            "params": intent_result.get("params", {}),
        }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="KlugMed Voice Processor")
    parser.add_argument("--file", help="Path to audio file to transcribe")
    parser.add_argument("--text", help="Text to classify intent for")
    args = parser.parse_args()

    vp = VoiceProcessor()

    if args.file:
        result = vp.process_voice_intent(
            audio_bytes=open(args.file, "rb").read(), filename=args.file
        )
        print(f"Transcribed: {result['transcribed_text']}")
        print(f"Intent     : {result['intent']} ({result['confidence']:.0%})")
        print(f"Params     : {result['params']}")

    elif args.text:
        result = vp.process_text_intent(args.text)
        print(f"Text       : {args.text}")
        print(f"Intent     : {result['intent']} ({result['confidence']:.0%})")
        print(f"Params     : {result['params']}")

    else:
        # Interactive test mode
        print("No file or text provided. Use --file or --text to test.")
