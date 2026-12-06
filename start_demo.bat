@echo off
REM One-click local demo for Windows: installs dependencies (first run only), starts the API and the
REM web app, and opens the browser.   Usage:  start_demo.bat          (keep previous governance state)
REM                                           start_demo.bat fresh    (clean Control Tower)
setlocal
cd /d "%~dp0"

where python >nul 2>nul || (echo Python 3.10+ is required: https://www.python.org/downloads/ & pause & exit /b 1)
where npm >nul 2>nul || (echo Node.js 20+ is required: https://nodejs.org/ & pause & exit /b 1)

if not exist .venv (
  echo ==^> Creating Python environment ^(first run only^)...
  python -m venv .venv || (pause & exit /b 1)
)
if not exist .venv\.installed (
  echo ==^> Installing Python packages ^(first run only, a few minutes^)...
  .venv\Scripts\python -m pip install -q -r requirements.txt || (pause & exit /b 1)
  type nul > .venv\.installed
)
if not exist web\node_modules (
  echo ==^> Installing web packages ^(first run only^)...
  pushd web & call npm install --no-audit --no-fund & popd
)

if /i "%~1"=="fresh" (
  echo ==^> Clearing previous governance state...
  if exist runtime rmdir /s /q runtime
  if exist models\artifacts\challengers rmdir /s /q models\artifacts\challengers
  if exist models\registry\lifecycle_state.json del /q models\registry\lifecycle_state.json
)

echo ==^> Starting the API in a new window on http://localhost:8000 ...
start "Railway Buddy API (close to stop)" cmd /k ".venv\Scripts\python -m uvicorn backend.main:app --port 8000"

echo ==^> Waiting for the API to load the models...
powershell -NoProfile -Command "for($i=0;$i -lt 90;$i++){try{Invoke-WebRequest -UseBasicParsing http://127.0.0.1:8000/health -TimeoutSec 2 | Out-Null; exit 0}catch{Start-Sleep 1}}; exit 1" || echo The API is slow to start - the page will connect once it is up.

echo ==^> Opening Railway Buddy at http://localhost:5173  (close this window to stop)
cd web
call npm run dev -- --open
