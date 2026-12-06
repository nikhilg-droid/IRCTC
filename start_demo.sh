#!/usr/bin/env bash
# One-command local demo: installs dependencies (first run only), starts the API and the web app,
# and opens the browser. Usage:  ./start_demo.sh          (keep previous governance state)
#                                ./start_demo.sh fresh    (clean Control Tower: no old incidents)
set -e
cd "$(dirname "$0")"

PY=$(command -v python3 || command -v python || true)
[ -z "$PY" ] && { echo "Python 3.10+ is required: https://www.python.org/downloads/"; exit 1; }
command -v npm >/dev/null || { echo "Node.js 20+ is required: https://nodejs.org/"; exit 1; }

if [ ! -d .venv ]; then
  echo "==> Creating Python environment (first run only)…"
  "$PY" -m venv .venv
fi
if [ ! -f .venv/.installed ]; then
  echo "==> Installing Python packages (first run only, a few minutes)…"
  .venv/bin/pip install -q -r requirements.txt && touch .venv/.installed
fi
if [ ! -d web/node_modules ]; then
  echo "==> Installing web packages (first run only)…"
  (cd web && npm install --no-audit --no-fund)
fi

if [ "${1:-}" = "fresh" ]; then
  echo "==> Clearing previous governance state…"
  rm -rf runtime models/artifacts/challengers models/registry/lifecycle_state.json
fi

echo "==> Starting the API on http://localhost:8000 …"
.venv/bin/python -m uvicorn backend.main:app --port 8000 > api.log 2>&1 &
API_PID=$!
trap 'echo; echo "Stopping…"; kill $API_PID 2>/dev/null' EXIT INT TERM

for i in $(seq 1 90); do
  curl -s http://127.0.0.1:8000/health >/dev/null 2>&1 && break
  kill -0 $API_PID 2>/dev/null || { echo "The API failed to start — see api.log"; exit 1; }
  sleep 1
done

echo "==> Opening Railway Buddy at http://localhost:5173  (press Ctrl+C here to stop)"
cd web && npm run dev -- --open
