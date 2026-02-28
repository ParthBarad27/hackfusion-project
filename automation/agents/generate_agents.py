#!/usr/bin/env python3
"""
generate_agents.py
Generates n8n agent workflows with the same structure as final_agents.json.
Run: python automation/agents/generate_agents.py --output final_agents_generated.json
"""

import json
import uuid
import argparse
import os
import sys
from datetime import datetime
from pathlib import Path

# Allow importing agent_templates from same directory
sys.path.insert(0, str(Path(__file__).parent))
from agent_templates import (
    make_webhook_node,
    make_http_request_node,
    make_set_node,
    make_if_node,
    make_mongodb_node,
    make_gmail_node,
    make_whatsapp_node,
    connect_nodes,
)


def build_order_confirmed_workflow():
    """Builds the Order Confirmed → Email + WhatsApp notification workflow."""
    webhook = make_webhook_node(
        name="Order Confirmed Webhook",
        path="order-confirmed",
        response_data="Notification sent successfully",
        position=[256, 2512],
    )
    email_node = make_gmail_node(name="Send Email with Invoice", position=[480, 2416])
    whatsapp_node = make_whatsapp_node(name="Send WhatsApp Message", position=[480, 2608])
    format_response = make_set_node(
        name="Format Response",
        assignments=[
            {"id": "id-1", "name": "status", "value": "success", "type": "string"},
            {"id": "id-2", "name": "message", "value": "Notifications sent successfully", "type": "string"},
            {"id": "id-3", "name": "orderId", "value": "={{ $json.orderId }}", "type": "string"},
            {"id": "id-4", "name": "emailSent", "value": True, "type": "boolean"},
            {"id": "id-5", "name": "whatsappSent", "value": True, "type": "boolean"},
        ],
        position=[704, 2512],
    )

    nodes = [webhook, email_node, whatsapp_node, format_response]
    connections = {}
    connections = connect_nodes(connections, webhook["name"], "main", 0, email_node["name"], "main", 0)
    connections = connect_nodes(connections, webhook["name"], "main", 0, whatsapp_node["name"], "main", 0)
    connections = connect_nodes(connections, email_node["name"], "main", 0, format_response["name"], "main", 0)

    return {
        "name": "Order Confirmed — Email & WhatsApp",
        "nodes": nodes,
        "connections": connections,
        "active": True,
        "settings": {"executionOrder": "v1"},
        "versionId": str(uuid.uuid4()),
        "id": str(uuid.uuid4()),
    }


def build_warehouse_fulfillment_workflow():
    """Builds the Warehouse Fulfillment processing workflow."""
    webhook = make_webhook_node(
        name="Warehouse Fulfillment Webhook",
        path="warehouse-fulfill",
        position=[256, 1584],
    )
    fetch_order = make_mongodb_node(name="Fetch Order Details", position=[480, 1584])
    check_payment = make_if_node(
        name="Check Payment Status",
        condition_left="{{ $json.status }}",
        condition_right="PAYMENT_SUCCESSFUL",
        position=[704, 1584],
    )
    update_warehouse = make_set_node(
        name="Update Warehouse Status",
        assignments=[
            {"id": "id-1", "name": "status", "value": "processing", "type": "string"},
            {"id": "id-2", "name": "warehouseId", "value": "={{ $json.warehouseId }}", "type": "string"},
            {"id": "id-3", "name": "fulfillmentStarted", "value": True, "type": "boolean"},
        ],
        position=[928, 1584],
    )

    nodes = [webhook, fetch_order, check_payment, update_warehouse]
    connections = {}
    connections = connect_nodes(connections, webhook["name"], "main", 0, fetch_order["name"], "main", 0)
    connections = connect_nodes(connections, fetch_order["name"], "main", 0, check_payment["name"], "main", 0)
    connections = connect_nodes(connections, check_payment["name"], "main", 0, update_warehouse["name"], "main", 0)

    return {
        "name": "Warehouse Fulfillment",
        "nodes": nodes,
        "connections": connections,
        "active": True,
        "settings": {"executionOrder": "v1"},
        "versionId": str(uuid.uuid4()),
        "id": str(uuid.uuid4()),
    }


def build_razorpay_payment_workflow():
    """Builds the Razorpay Payment + Invoice generation workflow."""
    webhook = make_webhook_node(
        name="Razorpay Payment Webhook",
        path="razorpay-payment",
        position=[256, 800],
    )
    verify_payment = make_http_request_node(
        name="Verify Razorpay Payment",
        method="POST",
        url="https://api.razorpay.com/v1/payments/={{ $json.razorpay_payment_id }}",
        body_params=[
            {"name": "razorpay_order_id", "value": "={{ $json.razorpay_order_id }}"},
            {"name": "razorpay_signature", "value": "={{ $json.razorpay_signature }}"},
        ],
        position=[480, 800],
    )
    generate_invoice = make_http_request_node(
        name="Generate Invoice",
        method="POST",
        url="{{ $env.API_BASE }}/api/v1/invoices/generate",
        body_params=[
            {"name": "orderId", "value": "={{ $json.orderId }}"},
            {"name": "paymentId", "value": "={{ $json.razorpay_payment_id }}"},
        ],
        position=[704, 800],
    )
    update_order = make_set_node(
        name="Mark Order Confirmed",
        assignments=[
            {"id": "id-1", "name": "status", "value": "confirmed", "type": "string"},
            {"id": "id-2", "name": "paymentStatus", "value": "paid", "type": "string"},
            {"id": "id-3", "name": "paymentId", "value": "={{ $json.razorpay_payment_id }}", "type": "string"},
        ],
        position=[928, 800],
    )

    nodes = [webhook, verify_payment, generate_invoice, update_order]
    connections = {}
    connections = connect_nodes(connections, webhook["name"], "main", 0, verify_payment["name"], "main", 0)
    connections = connect_nodes(connections, verify_payment["name"], "main", 0, generate_invoice["name"], "main", 0)
    connections = connect_nodes(connections, generate_invoice["name"], "main", 0, update_order["name"], "main", 0)

    return {
        "name": "Razorpay Payment + Invoice",
        "nodes": nodes,
        "connections": connections,
        "active": True,
        "settings": {"executionOrder": "v1"},
        "versionId": str(uuid.uuid4()),
        "id": str(uuid.uuid4()),
    }


def build_safety_check_workflow():
    """Builds the AI Safety Check workflow for prescription validation."""
    webhook = make_webhook_node(
        name="Safety Check Webhook",
        path="safety-check",
        position=[256, 400],
    )
    safety_ai = make_http_request_node(
        name="Run AI Safety Analysis",
        method="POST",
        url="{{ $env.API_BASE }}/api/v1/chat/safety-check",
        body_params=[
            {"name": "medicines", "value": "={{ $json.medicines }}"},
            {"name": "patientAge", "value": "={{ $json.patientAge }}"},
            {"name": "chronicConditions", "value": "={{ $json.chronicConditions }}"},
        ],
        position=[480, 400],
    )
    check_decision = make_if_node(
        name="Auto Approve?",
        condition_left="{{ $json.decision }}",
        condition_right="AUTO_APPROVE",
        position=[704, 400],
    )
    notify_pharmacist = make_set_node(
        name="Queue Pharmacist Review",
        assignments=[
            {"id": "id-1", "name": "status", "value": "PENDING_PHARMACIST", "type": "string"},
            {"id": "id-2", "name": "reviewRequired", "value": True, "type": "boolean"},
        ],
        position=[928, 500],
    )

    nodes = [webhook, safety_ai, check_decision, notify_pharmacist]
    connections = {}
    connections = connect_nodes(connections, webhook["name"], "main", 0, safety_ai["name"], "main", 0)
    connections = connect_nodes(connections, safety_ai["name"], "main", 0, check_decision["name"], "main", 0)
    connections = connect_nodes(connections, check_decision["name"], "main", 1, notify_pharmacist["name"], "main", 0)

    return {
        "name": "AI Safety Check",
        "nodes": nodes,
        "connections": connections,
        "active": True,
        "settings": {"executionOrder": "v1"},
        "versionId": str(uuid.uuid4()),
        "id": str(uuid.uuid4()),
    }


def merge_workflows_into_single_export(workflows: list[dict]) -> dict:
    """
    Merges multiple workflow dicts into a single n8n multi-workflow export
    matching the format of final_agents.json exactly.
    """
    all_nodes = []
    all_connections = {}
    y_offset = 0

    for wf in workflows:
        for node in wf["nodes"]:
            # Offset y position to avoid overlap
            node["position"] = [node["position"][0], node["position"][1] + y_offset]
            all_nodes.append(node)

        for src, types in wf["connections"].items():
            if src not in all_connections:
                all_connections[src] = {}
            for ctype, outputs in types.items():
                if ctype not in all_connections[src]:
                    all_connections[src][ctype] = []
                for i, targets in enumerate(outputs):
                    while len(all_connections[src][ctype]) <= i:
                        all_connections[src][ctype].append([])
                    all_connections[src][ctype][i].extend(targets)

        # Estimate height from max y position
        max_y = max(n["position"][1] for n in wf["nodes"]) if wf["nodes"] else 0
        y_offset += max_y + 400

    return {
        "name": "Razorpay Payment Processing with Invoice Generation and Notification",
        "nodes": all_nodes,
        "connections": all_connections,
        "active": True,
        "settings": {"executionOrder": "v1"},
        "versionId": str(uuid.uuid4()),
        "id": str(uuid.uuid4()),
        "meta": {
            "instanceId": "klugmed-auto",
            "generatedAt": datetime.utcnow().isoformat() + "Z",
            "generatedBy": "automation/agents/generate_agents.py",
            "note": "Auto-generated — same structure as final_agents.json",
        },
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Generate n8n agent workflow JSON")
    parser.add_argument("--output", default="final_agents_generated.json")
    parser.add_argument("--no-pretty", action="store_true", default=False)
    args = parser.parse_args()

    workflows = [
        build_razorpay_payment_workflow(),
        build_order_confirmed_workflow(),
        build_warehouse_fulfillment_workflow(),
        build_safety_check_workflow(),
    ]

    merged = merge_workflows_into_single_export(workflows)

    with open(args.output, "w", encoding="utf-8") as f:
        json.dump(merged, f, indent=None if args.no_pretty else 2, ensure_ascii=False)

    total_nodes = len(merged["nodes"])
    print(f"✅ Generated {len(workflows)} workflows with {total_nodes} total nodes → {args.output}")
