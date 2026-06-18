# رفع التحديثات وفتح صفحة النشر على Render
$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $PSScriptRoot
$git = "C:\Program Files\Git\cmd\git.exe"
$RepoUrl = "https://github.com/Ahmedeid532003/chalet-management"
$DeployUrl = "https://render.com/deploy?repo=$RepoUrl"

Set-Location $ProjectRoot

Write-Host "جاري رفع آخر التحديثات..." -ForegroundColor Cyan
& $git add -A
$status = & $git status --porcelain
if ($status) {
    & $git commit -m "Improve Render auto-wiring for deployment"
    & $git push origin main
}

Write-Host ""
Write-Host "افتح الرابط التالي لإكمال النشر على Render:" -ForegroundColor Green
Write-Host $DeployUrl
Write-Host ""
Write-Host "الخطوات:" -ForegroundColor Yellow
Write-Host "  1. سجّل دخول / أنشئ حساب Render"
Write-Host "  2. اربط GitHub واسمح لـ Render بالوصول للمستودع"
Write-Host "  3. اضغط Deploy Blueprint"
Write-Host "  4. انتظر 10-15 دقيقة حتى يكتمل البناء"
Write-Host ""

Start-Process $DeployUrl
