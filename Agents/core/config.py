import os
from pathlib import Path
from dotenv import load_dotenv

# Load .env file from automation/ directory
load_dotenv(Path(__file__).parent.parent / '.env')

# ── Groq AI Configuration ─────────────────────────────────────────
GROQ_API_KEY = os.getenv("GROQ_API_KEY", "")
GROQ_MODEL = os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile")
GROQ_WHISPER_MODEL = os.getenv("GROQ_WHISPER_MODEL", "whisper-large-v3")

# ── KlugMed Backend Configuration ─────────────────────────────────
API_BASE_URL = os.getenv("API_BASE_URL", "http://localhost:5000/api/v1")
BOT_USER_EMAIL = os.getenv("BOT_USER_EMAIL", "")
BOT_USER_PASSWORD = os.getenv("BOT_USER_PASSWORD", "")

# ── Email / SMTP Configuration ────────────────────────────────────
SMTP_HOST = os.getenv("SMTP_HOST", "smtp.gmail.com")
SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
SMTP_USER = os.getenv("SMTP_USER", "")
SMTP_PASS = os.getenv("SMTP_PASS", "")
SMTP_FROM_NAME = os.getenv("SMTP_FROM_NAME", "KlugMed Pharmacy")

# ── WhatsApp Configuration ────────────────────────────────────────
WHATSAPP_TOKEN = os.getenv("WHATSAPP_TOKEN", "")
WHATSAPP_PHONE_ID = os.getenv("WHATSAPP_PHONE_ID", "")

# ── Scheduler Configuration ───────────────────────────────────────
POLL_INTERVAL_SECONDS = int(os.getenv("POLL_INTERVAL_SECONDS", "5"))

# ── Validate GROQ_API_KEY on import ──────────────────────────────
if not GROQ_API_KEY:
    raise RuntimeError(
        "GROQ_API_KEY is not set. Please add it to automation/.env\n"
        "Get your key from: https://console.groq.com"
    )


def validate_config():
    """
    Check all required configuration keys and print a summary table.
    Shows first 8 characters of secrets (with ... appended).
    """
    print("\n" + "=" * 70)
    print("KlugMed Automation Config Validation")
    print("=" * 70 + "\n")

    configs = [
        ("GROQ_API_KEY", GROQ_API_KEY, True),
        ("GROQ_MODEL", GROQ_MODEL, False),
        ("GROQ_WHISPER_MODEL", GROQ_WHISPER_MODEL, False),
        ("API_BASE_URL", API_BASE_URL, True),
        ("BOT_USER_EMAIL", BOT_USER_EMAIL, True),
        ("BOT_USER_PASSWORD", BOT_USER_PASSWORD, True),
        ("SMTP_HOST", SMTP_HOST, False),
        ("SMTP_PORT", str(SMTP_PORT), False),
        ("SMTP_USER", SMTP_USER, True),
        ("SMTP_PASS", SMTP_PASS, True),
        ("SMTP_FROM_NAME", SMTP_FROM_NAME, False),
        ("WHATSAPP_TOKEN", WHATSAPP_TOKEN, True),
        ("WHATSAPP_PHONE_ID", WHATSAPP_PHONE_ID, True),
        ("POLL_INTERVAL_SECONDS", str(POLL_INTERVAL_SECONDS), False),
    ]

    print(f"{'Config Key':<25} {'Value':<35} {'Status':<10}")
    print("-" * 70)

    for key, value, is_secret in configs:
        if not value:
            status = "❌ (not set)"
            display_value = "(not set)"
        else:
            status = "✅"
            if is_secret and len(value) > 8:
                display_value = value[:8] + "..."
            else:
                display_value = value if len(value) <= 32 else value[:32] + "..."

        print(f"{key:<25} {display_value:<35} {status:<10}")

    print("\n" + "=" * 70)
    print("Validation complete!")
    print("=" * 70 + "\n")


if __name__ == "__main__":
    validate_config()
