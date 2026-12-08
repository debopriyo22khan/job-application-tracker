# Starts the backend (http://localhost:8000) and frontend (http://localhost:5173)
# in their own windows, then opens the browser. Run setup-local.bat once first.
param([switch]$NoPause)

$ProjectDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ToolsDir = Join-Path (Split-Path -Parent $ProjectDir) "_tools"
$toolEnv = "`$env:UV_CACHE_DIR='$ToolsDir\uv-cache'; `$env:UV_PYTHON_INSTALL_DIR='$ToolsDir\python'; " +
           "`$env:BUN_INSTALL_CACHE_DIR='$ToolsDir\bun-cache'; `$env:Path='$ToolsDir\uv;$ToolsDir\bun\bin;' + `$env:Path; "

if (-not (Test-Path (Join-Path $ProjectDir ".env.local"))) {
    Write-Host "Run setup-local.bat first (it creates .env.local)." -ForegroundColor Red
    if (-not $NoPause) { Read-Host "Press Enter to close" }
    exit 1
}

function Start-Server([string]$folder, [string]$title, [string]$command) {
    # -EncodedCommand avoids quoting problems with spaces in the folder path
    $script = $toolEnv + "`$Host.UI.RawUI.WindowTitle='$title'; " + $command
    $encoded = [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($script))
    Start-Process powershell -WorkingDirectory (Join-Path $ProjectDir $folder) `
        -ArgumentList "-NoExit", "-EncodedCommand", $encoded
}

Start-Server "backend" "Job Tracker - backend :8000" "uv run fastapi dev app/main.py --port 8000"
Start-Server "frontend" "Job Tracker - frontend :5173" "bun run dev"

Write-Host "Backend:  http://localhost:8000/docs" -ForegroundColor Cyan
Write-Host "Frontend: http://localhost:5173" -ForegroundColor Cyan
Write-Host "Close the two server windows to stop the app."
Start-Sleep -Seconds 8
Start-Process "http://localhost:5173"
if (-not $NoPause) { Read-Host "Press Enter to close this window" }
