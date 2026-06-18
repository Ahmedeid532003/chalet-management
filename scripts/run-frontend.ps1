$ErrorActionPreference = "Stop"

$ProjectRoot = Split-Path -Parent $PSScriptRoot
$FrontendDir = Join-Path $ProjectRoot "frontend"
$LogDir = Join-Path $ProjectRoot "logs"
$LogFile = Join-Path $LogDir "frontend.log"
$Node = "C:\Program Files\nodejs\node.exe"
$Next = Join-Path $FrontendDir "node_modules\next\dist\bin\next"

New-Item -ItemType Directory -Force -Path $LogDir | Out-Null
Set-Location $FrontendDir

& $Node $Next start -p 5178 -H 127.0.0.1 *>> $LogFile
