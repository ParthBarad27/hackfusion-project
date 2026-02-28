import os
from io import BytesIO
from datetime import datetime
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import SimpleDocTemplate, Paragraph, Table, TableStyle, Spacer, HRFlowable
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT
from agents.base_agent import BaseAgent


class InvoiceAgent(BaseAgent):

    def execute(self, params: dict) -> dict:
        order_id = params.get("order_id", "")
        if not order_id:
            return self.error("order_id required")
        pdf_bytes = self.generate_pdf(order_id)
        if not pdf_bytes:
            return self.error("Failed to generate invoice PDF")
        path = self.save_pdf(order_id)
        return self.success(f"Invoice generated: {path}")

    def generate_pdf(self, order_id: str) -> bytes:
        """Generate a professional PDF invoice and return as bytes."""
        order = self.api.get_order(order_id)
        buffer = BytesIO()
        doc = SimpleDocTemplate(buffer, pagesize=A4,
                                rightMargin=20, leftMargin=20,
                                topMargin=20, bottomMargin=20)
        styles = getSampleStyleSheet()
        elements = []
        # header
        elements.append(Paragraph(f"Invoice #{order_id}", styles["Title"]))
        elements.append(Spacer(1, 12))
        # customer info
        user = self.api.get_user(order.get("userId", ""))
        elements.append(Paragraph(f"Customer: {user.get('name', 'N/A')}", styles["Normal"]))
        elements.append(Paragraph(f"Date: {datetime.now().strftime('%Y-%m-%d')}", styles["Normal"]))
        elements.append(Spacer(1, 12))
        # table of items
        data = [["Medicine", "Qty", "Unit Price", "Total"]]
        total_amount = 0
        for item in order.get("items", []):
            med = self.api.get_medicine_by_id(item.get("medicineId"))
            name = med.get("name", "")
            qty = item.get("quantity", 0)
            price = med.get("price", 0)
            line = qty * price
            total_amount += line
            data.append([name, str(qty), f"₹{price}", f"₹{line}"])
        table = Table(data, hAlign="LEFT")
        table.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,0), colors.grey),
            ('TEXTCOLOR',(0,0),(-1,0),colors.whitesmoke),
            ('ALIGN',(1,1),(-1,-1),'RIGHT'),
            ('GRID', (0,0), (-1,-1), 0.5, colors.black),
        ]))
        elements.append(table)
        elements.append(Spacer(1, 12))
        elements.append(Paragraph(f"Total: ₹{total_amount}", styles["Heading2"]))
        doc.build(elements)
        return buffer.getvalue()

    def save_pdf(self, order_id: str, output_path: str = None) -> str:
        """Generate and save PDF to disk. Returns file path."""
        if not output_path:
            output_path = f"invoice_{order_id}.pdf"
        content = self.generate_pdf(order_id)
        with open(output_path, "wb") as f:
            f.write(content)
        return output_path

    def email_invoice(self, order_id: str, to: str) -> dict:
        """Generate PDF and email it. Cleans up temp file after sending."""
        path = self.save_pdf(order_id)
        email_agent = __import__("agents.email_agent", fromlist=["EmailAgent"]).EmailAgent()
        result = email_agent.send_invoice(path, to)
        try:
            os.remove(path)
        except Exception:
            pass
        return result
