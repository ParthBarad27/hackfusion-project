from agents.base_agent import BaseAgent


class InventoryAgent(BaseAgent):

    def execute(self, params: dict) -> dict:
        action = params.get("action", "check")
        if action == "check":
            name = params.get("medicine_name", "")
            return self.check_stock(name)
        elif action == "restock":
            name = params.get("medicine_name", "")
            qty = int(params.get("quantity", 0))
            return self.restock_item(name, qty)
        elif action == "scan_low":
            thresh = int(params.get("threshold", 10))
            return self.scan_low_stock(thresh)
        else:
            return self.error(f"Unknown inventory action: {action}")

    def check_stock(self, medicine_name: str) -> dict:
        """Check how much of a medicine is in stock."""
        if not medicine_name:
            return self.error("No medicine_name provided")
        meds = self.api.get_medicines(search=medicine_name)
        if not meds:
            return self.error(f"Medicine '{medicine_name}' not found in inventory")
        # pick first match
        med = meds[0]
        qty = med.get("stockQuantity", med.get("stock", 0))
        price = med.get("price", 0)
        return self.success(
            f"{med.get('name')} stock: {qty} units at ₹{price} each",
            data={"medicine": med},
        )

    def restock_item(self, medicine_name: str, quantity: int) -> dict:
        """Add quantity to a medicine's stock level."""
        if not medicine_name or quantity <= 0:
            return self.error("medicine_name and positive quantity required")
        med = self.api.get_medicine_by_name(medicine_name)
        if not med:
            return self.error(f"Medicine '{medicine_name}' not found")
        current_stock = med.get("stockQuantity", med.get("stock", 0))
        new_stock = current_stock + quantity
        updated = self.api.update_medicine(med.get("_id"), {"stockQuantity": new_stock})
        return self.success(
            f"Restocked {medicine_name} by {quantity}. New stock: {new_stock}",
            data={"medicine": updated},
        )

    def scan_low_stock(self, threshold: int = 10) -> dict:
        """Find all medicines with stock below the threshold."""
        meds = self.api.get_medicines(page=1, limit=1000)
        low = [m for m in meds if m.get("stockQuantity", m.get("stock", 0)) < threshold]
        if not low:
            return self.success(f"No medicines below threshold {threshold}")
        msg = f"Found {len(low)} medicines with stock < {threshold}"
        return self.success(msg, data={"low_stock": low})


if __name__ == "__main__":
    agent = InventoryAgent()
    print(agent.check_stock("Paracetamol"))
    print(agent.scan_low_stock(threshold=50))
