$ErrorActionPreference = "Stop"

function Test-ListeningPort {
    param([int]$Port)
    $connection = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
    return $null -ne $connection
}

function Test-CommandLineProcess {
    param([string]$Pattern)
    $process = Get-CimInstance Win32_Process -ErrorAction SilentlyContinue |
        Where-Object { $_.CommandLine -like $Pattern } |
        Select-Object -First 1
    return $null -ne $process
}

function Start-HiddenScript {
    param([string]$ScriptName)
    $scriptPath = Join-Path $PSScriptRoot $ScriptName
    Start-Process -FilePath "powershell.exe" -WindowStyle Hidden -ArgumentList @(
        "-NoProfile",
        "-ExecutionPolicy", "Bypass",
        "-File", "`"$scriptPath`""
    )
}

if (-not (Test-ListeningPort 8000)) {
    Start-HiddenScript "run-backend.ps1"
}

Start-Sleep -Seconds 8

if (-not (Test-ListeningPort 5178)) {
    Start-HiddenScript "run-frontend.ps1"
}

Start-Sleep -Seconds 12

if (-not (Test-CommandLineProcess "*localtunnel*shaleh-khaled-2026*")) {
    Start-HiddenScript "run-tunnel.ps1"
}
