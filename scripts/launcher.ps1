# GIFTQUEST one-click launcher (DEV-012 amended, DEV-015). Local only: binds to 127.0.0.1:4222.
# Usage: START_JANY_GAME.cmd   |   powershell -ExecutionPolicy Bypass -File scripts\launcher.ps1 [-NoBrowser] [-Stop] [-Backup]
param([switch]$NoBrowser, [switch]$Stop, [switch]$Backup)
$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root
$Port = 4222
$Url = "http://127.0.0.1:$Port/"
$Health = "http://127.0.0.1:$Port/api/v1/health"
$DataDir = Join-Path $Root 'data'
$LogDir = Join-Path $DataDir 'logs'
$PidFile = Join-Path $DataDir 'server.pid'
New-Item -ItemType Directory -Force -Path $LogDir | Out-Null

function Say($msg, $color = 'White') { Write-Host $msg -ForegroundColor $color }
function Fail($msg, [string[]]$fix) {
  Say ''
  Say "  PROBLEM: $msg" 'Red'
  if ($fix) { Say '  How to fix:' 'Yellow'; foreach ($f in $fix) { Say "    - $f" 'Yellow' } }
  Say "  Logs: $LogDir" 'Gray'
  Say ''
  Read-Host '  Press Enter to close'
  exit 1
}
function Test-App {
  try {
    $r = Invoke-RestMethod -Uri $Health -TimeoutSec 2
    return ($r.app -eq 'giftquest')
  } catch { return $false }
}
function Stop-App {
  if (Test-Path $PidFile) {
    $id = [int](Get-Content $PidFile)
    $p = Get-Process -Id $id -ErrorAction SilentlyContinue
    if ($p -and $p.ProcessName -like 'node*') { Stop-Process -Id $id -Force; Say "  Stopped GIFTQUEST (process $id)." 'Green' }
    Remove-Item $PidFile -Force -ErrorAction SilentlyContinue
  } else { Say '  GIFTQUEST is not running (no PID file).' 'Gray' }
}
function Open-Browser {
  if ($NoBrowser) { return }
  $chrome = @("$env:ProgramFiles\Google\Chrome\Application\chrome.exe", "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe", "$env:LocalAppData\Google\Chrome\Application\chrome.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
  if ($chrome) { Start-Process $chrome $Url } else { Start-Process $Url }
}

Say ''
Say '  ====================================================' 'Magenta'
Say '     GIFTQUEST  -  THE JANY GAME  (runs privately on this PC)' 'Magenta'
Say '  ====================================================' 'Magenta'
Say ''

if ($Stop) { Stop-App; Start-Sleep 1; exit 0 }

# 1. Node.js
$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) { Fail 'Node.js is not installed.' @('Install Node.js 24 LTS from https://nodejs.org (free), then run START_JANY_GAME again.') }
$ver = (& node -v).TrimStart('v')
if ([int]($ver.Split('.')[0]) -lt 24) { Fail "Node.js $ver is too old (need 24 or newer)." @('Install Node.js 24 LTS from https://nodejs.org, then try again.') }
Say "  [1/5] Node.js $ver ............ OK" 'Green'

if ($Backup) {
  & node backend/src/cli.ts backup manual
  if ($LASTEXITCODE -ne 0) { Fail 'Backup failed.' @('Close the game (STOP_JANY_GAME) and try again.') }
  Say '  Backup created in data\backups.' 'Green'; Start-Sleep 2; exit 0
}

# 2. Already running?
if (Test-App) {
  Say '  GIFTQUEST is already running. Opening the browser...' 'Green'
  Open-Browser; Start-Sleep 2; exit 0
}
$busy = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
if ($busy) {
  $owner = (Get-Process -Id $busy[0].OwningProcess -ErrorAction SilentlyContinue).ProcessName
  Fail "Port $Port is being used by another program ($owner). GIFTQUEST always uses this fixed address so saved data stays in one place." @("Close '$owner' (or restart the computer), then run START_JANY_GAME again.", 'Do not change the port: the address must stay http://127.0.0.1:4222')
}

# 3. Dependencies (first run only; needs internet once)
if (-not (Test-Path (Join-Path $Root 'node_modules\fastify'))) {
  Say '  [2/5] Installing components (first run only)...' 'Yellow'
  & npm ci --no-audit --no-fund *> (Join-Path $LogDir 'install.log')
  if ($LASTEXITCODE -ne 0) { Fail 'Installing components failed.' @('Connect to the internet for this first-time setup and try again.', 'See data\logs\install.log') }
}
Say '  [2/5] Components ............... OK' 'Green'

# 4. Build when missing or out of date
$dist = Join-Path $Root 'dist\index.html'
$needBuild = -not (Test-Path $dist)
if (-not $needBuild) {
  $built = (Get-Item $dist).LastWriteTime
  $newest = Get-ChildItem -Recurse -File frontend, engine, shared | Sort-Object LastWriteTime -Descending | Select-Object -First 1
  if ($newest.LastWriteTime -gt $built) { $needBuild = $true }
}
if ($needBuild) {
  Say '  [3/5] Preparing the game screens...' 'Yellow'
  & npm run build *> (Join-Path $LogDir 'build.log')
  if ($LASTEXITCODE -ne 0) { Fail 'Building the game screens failed.' @('See data\logs\build.log', 'Restore the last working version, or ask the developer.') }
}
Say '  [3/5] Game screens ............. OK' 'Green'

# 5. Daily safety backup (once per day, before starting)
$today = Get-Date -Format 'yyyyMMdd'
$hasToday = Test-Path (Join-Path $DataDir 'giftquest.sqlite')
if ($hasToday -and -not (Get-ChildItem (Join-Path $DataDir 'backups') -Directory -Filter "backup-$today-*" -ErrorAction SilentlyContinue)) {
  & node backend/src/cli.ts backup daily *> (Join-Path $LogDir 'backup.log')
  if ($LASTEXITCODE -eq 0) { Say '  [4/5] Daily backup ............. OK' 'Green' } else { Say '  [4/5] Daily backup skipped (see data\logs\backup.log)' 'Yellow' }
} else { Say '  [4/5] Daily backup ............. already done today' 'Green' }

# 6. Start the server (hidden) and wait until it answers
$log = Join-Path $LogDir 'server.log'
$err = Join-Path $LogDir 'server-error.log'
$proc = Start-Process -FilePath $node.Source -ArgumentList 'backend/src/main.ts' -WorkingDirectory $Root -WindowStyle Hidden -RedirectStandardOutput $log -RedirectStandardError $err -PassThru
Set-Content -Path $PidFile -Value $proc.Id
$ok = $false
for ($i = 0; $i -lt 40; $i++) {
  Start-Sleep -Milliseconds 500
  if ($proc.HasExited) { break }
  if (Test-App) { $ok = $true; break }
}
if (-not $ok) {
  $detail = if (Test-Path $err) { (Get-Content $err -Tail 5) -join ' ' } else { '' }
  Fail "The game service did not start. $detail" @('Run STOP_JANY_GAME, then START_JANY_GAME again.', 'If it still fails, restart the computer.', 'Your data is safe in the data\ folder and data\backups.')
}
Say "  [5/5] Game service ............. running at $Url" 'Green'
Open-Browser
Say ''
if ($NoBrowser) { Say "  Open $Url in Chrome. You can close this window." 'Cyan' } else { Say '  The game is open in Chrome. You can close this window.' 'Cyan' }
Say '  To stop the game service later: double-click STOP_JANY_GAME.' 'Cyan'
Say '  No internet is needed while playing.' 'Cyan'
Say ''
Start-Sleep 6
