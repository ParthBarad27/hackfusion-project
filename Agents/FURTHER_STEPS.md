# KlugMed Automation — Next Steps

This document outlines what to do after you've generated the Python agent code using the build
prompts. The core Python automation system is now in place, but you still need to wire it up to
your existing KlugMed Express backend and actually run everything.

## 1. Configure your environment

1. Copy the template and populate secrets:
   ```bash
   cd automation
   cp .env.example .env           # on Windows use `copy .env.example .env`
   # then open .env in an editor and fill in all required values
   ```
2. Make sure you have the following keys/credentials ready:
   - `GROQ_API_KEY` (LLM & Whisper)
   - `BOT_USER_EMAIL` / `BOT_USER_PASSWORD` (create a bot user in MongoDB)
   - SMTP settings for email (Gmail app password or other provider)
   - `WHATSAPP_TOKEN` / `WHATSAPP_PHONE_ID` for WhatsApp messaging
   - `API_BASE_URL` pointing at your local Express server (e.g. `http://localhost:5000/api/v1`)
   - Optional scheduler interval can be adjusted via `POLL_INTERVAL_SECONDS`.

3. Install the Python requirements:
   ```bash
   pip install -r requirements.txt
   ```

4. Validate the config:
   ```bash
   python core/config.py
   ```
   Fix any missing values indicated by the script output.

## 2. Update the Express backend (Step 8)

The Python agents talk to `/chat/voice` for incoming messages and `/email-send`
for outgoing emails. You must add the following routes to your **existing** Node.js
Express server (usually in `src/`):

```js
// POST /api/v1/chat/voice
router.post('/chat/voice', async (req, res) => {
  // receive audio bytes (base64 or multipart)
  // save to temporary file
  // call Python service at http://localhost:8000/voice
  // this returns intent JSON; post intent to /chat/message to inject bot reply
});

// POST /api/v1/email-send
router.post('/email-send', async (req, res) => {
  // proxy request to Python service:
  // fetch('http://localhost:8000/email', { method:'POST', body: JSON.stringify(req.body) })
  // return whatever Python returns
});
```

See the original build guide for full details or copy the snippets earlier in this
workspace.

Also make sure to install `nodemailer` in the backend and add any necessary
configuration to your `.env` (Gmail credentials, etc.).

> ⚠️ **Important:** the Express code is *not* included in this repo. Open your
> KlugMed backend project in another workspace window if you need to modify it.

## 3. Run the services

1. Start MongoDB and the KlugMed Express backend:
   ```bash
   cd /path/to/klugmed-backend
   npm install
   npm start
   ```
2. Run the Python automation service:
   ```bash
   cd automation
   python service.py
   ```
   You should see log messages confirming periodic polling and Groq API calls.

3. Open the React front end (`medisync-frontend`) and navigate to the chat
   page. Speak or type messages to see the bot respond.

## 4. Testing and development

- Individual agents can be exercised from the command line:
  ```bash
  python -m agents.inventory_agent
  python -m agents.order_agent
  python -m agents.email_agent
  ```
- Run the full flow test script:
  ```bash
  python tests/test_full_flow.py
  ```
- Use logging in `logs/automation.log` to troubleshoot behavior.

## 5. Deployment considerations

- When deploying, host the Python service somewhere reachable by your backend
  (e.g. Docker container, cloud VM).
- Secure communication between backend ↔ Python service (HTTPS, API keys).
- Schedule the Python service as a systemd service or Windows service, or use
  process managers like `supervisor` or `pm2`.
- Rotate Groq API keys and email credentials regularly.

## 6. Extending the system

- Add new intents to `core/groq_client.py` and corresponding agents.
- Enhance `voice_processor` with better file‑format handling or noise
  reduction.
- Plug in SMS, push notifications, or other channels via new agents.

---

Once the backend routes are added and the environment is configured, the
automation agents will begin processing chat messages automatically. Good luck
and happy coding! 🛠️