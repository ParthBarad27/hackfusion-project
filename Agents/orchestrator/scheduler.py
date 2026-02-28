from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.cron import CronTrigger
from apscheduler.triggers.interval import IntervalTrigger
from datetime import datetime


class AutomationScheduler:
    """Runs timed background jobs using APScheduler."""

    def __init__(self):
        self.scheduler = BackgroundScheduler()

    def start(self):
        # refill reminders at 08:00 daily
        self.scheduler.add_job(
            self._run_refills,
            CronTrigger(hour=8, minute=0),
            id="refill_job",
        )
        # low stock scan every 6 hours
        self.scheduler.add_job(
            self._scan_low_stock,
            IntervalTrigger(hours=6),
            id="low_stock_job",
        )
        # daily sales report at 23:30
        self.scheduler.add_job(
            self._daily_report,
            CronTrigger(hour=23, minute=30),
            id="daily_report_job",
        )
        self.scheduler.start()
        print("[Scheduler] Started background jobs")

    def _run_refills(self):
        from agents.refill_agent import RefillAgent
        agent = RefillAgent()
        res = agent.run_due()
        print(f"[Scheduler] Refill job: {res.get('message')}")

    def _scan_low_stock(self):
        from agents.inventory_agent import InventoryAgent
        from agents.notification_agent import NotificationAgent
        inv = InventoryAgent()
        res = inv.scan_low_stock(threshold=10)
        if res.get("data", {}).get("low_stock"):
            notif = NotificationAgent()
            notif.send_low_stock(res.get("data").get("low_stock"))
        print(f"[Scheduler] Low stock scan: {res.get('message')}")

    def _daily_report(self):
        # simple example: count orders today
        from core.api_client import api_client
        today = datetime.now().strftime("%Y-%m-%d")
        orders = api_client.list_orders()
        print(f"[Scheduler] Daily report - total orders: {len(orders)}")
