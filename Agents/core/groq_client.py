import os, json, time, tempfile
from groq import Groq
from core.config import GROQ_API_KEY, GROQ_MODEL, GROQ_WHISPER_MODEL


class GroqClient:
    def __init__(self):
        self.client = Groq(api_key=GROQ_API_KEY)
        self.model = GROQ_MODEL
        self.whisper_model = GROQ_WHISPER_MODEL
        print(f"[GroqClient] Initialized with model: {self.model}")

    def chat(self, messages: list, system_prompt: str = "") -> str:
        if system_prompt:
            # prepend system prompt
            messages = [{"role": "system", "content": system_prompt}] + messages
        retries = 0
        backoff = 2
        while retries < 3:
            try:
                response = self.client.chat.completions.create(
                    model=self.model,
                    messages=messages,
                    temperature=0.1,
                    max_tokens=1000,
                )
                return response.choices[0].message.content
            except Exception as e:
                err = str(e)
                if "429" in err or "rate_limit" in err:
                    retries += 1
                    print(f"[GroqClient] rate limit hit, retrying in {backoff}s... ({retries}/3)")
                    time.sleep(backoff)
                    backoff *= 2
                    continue
                else:
                    print(f"[GroqClient] Chat error: {e}")
                    return ""
        print("[GroqClient] Max retries reached")
        return ""

    def transcribe(self, audio_bytes: bytes, filename: str = "audio.wav") -> str:
        extension = os.path.splitext(filename)[1] or ".wav"
        tmp_path = None
        try:
            with tempfile.NamedTemporaryFile(suffix=extension, delete=False) as tmp:
                tmp.write(audio_bytes)
                tmp_path = tmp.name
            with open(tmp_path, "rb") as f:
                response = self.client.audio.transcriptions.create(
                    model=self.whisper_model,
                    file=f,
                    response_format="text",
                )
            return response.text if hasattr(response, "text") else str(response)
        except Exception as e:
            print(f"[GroqClient] Transcription error: {e}")
            return ""
        finally:
            if tmp_path and os.path.exists(tmp_path):
                try:
                    os.unlink(tmp_path)
                except Exception:
                    pass

    def classify_intent(self, user_message: str) -> dict:
        system_prompt = """
You are an automation dispatcher for KlugMed pharmacy.
Given a user message, return ONLY valid JSON with no other text, no markdown, no explanation.
JSON format:
{
  "intent": "<one of the intents listed below>",
  "confidence": <float between 0.0 and 1.0>,
  "params": {<extracted parameters as key-value pairs>}
}

Valid intents:
- ORDER_MEDICINE       → user wants to buy/order a medicine
- check_inventory      → user asks about medicine stock or availability
- restock_item         → user wants to add stock to inventory
- confirm_order        → user wants to confirm a specific order
- cancel_order         → user wants to cancel an order
- track_order          → user asks about order status or delivery
- generate_invoice     → user wants an invoice for an order
- send_email           → user wants to send an email
- send_whatsapp        → user wants to send a WhatsApp message
- set_refill           → user wants to set a medicine refill reminder
- analyze_prescription → user wants to analyze a prescription
- low_stock_alert      → user wants to check or send low stock alerts
- unknown              → message does not match any pharmacy action

Parameter extraction rules:
- For ORDER_MEDICINE: extract medicine_name, quantity (default 1), dosage if mentioned
- For check_inventory/restock_item: extract medicine_name, quantity
- For confirm_order/cancel_order/track_order/generate_invoice: extract order_id
- For send_email: extract to (email address), subject, body
- For send_whatsapp: extract phone, message
- For set_refill: extract medicine_name, days_until (number of days)

Set confidence below 0.70 and intent to "unknown" if the message is unclear.
"""
        raw = self.chat(
            messages=[{"role": "user", "content": user_message}],
            system_prompt=system_prompt,
        )
        if not raw:
            return {"intent": "unknown", "confidence": 0.0, "params": {}}
        text = raw.strip()
        # remove markdown fences if present
        if text.startswith("```") and text.endswith("```"):
            # remove first and last line
            lines = text.splitlines()
            if len(lines) >= 3:
                text = "\n".join(lines[1:-1])
        try:
            return json.loads(text)
        except Exception as e:
            print(f"[GroqClient] Intent parse error: {raw}")
            return {"intent": "unknown", "confidence": 0.0, "params": {}}


if __name__ == "__main__":
    client = GroqClient()
    test_messages = [
        "I want to order 2 Paracetamol 500mg tablets",
        "Do we have ibuprofen in stock?",
        "Please restock amoxicillin 100 units",
        "Cancel order ORD-12345",
        "hello how are you",
    ]
    print("\n=== Intent Classification Tests ===\n")
    for msg in test_messages:
        result = client.classify_intent(msg)
        print(f"Message: {msg}")
        print(f"Result : {result}")
        print("─" * 60)
