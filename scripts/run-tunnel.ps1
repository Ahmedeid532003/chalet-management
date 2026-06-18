$ErrorActionPreference = "Stop"

$ProjectRoot = Split-Path -Parent $PSScriptRoot
$LogDir = Join-Path $ProjectRoot "logs"
$LogFile = Join-Path $LogDir "tunnel.log"
$Node = "C:\Program Files\nodejs\node.exe"
$LocalTunnel = Join-Path $ProjectRoot "tools\node_modules\localtunnel\bin\lt.js"

New-Item -ItemType Directory -Force -Path $LogDir | Out-Null
Set-Location $ProjectRoot

Get-CimInstance Win32_Process -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -like "*localtunnel*lt.js*" -or $_.CommandLine -like "*node_modules\localtunnel\bin\lt.js*" } |
    ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }

for ($attempt = 1; $attempt -le 30; $attempt++) {
    try {
        $response = Invoke-WebRequest -Uri "http://127.0.0.1:5178" -UseBasicParsing -TimeoutSec 5
        if ($response.StatusCode -eq 200) {
            break
        }
    } catch {
        Start-Sleep -Seconds 5
    }
}

& $Node $LocalTunnel --port 5178 --subdomain shaleh-khaled-2026 *>> $LogFile
