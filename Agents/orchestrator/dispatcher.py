import os, json
from datetime import datetime
from core.groq_client import GroqClient
from core.api_client import api_client

# Import all agents
from agents.inventory_agent    import InventoryAgent
from agents.order_agent        import OrderAgent
from agents.email_agent        import EmailAgent
from agents.invoice_agent      import InvoiceAgent
from agents.whatsapp_agent     import WhatsAppAgent
from agents.refill_agent       import RefillAgent
from agents.notification_agent import NotificationAgent
from agents.prescription_agent import PrescriptionAgent


class Dispatcher:
    """Routes user messages to the correct agent based on Groq intent classification."""

    def __init__(self):
        self.groq = GroqClient()
        # map intents to agents and parameters
        self.AGENT_MAP = {
            "ORDER_MEDICINE": OrderAgent,
            "check_inventory": InventoryAgent,
            "restock_item": InventoryAgent,
            "confirm_order": OrderAgent,
            "cancel_order": OrderAgent,
            "track_order": OrderAgent,
            "generate_invoice": InvoiceAgent,
            "send_email": EmailAgent,
            "send_whatsapp": WhatsAppAgent,
            "set_refill": RefillAgent,
            "analyze_prescription": PrescriptionAgent,
            "low_stock_alert": NotificationAgent,
            "unknown": None,
        }

    def handle_message(self, text: str):
        # classify intent
        intent_res = self.groq.classify_intent(text)
        intent = intent_res.get("intent", "unknown")
        params = intent_res.get("params", {})
        params["original_text"] = text
        print(f"[Dispatcher] Intent: {intent} Params: {params}")
        agent_cls = self.AGENT_MAP.get(intent)
        if not agent_cls:
            self.post_chat_response("Sorry, I didn't understand that.")
            return
        agent = agent_cls()
        result = agent.execute(params)
        # send reply to chat
        msg = result.get("message", "")
        if result.get("success"):
            self.post_chat_response(msg)
        else:
            self.post_chat_response(f"Error: {msg}")

    def post_chat_response(self, content: str):
        api_client.post_chat_message(content)
