import time
from datetime import datetime, timezone
from core.api_client import api_client


class ChatListener:
    """Polls the KlugMed /chat/history endpoint and forwards new messages to the Dispatcher."""

    def __init__(self, dispatcher, session_id: str = None):
        self.dispatcher = dispatcher
        self.session_id = session_id
        self.last_seen = None
        self.total_processed = 0

    def start(self, poll_interval: int = 5):
        self.log("Starting chat listener")
        while True:
            try:
                since = self.last_seen.isoformat() if self.last_seen else None
                messages = api_client.get_chat_history(since_iso=since, session_id=self.session_id)
                for msg in messages:
                    # update last_seen
                    created = msg.get("createdAt")
                    if created:
                        self.last_seen = datetime.fromisoformat(created)
                    # ignore bot messages
                    if msg.get("role") != "user":
                        continue
                    content = msg.get("content", "")
                    self.log(f"New user message: {content}")
                    self.dispatcher.handle_message(content)
                    self.total_processed += 1
            except Exception as e:
                self.log(f"Error polling chat history: {e}")
            time.sleep(poll_interval)

    def log(self, message: str):
        print(f"[ChatListener] {message}")
