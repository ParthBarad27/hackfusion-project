import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from email.mime.application import MIMEApplication
from datetime import datetime
from agents.base_agent import BaseAgent
from core.config import SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM_NAME


class EmailAgent(BaseAgent):

    def execute(self, params: dict) -> dict:
        email_type = params.get("type", params.get("email_type", "custom"))
        if email_type == "order_confirmation":
            return self.send_order_confirmation(params.get("order_id", ""), params.get("to", ""))
        elif email_type == "invoice":
            return self.send_invoice(params.get("pdf_path", ""), params.get("to", ""))
        elif email_type == "low_stock":
            return self.send_low_stock_alert(params.get("medicines", []), params.get("to", ""))
        elif email_type == "custom":
            return self.send_custom(params.get("to", ""), params.get("subject", ""), params.get("body", ""))
        else:
            return self.error(f"Unknown email type: {email_type}")

    def _send_smtp(self, to: str, subject: str, html_body: str, attachments: list = None) -> bool:
        try:
            msg = MIMEMultipart()
            msg["From"] = f"{SMTP_FROM_NAME} <{SMTP_USER}>"
            msg["To"] = to
            msg["Subject"] = subject
            msg.attach(MIMEText(html_body, "html"))
            if attachments:
                for path in attachments:
                    with open(path, "rb") as f:
                        part = MIMEApplication(f.read(), Name=os.path.basename(path))
                        part["Content-Disposition"] = f'attachment; filename="{os.path.basename(path)}"'
                        msg.attach(part)
            server = smtplib.SMTP(SMTP_HOST, SMTP_PORT)
            server.starttls()
            server.login(SMTP_USER, SMTP_PASS)
            server.send_message(msg)
            server.quit()
            return True
        except Exception as e:
            self.log(f"SMTP send error: {e}")
            return False

    def _branded_html(self, title: str, body_content: str) -> str:
        """Wrap content in KlugMed branded HTML template."""
        return f"""
        <html>
        <head>
          <style>
            body {{ font-family: Arial, sans-serif; }}
            .header {{ background-color: #0066cc; color: white; padding: 10px; }}
            .content {{ margin: 20px; }}
            .footer {{ font-size: 12px; color: #888888; margin: 20px; }}
          </style>
        </head>
        <body>
          <div class="header"><h2>{title}</h2></div>
          <div class="content">{body_content}</div>
          <div class="footer">Powered by KlugMed Automation</div>
        </body>
        </html>
        """

    def send_order_confirmation(self, order_id: str, to: str) -> dict:
        """Fetch order details and send a branded confirmation email."""
        if not order_id or not to:
            return self.error("order_id and to address required")
        order = self.api.get_order(order_id)
        if not order:
            return self.error(f"Order {order_id} not found")
        body = f"<p>Your order <strong>{order_id}</strong> has been placed successfully.</p>"
        subject = f"Order Confirmation - {order_id}"
        html = self._branded_html(subject, body)
        if self._send_smtp(to, subject, html):
            return self.success(f"Confirmation email sent to {to}")
        return self.error(f"Failed to send confirmation email to {to}")

    def send_invoice(self, pdf_path: str, to: str) -> dict:
        """Send an email with PDF invoice attached."""
        if not pdf_path or not to:
            return self.error("pdf_path and to address required")
        subject = "Your Invoice from KlugMed"
        body = "<p>Please find attached your invoice.</p>"
        html = self._branded_html(subject, body)
        if self._send_smtp(to, subject, html, attachments=[pdf_path]):
            return self.success(f"Invoice email sent to {to}")
        return self.error(f"Failed to send invoice email to {to}")

    def send_low_stock_alert(self, medicines: list, to: str) -> dict:
        """Send low stock alert email to admin."""
        if not medicines or not to:
            return self.error("medicines list and to address required")
        rows = "".join([f"<tr><td>{m.get('name')}</td><td>{m.get('stock')}</td></tr>" for m in medicines])
        body = f"<p>The following items are low in stock:</p><table>{rows}</table>"
        subject = "Low Stock Alert"
        html = self._branded_html(subject, body)
        if self._send_smtp(to, subject, html):
            return self.success("Low stock alert sent")
        return self.error(f"Failed to send low stock alert")

    def send_custom(self, to: str, subject: str, body: str) -> dict:
        """Send a custom email with provided subject and HTML body."""
        if not to or not subject or not body:
            return self.error("to, subject and body required")
        html = self._branded_html(subject, body)
        if self._send_smtp(to, subject, html):
            return self.success(f"Custom email sent to {to}")
        return self.error(f"Failed to send email to {to}")


if __name__ == "__main__":
    import os
    agent = EmailAgent()
    result = agent.send_custom(
        to=os.getenv("SMTP_USER", ""),
        subject="Test from KlugMed Agent",
        body="<p>This is a test email from the KlugMed automation agent. System is working correctly! ✅</p>"
    )
    print(result)