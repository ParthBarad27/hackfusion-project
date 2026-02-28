#!/usr/bin/env python3
"""
deploy_n8n_workflow.py
Import/export/activate n8n workflows via the n8n REST API.

Usage:
  # Import final_agents.json into running n8n
  python automation/workflows/deploy_n8n_workflow.py --file final_agents.json

  # List all workflows
  python automation/workflows/deploy_n8n_workflow.py --list

  # Export a workflow by ID
  python automation/workflows/deploy_n8n_workflow.py --export-id <id> --export-out my_workflow.json
"""

import json
import requests
import argparse
import os
import sys
from pathlib import Path

# Load .env
env_path = Path(__file__).parent.parent / ".env"
if env_path.exists():
    with open(env_path) as f:
        for line in f:
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                key, _, val = line.partition("=")
                os.environ.setdefault(key.strip(), val.strip())

N8N_URL = os.getenv("N8N_URL", "http://localhost:5678")
N8N_API_KEY = os.getenv("N8N_API_KEY", "")


def get_headers() -> dict:
    h = {"Content-Type": "application/json", "Accept": "application/json"}
    if N8N_API_KEY:
        h["X-N8N-API-KEY"] = N8N_API_KEY
    return h


def list_workflows(base_url: str) -> list:
    resp = requests.get(f"{base_url}/api/v1/workflows", headers=get_headers(), timeout=10)
    resp.raise_for_status()
    return resp.json().get("data", [])


def get_workflow(base_url: str, workflow_id: str) -> dict:
    resp = requests.get(f"{base_url}/api/v1/workflows/{workflow_id}", headers=get_headers(), timeout=10)
    resp.raise_for_status()
    return resp.json()


def create_workflow(base_url: str, data: dict) -> dict:
    resp = requests.post(f"{base_url}/api/v1/workflows", headers=get_headers(), json=data, timeout=30)
    resp.raise_for_status()
    return resp.json()


def update_workflow(base_url: str, workflow_id: str, data: dict) -> dict:
    resp = requests.put(f"{base_url}/api/v1/workflows/{workflow_id}", headers=get_headers(), json=data, timeout=30)
    resp.raise_for_status()
    return resp.json()


def activate_workflow(base_url: str, workflow_id: str) -> dict:
    resp = requests.patch(
        f"{base_url}/api/v1/workflows/{workflow_id}",
        headers=get_headers(),
        json={"active": True},
        timeout=10,
    )
    resp.raise_for_status()
    return resp.json()


def import_workflow(base_url: str, filepath: str, activate: bool = True) -> dict:
    with open(filepath, "r", encoding="utf-8") as f:
        data = json.load(f)

    name = data.get("name", "Unknown Workflow")
    node_count = len(data.get("nodes", []))
    print(f"\n📤 Importing: {name}")
    print(f"   Nodes: {node_count}")
    print(f"   Target: {base_url}")

    # Remove existing id/versionId so n8n creates a new record
    for key in ("id", "versionId", "meta", "createdAt", "updatedAt"):
        data.pop(key, None)

    result = create_workflow(base_url, data)
    wf_id = result.get("id")
    print(f"   ✅ Created with ID: {wf_id}")

    if activate and wf_id:
        try:
            activate_workflow(base_url, wf_id)
            print(f"   ✅ Workflow {wf_id} activated")
        except Exception as e:
            print(f"   ⚠️  Activation failed (workflow may require credentials): {e}")

    return result


def export_workflow_to_file(base_url: str, workflow_id: str, output_path: str) -> None:
    data = get_workflow(base_url, workflow_id)
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
    print(f"✅ Exported workflow {workflow_id} → {output_path}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Deploy n8n workflows")
    parser.add_argument("--file", help="Workflow JSON file to import")
    parser.add_argument("--n8n-url", default=N8N_URL, help="n8n base URL")
    parser.add_argument("--no-activate", action="store_true", help="Skip activation after import")
    parser.add_argument("--list", action="store_true", help="List all workflows")
    parser.add_argument("--export-id", help="Export a workflow by its ID")
    parser.add_argument("--export-out", default="exported_workflow.json")
    args = parser.parse_args()

    try:
        if args.list:
            workflows = list_workflows(args.n8n_url)
            print(f"\n📋 {len(workflows)} workflow(s) in {args.n8n_url}:")
            for wf in workflows:
                status = "🟢 active" if wf.get("active") else "⚪ inactive"
                print(f"  [{wf['id']}] {status} — {wf['name']}")
            sys.exit(0)

        if args.export_id:
            export_workflow_to_file(args.n8n_url, args.export_id, args.export_out)
            sys.exit(0)

        if args.file:
            import_workflow(args.n8n_url, args.file, activate=not args.no_activate)
        else:
            parser.print_help()

    except requests.exceptions.ConnectionError:
        print(f"❌ Cannot connect to n8n at {args.n8n_url}. Is n8n running?")
        sys.exit(1)
    except requests.exceptions.HTTPError as e:
        print(f"❌ HTTP Error: {e.response.status_code} — {e.response.text}")
        sys.exit(1)
