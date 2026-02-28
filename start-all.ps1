# ============================================================
# start-all.ps1  –  Start the FULL KlugMed stack
# Run from project root:  .\start-all.ps1
# ============================================================
# PORT MAP:
#   5000  – Main Express Backend (Node.js)
#   5173  – Main Frontend (Vite/React)
#   3001  – AI Avatar Backend (Node.js)
#   5174  – AI Avatar Frontend (Vite/React)
#   11434 – Ollama LLM
#   5002  – Piper TTS (Python)
#   5003  – Whisper STT (Python)
#   5000  – Python Agents (connect to backend at 5000)
# ============================================================

$root           = Split-Path -Parent $MyInvocation.MyCommand.Path
$mainBackend    = $root
$mainFrontend   = Join-Path $root "medisync-frontend"
$avatarBackend  = Join-Path $root "ai-avatar\ai-avatar-backend"
$avatarFrontend = Join-Path $root "ai-avatar\ai-avatar-frontend"
$agentsDir      = Join-Path $root "Agents"
$venvPython     = Join-Path $root ".venv\Scripts\python.exe"
$piperModel     = Join-Path $avatarBackend "piper-models\en_US-lessac-medium.onnx"

function Is-PortOpen($port) {
    try {
        $tcp = [System.Net.Sockets.TcpClient]::new()
        $tcp.Connect("127.0.0.1", $port) | Out-Null
        $tcp.Close()
        return $true
    } catch { return $false }
}

Write-Host ""
Write-Host "======================================================" -ForegroundColor Cyan
Write-Host "      KlugMed Full Stack Launcher" -ForegroundColor Cyan
Write-Host "======================================================" -ForegroundColor Cyan
Write-Host ""

# ── 1. Ollama LLM ──────────────────────────────────────────
if (Is-PortOpen 11434) {
    Write-Host "[SKIP]  Ollama      :11434 already running" -ForegroundColor Green
} else {
    Write-Host "[START] Ollama      :11434 ..." -ForegroundColor Yellow
    Start-Process "ollama" -ArgumentList "serve" -WindowStyle Minimized
    Start-Sleep -Seconds 3
    # Pull model if not present
    Start-Process "ollama" -ArgumentList "pull mistral" -WindowStyle Minimized
}

# ── 2. Piper TTS ───────────────────────────────────────────
if (Is-PortOpen 5002) {
    Write-Host "[SKIP]  Piper TTS   :5002  already running" -ForegroundColor Green
} else {
    Write-Host "[START] Piper TTS   :5002  ..." -ForegroundColor Yellow
    if (Test-Path $piperModel) {
        $piperDataDir = Join-Path $avatarBackend "piper-models"
        $piperArgs = @(
            "-m", "piper.http_server",
            "--port", "5002",
            "-m", $piperModel,
            "--data-dir", $piperDataDir
        )
        Start-Process $venvPython -ArgumentList $piperArgs -WorkingDirectory $avatarBackend -WindowStyle Minimized
    } else {
        Write-Host "       Piper model not found - TTS will use ElevenLabs fallback" -ForegroundColor DarkYellow
    }
    Start-Sleep -Seconds 2
}

# ── 3. Whisper STT ─────────────────────────────────────────
if (Is-PortOpen 5003) {
    Write-Host "[SKIP]  Whisper STT :5003  already running" -ForegroundColor Green
} else {
    Write-Host "[START] Whisper STT :5003  ..." -ForegroundColor Yellow
    $wsPath = Join-Path $avatarBackend "whisper_server.py"
    if (Test-Path $wsPath) {
        Start-Process $venvPython -ArgumentList "whisper_server.py" -WorkingDirectory $avatarBackend -WindowStyle Minimized
    }
    Start-Sleep -Seconds 4
}

# ── 4. Main Backend ────────────────────────────────────────
if (Is-PortOpen 5000) {
    Write-Host "[SKIP]  Main Backend:5000  already running" -ForegroundColor Green
} else {
    Write-Host "[START] Main Backend:5000  ..." -ForegroundColor Yellow
    Start-Process "node" -ArgumentList "server.js" -WorkingDirectory $mainBackend -WindowStyle Minimized
    Start-Sleep -Seconds 4
}

# ── 5. Avatar Backend ──────────────────────────────────────
if (Is-PortOpen 3001) {
    Write-Host "[SKIP]  Avatar Bot  :3001  already running" -ForegroundColor Green
} else {
    Write-Host "[START] Avatar Bot  :3001  ..." -ForegroundColor Yellow
    Start-Process "node" -ArgumentList "index.js" -WorkingDirectory $avatarBackend -WindowStyle Minimized
    Start-Sleep -Seconds 3
}

# ── 6. Python Agents ───────────────────────────────────────
Write-Host "[START] Python Agents (background scheduling) ..." -ForegroundColor Yellow
Start-Process $venvPython -ArgumentList "service.py" -WorkingDirectory $agentsDir -WindowStyle Minimized
Start-Sleep -Seconds 2

# ── 7. Main Frontend ───────────────────────────────────────
if (Is-PortOpen 5173) {
    Write-Host "[SKIP]  Main UI     :5173  already running" -ForegroundColor Green
} else {
    Write-Host "[START] Main UI     :5173  ..." -ForegroundColor Yellow
    Start-Process "npm" -ArgumentList "run dev" -WorkingDirectory $mainFrontend -WindowStyle Minimized
    Start-Sleep -Seconds 3
}

# ── 8. Avatar Frontend ─────────────────────────────────────
if (Is-PortOpen 5174) {
    Write-Host "[SKIP]  Avatar UI   :5174  already running" -ForegroundColor Green
} else {
    Write-Host "[START] Avatar UI   :5174  ..." -ForegroundColor Yellow
    Start-Process "npm" -ArgumentList "run dev -- --port 5174" -WorkingDirectory $avatarFrontend -WindowStyle Minimized
    Start-Sleep -Seconds 3
}

Write-Host ""
Write-Host "======================================================" -ForegroundColor Green
Write-Host "All KlugMed services started" -ForegroundColor Green
Write-Host "------------------------------------------------------" -ForegroundColor Green
Write-Host "Main App      -> http://localhost:5173" -ForegroundColor Green
Write-Host "Main Backend  -> http://localhost:5000/api/v1" -ForegroundColor Green
Write-Host "Avatar Bot    -> http://localhost:3001" -ForegroundColor Green
Write-Host "Avatar UI     -> http://localhost:5174" -ForegroundColor Green
Write-Host "Ollama LLM    -> http://localhost:11434" -ForegroundColor Green
Write-Host "======================================================" -ForegroundColor Green
Write-Host ""
