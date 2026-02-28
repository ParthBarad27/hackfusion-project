#!/usr/bin/env python3
"""
agent_templates.py
Reusable factory functions for n8n node objects.
All output matches the exact structure found in final_agents.json.
"""

import uuid


def make_webhook_node(name: str, path: str, position: list, response_data: str = None, method: str = "POST") -> dict:
    params = {
        "httpMethod": method,
        "path": path,
        "options": {},
    }
    if response_data:
        params["options"]["responseData"] = response_data
    return {
        "parameters": params,
        "id": str(uuid.uuid4()),
        "name": name,
        "type": "n8n-nodes-base.webhook",
        "typeVersion": 2.1,
        "position": position,
        "webhookId": str(uuid.uuid4()),
    }


def make_http_request_node(name: str, method: str, url: str, body_params: list = None,
                            header_params: list = None, position: list = None,
                            auth_type: str = None) -> dict:
    params = {
        "method": method,
        "url": url,
        "options": {},
    }
    if body_params:
        params["sendBody"] = True
        params["bodyParameters"] = {"parameters": body_params}
    if header_params:
        params["headerParameters"] = {"parameters": header_params}
    if auth_type:
        params["authentication"] = "genericCredentialType"
        params["genericAuthType"] = auth_type

    return {
        "parameters": params,
        "id": str(uuid.uuid4()),
        "name": name,
        "type": "n8n-nodes-base.httpRequest",
        "typeVersion": 4.4,
        "position": position or [480, 800],
    }


def make_set_node(name: str, assignments: list, position: list = None) -> dict:
    return {
        "parameters": {
            "assignments": {"assignments": assignments},
            "options": {},
        },
        "id": str(uuid.uuid4()),
        "name": name,
        "type": "n8n-nodes-base.set",
        "typeVersion": 3.4,
        "position": position or [480, 800],
    }


def make_if_node(name: str, condition_left: str, condition_right: str,
                  position: list = None, operator: str = "equals") -> dict:
    return {
        "parameters": {
            "conditions": {
                "options": {
                    "caseSensitive": False,
                    "leftValue": "",
                    "typeValidation": "loose",
                },
                "conditions": [
                    {
                        "id": str(uuid.uuid4()),
                        "leftValue": condition_left,
                        "rightValue": condition_right,
                        "operator": {"type": "string", "operation": operator},
                    }
                ],
                "combinator": "and",
            },
            "options": {},
        },
        "id": str(uuid.uuid4()),
        "name": name,
        "type": "n8n-nodes-base.if",
        "typeVersion": 2,
        "position": position or [704, 800],
    }


def make_mongodb_node(name: str, operation: str = "findOne", position: list = None) -> dict:
    return {
        "parameters": {"options": {}},
        "id": str(uuid.uuid4()),
        "name": name,
        "type": "n8n-nodes-base.mongoDb",
        "typeVersion": 1.2,
        "position": position or [480, 800],
    }


def make_gmail_node(name: str, position: list = None) -> dict:
    return make_http_request_node(
        name=name,
        method="POST",
        url="https://api.gmail.com/gmail/v1/users/me/messages/send",
        body_params=[
            {"name": "to", "value": "={{ $json.email }}"},
            {"name": "subject", "value": "=Order Confirmed - Invoice #{{ $json.orderId }}"},
            {
                "name": "body",
                "value": (
                    "=Dear {{ $json.customerName }}, your order {{ $json.orderId }} "
                    "has been confirmed. Total: ₹{{ $json.total }}. "
                    "Please find your invoice attached."
                ),
            },
            {"name": "attachmentUrl", "value": "={{ $json.invoiceUrl }}"},
        ],
        position=position or [480, 2416],
    )


def make_whatsapp_node(name: str, position: list = None) -> dict:
    return make_http_request_node(
        name=name,
        method="POST",
        url="https://graph.instagram.com/v18.0/120363123456789123/messages",
        auth_type="httpHeaderAuth",
        header_params=[
            {"name": "Authorization", "value": "Bearer YOUR_WHATSAPP_BUSINESS_API_TOKEN"},
        ],
        body_params=[
            {"name": "messaging_product", "value": "whatsapp"},
            {"name": "to", "value": "={{ $json.phone }}"},
            {"name": "type", "value": "text"},
            {
                "name": "text",
                "value": (
                    '={{ { "body": "Dear " + $json.customerName + ", your order " + $json.orderId '
                    '+ " is confirmed! Total: ₹" + $json.total + ". Invoice: " + $json.invoiceUrl } }}'
                ),
            },
        ],
        position=position or [480, 2608],
    )


def connect_nodes(connections: dict, from_node: str, from_type: str, from_index: int,
                   to_node: str, to_type: str, to_index: int) -> dict:
    """
    Register a directed edge from_node[from_index] → to_node[to_index].
    Matches the connections format in final_agents.json exactly.
    """
    if from_node not in connections:
        connections[from_node] = {}
    if from_type not in connections[from_node]:
        connections[from_node][from_type] = []

    while len(connections[from_node][from_type]) <= from_index:
        connections[from_node][from_type].append([])

    connections[from_node][from_type][from_index].append({
        "node": to_node,
        "type": to_type,
        "index": to_index,
    })

    return connections
