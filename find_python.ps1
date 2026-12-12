# Auto-discover an Anaconda / Miniconda managed Python interpreter.
# Called by run_chat.bat: prints one python.exe path on success, exits non-zero otherwise.
# ASCII-only on purpose (Windows PowerShell 5.1 reads BOM-less files as ANSI).
$ErrorActionPreference = 'SilentlyContinue'
$ProgressPreference = 'SilentlyContinue'

function Test-Required($py) {
  if (-not (Test-Path -LiteralPath $py)) { return $false }
  & $py -c "import langchain, dotenv, requests, langgraph.checkpoint.sqlite" 1>$null 2>$null
  return ($LASTEXITCODE -eq 0)
}

# Fast check: does this interpreter's site-packages contain langchain?
function Has-Langchain($py) {
  $root = Split-Path -Path $py -Parent
  if (Test-Path -LiteralPath (Join-Path $root 'Lib\site-packages\langchain')) { return $true }
  $lib = Join-Path $root 'lib'
  if (Test-Path -LiteralPath $lib) {
    foreach ($d in (Get-ChildItem -LiteralPath $lib -Directory)) {
      if (Test-Path -LiteralPath (Join-Path $d.FullName 'site-packages\langchain')) { return $true }
    }
  }
  return $false
}

# 1) Explicit override
if ($env:CHAT_PYTHON -and (Test-Path -LiteralPath $env:CHAT_PYTHON)) {
  Write-Output ([IO.Path]::GetFullPath($env:CHAT_PYTHON))
  exit 0
}

$roots = New-Object System.Collections.Generic.List[string]

# 2) Currently activated conda env / conda executable
if ($env:CONDA_PREFIX) { $roots.Add($env:CONDA_PREFIX) }
if ($env:CONDA_EXE) {
  $d = Split-Path -Path $env:CONDA_EXE -Parent
  if ((Split-Path -Path $d -Leaf) -in @('Scripts', 'condabin')) { $d = Split-Path -Path $d -Parent }
  $roots.Add($d)
}
foreach ($name in @('conda.bat', 'conda.exe', 'conda')) {
  $cmd = Get-Command $name -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($cmd -and $cmd.Source) {
    $d = Split-Path -Path $cmd.Source -Parent
    if ((Split-Path -Path $d -Leaf) -in @('Scripts', 'condabin')) { $d = Split-Path -Path $d -Parent }
    $roots.Add($d)
    break
  }
}

# 3) Common install locations on local fixed drives (plus one level of subdirs)
$drives = @()
try {
  $drives = Get-CimInstance Win32_LogicalDisk -Filter "DriveType=3" |
    ForEach-Object { $_.DeviceID + '\' }
} catch {}
if (-not $drives -or $drives.Count -eq 0) {
  $drives = Get-PSDrive -PSProvider FileSystem | ForEach-Object { $_.Root }
}

$subPatterns = @(
  'anaconda3', 'miniconda3', 'Anaconda3', 'Miniconda3',
  'conda3\anaconda3', 'conda3\miniconda3',
  'ProgramData\anaconda3', 'ProgramData\miniconda3',
  'tools\anaconda3', 'tools\miniconda3'
)
foreach ($drv in $drives) {
  foreach ($p in $subPatterns) { $roots.Add((Join-Path $drv $p)) }
  foreach ($top in (Get-ChildItem -LiteralPath $drv -Directory -ErrorAction SilentlyContinue)) {
    if ($top.Name -match '(?i)conda') { $roots.Add($top.FullName) }
    foreach ($p in @('anaconda3', 'miniconda3', 'conda3\anaconda3', 'conda3\miniconda3')) {
      $roots.Add((Join-Path $top.FullName $p))
    }
  }
}

# 4) Common per-user locations
foreach ($p in @(
  "$env:USERPROFILE\anaconda3",
  "$env:USERPROFILE\miniconda3",
  "$env:USERPROFILE\conda3\anaconda3",
  "$env:LOCALAPPDATA\anaconda3",
  "$env:LOCALAPPDATA\miniconda3"
)) { $roots.Add($p) }

# Expand roots into candidate interpreters: <root>\python.exe and <root>\envs\*\python.exe
$cands = New-Object System.Collections.Generic.List[string]
$seenRoot = @{}
foreach ($r in $roots) {
  try { $full = [IO.Path]::GetFullPath($r) } catch { continue }
  if ($seenRoot.ContainsKey($full)) { continue }
  $seenRoot[$full] = 1
  $cands.Add((Join-Path $full 'python.exe'))
  $envs = Join-Path $full 'envs'
  if (Test-Path -LiteralPath $envs) {
    foreach ($e in (Get-ChildItem -LiteralPath $envs -Directory -ErrorAction SilentlyContinue)) {
      $cands.Add((Join-Path $e.FullName 'python.exe'))
    }
  }
}

# Prefer an interpreter that looks like it has langchain and all required deps
foreach ($p in $cands) {
  if ((Has-Langchain $p) -and (Test-Required $p)) {
    Write-Output $p
    exit 0
  }
}
# Fallback: any existing conda python (caller will report missing deps)
foreach ($p in $cands) {
  if (Test-Path -LiteralPath $p) {
    Write-Output ([IO.Path]::GetFullPath($p))
    exit 0
  }
}
exit 1
