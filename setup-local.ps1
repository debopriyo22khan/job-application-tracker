# One-click local setup for the Job Application Tracker on Windows (no Docker).
# Uses your installed PostgreSQL. Installs uv and bun (and Python 3.14 through uv)
# inside the project's parent folder, so nothing large goes onto drive C:.
# Secrets go into .env.local, which git ignores. Everything is logged to setup-log.txt.

$ErrorActionPreference = "Continue"
$ProjectDir = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $ProjectDir
$ToolsDir = Join-Path (Split-Path -Parent $ProjectDir) "_tools"
$LogFile = Join-Path $ProjectDir "setup-log.txt"
"Setup started $(Get-Date -Format s)" | Set-Content -Path $LogFile -Encoding ASCII

function Log([string]$msg, [string]$color = "Gray") {
    Write-Host $msg -ForegroundColor $color
    Add-Content -Path $LogFile -Value $msg -Encoding ASCII
}
function Step([string]$msg) { Log ""; Log "==> $msg" "Cyan" }
function Fail([string]$msg) {
    Log ""; Log "SETUP STOPPED: $msg" "Red"
    $env:PGPASSWORD = $null
    Read-Host "Press Enter to close"
    exit 1
}
function Run([string]$label, [scriptblock]$cmd) {
    Log "   > $label" "DarkGray"
    & $cmd 2>&1 | ForEach-Object {
        $line = "$_"
        Write-Host "     $line"
        Add-Content -Path $LogFile -Value "     $line" -Encoding ASCII
    }
    return $LASTEXITCODE
}

Log "Job Application Tracker - local setup" "Green"
Log "Project folder: $ProjectDir"
Log "Tools folder:   $ToolsDir"

# Keep uv, bun, Python and their caches off drive C:
New-Item -ItemType Directory -Force -Path $ToolsDir | Out-Null
$env:UV_INSTALL_DIR = Join-Path $ToolsDir "uv"
$env:UV_NO_MODIFY_PATH = "1"
$env:UV_CACHE_DIR = Join-Path $ToolsDir "uv-cache"
$env:UV_PYTHON_INSTALL_DIR = Join-Path $ToolsDir "python"
$env:BUN_INSTALL = Join-Path $ToolsDir "bun"
$env:BUN_INSTALL_CACHE_DIR = Join-Path $ToolsDir "bun-cache"
$env:Path = "$env:UV_INSTALL_DIR;$(Join-Path $env:BUN_INSTALL 'bin');$env:Path"

# ------------------------------------------------------------------ PostgreSQL
Step "1/8  Finding PostgreSQL"
$services = @(Get-CimInstance Win32_Service -Filter "Name LIKE 'postgresql%'" -ErrorAction SilentlyContinue)
if ($services.Count -eq 0) { Fail "No PostgreSQL service found. Install it from https://www.postgresql.org/download/windows/" }
foreach ($s in $services) { Log ("   found service {0}  ({1})" -f $s.Name, $s.State) }
if (@($services | Where-Object { $_.State -eq "Running" }).Count -eq 0) {
    Fail "PostgreSQL is installed but not running. Win+R -> services.msc -> start the postgresql service."
}
$psql = Get-ChildItem "C:\Program Files\PostgreSQL\*\bin\psql.exe" -ErrorAction SilentlyContinue |
    Sort-Object { [int]($_.Directory.Parent.Name -replace '\D', '') } -Descending | Select-Object -First 1
if (-not $psql) { Fail "Could not find psql.exe in C:\Program Files\PostgreSQL" }
$psql = $psql.FullName
$ports = @()
foreach ($p in 5432..5436) {
    $tcp = New-Object Net.Sockets.TcpClient
    try { if ($tcp.ConnectAsync("127.0.0.1", $p).Wait(400) -and $tcp.Connected) { $ports += $p } } catch {}
    $tcp.Close()
}
if ($ports.Count -eq 0) { Fail "PostgreSQL is not listening on ports 5432-5436." }
Log "   using $psql, listening on port(s) $($ports -join ', ')"

# ------------------------------------------------------------------ password
Step "2/8  Checking the postgres password"
Log "   Type the password you chose when you installed PostgreSQL (nothing shows while typing)." "Yellow"
$port = $null
for ($try = 1; $try -le 3 -and -not $port; $try++) {
    $secure = Read-Host "   postgres password" -AsSecureString
    $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
    $dbPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
    $env:PGPASSWORD = $dbPassword
    foreach ($p in $ports) {
        $ver = & $psql -U postgres -h localhost -p $p -w -tAc "SHOW server_version;" 2>$null
        if ($LASTEXITCODE -eq 0) { $port = $p; Log "   OK - PostgreSQL $($ver.Trim()) on port $p" "Green"; break }
    }
    if (-not $port) { Log "   That password did not work. Attempt $try of 3." "Yellow" }
}
if (-not $port) { Fail "Wrong postgres password 3 times." }

# ------------------------------------------------------------------ databases
Step "3/8  Creating the databases"
foreach ($db in @("job_tracker", "job_tracker_test")) {
    $exists = & $psql -U postgres -h localhost -p $port -w -tAc "SELECT 1 FROM pg_database WHERE datname='$db';" 2>$null
    if ("$exists".Trim() -eq "1") { Log "   $db already exists" }
    else {
        $code = Run "CREATE DATABASE $db" { & $psql -U postgres -h localhost -p $port -w -c "CREATE DATABASE $db;" }
        if ($code -ne 0) { Fail "Could not create database $db" }
    }
}
$env:PGPASSWORD = $null

# ------------------------------------------------------------------ .env.local
Step "4/8  Writing .env.local (git-ignored)"
$bytes = New-Object byte[] 32
[Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
$secret = ($bytes | ForEach-Object { $_.ToString("x2") }) -join ""
$encodedPw = [uri]::EscapeDataString($dbPassword)
$envLocal = @"
# Created by setup-local.ps1 for this computer only. Never commit this file.
DATABASE_URL=postgresql://postgres:$encodedPw@localhost:$port/job_tracker
SECRET_KEY=$secret
"@
[IO.File]::WriteAllText((Join-Path $ProjectDir ".env.local"), $envLocal, (New-Object Text.UTF8Encoding $false))
$testDbUrl = "postgresql://postgres:$encodedPw@localhost:$port/job_tracker_test"
$dbPassword = $null; $encodedPw = $null
Log "   .env.local written (database job_tracker on port $port, random SECRET_KEY)" "Green"

# ------------------------------------------------------------------ uv and bun
Step "5/8  Installing uv and bun into $ToolsDir (first time only)"
if (-not (Get-Command uv -ErrorAction SilentlyContinue)) {
    $code = Run "install uv (astral.sh)" { powershell -NoProfile -ExecutionPolicy Bypass -Command "irm https://astral.sh/uv/install.ps1 | iex" }
    if (-not (Get-Command uv -ErrorAction SilentlyContinue)) { Fail "uv installation failed (see above)." }
}
Log ("   " + (& uv --version))
if (-not (Get-Command bun -ErrorAction SilentlyContinue)) {
    $code = Run "install bun (bun.sh)" { powershell -NoProfile -ExecutionPolicy Bypass -Command "irm https://bun.sh/install.ps1 | iex" }
    if (-not (Get-Command bun -ErrorAction SilentlyContinue)) { Fail "bun installation failed (see above)." }
}
Log ("   bun " + (& bun --version))

# ------------------------------------------------------------------ backend
Step "6/8  Backend: Python 3.14, packages, migrations, first user"
Set-Location (Join-Path $ProjectDir "backend")
$code = Run "uv sync" { uv sync }
if ($code -ne 0) { Fail "Backend package installation failed." }
$code = Run "alembic upgrade head" { uv run alembic upgrade head }
if ($code -ne 0) { Fail "Migrations failed." }
$code = Run "create first superuser" { uv run python app/initial_data.py }

# Tests run against the separate test database, so they never touch your data
$env:DATABASE_URL = $testDbUrl
$null = Run "migrate test database" { uv run alembic upgrade head }
$testCode = Run "pytest (85 tests)" { uv run pytest tests/ -q -p no:warnings }
$env:DATABASE_URL = $null
$testDbUrl = $null

# ------------------------------------------------------------------ frontend
Step "7/8  Frontend packages"
Set-Location $ProjectDir
$code = Run "bun install" { bun install }
if ($code -ne 0) { Fail "Frontend package installation failed." }

Log ""
if ($testCode -eq 0) { Log "RESULT: BACKEND TESTS PASSED" "Green" } else { Log "RESULT: SOME BACKEND TESTS FAILED (see above)" "Red" }

# ------------------------------------------------------------------ start
Step "8/8  Starting the app"
& (Join-Path $ProjectDir "start-app.ps1") -NoPause
Log "Setup finished $(Get-Date -Format s)"
Log "Log in at http://localhost:5173 with admin@example.com / changethis (from .env), or sign up." "Green"
Read-Host "Press Enter to close this window (the app keeps running in its own windows)"
