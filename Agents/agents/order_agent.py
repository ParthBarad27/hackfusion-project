from agents.base_agent import BaseAgent
from agents.inventory_agent import InventoryAgent


class OrderAgent(BaseAgent):

    def execute(self, params: dict) -> dict:
        action = params.get("action", params.get("intent", "create"))
        if action in ["create", "ORDER_MEDICINE"]:
            return self.create_from_voice(params)
        elif action == "confirm_order":
            return self.confirm_order(params.get("order_id", ""))
        elif action == "cancel_order":
            return self.cancel_order(params.get("order_id", ""), params.get("reason", ""))
        elif action == "track_order":
            return self.track_order(params.get("order_id", ""))
        else:
            return self.error(f"Unknown order action: {action}")

    def create_from_voice(self, params: dict) -> dict:
        """
        High-level order creation triggered by voice/text intent params.
        Expected params: medicine_name, quantity, dosage(optional), address(optional)
        """
        name = params.get("medicine_name")
        qty = int(params.get("quantity", 1))
        if not name:
            return self.error("No medicine name provided")
        # check inventory
        inv = InventoryAgent()
        stock_res = inv.check_stock(name)
        if not stock_res.get("success"):
            return stock_res
        med = stock_res["data"].get("medicine")
        if med.get("stockQuantity", med.get("stock", 0)) < qty:
            return self.error(f"Insufficient stock for {name}")
        # build order items
        item = {"medicineId": med.get("_id"), "quantity": qty}
        # placeholder shipping address
        address = params.get("address", "Not provided")
        order = self.api.create_order([item], address)
        if not order:
            return self.error("Failed to create order in backend")
        order_id = order.get("_id")
        # optionally confirm order automatically
        self.api.update_order(order_id, {"status": "Confirmed"})
        return self.success(
            f"Order #{order_id} created for {name} x{qty}",
            data={"order": order},
        )

    def confirm_order(self, order_id: str) -> dict:
        """Mark an order as confirmed."""
        if not order_id:
            return self.error("order_id required")
        updated = self.api.update_order(order_id, {"status": "Confirmed"})
        return self.success(f"Order #{order_id} confirmed successfully!", data=updated)

    def cancel_order(self, order_id: str, reason: str = "") -> dict:
        """Cancel an order with optional reason."""
        if not order_id:
            return self.error("order_id required")
        updated = self.api.update_order(order_id, {"status": "Cancelled", "cancelReason": reason})
        if not updated:
            return self.error(f"Failed to cancel order {order_id}")
        return self.success(f"Order #{order_id} cancelled", data=updated)

    def track_order(self, order_id: str) -> dict:
        """Get current status and delivery info for an order."""
        if not order_id:
            return self.error("order_id required")
        order = self.api.get_order(order_id)
        if not order:
            return self.error(f"Order {order_id} not found")
        status = order.get("status", "Unknown")
        info = order.get("trackingInfo", {})
        return self.success(f"Order status: {status}", data={"order": order})


if __name__ == "__main__":
    agent = OrderAgent()
    result = agent.create_from_voice({"medicine_name": "Paracetamol", "quantity": 1})
    print(result)