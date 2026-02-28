from agents.base_agent import BaseAgent
from core.config import SMTP_USER


class NotificationAgent(BaseAgent):

    def execute(self, params: dict) -> dict:
        action = params.get("action", "low_stock")
        if action == "low_stock":
            meds = params.get("medicines", [])
            return self.send_low_stock(meds)
        else:
            return self.error(f"Unknown notification action: {action}")

    def send_low_stock(self, medicines: list) -> dict:
        if not medicines:
            return self.error("No medicines provided for low stock alert")
        email_agent = __import__("agents.email_agent", fromlist=["EmailAgent"]).EmailAgent()
        admin = SMTP_USER
        if not admin:
            return self.error("SMTP_USER not configured")
        return email_agent.send_low_stock_alert(medicines, admin)
