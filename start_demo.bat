@echo off
REM One-click local demo for Windows: installs dependencies (first run only), starts the API and the
REM web app, and opens the browser.   Usage:  start_demo.bat          (keep previous governance state)
REM                                           start_demo.bat fresh    (clean Control Tower)
setlocal
cd /d "%~dp0"

REM The saved models need Python 3.10-3.13 (prefer 3.11). Use the Windows "py" launcher to find one,
REM so a newer Python installed alongside (e.g. 3.14 or 3.15) is never picked by mistake.
set "PY="
py -3.11 --version >nul 2>nul && set "PY=py -3.11"
if not defined PY (py -3.12 --version >nul 2>nul && set "PY=py -3.12")
if not defined PY (py -3.13 --version >nul 2>nul && set "PY=py -3.13")
if not defined PY (py -3.10 --version >nul 2>nul && set "PY=py -3.10")
if not defined PY (
  python -c "import sys; sys.exit(0 if (3,10) <= sys.version_info[:2] <= (3,13) else 1)" >nul 2>nul && set "PY=python"
)
if not defined PY (
  echo.
  echo This project needs Python 3.11 ^(3.10 to 3.13 also work^). Your Python is too new or missing.
  echo Install Python 3.11 from https://www.python.org/downloads/release/python-3119/
  echo ^(choose "Windows installer 64-bit"^). You can keep your other Python installed.
  echo Then run start_demo.bat again.
  echo.
  pause & exit /b 1
)
echo ==^> Using Python:
%PY% --version
where npm >nul 2>nul || (echo Node.js 20+ is required: https://nodejs.org/ & pause & exit /b 1)

if not exist .venv (
  echo ==^> Creating Python environment ^(first run only^)...
  %PY% -m venv .venv || (pause & exit /b 1)
)
if not exist .venv\.installed (
  echo ==^> Installing Python packages ^(first run only, a few minutes^)...
  .venv\Scripts\python -m pip install -q --upgrade pip & .venv\Scripts\python -m pip install -r requirements.txt || (pause & exit /b 1)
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
