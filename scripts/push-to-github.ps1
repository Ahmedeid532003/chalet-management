# رفع المشروع على GitHub وإنشاء مستودع جديد
# الاستخدام: .\scripts\push-to-github.ps1 -RepoName chalet-management

param(
    [string]$RepoName = "chalet-management",
    [switch]$Private
)

$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $PSScriptRoot
$git = "C:\Program Files\Git\cmd\git.exe"
$gh = "C:\Program Files\GitHub CLI\gh.exe"

Set-Location $ProjectRoot

& $gh auth status | Out-Null
if ($LASTEXITCODE -ne 0) {
    Write-Host "سجّل دخول GitHub أولاً:" -ForegroundColor Yellow
    Write-Host "  gh auth login --hostname github.com --git-protocol https --web"
    exit 1
}

$visibility = if ($Private) { "--private" } else { "--public" }
& $gh repo create $RepoName --source . --remote origin --push $visibility

if ($LASTEXITCODE -eq 0) {
    Write-Host ""
    Write-Host "تم رفع الكود بنجاح!" -ForegroundColor Green
    & $gh repo view --web
}
