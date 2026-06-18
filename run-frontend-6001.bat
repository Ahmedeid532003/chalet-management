@echo off
cd /d C:\Users\Administrator\Downloads\shaleh\4aleh-main\frontend
echo Building frontend...
call npm run build
if errorlevel 1 (
  echo Build failed. Frontend was not restarted.
  pause
  exit /b 1
)
echo Starting frontend on port 6001...
"C:\Program Files\nodejs\node.exe" node_modules\next\dist\bin\next start -p 6001 -H 0.0.0.0
pause
