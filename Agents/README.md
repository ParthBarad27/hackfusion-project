# KlugMed Python Automation Agent

## Quick Start

1. Navigate to automation folder:
   ```
   cd automation
   ```

2. Install Python dependencies:
   ```
   pip install -r requirements.txt
   ```

3. Copy .env template and fill in your credentials:
   ```
   cp .env.example .env
   ```
   (then open .env and fill in GROQ_API_KEY, SMTP credentials, etc.)

4. Validate your configuration:
   ```
   python core/config.py
   ```

5. Run the automation service:
   ```
   python service.py
   ```

## What It Does
- Listens to KlugMed /chat messages every 5 seconds
- Classifies user intent with Groq AI
- Automatically processes orders, checks inventory, sends emails, etc.

## Run Individual Agents
```
python -m agents.inventory_agent   # test inventory check
python -m agents.order_agent       # test order creation
python -m agents.email_agent       # test email sending
```

## Run Tests
```
python tests/test_full_flow.py
```
