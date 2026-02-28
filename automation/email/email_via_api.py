#!/usr/bin/env python3
"""
email_via_api.py
Send email via the KlugMed /api/v1/email-send backend endpoint.

The backend accepts:
  POST /api/v1/email-send
  Body: { "to": "email@example.com", "message": "...", "subject": "..." }

Usage:
  python email_via_api.py --to user@example.com --message "Hello!" --subject "Test"
"""

import requests
import argparse
import os
import sys
from pathlib import Path

# Load .env if present
env_path = Path(__file__).parent.parent.parent / ".env"
if env_path.exists():
    with open(env_path) as f:
        for line in f:
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                key, _, val = line.partition("=")
                os.environ.setdefault(key.strip(), val.strip())

API_BASE = os.getenv("API_BASE", "http://localhost:5001")
API_TOKEN = os.getenv("API_TOKEN", "")


def send_email_via_api(to_email: str, message: str, subject: str = "Message from KlugMed") -> dict:
    """
    Sends email via the KlugMed backend /api/v1/email-send endpoint.

    Args:
        to_email: Recipient email address
        message: Email body
        subject: Email subject

    Returns:
        API response dict
    """
    headers = {"Content-Type": "application/json"}
    if API_TOKEN:
        headers["Authorization"] = f"Bearer {API_TOKEN}"

    payload = {
        "to": to_email,
        "message": message,
        "subject": subject,
    }

    url = f"{API_BASE}/api/v1/email-send"
    print(f"📧 Sending email via API: {url}")
    print(f"   To: {to_email}")
    print(f"   Subject: {subject}")

    try:
        resp = requests.post(url, json=payload, headers=headers, timeout=30)
        resp.raise_for_status()
        data = resp.json()
        print(f"✅ Email sent: {data}")
        return data
    except requests.exceptions.ConnectionError:
        print(f"❌ Cannot connect to server at {API_BASE}. Is the backend running?")
        sys.exit(1)
    except requests.exceptions.HTTPError as e:
        print(f"❌ HTTP Error: {e.response.status_code} — {e.response.text}")
        sys.exit(1)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Send email via KlugMed API")
    parser.add_argument("--to", required=True, help="Recipient email")
    parser.add_argument("--message", required=True, help="Email message body")
    parser.add_argument("--subject", default="Message from KlugMed", help="Email subject")
    args = parser.parse_args()

    send_email_via_api(args.to, args.message, args.subject)
