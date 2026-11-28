# Saans – Family Breath Budget

React + Vite + Tailwind + Leaflet front end; Node/Express back end that holds the Gemini key.

## Run
```bash
npm install
cp .env.example .env   # fill keys, then: export $(grep -v '^#' .env | xargs)
npm run dev            # Vite :5173 (proxies /api) + server :8080
npm test               # vitest: logic + server
```
Without keys the app still works: no `FIRMS_KEY` → no smoke/fires, no `OPENAQ_KEY` → uncorrected CAMS values, no `GEMINI_API_KEY` → rule-based English tips.

## Deploy to Cloud Run
```bash
gcloud run deploy saans --source . --region asia-south1 --allow-unauthenticated \
  --set-secrets GEMINI_API_KEY=gemini-key:latest,FIRMS_KEY=firms-key:latest,OPENAQ_KEY=openaq-key:latest
```

## Layout
- `src/logic/` deterministic modules (dose, trap, smoke, correct, room, ledger, haze, sensors, guard) + tests. Tables in `config.json` and `emissions.json`.
- `server/` data fetch (Open-Meteo, FIRMS, OpenAQ), planner, Gemini function-calling, Express.
- `src/` UI.

## Honest caveats
- Station correction uses **OpenAQ v3** (WAQI only gives current values, not 48 h history). r is clamped to [0.25, 4]; fewer than 6 paired hours → no correction.
- `emissions.json` factors are indicative and marked `verified:false`; audit them before publishing numbers.
- Breathing rates and place factors in `config.json` are approximate, editable assumptions. Dose is a PM2.5 estimate, not medical advice.
- Gemini output passes a number guard: tips containing numbers not returned by a tool are dropped (rule-based tips used instead). Dose/cigarette figures on cards always come from the deterministic planner.
- Live API calls (Open-Meteo/FIRMS/OpenAQ/Gemini) and the sensors were not exercised in the build environment; test on a phone with real keys.
