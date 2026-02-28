# AI Avatar — Therapy Bot

A real-time 3D AI therapy assistant powered by a React Three Fiber frontend and an Express.js backend. The avatar listens to user input, generates empathetic responses using Google Gemini (Vertex AI), converts the text to speech via ElevenLabs, and synchronizes lip movements using Rhubarb Lip Sync.

---

## Table of Contents

- [Project Structure](#project-structure)
- [How It Works](#how-it-works)
- [Requirements](#requirements)
  - [System Requirements](#system-requirements)
  - [API Keys Required](#api-keys-required)
  - [External Binary — Rhubarb Lip Sync](#external-binary--rhubarb-lip-sync)
- [Environment Variables](#environment-variables)
- [Step-by-Step Setup & Run Guide](#step-by-step-setup--run-guide)
  - [Step 1 — Clone / Navigate to the Project](#step-1--clone--navigate-to-the-project)
  - [Step 2 — Download Rhubarb Lip Sync Binary](#step-2--download-rhubarb-lip-sync-binary)
  - [Step 3 — Configure the Backend](#step-3--configure-the-backend)
  - [Step 4 — Install Backend Dependencies](#step-4--install-backend-dependencies)
  - [Step 5 — Run the Backend Server](#step-5--run-the-backend-server)
  - [Step 6 — Install Frontend Dependencies](#step-6--install-frontend-dependencies)
  - [Step 7 — Run the Frontend Dev Server](#step-7--run-the-frontend-dev-server)
- [Backend API Reference](#backend-api-reference)
- [Frontend Overview](#frontend-overview)
- [Technologies Used](#technologies-used)
- [Troubleshooting](#troubleshooting)

---

## Project Structure

```
ai-avatar/
├── ai-avatar-backend/          # Express.js Node backend
│   ├── index.js                # Main server file (API routes, AI logic)
│   ├── package.json
│   ├── README.md
│   └── audios/                 # Generated audio/JSON files & intro samples
│       ├── api_0.json
│       ├── api_1.json
│       ├── intro_0.json
│       └── intro_1.json
│
└── ai-avatar-frontend/         # React + Three.js frontend (Vite)
    ├── index.html
    ├── package.json
    ├── vite.config.js
    ├── tailwind.config.js
    ├── postcss.config.js
    ├── public/
    │   ├── animations/         # 3D avatar animation files
    │   └── models/             # 3D avatar model files
    └── src/
        ├── App.jsx
        ├── main.jsx
        ├── index.css
        ├── assets/
        ├── components/
        │   ├── Avatar.jsx      # 3D avatar renderer with lip sync
        │   ├── Experience.jsx  # Three.js scene setup
        │   └── UI.jsx          # Chat input, zoom & green screen controls
        └── hooks/
            └── useChat.jsx     # Chat context — fetches from backend
```

---

## How It Works

1. The user types a message in the frontend chat input.
2. The frontend sends a `POST /chat` request to the backend (`http://localhost:3000`).
3. The backend sends the message to **Google Gemini (Vertex AI)** which returns an array of emotional therapy response messages (text + facial expression + animation).
4. For each message, the backend:
   - Generates an **MP3 audio file** using **ElevenLabs** TTS.
   - Converts the MP3 to WAV using **FFmpeg**.
   - Runs **Rhubarb Lip Sync** to generate a `.json` mouth-cue file.
   - Encodes audio as Base64 and attaches it to the response.
5. The frontend receives the messages and plays them sequentially on the 3D avatar, syncing mouth movements to the audio.

---

## Requirements

### System Requirements

| Requirement | Version / Notes |
|-------------|-----------------|
| Node.js | v18 or higher |
| npm or yarn | Any recent version |
| FFmpeg | Must be installed and accessible in system `PATH` |
| Rhubarb Lip Sync | Binary downloaded separately (see below) |

### API Keys Required

| Service | Purpose | Where to get it |
|---------|---------|-----------------|
| **ElevenLabs** | Text-to-Speech voice generation | [elevenlabs.io](https://elevenlabs.io) |
| **Google Vertex AI** | Gemini LLM for therapy responses | [Google Cloud Console](https://console.cloud.google.com) |
| **OpenAI** *(optional)* | Alternative LLM (not used by default, key set to `-`) | [platform.openai.com](https://platform.openai.com) |

> **Note:** The backend currently uses Google Vertex AI (Gemini 1.5 Flash). OpenAI key is present in the code but not actively used unless you switch the model.

### External Binary — Rhubarb Lip Sync

Rhubarb Lip Sync is a command-line tool that analyses audio files and produces mouth-cue data for 3D avatar animation.

- Download the binary for your OS from: https://github.com/DanielSWolf/rhubarb-lip-sync/releases
- Extract and place the `rhubarb` (or `rhubarb.exe` on Windows) executable inside a `bin/` folder at the root of `ai-avatar-backend/`.
- Expected path: `ai-avatar-backend/bin/rhubarb` (Linux/macOS) or `ai-avatar-backend/bin/rhubarb.exe` (Windows)

> **Windows users:** Update the `rhubarb.exe` path in `ai-avatar-backend/index.js` inside the `lipSyncMessage` function to match your local path.

---

## Environment Variables

Create a `.env` file inside the `ai-avatar-backend/` folder with the following variables:

```env
# ElevenLabs API Key
ELEVEN_LABS_API_KEY=your_elevenlabs_api_key_here

# OpenAI API Key (optional — set to "-" if not using OpenAI)
OPENAI_API_KEY=-

# Google Cloud Project details are hardcoded in index.js
# Vertex AI Project: tantrotsav-410809
# Location: us-central1
# Model: gemini-1.5-flash
```

> **Google Vertex AI Authentication:** Make sure you are authenticated with Google Cloud SDK (`gcloud auth application-default login`) or have a service account key configured, as Vertex AI uses Application Default Credentials (ADC).

---

## Step-by-Step Setup & Run Guide

### Step 1 — Clone / Navigate to the Project

```bash
# If you haven't cloned the project yet:
git clone <repository-url>
cd Haven-main/ai-avatar
```

---

### Step 2 — Download Rhubarb Lip Sync Binary

1. Go to https://github.com/DanielSWolf/rhubarb-lip-sync/releases
2. Download the release for your OS:
   - **Windows:** `Rhubarb-Lip-Sync-x.x.x-Windows.zip`
   - **macOS:** `Rhubarb-Lip-Sync-x.x.x-macOS.zip`
   - **Linux:** `Rhubarb-Lip-Sync-x.x.x-Linux.zip`
3. Extract the archive.
4. Create a `bin/` folder inside `ai-avatar-backend/`:
   ```
   ai-avatar-backend/bin/
   ```
5. Copy the `rhubarb` (or `rhubarb.exe`) executable into the `bin/` folder.
6. **Windows only:** Update the path in `ai-avatar-backend/index.js` in the `lipSyncMessage` function:
   ```js
   // Replace this line with the correct path to your rhubarb.exe:
   `...\\bin\\rhubarb.exe -f json -o audios/message_${message}.json audios/message_${message}.wav -r phonetic`
   ```

---

### Step 3 — Configure the Backend

1. Navigate to the backend folder:
   ```bash
   cd ai-avatar-backend
   ```
2. Create a `.env` file:
   ```bash
   # Windows (PowerShell)
   New-Item .env

   # macOS / Linux
   touch .env
   ```
3. Open `.env` and add your credentials:
   ```env
   ELEVEN_LABS_API_KEY=your_elevenlabs_api_key_here
   OPENAI_API_KEY=-
   ```
4. Authenticate with Google Cloud (required for Vertex AI):
   ```bash
   gcloud auth application-default login
   ```

---

### Step 4 — Install Backend Dependencies

From inside `ai-avatar-backend/`:

```bash
# Using npm
npm install

# OR using yarn
yarn
```

---

### Step 5 — Run the Backend Server

```bash
# Start in production mode
npm start
# OR
node index.js

# Start in development mode (auto-restarts on file changes)
npm run dev
# OR
yarn dev
```

The backend will start on **http://localhost:3000**

You should see:
```
Virtual Girlfriend listening on port 3000
```

---

### Step 6 — Install Frontend Dependencies

Open a **new terminal** and navigate to the frontend folder:

```bash
cd ai-avatar-frontend

# Using npm
npm install

# OR using yarn
yarn
```

---

### Step 7 — Run the Frontend Dev Server

From inside `ai-avatar-frontend/`:

```bash
# Using npm
npm run dev

# OR using yarn
yarn dev
```

The frontend will start on **http://localhost:5173** (default Vite port).

Open your browser and go to: **http://localhost:5173**

---

## Backend API Reference

Base URL: `http://localhost:3000`

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET`  | `/`      | Health check — returns `Hello World!` |
| `GET`  | `/voices` | Returns a list of available ElevenLabs voices |
| `POST` | `/chat`  | Accepts a user message, returns AI response with audio and lip sync data |

### POST `/chat`

**Request Body:**
```json
{
  "message": "I am feeling really anxious today"
}
```

**Response:**
```json
{
  "messages": [
    {
      "text": "I hear you, and it's okay to feel that way...",
      "facialExpression": "smile",
      "animation": "Talking_1",
      "audio": "<base64-encoded-mp3>",
      "lipsync": { "metadata": {}, "mouthCues": [ ... ] }
    }
  ]
}
```

> If no message is sent, the avatar plays a pre-recorded greeting. If API keys are missing, the avatar warns the user to add the keys.

---

## Frontend Overview

| File | Purpose |
|------|---------|
| `App.jsx` | Root component — mounts Canvas, UI, and Leva debug panel |
| `Experience.jsx` | Sets up the Three.js 3D scene (lighting, environment) |
| `Avatar.jsx` | Renders the 3D avatar, handles animations and lip sync |
| `UI.jsx` | Chat input field, send button, camera zoom toggle, green screen toggle |
| `useChat.jsx` | React context hook — manages messages, loading state, and API communication |

The frontend connects to the backend at `http://localhost:3000` (configured in `useChat.jsx`).

---

## Technologies Used

### Backend
- **Node.js** + **Express.js** — HTTP server
- **Google Vertex AI (Gemini 1.5 Flash)** — AI therapy response generation
- **ElevenLabs** (`elevenlabs-node`) — Text-to-speech voice synthesis
- **FFmpeg** — MP3 to WAV audio conversion
- **Rhubarb Lip Sync** — Mouth cue generation from audio
- **dotenv** — Environment variable management
- **cors** — Cross-Origin Resource Sharing

### Frontend
- **React 18** — UI framework
- **Vite** — Fast build tool and dev server
- **Three.js** + **@react-three/fiber** — 3D rendering engine
- **@react-three/drei** — Three.js helpers and abstractions
- **Tailwind CSS** — Utility-first CSS styling
- **Leva** — Debug panel for 3D scene controls
- **react-speech-recognition** — Voice input support

---

## Troubleshooting

| Problem | Solution |
|---------|----------|
| `rhubarb` not found or path error | Update the Rhubarb executable path in `index.js` → `lipSyncMessage` function to match your local path |
| `ELEVEN_LABS_API_KEY` not set | Add your ElevenLabs API key to the `.env` file in `ai-avatar-backend/` |
| Vertex AI authentication error | Run `gcloud auth application-default login` or configure a service account key |
| Frontend can't connect to backend | Make sure the backend is running on port `3000` before starting the frontend |
| FFmpeg not found | Install FFmpeg and ensure it is accessible in your system `PATH` (`ffmpeg -version` should work in terminal) |
| Port 3000 already in use | Stop the conflicting process or change the `port` variable in `index.js` and update `backendUrl` in `useChat.jsx` |
| Audio files not generating | Check that the `audios/` folder exists inside `ai-avatar-backend/` |