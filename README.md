<div align="center">

<img src="docs/banner.svg" alt="Saans – Family Breath Budget" width="100%">

<br>

**Smog is not one number. Saans turns free satellite and weather data into a plan for *each* family member: when to step out, what it costs your lungs, and what that equals in cigarettes.**

![tests](https://img.shields.io/badge/tests-51%20passing-1F7A63?style=for-the-badge) ![React](https://img.shields.io/badge/React%20·%20Vite%20·%20Tailwind-14231F?style=for-the-badge) ![Gemini](https://img.shields.io/badge/Gemini-function%20calling-D97757?style=for-the-badge) ![Cloud Run](https://img.shields.io/badge/Cloud%20Run-ready-C77700?style=for-the-badge) ![Languages](https://img.shields.io/badge/en%20·%20हिन्दी%20·%20मराठी%20·%20ਪੰਜਾਬੀ-4A5A55?style=for-the-badge)

<img src="docs/screens/1-today.png" width="250" alt="Today: sky hero that changes with air quality and time of day"> &nbsp; <img src="docs/screens/1b-sheet.png" width="250" alt="Hourly bottom sheet with best window"> &nbsp; <img src="docs/screens/3-plans.png" width="250" alt="Per-person plan cards">

</div>

> Screenshots are captured from the built-in **demo mode** (a synthetic winter scenario), so they do not show real air quality.

## The problem

A city AQI number hides what matters to a family: **a grandmother's 6 a.m. walk, a child's 7 a.m. school ground, and a parent's run are very different exposures**, and the same hour can be clean or lethal depending on whether the boundary layer is trapping smog or smoke is arriving from burning fields upwind. Saans answers one question per person: *"When should I go out, and what does it cost me?"*

## What it does

| | |
|---|---|
| **Living sky** | The hero sky and landscape change with time of day *and* air: clear blue, peach haze, dusty amber for smog, indigo night. A thin oversized PM2.5 number sits on top. |
| **Today's strip** | 24 h of PM2.5 coloured by *ventilation*: red = smog trapped (VI < 6000 and wind < 10 km/h). Best 2-hour window outlined. |
| **Upwind smoke** | NASA FIRMS fires within ±30° of the 850 hPa upwind bearing and ≤ 400 km, with ETA = distance ÷ wind. Always labelled **"at least"**. |
| **Per-person plans** | Dose = Σ C(h) × F_place × BR(activity, age) × hours. Shows µg saved and cigarette equivalent (22 µg/m³ × 16 m³). |
| **Station bias correction** | `r = median(station / CAMS)` over the last 48 h, applied to the forecast. |
| **Room calculator** | I/O = 0.9a / (a + 0.3 + CADR/V); time-to-clean = 3 / (a + 0.3 + CADR/V) h. |
| **Trips ledger** | Per trip: what you *emit* (CO₂, PM2.5) vs what you *breathe*. |
| **Sensors** | GPS speed → travel mode; accelerometer step cadence → activity level; **Sky Check** camera haze score (dark-channel prior) + Gemini vision description. |
| **Gemini coach** | Function-calling over the deterministic modules; replies in en/hi/mr/pa as JSON plan cards. |
| **Share & listen** | WhatsApp image card (html2canvas) and Web Speech read-aloud. |

<img src="docs/screens/5-room.png" width="240" alt="Room calculator"> <img src="docs/screens/6-ledger.png" width="240" alt="Emit vs breathe ledger"> <img src="docs/screens/7-hindi.png" width="240" alt="Hindi UI">

## Architecture

```mermaid
flowchart LR
  subgraph Free data
    OM[Open-Meteo AQ + Forecast]:::d
    FI[NASA FIRMS VIIRS]:::d
    OA[OpenAQ station]:::d
    GI[NASA GIBS tiles]:::d
  end
  OM & FI & OA --> S[server/data.js<br/>snapshot + bias correction]
  S --> L[src/logic<br/>dose · trap · smoke · correct · room · ledger]
  L --> P[server/planner.js<br/>baseline vs best window]
  P --> G[Gemini function calling<br/>keys stay server-side]
  G --> N{Number guard}
  N -->|only tool-returned numbers| UI[React UI]
  N -->|invented number| R[rule-based tips]
  R --> UI
  GI --> UI
  classDef d fill:#ecfeff,stroke:#0891b2
```

**Design rule: the LLM never does arithmetic.** All numbers come from the unit-tested modules in `src/logic/`. Gemini receives them through tools, writes the advice, and every tip is then checked by `guard.js`; a tip containing a number no tool returned (digits in Devanagari/Gurmukhi included) is dropped and replaced by a rule-based tip. Dose and cigarette figures on the cards are attached by the server from the planner, not copied from model text.

## Quick start

```bash
git clone <this repo> && cd air_monitor
npm install
npm run dev            # http://localhost:5173 — click "Try demo", no keys needed
```

Real data needs free keys (all optional; features degrade gracefully):

| Env var | Source | Without it |
|---|---|---|
| `GEMINI_API_KEY` | Google AI Studio | rule-based English tips, no Sky Check description |
| `FIRMS_KEY` | NASA FIRMS MAP_KEY | no fire/smoke layer |
| `OPENAQ_KEY` | OpenAQ v3 | uncorrected CAMS values |

```bash
cp .env.example .env && export $(grep -v '^#' .env | xargs) && npm run dev
npm test               # 51 tests
```

### Deploy to Cloud Run

```bash
gcloud run deploy saans --source . --region asia-south1 --allow-unauthenticated \
  --set-secrets GEMINI_API_KEY=gemini-key:latest,FIRMS_KEY=firms-key:latest,OPENAQ_KEY=openaq-key:latest
```
The multi-stage `Dockerfile` runs the test suite during the build, ships only production dependencies and runs as a non-root user.

## How this maps to the review criteria

- **Code quality** — small pure modules with one responsibility each; config in editable JSON; server split into data / planner / Gemini / HTTP; CI workflow.
- **Security** — Gemini/FIRMS/OpenAQ keys exist only on the server; input validation and clamping on every endpoint; per-IP rate limits; CSP, `nosniff`, `X-Frame-Options`, `Permissions-Policy`; image size cap; no user data stored server-side; tool arguments validated before execution.
- **Efficiency** — 15-minute snapshot cache keyed by ~1 km grid; one parallel fetch fan-out; dark-channel analysis on a 128-px downscale; Gemini image upload downscaled to 768 px.
- **Testing** — 51 Vitest tests: formulas, thresholds, edge cases (calm wind, missing data, outlier stations, bad input), Gemini tool loop with a mocked API, number-guard behaviour, HTTP validation, demo scenario.
- **Accessibility** — 18 px base font, large touch targets, skip link, landmarks, `aria-current` navigation, labelled controls, dialog semantics with Escape to close, visible focus ring, reduced-motion support, colour never the only signal (text legend + labels), voice read-aloud, `lang` follows the chosen language.
- **Problem alignment** — every item of the brief (data sources, six modules, GenAI rules, sensors, UI flow) maps to a file below.

## Repository map

```
src/logic/   dose · trap · smoke · correct · room · ledger · haze · sensors · guard (+ tests, config.json, emissions.json)
server/      data.js (Open-Meteo/FIRMS/OpenAQ) · planner.js · gemini.js · demo.js · index.js
src/         App.jsx · components.jsx · hooks.js (geolocation, DeviceMotion, speech) · i18n.js
```

## Self-assessment against the review criteria

An honest self-score (out of 10), with what is strong and what would improve it. This is the author's assessment, not an external audit.

| Criterion | Score | Strengths | Known gaps |
|---|:-:|---|---|
| **Code quality** | 8 | Pure single-purpose modules, config in JSON, server split into data/planner/Gemini/HTTP, CI | `components.jsx` is one large file; no linter/formatter; plain JS, not TypeScript |
| **Security** | 8 | Keys server-only, validation + clamping on every endpoint, tool args validated, rate limits (client IP behind Cloud Run proxy), CSP and security headers, no server-side user data | Rate limiter is per-instance memory; no auth by design; `style-src` allows inline styles |
| **Efficiency** | 8 | 15-min snapshot cache, parallel fetches, image downscaling, `html2canvas` lazy-loaded (main bundle 402 kB, 124 kB gzip) | Leaflet is in the main bundle; no service worker or offline cache |
| **Testing** | 7 | 51 tests across formulas, edge cases, mocked Gemini loop, number guard, HTTP validation | No component or end-to-end tests in CI; live APIs untested |
| **Accessibility** | 8 | Large type and targets, skip link, landmarks, dialog semantics, focus ring, reduced motion, text legends not colour-only, read-aloud | No automated axe audit run; contrast of muted text not formally measured; non-Latin fonts rely on system fallbacks |
| **Problem alignment** | 8 | Every item in the brief has a module, with the "LLM never does arithmetic" guard | Emission factors unverified; only labels fully translated; live data paths exercised via mocks and demo only |

## Honest limitations

- **Not medical advice.** Cigarette equivalence is a communication aid for PM2.5 dose, not a health-risk model.
- `emissions.json` factors are **indicative and flagged `verified: false`**; audit before publishing numbers. Breathing rates and place factors in `config.json` are approximate, editable assumptions.
- Station correction uses OpenAQ (WAQI offers current values only, no 48 h history). `r` is clamped to [0.25, 4] and skipped with fewer than 6 paired hours.
- Fire counts are lower bounds: satellites miss fires under cloud and between passes.
- Sky Check's dark-channel score needs a frame with distant objects, not blank sky.
- Live external APIs and on-device sensors were verified through mocks and demo mode in the build environment; field-test on a phone with real keys.
- Only English UI strings are fully translated for labels; Gemini advice follows the selected language.

## License
MIT
