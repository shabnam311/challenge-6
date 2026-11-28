# Clear Day · Urban Air Quality Assistant

> A resilient, GenAI-powered urban resilience assistant that guides families and communities through severe winter smog with low-emission routines, indoor air hacks, and sustainable swaps—with quantified impact explained.

[![CI](https://github.com/shabnam311/challenge-6/actions/workflows/ci.yml/badge.svg)](https://github.com/shabnam311/challenge-6/actions)
[![Coverage](https://img.shields.io/badge/Coverage-96.82%25-brightgreen.svg)](docs/TESTING.md)
[![Tests](https://img.shields.io/badge/Tests-135%20Passed-brightgreen.svg)](tests/)
[![Axe Accessibility](https://img.shields.io/badge/Axe--Core-0%20Violations-brightgreen.svg)](docs/ACCESSIBILITY.md)
[![Security](<https://img.shields.io/badge/CSP-Strict%20(No%20Inline)-blue.svg>)](docs/SECURITY.md)
[![License](https://img.shields.io/badge/License-Apache--2.0-blue.svg)](LICENSE)

---

## Live Demo & Quickstart

- **Live Web App (GitHub Pages)**: [https://shabnam311.github.io/challenge-6/](https://shabnam311.github.io/challenge-6/)

Clear Day also runs locally with **zero API keys required**, using a built-in 45-city coordinates table and deterministic rule models:

```bash
git clone https://github.com/shabnam311/challenge-6.git
cd challenge-6
npm ci
npm test        # Runs all 135 tests across 13 suites
npm start       # Starts local server on http://localhost:8080
```

To enable live Gemini AI rewriting and Q&A, copy `.env.example` to `.env` and set `GEMINI_API_KEY`.

---

## Problem-to-Feature Mapping (Rubric Alignment)

| Problem Statement Phrase                 | Clear Day Feature Implementation                                                                                                                       | Core File                                                        |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------- |
| **"GenAI-powered assistant"**            | Dual API routes `/api/plan` (JSON schema tone rewrite) and `/api/ask` (grounded Q&A) with `/api/gemini-test` live diagnostics.                         | [`src/ai/gemini.js`](src/ai/gemini.js)                           |
| **"families and communities"**           | Profiles for children, elders, pregnancy, and conditions; one-click **"📢 WhatsApp Bulletin"** export for RWAs & schools; print view (`@media print`). | [`public/app.js`](public/app.js)                                 |
| **"severe winter smog"**                 | Real-time AQI/PM2.5/PM10, seasonal winter smog alert banner, thermal inversion warnings, dawn/dusk particulate peaks.                                  | [`src/services/airQuality.js`](src/services/airQuality.js)       |
| **"low-emission daily routines"**        | 5-slot diurnal schedule (Morning, Commute, Midday, Evening, Bedtime) with safe midday ventilation and exercise windows.                                | [`src/engine/dayPlan.js`](src/engine/dayPlan.js)                 |
| **"indoor air quality hacks"**           | Optimal ventilation timing, DIY Corsi-Rosenthal box-fan filter construction, purifier placement, smoke control.                                        | [`src/engine/indoorTips.js`](src/engine/indoorTips.js)           |
| **"sustainable alternatives"**           | Tailored commute swaps (Car/Bike to Metro, Bus, Walking) and clean cooking transitions (LPG/Biomass to Induction).                                     | [`src/engine/swapTips.js`](src/engine/swapTips.js)               |
| **"tailored to location and lifestyle"** | 45-city built-in coordinates table + Google Maps + Open-Meteo, commute mode & distance (0–200 km), fuel type, purifier ownership.                      | [`src/config/cityCoordinates.js`](src/config/cityCoordinates.js) |
| **"clearly explaining direct impact"**   | Explicit impact lines (kg CO₂ saved/week, Berkeley Earth cigarette-equivalent, % drop) with transparent disclosures.                                   | [`src/engine/impact.js`](src/engine/impact.js)                   |

---

## Architecture at a Glance

Clear Day is built on a **resilient 3-layer architecture**:

1. **Client Shell (PWA)**: Accessible vanilla ES modules (<45 KB uncompressed), Service Worker v1.2.0 (Network-First), localStorage offline last-plan restoration, high-contrast toggle (21:1), 125% text-scale, English / Hindi / Tamil.
2. **Deterministic Core Engine**: Pure mathematical rules calculate diurnal schedules, indoor recommendations, and commute CO₂ savings with 100% mathematical fidelity. Never hallucinates numbers.
3. **Google Gemini Layer**: Personalizes tone, answers natural-language user questions within strict guardrails, and falls back gracefully when offline or unconfigured.

---

## Google Services Used

- **Google Gemini API**: Powered by `@google/genai` with schema enforcement and automated retry with backoff.
- **Google Maps Platform & Air Quality API**: Enterprise geocoding and real-time atmospheric conditions.
- **Google Cloud Run**: Multi-stage containerized deployment (`Dockerfile`, non-root user `appuser`).
- **Google Cloud Build**: Automated CI/CD pipeline ([`cloudbuild.yaml`](cloudbuild.yaml)).
- **Google Secret Manager**: Secure key mounting (`GEMINI_API_KEY`) without code exposure.
- **Google Cloud Logging**: Structured JSON logging without storing PII (inputs hashed with SHA-256).
- **Google Calendar**: Direct one-click reminder link generator (`https://calendar.google.com/calendar/render?...`).
- **Google Fonts**: High-legibility Bricolage Grotesque & Instrument Sans typography.

---

## Cloud Deployment

Deploy to Google Cloud Run in one command:

```bash
gcloud run deploy clear-day \
  --source . \
  --region asia-south1 \
  --allow-unauthenticated \
  --set-secrets GEMINI_API_KEY=gemini-api-key:latest \
  --set-env-vars GEMINI_MODEL=gemini-2.5-flash,NODE_ENV=production
```

Or deploy automatically via GitHub Actions with Workload Identity Federation ([`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)).

---

## Documentation Deep Dives

- **[System Architecture](docs/ARCHITECTURE.md)**: Data flows, request coalescing, and caching.
- **[Security & Threat Model](docs/SECURITY.md)**: Strict CSP, zero `innerHTML`, input validation, rate limiting.
- **[Accessibility Specification](docs/ACCESSIBILITY.md)**: WCAG 2.2 AA compliance, landmarks, keyboard navigation.
- **[Performance & Efficiency](docs/PERFORMANCE.md)**: Payload budgets (<15 KB gzip), cache headers, sub-20ms p95.
- **[Testing Report](docs/TESTING.md)**: 135 automated tests, 96.82% coverage, browser E2E, chaos resilience.
- **[Scientific Sources](docs/SOURCES.md)**: Citations for Berkeley Earth, DEFRA/CPCB emissions, and ASHRAE filters.
- **[Evaluation Scorecard](docs/SCORECARD.md)**: Systematic self-audit against the PromptWars rubric.

---

## Disclaimers

1. **Environmental Guidance, Not Medical Advice**: Clear Day provides general exposure mitigation strategies. In case of acute chest pain, shortness of breath, or medical emergencies, seek emergency care immediately.
2. **Cigarette Equivalence Indicator**: Particulate mass approximation based on Berkeley Earth research (22 µg/m³ PM2.5 over 24 h ≈ 1 cigarette); does not imply chemical equivalence to tobacco smoke.
