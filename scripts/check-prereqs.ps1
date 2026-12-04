# GIFTQUEST prerequisite checker (DEV-018). Read-only: it installs and changes nothing.
# Usage: CHECK_PREREQUISITES.cmd   (works even before Node.js is installed)
# Writes a copy of the report to data\logs\prereq-report.txt.
param([switch]$NoPause)
$ErrorActionPreference = 'Continue'
$Root = Split-Path -Parent $PSScriptRoot
$Port = 4222
$brandName = 'GIFTQUEST'
try { $brandName = (Get-Content (Join-Path $Root 'shared\brand.json') -Raw -Encoding UTF8 | ConvertFrom-Json).productName } catch {}

$results = New-Object System.Collections.Generic.List[object]
function Add-Result($status, $item, $detail, $fix) { $results.Add([pscustomobject]@{ Status = $status; Item = $item; Detail = $detail; Fix = $fix }) }

# --- Windows
$os = Get-CimInstance Win32_OperatingSystem
$build = [int]$os.BuildNumber
if ($build -ge 10240 -and [Environment]::Is64BitOperatingSystem) { Add-Result 'PASS' 'Windows' "$($os.Caption) (build $build, 64-bit)" '' }
else { Add-Result 'FAIL' 'Windows' "$($os.Caption) build $build, 64-bit=$([Environment]::Is64BitOperatingSystem)" 'Windows 10 or 11 (64-bit) is required.' }

# --- Node.js (required)
$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) {
  Add-Result 'FAIL' 'Node.js' 'not installed' 'Install Node.js 24 LTS: nodejs.org -> Download -> "Windows Installer (.msi)" for v24 (or in a terminal: winget install OpenJS.NodeJS.LTS, then check that "node -v" shows v24). Close and reopen this window afterwards.'
} else {
  $v = (& node -v).Trim().TrimStart('v'); $major = [int]$v.Split('.')[0]
  if ($major -lt 24) { Add-Result 'FAIL' 'Node.js' "v$v (too old)" 'Install Node.js 24 LTS from nodejs.org (the installer upgrades the old version).' }
  elseif ($major -eq 24) { Add-Result 'PASS' 'Node.js' "v$v" '' }
  else { Add-Result 'WARN' 'Node.js' "v$v (newer than the tested v24)" 'Probably fine. If anything fails, install Node.js 24 LTS from nodejs.org (Previous Releases).' }
  $npm = Get-Command npm -ErrorAction SilentlyContinue
  if ($npm) { Add-Result 'PASS' 'npm' (& npm -v 2>$null) '' } else { Add-Result 'FAIL' 'npm' 'not found' 'Reinstall Node.js (npm comes with it).' }
}

# --- Chrome (required for the tested experience)
$chrome = @("$env:ProgramFiles\Google\Chrome\Application\chrome.exe", "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe", "$env:LocalAppData\Google\Chrome\Application\chrome.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
if ($chrome) { Add-Result 'PASS' 'Google Chrome' ((Get-Item $chrome).VersionInfo.ProductVersion) '' }
else {
  $edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
  Add-Result 'FAIL' 'Google Chrome' ('not installed' + $(if ($edge) { ' (Microsoft Edge found: it may work but is NOT tested)' } else { '' })) 'Install Google Chrome from google.com/chrome (or: winget install Google.Chrome).'
}

# --- Git (only needed to download/update the program)
$gitc = Get-Command git -ErrorAction SilentlyContinue
if ($gitc) { Add-Result 'PASS' 'Git (setup only)' ((& git --version) -replace 'git version ', '') '' }
else { Add-Result 'WARN' 'Git (setup only)' 'not installed' 'Only needed to clone/update from GitHub. Install from git-scm.com (or: winget install Git.Git), or download the repository as a ZIP instead.' }

# --- Program state
$hasDeps = Test-Path (Join-Path $Root 'node_modules\fastify')
$hasDist = Test-Path (Join-Path $Root 'dist\index.html')
$hasDb = Test-Path (Join-Path $Root 'data\giftquest.sqlite')
if ($hasDeps) { Add-Result 'PASS' 'Components' 'installed' '' } else { Add-Result 'INFO' 'Components' 'not installed yet' 'START_JANY_GAME installs them on first run (needs internet once, about 1 minute).' }
if ($hasDist) { Add-Result 'PASS' 'Game screens' 'built' '' } else { Add-Result 'INFO' 'Game screens' 'not built yet' 'START_JANY_GAME builds them automatically.' }
if ($hasDb) { Add-Result 'PASS' 'Game data' 'database present' '' } else { Add-Result 'INFO' 'Game data' 'no database yet' 'Import your content with IMPORT_PERSONAL_CONTENT (see docs\INSTALL_AND_TRANSFER.md).' }

# --- Folder writable + disk + memory
try { $t = Join-Path $Root ".write-test-$PID"; Set-Content $t 'x'; Remove-Item $t; Add-Result 'PASS' 'Folder writable' $Root '' }
catch { Add-Result 'FAIL' 'Folder writable' $Root 'Move the game folder to Documents (not Program Files or a read-only drive).' }
$drive = Get-PSDrive -Name ($Root.Substring(0, 1)) -ErrorAction SilentlyContinue
if ($drive) {
  $freeGb = [math]::Round($drive.Free / 1GB, 1)
  if ($freeGb -ge 2) { Add-Result 'PASS' 'Free disk space' "$freeGb GB" '' } else { Add-Result 'WARN' 'Free disk space' "$freeGb GB" 'Free up at least 2 GB (backups and media need space).' }
}
$ramGb = [math]::Round((Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory / 1GB, 1)
if ($ramGb -ge 4) { Add-Result 'PASS' 'Memory' "$ramGb GB" '' } else { Add-Result 'WARN' 'Memory' "$ramGb GB" 'Close other programs while playing.' }

# --- Port
$busy = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
if (-not $busy) { Add-Result 'PASS' "Port $Port" 'free' '' }
else {
  $isUs = $false; try { $isUs = ((Invoke-RestMethod "http://127.0.0.1:$Port/api/v1/health" -TimeoutSec 2).app -eq 'giftquest') } catch {}
  if ($isUs) { Add-Result 'PASS' "Port $Port" "in use by $brandName (already running)" '' }
  else { $owner = (Get-Process -Id $busy[0].OwningProcess -ErrorAction SilentlyContinue).ProcessName; Add-Result 'FAIL' "Port $Port" "used by another program ($owner)" "Close '$owner' or restart the computer. Do not change the port." }
}

# --- Displays (laptop screen, projector, TV)
try {
  Add-Type -AssemblyName System.Windows.Forms
  $screens = [System.Windows.Forms.Screen]::AllScreens
  foreach ($s in $screens) {
    $w = $s.Bounds.Width; $h = $s.Bounds.Height; $r = [math]::Round($w / $h, 2)
    $shape = switch ($r) { 1.78 { '16:9' } 1.77 { '16:9' } 1.6 { '16:10' } 1.33 { '4:3' } default { "ratio $r" } }
    $note = if ($shape -eq '16:9') { 'fills the screen' } else { 'game keeps its 16:9 shape with thin bars (no stretching)' }
    Add-Result 'INFO' ("Display " + $(if ($s.Primary) { '(main)' } else { '(extra)' })) "$w x $h logical px, $shape - $note" ''
  }
  if ($screens.Count -gt 1) { Add-Result 'INFO' 'Projector/TV' "$($screens.Count) displays connected" 'For the party: Windows+P -> "Duplicate" (same picture on both) or "Second screen only", then press F in the game for full screen.' }
} catch { Add-Result 'INFO' 'Displays' 'could not be listed' '' }

# --- Audio
$snd = @(Get-CimInstance Win32_SoundDevice -ErrorAction SilentlyContinue)
if ($snd.Count -gt 0) { Add-Result 'PASS' 'Audio devices' (($snd | ForEach-Object { "$($_.Name) [$($_.Status)]" }) -join '; ') 'In the game: Settings -> Sound test. HDMI/TV sound: right-click the speaker icon -> Sound settings -> choose the output.' }
else { Add-Result 'WARN' 'Audio devices' 'none found' 'Check speakers/drivers. The game works without sound.' }

# --- Power (laptops)
$bat = Get-CimInstance Win32_Battery -ErrorAction SilentlyContinue
if ($bat) {
  $plugged = $bat.BatteryStatus -eq 2
  Add-Result $(if ($plugged) { 'PASS' } else { 'WARN' }) 'Power' ("battery $($bat.EstimatedChargeRemaining)% - " + $(if ($plugged) { 'plugged in' } else { 'ON BATTERY' })) 'At the venue: plug in the charger; set Sleep to Never (Settings -> System -> Power).'
}

# --- Internet (needed ONLY for first-time setup; never during play)
$online = $false
try { $c = New-Object Net.Sockets.TcpClient; $iar = $c.BeginConnect('registry.npmjs.org', 443, $null, $null); $online = $iar.AsyncWaitHandle.WaitOne(3000) -and $c.Connected; $c.Close() } catch {}
if ($online) { Add-Result 'INFO' 'Internet' 'available' 'Needed only for the first-time install. Play works fully offline.' }
elseif ($hasDeps) { Add-Result 'PASS' 'Internet' 'offline (fine: components are already installed)' '' }
else { Add-Result 'WARN' 'Internet' 'not reachable' 'Connect once for the first-time install of components, then play offline.' }

# --- Report
$fails = @($results | Where-Object Status -eq 'FAIL').Count
$warns = @($results | Where-Object Status -eq 'WARN').Count
$color = @{ PASS = 'Green'; WARN = 'Yellow'; FAIL = 'Red'; INFO = 'Cyan' }
Write-Host ''
Write-Host "  $brandName - prerequisite check   $(Get-Date -Format 'yyyy-MM-dd HH:mm')   $env:COMPUTERNAME" -ForegroundColor Magenta
Write-Host ''
foreach ($r in $results) {
  Write-Host ("  [{0}] {1,-22} {2}" -f $r.Status, $r.Item, $r.Detail) -ForegroundColor $color[$r.Status]
  if ($r.Fix -and $r.Status -ne 'PASS') { Write-Host ("         -> {0}" -f $r.Fix) -ForegroundColor Gray }
}
Write-Host ''
if ($fails -eq 0) { Write-Host "  READY: no blocking problems ($warns warning(s)). Next: double-click START_JANY_GAME." -ForegroundColor Green }
else { Write-Host "  NOT READY: $fails problem(s) to fix (see the -> lines above), then run this check again." -ForegroundColor Red }
$logDir = Join-Path $Root 'data\logs'
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$results | Format-Table -AutoSize -Wrap | Out-String -Width 220 | Set-Content (Join-Path $logDir 'prereq-report.txt') -Encoding UTF8
Write-Host "  Report saved: data\logs\prereq-report.txt" -ForegroundColor Gray
Write-Host ''
if (-not $NoPause) { Read-Host '  Press Enter to close' | Out-Null }
exit $(if ($fails -gt 0) { 1 } else { 0 })
