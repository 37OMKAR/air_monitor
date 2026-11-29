<div align="center">

<img src="docs/banner.jpg" alt="Saans – Family Breath Budget: a sky-coloured app that shows each family member when to step out and what each breath costs" width="100%">

<br><br>

**Smog isn't one number. Saans turns free satellite and weather data into a plan for _each_ person in your family: when to step out, what it costs their lungs, and what that equals in cigarettes.**

<br>

![Tests](https://img.shields.io/badge/tests-324%20passing-0B7A66?style=for-the-badge)
![Coverage](https://img.shields.io/badge/coverage-98%25-0B7A66?style=for-the-badge)
![Accessibility](https://img.shields.io/badge/axe--core-0%20violations-0B7A66?style=for-the-badge)
![Vulnerabilities](https://img.shields.io/badge/npm%20audit-0%20vulnerabilities-0B7A66?style=for-the-badge)
![Bundle](https://img.shields.io/badge/main%20JS-84%20kB%20gzip-4F8DF5?style=for-the-badge)

![React](https://img.shields.io/badge/React%20·%20Vite%20·%20Tailwind-1B2559?style=for-the-badge)
![Gemini](https://img.shields.io/badge/Gemini-function%20calling-FF8A5B?style=for-the-badge)
![Cloud Run](https://img.shields.io/badge/Cloud%20Run-ready-A15C00?style=for-the-badge)
![Languages](https://img.shields.io/badge/English%20·%20हिन्दी%20·%20मराठी%20·%20ਪੰਜਾਬੀ-5B6794?style=for-the-badge)

<br>

<img src="docs/screens/01-day.jpg" width="230" alt="Clean afternoon: lavender sky, golden field"> &nbsp;
<img src="docs/screens/02-night.jpg" width="230" alt="Smog night: indigo sky, moon, 256 µg/m³"> &nbsp;
<img src="docs/screens/04-plans.jpg" width="230" alt="Per-person plan cards">

<a href="https://youtu.be/2pZq75mO820"><b>▶ Watch the 70-second intro video</b></a>

<sub>Screens captured from the built-in **demo mode** (a synthetic scenario), so they do not show real air quality.</sub>

</div>

---

## Contents

[The problem](#the-problem) · [Screens](#screens) · [Features](#features) · [How it works](#how-it-works) · [The science](#the-science) · [Quick start](#quick-start) · [Configuration](#configuration) · [API](#api) · [Project structure](#project-structure) · [Quality evidence](#quality-evidence) · [Deploy](#deploy-to-cloud-run) · [Limitations](#honest-limitations)

---

## The problem

A city AQI number hides what matters to a family. A grandmother's 6 a.m. walk, a child's 7 a.m. school ground and a parent's morning run are very different exposures, and the _same hour_ can be clean or dangerous depending on whether the boundary layer is trapping smog, or smoke is arriving from burning fields upwind.

Saans answers one question per person: **"When should I go out, and what does it cost me?"** It does this with free data, deterministic and unit-tested maths, and a language model that is only allowed to explain numbers it was handed, never to invent them.

## Screens

<table>
<tr>
<td align="center"><img src="docs/screens/01-day.jpg" width="200" alt="Today, clean day"><br><sub><b>Today · clean</b><br>The sky <i>is</i> the air quality</sub></td>
<td align="center"><img src="docs/screens/02-night.jpg" width="200" alt="Today, smog night"><br><sub><b>Today · smog night</b><br>Indigo sky, trapped smog</sub></td>
<td align="center"><img src="docs/screens/03-hours.jpg" width="200" alt="Hourly sheet"><br><sub><b>Next 24 hours</b><br>Best window highlighted</sub></td>
</tr>
<tr>
<td align="center"><img src="docs/screens/04-plans.jpg" width="200" alt="Plan cards"><br><sub><b>Per-person plans</b><br>Dose saved in cigarettes</sub></td>
<td align="center"><img src="docs/screens/05-share.jpg" width="200" alt="Share card"><br><sub><b>Share to WhatsApp</b><br>One-tap image card</sub></td>
<td align="center"><img src="docs/screens/06-room.jpg" width="200" alt="Room calculator"><br><sub><b>Room calculator</b><br>What a purifier buys you</sub></td>
</tr>
<tr>
<td align="center"><img src="docs/screens/07-trips.jpg" width="200" alt="Trips ledger"><br><sub><b>Trips ledger</b><br>Emit vs breathe</sub></td>
<td align="center"><img src="docs/screens/08-sky.jpg" width="200" alt="Sky Check"><br><sub><b>Sky Check</b><br>Camera haze score</sub></td>
<td align="center"><img src="docs/screens/09-hindi.jpg" width="200" alt="Hindi interface"><br><sub><b>हिन्दी · मराठी · ਪੰਜਾਬੀ</b><br>Four languages</sub></td>
</tr>
</table>

## Features

| | |
|---|---|
| 🌤 **Living sky** | The hero's sky and landscape change with time of day _and_ air: clear lavender and peach, hazy violet, dusty amber for smog, indigo night. A thin oversized PM2.5 reading sits on top, with live humidity, wind and ventilation in a glass panel. |
| 🕐 **Next 24 hours** | Hourly PM2.5, coloured by **ventilation** (red = smog trapped). The best two-hour window is highlighted. |
| 🔥 **Upwind smoke** | NASA FIRMS fires within ±30° of the 850 hPa upwind bearing and ≤ 400 km, with an ETA. Always labelled **"at least"**. |
| 👨‍👩‍👧 **Per-person plans** | For each family member: baseline vs best outdoor window, the dose saved (µg) and the cigarette equivalent, with a one-line physics reason per tip. |
| 📍 **Station correction** | PM2.5 from the model is rescaled by `r = median(station / CAMS)` over the last 48 h, using the nearest OpenAQ station. |
| 🏠 **Room calculator** | Indoor/outdoor ratio and time-to-clean for a given room, air-exchange rate and purifier. |
| 🚗 **Trips ledger** | For a trip: what your choice _emits_ (CO₂, PM2.5) versus what you _breathe_ on the way. |
| 📱 **Sensors** | GPS speed → travel mode; accelerometer step cadence → activity level; **Sky Check** camera haze score (dark-channel prior) plus a Gemini description. |
| 🤖 **Gemini coach** | Function-calling over the deterministic modules, replying in English, हिन्दी, मराठी or ਪੰਜਾਬੀ as JSON plan cards. |
| 🔊 **Listen & share** | Web Speech read-aloud, and a WhatsApp-ready image card. |
| 🧪 **Demo mode** | `?demo=1` runs the whole app on a synthetic scenario: no keys, no network. `&hour=15` pins the time of day. |

## How it works

```mermaid
flowchart LR
  subgraph Free data
    OM[Open-Meteo<br/>air quality + forecast]:::d
    FI[NASA FIRMS<br/>VIIRS fires]:::d
    OA[OpenAQ<br/>nearest station]:::d
    GI[NASA GIBS<br/>map tiles]:::d
  end
  OM & FI & OA --> S[server/data.js<br/>snapshot + bias correction]
  S --> L[src/logic<br/>dose · trap · smoke · correct · room · ledger]
  L --> P[server/planner.js<br/>baseline vs best window]
  P --> G[Gemini function calling<br/>keys stay on the server]
  G --> N{Number guard}
  N -->|numbers all came from tools| UI[React UI]
  N -->|invented number| R[rule-based tip]
  R --> UI
  GI --> UI
  classDef d fill:#EEF3FF,stroke:#4F8DF5
```

**Design rule: the language model never does arithmetic.** Every number comes from the unit-tested modules in `src/logic/`. Gemini receives them through tools and writes the advice. Each tip is then checked by `guard.js`: a tip containing a number that no tool returned (including Devanagari and Gurmukhi digits) is dropped and replaced by a rule-based tip. The dose and cigarette figures on each card are attached by the server from the planner, never copied from model text.

## The science

| Module | Formula | Notes |
|---|---|---|
| `dose.js` | `Dose = Σ C(h) × F_place × BR(activity, age) × hours` | Tables are editable in `config.json`. `cigarettes = dose / (22 µg/m³ × 16 m³)` = `dose / 352 µg`. |
| `trap.js` | `VI = BLH × wind (m/s)`; **trapped** if `VI < 6000` and `wind < 10 km/h` | Outputs the hourly strip and the best ventilation window. |
| `smoke.js` | Fires within ±30° of the 850 hPa upwind bearing and ≤ 400 km; `ETA = distance / wind₈₅₀` | Counts are lower bounds ("at least"). |
| `correct.js` | `r = median(station / CAMS)` over 48 h; `corrected = CAMS × r` | `r` clamped to [0.25, 4]; skipped with fewer than 6 paired hours. |
| `room.js` | `I/O = 0.9a / (a + 0.3 + CADR/V)`; `time to clean = 3 / (a + 0.3 + CADR/V)` h | `a` = air changes per hour, `CADR` in m³/h, `V` in m³. |
| `ledger.js` | Emit = factor × km (from `emissions.json`); breathe = dose of the trip | Every factor row carries a source and a `verified` flag. |
| `haze.js` | Dark-channel prior (He et al.): transmission `t = 1 − ω·dark/A`; score = `100·(1 − mean t)` | Needs a frame with distant objects, not blank sky. |
| `sensors.js` | Speed → mode; accelerometer peaks → steps/min → activity | Pure functions, unit-tested with synthetic signals. |
| `guard.js` | Every number in model text must appear in a tool result | Handles `PM2.5`, 12-hour clock forms and Indic digits. |

**Data sources (all free):** Open-Meteo Air Quality (`pm2_5`, `pm10`, `nitrogen_dioxide`, 2 days back, 5 forward) · Open-Meteo Forecast (`boundary_layer_height`, 10 m and 850 hPa wind, humidity) · NASA FIRMS near-real-time from **VIIRS NOAA-20, VIIRS NOAA-21 and MODIS** (S-NPP is listed by FIRMS as available only until 2 Nov 2026), last 24 h (requested as a 2-day range and trimmed, because FIRMS day ranges are whole UTC days), ±4° box, de-duplicated across satellites · OpenAQ v3 · NASA GIBS WMTS base layer.

## Findable by search engines and AI assistants

The page is a single-page app, so the HTML itself carries the content: a title and meta description, a canonical URL, Open Graph and Twitter cards, `schema.org/WebApplication` JSON-LD, and a readable shell (what Saans does) that crawlers and AI tools see before any JavaScript runs. The server also publishes `/robots.txt` (AI crawlers such as GPTBot, ClaudeBot and PerplexityBot are welcome; `/api/` is not), `/sitemap.xml` and `/llms.txt`, a plain-text description written for AI assistants. All of them follow the live domain automatically.

## Always fresh

Nothing is hard-coded to a date. The server re-fetches Open-Meteo, FIRMS and OpenAQ whenever a cached snapshot is older than **15 minutes**; the app re-requests it every **30 minutes** and whenever the tab becomes visible again; `/api` responses and the HTML shell are sent with `no-cache`; the map asks NASA GIBS for the **latest available** imagery; and the home screen shows when the data was fetched and the newest fire detection time. A failing satellite feed is skipped and the others still count.

## Quick start

```bash
git clone https://github.com/37OMKAR/air_monitor.git
cd air_monitor
npm install
npm run dev          # http://localhost:5173
```

Open the app and tap **Try demo**: it works with no keys and no network. For real data, add the optional keys below.

```bash
cp .env.example .env                       # fill in your keys
export $(grep -v '^#' .env | xargs)
npm run dev                                # Vite on :5173, API on :8080
```

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server plus the API (proxied) |
| `npm run build` | Production build into `dist/` (also runs automatically after `npm install`) |
| `npm start` | Serve `dist/` and the API on `$PORT` (default 8080) |
| `npm test` | 324 Vitest tests (logic, server, components, hooks, the whole app) |
| `npm run test:coverage` | The same, with a coverage report and enforced floors (95% statements and lines, 95% functions, 85% branches) |
| `npm run lint` | ESLint (including React hooks rules) |
| `npm run format` / `format:check` | Prettier |
| `npm run check` | Lint, tests and build in one go |
| `npm run e2e` | Browser smoke test plus axe-core scan of every screen. Start the server first (`PORT=8099 npm start`); set `CHROMIUM_PATH` to use an installed Chromium. |

## Configuration

| Variable | Source | Without it |
|---|---|---|
| `GEMINI_API_KEY` | [Google AI Studio](https://aistudio.google.com/) | Rule-based English tips; no Sky Check description |
| `GEMINI_MODEL` | optional; leave it empty: the server tries a fast current model first and automatically falls back to others if one is retired, overloaded or slow | — |
| `FIRMS_SOURCES` | optional, default `VIIRS_NOAA20_NRT,VIIRS_NOAA21_NRT,MODIS_NRT` | — |
| `FIRMS_KEY` | [NASA FIRMS MAP_KEY](https://firms.modaps.eosdis.nasa.gov/api/area/) | No fire or smoke layer |
| `OPENAQ_KEY` | [OpenAQ](https://openaq.org/) | Uncorrected CAMS values |
| `SITE_URL` | optional public address, e.g. `https://your-domain` (default is this project's live domain) | Canonical and social tags use the request's host |
| `PORT` | optional, default `8080` | — |

**Editable tables:** `src/logic/config.json` holds the cigarette definition, place factors (outdoor, vehicle, indoor open/closed/purifier) and breathing rates by age group and activity. `src/logic/emissions.json` holds the trip emission factors. Both are plain JSON.

## API

| Endpoint | Purpose |
|---|---|
| `GET /healthz` | Liveness probe |
| `GET /api/snapshot?lat=&lon=` | Merged hourly data, bias correction, ventilation strip, best window and smoke risk. Add `&demo=1` (and `&hour=15`) for the synthetic scenario. |
| `POST /api/plan` | `{ lat, lon, lang, members[] }` → per-person plan cards. Members are validated and clamped server-side. |
| `POST /api/sky` | `{ imageBase64, mime, lang, hazeLabel }` → a short Gemini description of the sky photo. |

All endpoints validate input, are rate-limited per client IP, and return JSON errors.

## Project structure

```
src/logic/        dose · trap · smoke · correct · room · ledger · haze · sensors · guard · limits
                  config.json · emissions.json                         (pure, unit-tested)
src/components/   AirHero · HourSheet · AirTrend · SmokeAlert (Today)   Scene/ (landscape layers)
                  Plans · plans/ (PlanCard, SharePoster) · ShareModal   Setup · setup/ (MemberForm)
                  RoomCalc · Ledger · SkyCheck · MapView (lazy) · Live  Chrome · PageHero · Field · TabContent
src/              App.jsx · useProfile.js · hooks.js (snapshot, plan, geolocation, motion, speech)
                  api.js · storage.js · demo.js · i18n.js · testing/ (test setup)
server/           index.js        composition root (middleware, routes, listen)
                  api.js          /healthz and the JSON API
                  middleware.js   security headers, no-cache, rate limiter
                  validation.js   input validation and clamping
                  seo.js          robots.txt, sitemap.xml, llms.txt
                  frontend.js     templated index.html, asset caching, single-page-app fallback
                  snapshot.js     merges the sources, applies bias correction, caches
                  sources/        openmeteo.js · firms.js · openaq.js
                  ai/             client.js (Gemini + model fallback) · tools.js · plan.js
                  planner.js · demo.js · http.js · testing/ (fixtures)
scripts/          build-frontend.mjs   builds the app after `npm install`, so no build output is committed
e2e/              a11y.cjs             browser smoke test + axe-core scan of every screen
docs/             banner and screenshots
```

Every `*.test.js(x)` file sits beside the module it covers.

## Quality evidence

Scores are the author's own (out of 10), backed by tool output wherever a tool exists. This is not an external audit.

| Criterion | Score | Evidence | Known gaps |
|---|:-:|---|---|
| **Code quality** | 8.5 | `npm run lint` and Prettier clean, with no lint-disable comments; pure single-purpose logic modules; the UI and the server are split into small, single-responsibility files ; ESLint **enforces** complexity ≤ 10, functions ≤ 60 lines, files ≤ 250 lines, no nested ternaries and the jsx-a11y rules; knip finds no unused files, exports or dependencies; no duplicated code (jscpd: 0 clones); constants shared between browser and server live in one place; no build output or media committed; CI runs format check, lint, coverage tests and the build | Plain JavaScript, not TypeScript |
| **Security** | 8.5 | `npm audit` → 0 vulnerabilities; API keys server-only; input validation and clamping on every endpoint; tool arguments validated; per-IP rate limits using the real client IP behind Cloud Run; CSP, `nosniff`, `X-Frame-Options`, `Permissions-Policy`; non-root container; no user data stored | Rate limiter is in-memory per instance; no auth by design; inline styles allowed in CSP |
| **Efficiency** | 9 | Lighthouse (local build, throttled mobile): **Performance 96, SEO 100, Accessibility 100**; first paint 1.4 s, largest paint 2.2 s, 229 KiB transferred. Main JS **261 kB (84 kB gzip)**, down from 589 kB; responses are gzip-compressed, hashed assets are cached for a year, fonts load without blocking first paint, and the HTML ships a real content shell: Leaflet (150 kB) and html2canvas (199 kB) load only when used; 15-minute snapshot cache; parallel fetches; photos downscaled before upload | No service worker or offline cache |
| **Testing** | 9 | **324 tests, 98% statement / 99% line coverage** with enforced floors: formulas and edge cases, the Gemini loop (mocked) including model fallback, cool-down and time budget, the number guard, every API route, input validation, rate limiting, security headers, the data sources (mocked), server start-up in all three launch modes, every component and hook, and the whole app driven like a user; `npm run e2e` loads every screen in a real browser with an axe-core scan | Live Open-Meteo / FIRMS / OpenAQ / Gemini and on-device sensors are verified by hand and through mocks, not in CI |
| **Accessibility** | 9 | axe-core (WCAG 2.0/2.1 A + AA + best practice) reports **0 violations on all 6 screens, day and night**, after fixing contrast, a keyboard-unreachable scroller and heading order; skip link, landmarks, dialog semantics, visible focus ring, reduced motion, text legends (never colour alone), read-aloud | axe cannot judge text over the gradient hero; no human screen-reader walkthrough |
| **Problem alignment** | 8.5 | Every item in the brief maps to a module or screen; the "LLM never does arithmetic" guard; demo mode so anyone can run it without keys | Emission factors unverified; only labels fully translated |

### Testing

- **Logic (`src/logic/*.test.js`):** dose maths and cigarette equivalence, trapped/amber/green thresholds, best-window selection, smoke geometry and ETA, bias ratio with outliers and clamping, room formulas, ledger rows, haze scoring on synthetic images, step detection on synthetic signals, number-guard edge cases.
- **Server (`server/*.test.js`):** planner (window shifting, child hour limits), the Gemini tool-calling loop with a mocked API, fallback to rule-based tips on failure, the guard on model output, request validation, the demo scenario.
- **UI (`src/ui.test.jsx`):** the hero, hourly list, room calculator, ledger and plan cards render; decorative art is hidden from assistive technology; every UI string exists in all four languages.
- **Browser (`e2e/a11y.cjs`):** the lazy-loaded map mounts and an axe-core scan passes on every screen.

### Security notes

Secrets never reach the browser. The Gemini key, FIRMS key and OpenAQ key are read from the server environment (Cloud Run Secret Manager in the deploy example). Requests are validated, sizes are capped (including uploaded images), the model can only call a fixed set of tools whose arguments are validated, and model output is filtered before it reaches the UI.

## Deploy to Cloud Run

```bash
gcloud run deploy saans --source . --region asia-south1 --allow-unauthenticated \
  --set-secrets GEMINI_API_KEY=gemini-key:latest,FIRMS_KEY=firms-key:latest,OPENAQ_KEY=openaq-key:latest
```

The multi-stage `Dockerfile` runs the tests during the build, ships only production dependencies, runs as a non-root user, and has a health check on `/healthz`. The server listens on `$PORT`.

## Deploy to a Node.js host (for example Hostinger)

| Setting | Value |
|---|---|
| Framework / runtime | Express on Node.js 22 |
| Entry file | `server/index.js` (the root `server.js` also works) |
| Build command | none: `npm install` builds the front end automatically (`postinstall`), so nothing generated is committed |
| Environment variables | `GEMINI_API_KEY`, `FIRMS_KEY`, `OPENAQ_KEY` (all optional) and `SITE_URL` (your public address, used in canonical and social tags) |

The server starts listening whether the host runs the file directly, imports it from a wrapper, or hands over a socket path instead of a port. Check `/healthz`, `/robots.txt` and `/llms.txt` after deploying. If the build was skipped (a production-only install), the server says so in its log and serves the API only.

## Honest limitations

- **Not medical advice.** Cigarette equivalence is a communication aid for PM2.5 dose, not a health-risk model.
- **Emission factors are indicative.** Rows in `emissions.json` are flagged `verified: false`; audit them before publishing numbers. Breathing rates and place factors in `config.json` are approximate, editable assumptions.
- **Live services were verified through mocks and demo mode.** The Open-Meteo, FIRMS, OpenAQ and Gemini integrations and the on-device sensors were not exercised against the real services in the build environment. Field-test with real keys on a phone.
- **Station correction uses OpenAQ.** WAQI offers current values only, with no 48-hour history. `r` is clamped to [0.25, 4] and skipped with fewer than 6 paired hours.
- **Fire counts are lower bounds.** Satellites miss fires under cloud and between passes.
- **Sky Check needs distant objects.** The dark-channel score is unreliable on blank sky.
- **Translations.** Interface labels are translated; longer messages and sensor read-outs are English. Gemini's advice follows the selected language.

## License

[MIT](LICENSE)
