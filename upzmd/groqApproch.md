# Chatbot & Groq API Architecture

## Overview

The floating chatbot (bottom-right of every page) is **Dr. Med_Liv** — a platform assistant built on Groq's LLM API, implemented using Vercel AI SDK's streaming infrastructure.

---

## Components Involved

| File | Role |
|------|------|
| `src/components/Chat.tsx` | React UI widget (floating chat bubble) |
| `src/app/api/chat/route.ts` | Next.js API route — calls Groq via Vercel AI SDK |
| `src/app/api/symptom-analysis/route.ts` | Separate route for the Symptom Analysis page chatbot |
| `SymptomAnalysis/app/services/llm.py` | Backend LLM service (Hugging Face Space) using `langchain_groq` |

---

## How It Works

### 1. Frontend Chat Widget (`Chat.tsx`)
- Uses `useChat` hook from `@ai-sdk/react`
- Sends messages to `/api/chat` on every submit
- Handles tool call responses (e.g., page redirects) client-side
- `chatKey` state resets conversation to clear message history

### 2. Chat API Route (`/api/chat/route.ts`)
- Model: `meta-llama/llama-4-scout-17b-16e-instruct` via `@ai-sdk/groq`
- Uses **`streamText`** from Vercel AI SDK — streams tokens back to the client as they arrive
- Defines two tools:
  - **`predictDisease`** — calls the Hugging Face Space (`nthander2002-medhive-symptomanalysis.hf.space/chat`) for RAG-based disease prediction
  - **`redirect`** — navigates the user to a platform page (executed client-side)
- `maxSteps: 5` limits how many LLM + tool call loops happen per request
- `maxDuration: 45` sets edge function timeout

### 3. Symptom Analysis Route (`/api/symptom-analysis/route.ts`)
- Uses `groq-sdk` directly (not Vercel AI SDK)
- Model: `llama-3.3-70b-versatile`
- Passes conversation history as context on every message
- Response capped at `max_tokens: 500`

### 4. Backend SymptomAnalysis (Python / Hugging Face Space)
- Framework: FastAPI + `langchain_groq` (`ChatGroq`)
- Model: `llama3-70b-8192`, temperature `0.2`
- Uses **RAG** — symptoms are extracted from the message, then AstraDB vector store returns matched diseases; only the matched context is sent to Groq

---

## Rate Limit Prevention Strategy

Groq has strict RPM/TPM (requests & tokens per minute) limits. This project uses multiple techniques to stay within them:

### ✅ 1. Streaming (`streamText`)
The primary approach. Instead of waiting for the full LLM response before returning data, `streamText` streams tokens as they generate. This:
- Keeps a single long-lived connection open instead of polling
- Avoids triggering repeated short requests that burn through RPM limits
- Makes the UX feel faster even on constrained quota

### ✅ 2. Token Cap (`max_tokens: 500`)
The symptom analysis route hard-limits responses to 500 tokens, reducing per-request token consumption and staying within TPM limits.

### ✅ 3. Tool Offloading (Separate Service)
The `predictDisease` tool **does not call Groq** — it calls the Hugging Face Space API. This offloads the heavy disease-matching logic to a separate microservice, meaning Groq is only used for natural language generation, not data retrieval.

### ✅ 4. RAG Context Injection (Reduced Prompt Size)
In the backend SymptomAnalysis service, AstraDB vector search retrieves only relevant disease records before calling Groq. Instead of sending the entire disease database in the prompt, only matched entries are passed — keeping prompt token size small.

### ✅ 5. `maxSteps: 5` Guard
Limits multi-turn tool call chains to 5 steps per request, preventing runaway loops that would generate excessive Groq API calls.

### ✅ 6. Low Temperature (`0.2`)
In the Python backend, deterministic responses (`temperature=0.2`) mean the model doesn't need to be retried for poor outputs, avoiding unnecessary re-calls.

---

## Data Flow (Chat Widget)

```
User types message
       │
       ▼
Chat.tsx (useChat hook)
       │  POST /api/chat
       ▼
route.ts (streamText + Groq)
       │
       ├─── needs disease prediction?
       │         │ YES
       │         ▼
       │    predictDisease tool
       │    → HuggingFace Space /chat  (RAG: AstraDB + llama3-70b)
       │         │
       │         ▼
       │    result injected back to LLM context
       │
       ▼
Groq streams response tokens back
       │
       ▼
Chat.tsx renders streamed markdown in real-time
```
