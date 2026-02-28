#!/usr/bin/env python3
"""
send_email.py
Send email directly via SMTP — no backend dependency.

Usage:
  python send_email.py --to user@example.com --message "Hello world!" --subject "Test"
  python send_email.py --to user@example.com --html --message "<h1>Hello!</h1>"

Environment variables (or .env file):
  SMTP_HOST     — SMTP server host (default: smtp.gmail.com)
  SMTP_PORT     — SMTP port (default: 587)
  SMTP_USER     — SMTP username / Gmail address
  SMTP_PASS     — SMTP password / Gmail App Password
  FROM_EMAIL    — Sender address (defaults to SMTP_USER)
"""

import smtplib
import argparse
import os
import sys
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from pathlib import Path

# Load .env if present
env_path = Path(__file__).parent.parent / ".env"
if env_path.exists():
    with open(env_path) as f:
        for line in f:
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                key, _, val = line.partition("=")
                os.environ.setdefault(key.strip(), val.strip())

SMTP_HOST = os.getenv("SMTP_HOST", "smtp.gmail.com")
SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
SMTP_USER = os.getenv("SMTP_USER", "")
SMTP_PASS = os.getenv("SMTP_PASS", "")
FROM_EMAIL = os.getenv("FROM_EMAIL", SMTP_USER)


def send_email(to_email: str, message: str, subject: str = "KlugMed Notification", html: bool = False) -> bool:
    """
    Send an email via SMTP.

    Args:
        to_email: Recipient email address
        message: Email body (plain text or HTML)
        subject: Email subject line
        html: If True, send as HTML email

    Returns:
        True on success, raises on failure
    """
    if not SMTP_USER or not SMTP_PASS:
        raise ValueError(
            "SMTP credentials not configured. "
            "Set SMTP_USER and SMTP_PASS environment variables or in automation/.env"
        )

    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"] = FROM_EMAIL
    msg["To"] = to_email

    content_type = "html" if html else "plain"
    msg.attach(MIMEText(message, content_type, "utf-8"))

    print(f"📧 Connecting to {SMTP_HOST}:{SMTP_PORT}...")
    with smtplib.SMTP(SMTP_HOST, SMTP_PORT) as server:
        server.ehlo()
        server.starttls()
        server.login(SMTP_USER, SMTP_PASS)
        server.sendmail(FROM_EMAIL, [to_email], msg.as_string())

    print(f"✅ Email sent successfully to {to_email}")
    print(f"   Subject: {subject}")
    return True


def send_bulk_emails(recipients: list[dict]) -> dict:
    """
    Send emails to multiple recipients.

    Args:
        recipients: List of dicts with keys: to, message, subject, html (optional)

    Returns:
        Dict with success/failure counts
    """
    results = {"sent": 0, "failed": 0, "errors": []}

    for rec in recipients:
        try:
            send_email(
                to_email=rec["to"],
                message=rec["message"],
                subject=rec.get("subject", "KlugMed Notification"),
                html=rec.get("html", False),
            )
            results["sent"] += 1
        except Exception as e:
            results["failed"] += 1
            results["errors"].append({"to": rec["to"], "error": str(e)})
            print(f"❌ Failed to send to {rec['to']}: {e}")

    print(f"\n📊 Result: {results['sent']} sent, {results['failed']} failed")
    return results


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Send email via SMTP")
    parser.add_argument("--to", required=True, help="Recipient email address")
    parser.add_argument("--message", required=True, help="Email body text")
    parser.add_argument("--subject", default="KlugMed Notification", help="Email subject")
    parser.add_argument("--html", action="store_true", help="Send as HTML email")
    args = parser.parse_args()

    try:
        send_email(args.to, args.message, args.subject, args.html)
    except Exception as e:
        print(f"❌ Error: {e}", file=sys.stderr)
        sys.exit(1)
