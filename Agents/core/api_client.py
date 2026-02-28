import requests, json, time
from datetime import datetime
from core.config import API_BASE_URL, BOT_USER_EMAIL, BOT_USER_PASSWORD


class KlugMedAPIClient:
    def __init__(self):
        self.base_url = API_BASE_URL
        self.token = None
        self.token_expires_at = None
        # attempt to login with retries
        attempts = 0
        while attempts < 5:
            if self.login():
                break
            attempts += 1
            print(f"[APIClient] retrying login in 10s... ({attempts}/5)")
            time.sleep(10)
        if not self.token:
            print("[APIClient] WARNING: could not authenticate after retries. API requests may fail.")

    def login(self) -> bool:
        try:
            url = f"{self.base_url}/auth/signin"
            resp = requests.post(url, json={"email": BOT_USER_EMAIL, "password": BOT_USER_PASSWORD})
            if resp.status_code == 200:
                data = resp.json().get("data", {})
                self.token = data.get("accessToken") or data.get("token")
                print(f"[APIClient] OK Authenticated as {BOT_USER_EMAIL}")
                return True
            else:
                print(f"[APIClient] FAIL Login failed: {resp.status_code} {resp.text}")
                return False
        except requests.exceptions.ConnectionError:
            print(f"[APIClient] ERROR Cannot connect to backend at {self.base_url}")
            print(f"[APIClient]    Make sure Express server is running (npm start)")
            return False

    def _headers(self) -> dict:
        headers = {"Content-Type": "application/json"}
        if self.token:
            headers["Authorization"] = f"Bearer {self.token}"
        return headers

    def _request(self, method: str, path: str, data: dict = None, params: dict = None) -> dict:
        url = self.base_url + path
        try:
            resp = requests.request(method, url, json=data, params=params, headers=self._headers())
        except requests.exceptions.ConnectionError:
            print("[APIClient] Connection error: backend not reachable")
            return {}
        if resp.status_code == 401:
            # try refreshing token once
            if self.login():
                resp = requests.request(method, url, json=data, params=params, headers=self._headers())
        if resp.status_code >= 400:
            print(f"[APIClient] HTTP {resp.status_code}: {method} {path} → {resp.text[:200]}")
            try:
                return resp.json()
            except json.JSONDecodeError:
                return {"raw": resp.text}
        try:
            return resp.json()
        except json.JSONDecodeError:
            return {"raw": resp.text}

    def _unwrap_data(self, payload):
        """Unwrap backend responses shaped like { success, data }."""
        if isinstance(payload, dict) and "data" in payload and payload.get("success") is not None:
            return payload.get("data")
        return payload

    # ORDER HELPERS
    def get_order(self, order_id: str) -> dict:
        res = self._request("GET", f"/orders/{order_id}") or {}
        data = self._unwrap_data(res)
        if isinstance(data, dict):
            return data.get("order", data)
        return {}

    def list_orders(self, page: int = 1, limit: int = 20, status: str = None) -> list:
        params = {"page": page, "limit": limit}
        if status:
            params["status"] = status
        res = self._request("GET", "/orders", params=params)
        if isinstance(res, dict):
            data = res.get("data", res)
            if isinstance(data, dict):
                return data.get("orders", [])
            if isinstance(data, list):
                return data
        if isinstance(res, list):
            return res
        return []

    def create_order(self, items: list, address: str, user_id: str = None) -> dict:
        shipping_address = address
        if isinstance(address, str):
            shipping_address = {
                "street": address,
                "city": "N/A",
                "state": "N/A",
                "pincode": "000000",
            }
        body = {"items": items, "shippingAddress": shipping_address}
        if user_id:
            body["userId"] = user_id
        res = self._request("POST", "/orders", data=body)
        data = self._unwrap_data(res)
        if isinstance(data, dict):
            return data.get("order", data)
        return {}

    def update_order(self, order_id: str, data: dict) -> dict:
        res = self._request("PUT", f"/orders/{order_id}", data=data)
        data = self._unwrap_data(res)
        if isinstance(data, dict):
            return data.get("order", data)
        return {}

    # MEDICINE / INVENTORY HELPERS
    def get_medicines(self, search: str = None, page: int = 1, limit: int = 100) -> list:
        params = {"page": page, "limit": limit}
        if search:
            params["search"] = search
        res = self._request("GET", "/medicines", params=params)
        # Handle { success, data: { medicines: [...] } } or plain list
        if isinstance(res, dict):
            data = res.get("data", res)
            if isinstance(data, dict):
                return data.get("medicines", [])
            if isinstance(data, list):
                return data
        if isinstance(res, list):
            return res
        return []

    def get_medicine_by_name(self, name: str) -> dict or None:
        meds = self.get_medicines(search=name)
        for m in meds:
            if name.lower() in m.get("name", "").lower():
                return m
        return None

    def get_medicine_by_id(self, medicine_id: str) -> dict:
        res = self._request("GET", f"/medicines/{medicine_id}") or {}
        data = self._unwrap_data(res)
        if isinstance(data, dict):
            return data.get("medicine", data)
        return {}

    def update_medicine(self, medicine_id: str, data: dict) -> dict:
        res = self._request("PUT", f"/medicines/{medicine_id}", data=data)
        data = self._unwrap_data(res)
        if isinstance(data, dict):
            return data.get("medicine", data)
        return {}

    # CHAT HELPERS
    def post_chat_message(self, content: str, session_id: str = "automation", role: str = "assistant") -> dict:
        body = {"content": content, "sessionId": session_id, "role": role}
        return self._request("POST", "/chat/message", data=body)

    def get_chat_history(self, since_iso: str = None, session_id: str = None) -> list:
        # If a specific session is requested, use dedicated endpoint
        if session_id:
            res = self._request("GET", f"/chat/session/{session_id}")
            data = self._unwrap_data(res)
            if isinstance(data, dict):
                messages = data.get("messages", [])
            else:
                messages = []
        else:
            # /chat/history returns sessions; flatten their messages
            params = {}
            res = self._request("GET", "/chat/history", params=params)
            data = self._unwrap_data(res)
            sessions = data.get("sessions", []) if isinstance(data, dict) else []
            messages = []
            for session in sessions:
                session_messages = session.get("messages", []) if isinstance(session, dict) else []
                for msg in session_messages:
                    if isinstance(msg, dict):
                        messages.append(msg)

        # Filter by timestamp if provided
        if since_iso:
            try:
                messages = [m for m in messages if m.get("createdAt", "") > since_iso]
            except Exception:
                pass

        return messages if isinstance(messages, list) else []

    # EMAIL HELPER
    def send_email(self, to: str, subject: str, message: str) -> dict:
        body = {"to": to, "subject": subject, "message": message}
        return self._request("POST", "/email-send", data=body)

    # USER HELPER
    def get_user(self, user_id: str) -> dict:
        res = self._request("GET", f"/users/{user_id}") or {}
        data = self._unwrap_data(res)
        if isinstance(data, dict):
            return data.get("user", data)
        return {}

    # INVOICE HELPER
    def create_invoice(self, order_id: str, data: dict = None) -> dict:
        body = {"orderId": order_id}
        if data:
            body.update(data)
        res = self._request("POST", "/invoices", data=body)
        data = self._unwrap_data(res)
        if isinstance(data, dict):
            return data.get("invoice", data)
        return {}


# singleton export
api_client = KlugMedAPIClient()


if __name__ == "__main__":
    client = KlugMedAPIClient()
    print("\n=== API Client Tests ===\n")

    # Test 1: List medicines
    medicines = client.get_medicines()
    print(f"Medicines found: {len(medicines)}")
    if medicines:
        print(f"First medicine: {medicines[0].get('name', 'N/A')}")

    # Test 2: List orders
    orders = client.list_orders(limit=5)
    print(f"Recent orders: {len(orders)}")

    # Test 3: Specific medicine search
    med = client.get_medicine_by_name("Paracetamol")
    print(f"Paracetamol search: {med.get('name', 'Not found') if med else 'Not found'}")
