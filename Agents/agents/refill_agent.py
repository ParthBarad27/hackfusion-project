import json, os
from datetime import datetime, timedelta
from agents.base_agent import BaseAgent

REFILLS_FILE = "/tmp/klugmed_refills.json"


class RefillAgent(BaseAgent):

    def __init__(self):
        super().__init__()
        # ensure file exists
        try:
            if not os.path.exists(REFILLS_FILE):
                with open(REFILLS_FILE, "w") as f:
                    json.dump([], f)
        except Exception:
            pass

    def execute(self, params: dict) -> dict:
        action = params.get("action", "list")
        if action == "schedule":
            return self.schedule(
                user_id=params.get("user_id"),
                medicine_name=params.get("medicine_name"),
                days_until=int(params.get("days_until", 0)),
            )
        elif action == "list":
            return self.list_reminders()
        elif action == "run_due":
            return self.run_due()
        else:
            return self.error(f"Unknown refill action: {action}")

    def _load(self):
        try:
            with open(REFILLS_FILE, "r") as f:
                return json.load(f)
        except Exception:
            return []

    def _save(self, data):
        try:
            with open(REFILLS_FILE, "w") as f:
                json.dump(data, f)
        except Exception:
            pass

    def schedule(self, user_id: str, medicine_name: str, days_until: int) -> dict:
        if not user_id or not medicine_name or days_until <= 0:
            return self.error("user_id, medicine_name and positive days_until required")
        reminders = self._load()
        due_date = (datetime.now() + timedelta(days=days_until)).isoformat()
        reminders.append({
            "user_id": user_id,
            "medicine": medicine_name,
            "due": due_date,
        })
        self._save(reminders)
        return self.success(f"Scheduled refill for {medicine_name} in {days_until} days")

    def list_reminders(self) -> dict:
        reminders = self._load()
        return self.success("Loaded reminders", data={"reminders": reminders})

    def run_due(self) -> dict:
        now = datetime.now()
        reminders = self._load()
        due = []
        remaining = []
        for r in reminders:
            if datetime.fromisoformat(r["due"]) <= now:
                due.append(r)
            else:
                remaining.append(r)
        self._save(remaining)
        # notify via whatsapp or email could be added here
        return self.success(f"Processed {len(due)} due reminders", data={"due": due})
