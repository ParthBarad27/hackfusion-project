import requests
from agents.base_agent import BaseAgent
from core.config import WHATSAPP_TOKEN, WHATSAPP_PHONE_ID


class WhatsAppAgent(BaseAgent):

    WHATSAPP_API_URL = "https://graph.facebook.com/v18.0/{phone_id}/messages"

    def execute(self, params: dict) -> dict:
        msg_type = params.get("type", "text")
        if msg_type == "text":
            return self.send_text(params.get("phone", ""), params.get("message", ""))
        else:
            return self.error(f"Unsupported WhatsApp message type: {msg_type}")

    def send_text(self, phone: str, message: str) -> dict:
        if not phone or not message:
            return self.error("phone and message required")
        url = self.WHATSAPP_API_URL.format(phone_id=WHATSAPP_PHONE_ID)
        headers = {
            "Authorization": f"Bearer {WHATSAPP_TOKEN}",
            "Content-Type": "application/json",
        }
        body = {
            "messaging_product": "whatsapp",
            "to": phone,
            "type": "text",
            "text": {"body": message},
        }
        try:
            resp = requests.post(url, json=body, headers=headers)
            if resp.status_code == 200:
                return self.success("WhatsApp message sent", data=resp.json())
            else:
                return self.error(f"WhatsApp API error: {resp.status_code} {resp.text}")
        except Exception as e:
            return self.error(f"WhatsApp send failed: {e}")
