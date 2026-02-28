# **3D Avatar Assistant + Groq API Architecture (Modified)**

## Overview

The floating chatbot is replaced with a **3D AI avatar assistant — Dr. Med_Liv Avatar**.

Instead of only text chat, the avatar:

* speaks responses (voice output)
* shows facial animation
* reacts to user messages
* streams Groq responses in real time
* optionally supports voice input

Groq is still the brain (LLM).
Avatar = visual + voice layer.

---

# **Updated Components**

| File                                    | Role                                         |
| --------------------------------------- | -------------------------------------------- |
| `src/components/AvatarAssistant.tsx`    | 3D avatar UI + animation + voice             |
| `src/components/AvatarScene.tsx`        | Three.js / React Three Fiber 3D avatar model |
| `src/components/ChatController.ts`      | Controls messages between avatar + Groq      |
| `src/app/api/chat/route.ts`             | Groq streaming API                           |
| `src/app/api/tts/route.ts`              | Text → speech conversion                     |
| `src/app/api/stt/route.ts` (optional)   | Voice → text input                           |
| `src/app/api/symptom-analysis/route.ts` | Disease analysis                             |
| `SymptomAnalysis/app/services/llm.py`   | Backend RAG service                          |

---

# **New Technologies Added**

### 1. 3D Avatar Rendering

* React Three Fiber / Three.js
* Ready Player Me / Blender model / GLB avatar

Used for:

* face movement
* lip sync
* idle animation
* gestures

---

### 2. Text To Speech (TTS)

Converts Groq reply → voice.

Possible providers:

* ElevenLabs
* Google TTS
* Web Speech API
* Azure Speech

---

### 3. Speech To Text (Optional)

User talks → converted to text.

---

### 4. Lip Sync Engine

Syncs avatar mouth with speech.

Example:

* Rhubarb lip sync
* Ready Player Me lip sync
* Web Audio API visemes

---

# **How It Works (Avatar Version)**

---

## **1. Avatar UI (`AvatarAssistant.tsx`)**

Replaces `Chat.tsx`.

### Responsibilities

* Shows 3D avatar
* Plays voice
* Handles animation states
* Sends message to `/api/chat`
* Receives streamed response
* Converts response → speech
* triggers lip sync

### Avatar States

```
idle
listening
thinking
speaking
```

---

## **2. Chat Controller Layer**

New middle layer.

### Why needed

Avatar needs extra control:

* manage speech queue
* stream response
* control animation
* manage conversation state

---

## **3. Chat API Route (Same Logic)**

No big change.

Still uses:

```
Groq + streamText
```

Still supports:

* predictDisease tool
* redirect tool
* streaming tokens

Only change:

👉 Response also sent to TTS service.

---

## **4. Text To Speech Route (`/api/tts/route.ts`)**

New service.

### Flow

```
Groq text → speech audio → avatar playback
```

Example process:

```
receive text
generate audio
return audio stream
```

---

## **5. Symptom Analysis Route**

No change.

Still:

* Groq reasoning
* RAG disease matching
* AstraDB retrieval

Avatar just speaks results instead of only showing text.

---

## **6. Backend RAG Service**

No change.

Still handles:

* symptom extraction
* vector search
* disease context

---

# **Updated Data Flow (3D Avatar)**

```
User types or speaks
       │
       ▼
AvatarAssistant.tsx
(listening animation)
       │
       ▼
POST /api/chat
       │
       ▼
Groq (streamText)
       │
       ├── disease prediction?
       │        │ YES
       │        ▼
       │  HuggingFace RAG service
       │
       ▼
Streamed text response
       │
       ▼
Text → Speech API
       │
       ▼
Audio returned
       │
       ▼
Avatar lip sync + speech animation
       │
       ▼
User hears response
```

---

# **Avatar Behavior Flow**

```
User message → avatar listening animation
Groq thinking → avatar thinking animation
Groq reply → avatar speaking animation
Response done → idle
```

---

# **Rate Limit Strategy (Avatar Version)**

Your current strategy still works.

Extra improvements for avatar:

### ✅ Response Chunking

* speak response in parts
* reduces long token generation

### ✅ Voice Cache

* store repeated responses
* avoid TTS cost

### ✅ Streaming Speech

* generate voice while text streams




---

# **Best Architecture Pattern (Recommended)**

Use layered system:

```
UI Layer → Avatar
Control Layer → Chat Controller
AI Layer → Groq
Service Layer → TTS + RAG
```