#!/usr/bin/env python3
"""
KlugMed Python Automation Service
===================================
Run this file to start the full automation system:
    cd automation
    python service.py

What it starts:
  1. AutomationScheduler  — background jobs (refill reminders, low stock scans, daily reports)
  2. ChatListener         — polls /chat/history every 5s, routes to agents
  3. Heartbeat loop       — keeps the process alive and shows system status
"""

import sys
import os
import signal
import threading
import time
from datetime import datetime

# ══════════════════════════════════════════════════════════
# HOW TO RUN KLUGMED AUTOMATION AGENT
# ══════════════════════════════════════════════════════════
# 
# OPTION A — Quick start (recommended):
#   cd automation
#   pip install -r requirements.txt
#   python service.py
#
# OPTION B — Start both backend + agent together (from project root):
#   chmod +x run.sh
#   ./run.sh
#
# OPTION C — Test individual agents:
#   cd automation
#   python -m agents.inventory_agent    → test stock check
#   python -m agents.email_agent        → test email sending
#   python core/groq_client.py          → test Groq AI connection
#
# OPTION D — Run end-to-end tests:
#   cd automation
#   python tests/test_full_flow.py
# ══════════════════════════════════════════════════════════

# ─── Ensure automation/ is in Python path ────────────────────────────────────
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

def print_banner():
    print("""
+==================================================================+
|                                                                  |
|   KlugMed Pharmacy Automation Agent                              |
|   -------------------------------------------------------        |
|   Voice + Text -> Groq AI -> Auto Order/Email/WhatsApp           |
|                                                                  |
|   Press Ctrl+C to stop                                           |
+==================================================================+
    """ )

def validate_environment():
    """Quick startup check — warn about missing config."""
    missing = []
    from core.config import GROQ_API_KEY, SMTP_USER, API_BASE_URL
    if not GROQ_API_KEY:
        missing.append("GROQ_API_KEY")
    if not SMTP_USER:
        print("⚠️  WARNING: SMTP_USER not set — email sending will be disabled")
    print(f"✅ API Backend: {API_BASE_URL}")
    if missing:
        print(f"❌ MISSING required config: {', '.join(missing)}")
        print("Please fill out automation/.env and retry.")
        sys.exit(1)

def wait_for_backend(max_retries: int = 10, delay: int = 5):
    """Wait for the Express backend to be reachable before starting agents."""
    from core.api_client import api_client
    print(f"\n🔗 Connecting to KlugMed backend...")
    for attempt in range(1, max_retries + 1):
        if api_client.token:
            print("Backend reachable and authenticated.")
            return
        api_client.login()
        time.sleep(delay)
    print(f"❌ Could not connect to backend after {max_retries} attempts.")
    print(f"   Make sure Express backend is running (npm start) and BOT credentials are in .env")
    sys.exit(1)

def main():
    print_banner()

    # Step 1: Validate config
    validate_environment()

    # Step 2: Wait for backend
    wait_for_backend()

    # Step 3: Start scheduler (background jobs)
    from orchestrator.scheduler import AutomationScheduler
    scheduler = AutomationScheduler()
    scheduler.start()

    # Step 4: Start chat listener in a background thread
    from orchestrator.dispatcher import Dispatcher
    from orchestrator.chat_listener import ChatListener
    from core.config import POLL_INTERVAL_SECONDS

    dispatcher = Dispatcher()
    listener   = ChatListener(dispatcher)

    listener_thread = threading.Thread(
        target=listener.start,
        args=(POLL_INTERVAL_SECONDS,),
        name="ChatListenerThread"
    )
    listener_thread.start()

    # Step 5: Handle graceful shutdown
    def shutdown(signum, frame):
        print(f"\n\n🛑 Shutdown signal received. Stopping KlugMed agent...")
        sys.exit(0)

    signal.signal(signal.SIGINT, shutdown)
    signal.signal(signal.SIGTERM, shutdown)

    # Step 6: Heartbeat loop — keeps process alive
    print(f"💚 System running. Listening for chat messages every {POLL_INTERVAL_SECONDS}s")
    print(f"   Logs: automation/logs/automation.log\n")

    tick = 0
    while True:
        time.sleep(60)
        tick += 1
        now = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        print(f"[{now}] 💚 Heartbeat #{tick} — system running | {listener.total_processed} messages processed")

if __name__ == "__main__":
    main()
