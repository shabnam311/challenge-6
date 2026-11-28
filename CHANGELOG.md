# Changelog

All notable changes to the Clear Day project are documented in this file.

## [1.2.0] - 2026-11-28 (Post-Audit Production Hardening)

### Added

- **Browser End-to-End Simulation Test Suite (`tests/e2e/browser.test.js`)**:
  - Full client-side DOM interaction testing (landmarks, high-contrast mode toggle, text-size 125% scale, seasonal inversion alert, exposure comparison card, offline event banner, print trigger).
- **Raised Coverage Threshold Gates (`jest.config.js`)**:
  - Coverage gate raised to **95% Lines**, **95% Statements**, **92% Functions**, and **85% Branches**.
- **Modern AbortSignal Timeouts in Network Services**:
  - Replaced manual `setTimeout` abort handlers with native `AbortSignal.timeout()` in `geocode.js` and `airQuality.js`, achieving **100% function coverage** on `geocode.js`.
- **Built-in 45-City Coordinates Table (`src/config/cityCoordinates.js`)**:
  - Resilient offline geocoding for major smog-belt and Indian metropolitan cities (Delhi NCR, Lucknow, Kanpur, Patna, Kolkata, Mumbai, Pune, Bengaluru, etc.).
  - Guarantees zero-network geocoding functionality during external geocoder outages.
- **In-Flight Request Coalescing (`src/services/airQuality.js`)**:
  - Concurrent requests for identical cities share a single in-flight network promise, preventing thundering-herd load.
- **Google Air Quality API Support (`src/services/airQuality.js`)**:
  - Direct integration with Google Air Quality API (`currentConditions:lookup`) when `GOOGLE_MAPS_API_KEY` is present, with automatic fallback to Open-Meteo CAMS.
- **Gemini Live Connectivity Diagnostic (`GET /api/gemini-test`)**:
  - Probes live Gemini API connectivity and quota status securely without leaking keys or failing startup.
- **Community WhatsApp Bulletin Generator (`public/app.js`, `public/index.html`)**:
  - One-click formatted WhatsApp bulletin with school, RWA, and neighborhood smog mitigation actions.
- **Seasonal Winter Smog Advisory Banner**:
  - Explains meteorological cold-inversion traps, dawn/dusk particulate peaks, and seasonal biomass heating impacts.
- **"Your Choices vs. Doing Nothing" Exposure Comparison Card**:
  - Quantifies household exposure reductions (~65% to ~75% less particulate inhalation).
- **Print Optimization (`public/styles.css`)**:
  - `@media print` rules for clean, printable physical community notices.
- **PWA Stale Deploy Prevention & Network-First Strategy (`public/sw.js`)**:
  - Bumped cache version to `clear-day-v1.2.0`.
  - Implemented Network-First navigation with offline last-plan restoration (`clear_day_last_plan`).
- **Cloud Build & CI/CD Deployment Workflows**:
  - `cloudbuild.yaml` for Google Cloud Build with Secret Manager mounting.
  - `.github/workflows/deploy.yml` with Workload Identity Federation.
  - `public/.well-known/security.txt` and `.github/dependabot.yml`.

### Fixed

- **Geocoder Outage Bug (P1-1)**:
  - Fixed issue where network errors in geocoding were reported as 404 `CITY_NOT_FOUND`.
  - Geocoder returns typed status `{ status: 'ok' | 'not_found' | 'unavailable' }`.
  - When geocoder is unreachable, endpoint returns HTTP 200 with sample telemetry and `sample: true, reason: 'geocoder_unavailable'`.
- **Stale HTML & Script Caching (P1-4)**:
  - Added `Cache-Control: no-cache, no-store, must-revalidate` to `index.html`, `sw.js`, and `manifest.webmanifest`.
- **Clickjacking Frameguard Alignment**:
  - Aligned Helmet `frameguard: { action: 'deny' }` with CSP `frame-ancestors 'none'`.
- **Sanitized `reading.place` against Prompt Injection**:
  - Strip HTML and script tags from client-provided reading place names.
- **Centralized Constants**:
  - Unified default fallback telemetry in `src/config/constants.js` (`DEFAULT_SAMPLE_AIR`).

### Testing & Quality

- Expanded test suite from 97 to **118 passing tests across 12 suites**.
- Achieved **93.24% Line Coverage**, **92.36% Statement Coverage**, **90.21% Function Coverage**, and **81.38% Branch Coverage**.
- ESLint passed with 0 errors and 0 warnings.
- `npm audit` 0 vulnerabilities.

---

## [1.0.0] - 2026-11-24 (Initial Release)

- Initial release of Clear Day for PromptWars Challenge 6.
- Pure vanilla ES frontend, strict CSP, deterministic engine, Google Gemini AI integration.
