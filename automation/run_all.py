#!/usr/bin/env python3
"""
run_all.py
Master orchestrator — runs all automation tasks sequentially.

Usage:
  cd automation
  python run_all.py
"""

import subprocess
import sys
import os
from pathlib import Path

BASE = Path(__file__).parent


def run(cmd: str, desc: str, cwd: str = None) -> None:
    print(f"\n{'='*60}")
    print(f"▶  {desc}")
    print(f"{'='*60}")
    result = subprocess.run(cmd, shell=True, cwd=cwd or str(BASE))
    if result.returncode != 0:
        print(f"\n❌ FAILED: {desc} (exit code {result.returncode})")
        sys.exit(result.returncode)
    print(f"✅ Done: {desc}")


if __name__ == "__main__":
    print("🚀 KlugMed Automation — Starting all tasks\n")

    # 1. Generate agents JSON
    run(
        f"{sys.executable} agents/generate_agents.py --output ../final_agents_generated.json",
        "Generate n8n Agents JSON (final_agents.json style)",
    )

    # 2. (Optional) Deploy to n8n if N8N_URL is set
    n8n_url = os.getenv("N8N_URL", "")
    if n8n_url:
        run(
            f"{sys.executable} workflows/deploy_n8n_workflow.py "
            f"--file ../final_agents_generated.json --n8n-url {n8n_url}",
            "Deploy Workflows to n8n",
        )
    else:
        print("\n⏭  Skipping n8n deploy (N8N_URL not set in .env)")

    # 3. Run a test email
    api_token = os.getenv("API_TOKEN", "")
    admin_email = os.getenv("ADMIN_EMAIL", "")
    if api_token and admin_email:
        run(
            f"{sys.executable} email/email_via_api.py "
            f'--to {admin_email} --subject "KlugMed Automation Test" '
            f'--message "Automation test run completed successfully."',
            "Send Test Email via API",
        )
    else:
        print("\n⏭  Skipping test email (API_TOKEN or ADMIN_EMAIL not set)")

    print("\n" + "="*60)
    print("🎉 All automation tasks completed successfully!")
    print("="*60)
