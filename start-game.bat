@echo off
setlocal
cd /d "%~dp0"

echo [Doorbox] Dang cai dat dependencies (npm install)...
call npm run build
if errorlevel 1 exit /b 1

echo [Doorbox] Khoi dong server — API va frontend cung mot process...
start "Doorbox Server" cmd /k "npm run dev"

echo [Doorbox] Cho server listening tai http://localhost:3000 ...
powershell -NoProfile -ExecutionPolicy Bypass -Command "$ok=$false; for ($i=0; $i -lt 45; $i++) { try { Invoke-WebRequest -Uri 'http://127.0.0.1:3000/' -UseBasicParsing -TimeoutSec 2 | Out-Null; $ok=$true; break } catch { Start-Sleep -Seconds 1 } }; if (-not $ok) { exit 1 }"
if errorlevel 1 (
  echo Khong ket noi duoc server trong 45 giay. Xem cua so "Doorbox Server".
  pause
  exit /b 1
)

start http://localhost:3000
echo [Doorbox] Da mo trinh duyet. Dong cua so "Doorbox Server" de tat server.
endlocal
