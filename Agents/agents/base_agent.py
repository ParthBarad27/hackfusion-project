from abc import ABC, abstractmethod
from core.api_client import api_client
from core.groq_client import GroqClient


class BaseAgent(ABC):
    def __init__(self):
        self.api = api_client           # shared singleton — same login session
        self.groq = GroqClient()        # each agent can use AI if needed
        self.agent_name = self.__class__.__name__
        self.log(f"Agent initialized")

    @abstractmethod
    def execute(self, params: dict) -> dict:
        """Every agent must implement execute() as its main entry point."""
        pass

    def success(self, message: str, data: dict = None) -> dict:
        """Return a successful result dict. Always use this instead of returning raw dicts."""
        return {"success": True, "message": message, "data": data or {}}

    def error(self, message: str, data: dict = None) -> dict:
        """Return an error result dict. Always use this for failures."""
        return {"success": False, "message": message, "data": data or {}}

    def log(self, message: str):
        """Internal logging helper."""
        print(f"[{self.agent_name}] {message}")
