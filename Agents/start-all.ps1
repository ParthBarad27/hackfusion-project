# ============================================================
# start-all.ps1  –  Start the full AI-Avatar local stack
# Run once from the repo root:  .\start-all.ps1
# ============================================================

$root     = Split-Path -Parent $MyInvocation.MyCommand.Path
$backend  = Join-Path $root "ai-avatar\ai-avatar-backend"
$frontend = Join-Path $root "ai-avatar\ai-avatar-frontend"
$piperModel = Join-Path $backend "piper-models\en_US-lessac-medium.onnx"

function Is-PortOpen($port) {
    try {
        $tcp = [System.Net.Sockets.TcpClient]::new()
        $tcp.Connect("127.0.0.1", $port) | Out-Null
        $tcp.Close()
        return $true
    } catch { return $false }
}

Write-Host "`n=== AI Avatar Stack Startup ===" -ForegroundColor Cyan

# ── 1. Ollama ──────────────────────────────────────────────
if (Is-PortOpen 11434) {
    Write-Host "[SKIP]  Ollama  :11434 already running" -ForegroundColor Green
} else {
    Write-Host "[START] Ollama  :11434 ..." -ForegroundColor Yellow
    Start-Process "ollama" -ArgumentList "serve" -WindowStyle Minimized
    Start-Sleep -Seconds 3
}

# ── 2. Piper TTS ───────────────────────────────────────────
if (Is-PortOpen 5002) {
    Write-Host "[SKIP]  Piper   :5002  already running" -ForegroundColor Green
} else {
    Write-Host "[START] Piper   :5002  ..." -ForegroundColor Yellow
    $piperArgs = "-m piper.http_server --port 5002 -m `"$piperModel`" --data-dir `"$(Join-Path $backend 'piper-models')`""
    Start-Process "python" -ArgumentList $piperArgs -WorkingDirectory $backend -WindowStyle Minimized
    Start-Sleep -Seconds 2
}

# ── 3. Whisper STT ─────────────────────────────────────────
if (Is-PortOpen 5003) {
    Write-Host "[SKIP]  Whisper :5003  already running" -ForegroundColor Green
} else {
    Write-Host "[START] Whisper :5003  ..." -ForegroundColor Yellow
    Start-Process "python" -ArgumentList "whisper_server.py" -WorkingDirectory $backend -WindowStyle Minimized
    Start-Sleep -Seconds 4
}

# ── 4. Avatar Backend (Node.js) ────────────────────────────
if (Is-PortOpen 3001) {
    Write-Host "[SKIP]  Backend :3001  already running" -ForegroundColor Green
} else {
    Write-Host "[START] Backend :3001  ..." -ForegroundColor Yellow
    Start-Process "node" -ArgumentList "index.js" -WorkingDirectory $backend -WindowStyle Minimized
    Start-Sleep -Seconds 2
}

# ── 5. Frontend (Vite) ─────────────────────────────────────
if (Is-PortOpen 5173) {
    Write-Host "[SKIP]  Frontend:5173  already running" -ForegroundColor Green
} else {
    Write-Host "[START] Frontend:5173  ..." -ForegroundColor Yellow
    $vite = Join-Path $frontend "node_modules\vite\bin\vite.js"
    Start-Process "node" -ArgumentList "`"$vite`"" -WorkingDirectory $frontend -WindowStyle Normal
    Start-Sleep -Seconds 3
}

# ── Health check ───────────────────────────────────────────
Write-Host "`n=== Service Status ===" -ForegroundColor Cyan
@(
    @{Name="Ollama  "; Port=11434; URL="http://localhost:11434/api/tags"},
    @{Name="Piper   "; Port=5002;  URL="http://localhost:5002/voices"},
    @{Name="Whisper "; Port=5003;  URL="http://localhost:5003/"},
    @{Name="Backend "; Port=3000;  URL="http://localhost:3000/"},
    @{Name="Frontend"; Port=5173;  URL="http://localhost:5173/"}
) | ForEach-Object {
    try {
        $r = Invoke-WebRequest $_.URL -TimeoutSec 4 -UseBasicParsing -EA Stop
        Write-Host "  $($_.Name):$($_.Port)  UP  [$($r.StatusCode)]" -ForegroundColor Green
    } catch {
        if (Is-PortOpen $_.Port) {
            Write-Host "  $($_.Name):$($_.Port)  UP  (port open)" -ForegroundColor Green
        } else {
            Write-Host "  $($_.Name):$($_.Port)  DOWN" -ForegroundColor Red
        }
    }
}

Write-Host "`nFrontend → http://localhost:5173`n" -ForegroundColor Cyan
