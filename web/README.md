# Railway Buddy — interactive web app

A React single-page app on top of the existing FastAPI backend (`backend/main.py`). It runs alongside the
Streamlit UI and replaces none of it: both read from the same `/api/v1` endpoints.

**Stack:** React 19 · TypeScript · Vite · Tailwind CSS 4 · Recharts · Framer Motion · React Router.

| Home | AI travel planner |
|---|---|
| ![Home](../docs/screenshots/web-01-home.png) | ![Planner](../docs/screenshots/web-03-planner.png) |

| Ticket confirmation | Fare forecast |
|---|---|
| ![Ticket](../docs/screenshots/web-02-ticket.png) | ![Fare](../docs/screenshots/web-04-fare.png) |

![Control tower, dark mode](../docs/screenshots/web-05-tower-dark.png)

## Run the demo (one command)

Needs **Python 3.10+** and **Node.js 20+**. From the repository root:

- **Windows:** double-click `start_demo.bat` (or run `start_demo.bat fresh` for a clean Control Tower)
- **macOS / Linux:** `./start_demo.sh` (or `./start_demo.sh fresh`)

The first run installs everything (a few minutes, needs internet); later runs start in seconds and work
offline. The browser opens at http://localhost:5173. Stop with Ctrl+C (Windows: close both windows).

## Run it manually

Start the API first, from the repository root:

```bash
pip install -r requirements.txt
uvicorn backend.main:app --port 8000
```

Then start the web app:

```bash
cd web
npm install
npm run dev          # http://localhost:5173
```

Vite proxies `/api` and `/health` to `http://127.0.0.1:8000`. Point it elsewhere with
`RB_API_URL=http://host:port npm run dev`.

Production build: `npm run build` writes static files to `web/dist/`. Serve them behind the same origin as
the API (for example, a reverse proxy routing `/api` to FastAPI), or set `VITE_API_BASE` at build time and
add the web origin to `RB_ALLOWED_ORIGINS` on the API.

## What's interactive

| Page | Interaction |
|---|---|
| **Home** | Animated India map drawn from ~2,700 real station coordinates (no map tiles, works offline), cycling through real train routes · quick search · live governance counters |
| **Find trains** | Persona, class, budget and arrive-by changes re-rank results instantly · sort by best/cheapest/fastest/punctual · expandable “why this train” factor bars · persona weight bar · one-change connections |
| **AI travel planner** | Natural-language trip request · seven-agent pipeline animates while planning, then shows each agent's timing · selectable options · validator checks · approval countdown · passenger form → boarding-pass card · “try a prompt injection” button shows the security agent blocking it |
| **Ticket confirmation** | Drag the waitlist slider: confirmation gauge, Confirmed/RAC/WL split, berth donut and SHAP bars update as you drag · what-if curve across 8 waitlist positions · history by month |
| **Delay forecast** | Pick a halt from the train's real route (list or map) · live weather/congestion or what-if sliders and scenarios · 80 % interval band · delay-along-the-route chart · alerts and alternatives |
| **Fare forecast** | Day-by-day fare curve coloured by demand; scrub it with a slider or hover · best day marked · board/alight at any halt · compare every class · official fare breakdown · ways to save |
| **Fraud & bot shield** | Session-signal sliders and presets (regular, Tatkal rush, scalper bot, card testing) re-score live · SHAP evidence · live alert feed |
| **Control tower** | Live (5 s) governance score, service health with p95 sparklines, telemetry stream · chaos lab (traffic shift, concept drift, governance cycle) · approve/reject promotions · resolve incidents with evidence, 5 whys and playbook · drift (KS/PSI), live quality vs baseline, champion/challenger/canary with retrain, promote, stop and rollback · compliance checks and audit hash chain |

Everywhere: **Ctrl/⌘ K** command palette (pages, trains, stations, “plan …”, “ask support …”), a floating support
chat that keeps its history across pages and shows grounding score, sources and star ratings, dark mode,
mobile layout, and a **Staff & reviewer view** toggle that adds governance receipts and outcome-reporting forms
(outcomes go to `POST /governance/outcomes` and feed live accuracy).

## Staff actions and keys

Governance pages are readable by anyone. Actions need an API key, entered via **Staff sign-in** on the
Control tower and kept in `sessionStorage` only:

- operator key (`RB_OPERATOR_KEY`): chaos lab, retrain, stop canary, rollback, resolve incidents
- admin key (`RB_ADMIN_KEY`): approve or reject promotions

Without those env vars the API uses development keys and the dialog says so. Set real keys before sharing a
deployment.

## Lookups added for this app

`backend/routers/meta.py` adds read-only endpoints the pickers and map use:

- `GET /api/v1/meta/stations?q=` — station autocomplete (codes, names, cities)
- `GET /api/v1/meta/trains?q=` — train autocomplete
- `GET /api/v1/meta/trains/{number}/route` — every halt with coordinates, times and distance
- `GET /api/v1/meta/stations/map` — compact coordinates of every station (for the map)

## Layout

```
web/src/
  lib/          api client, types, hooks (debounced live queries, polling), formatters, app state
  components/   UI kit, pickers, India map, SHAP bars & governance receipt, layout, chat, command palette
  pages/        Home, Trains, Planner, Ticket, Delay, Fare, Fraud, Tower
```
