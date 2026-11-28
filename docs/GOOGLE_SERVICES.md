# Google Cloud & Services Integration: Clear Day

Clear Day integrates deeply with the Google developer ecosystem across AI, cloud runtime, security, logging, and client productivity.

---

## Google Services Implementation Matrix

| Service                   | Category                 | Implementation File                                             | Role & Deep Architectural Value                                                                                                                                                                                                                                                                                                                                                                    |
| ------------------------- | ------------------------ | --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Google Gemini API**     | GenAI                    | `src/ai/gemini.js`<br>`src/ai/prompts.js`<br>`src/ai/schema.js` | Uses the official `@google/genai` Node.js SDK (model `gemini-2.5-flash`). Implements: 1) System instructions for role enforcement; 2) Low temperature (0.3) for factual grounding; 3) `responseMimeType: 'application/json'` with strict JSON `responseSchema` for plan rewrites; 4) Automatic retry with jitter on transient 5xx errors; 5) Complete fallback to deterministic engine on failure. |
| **Google Cloud Run**      | Serverless Container     | `Dockerfile`                                                    | Multi-stage Docker containerization built on `node:20-slim`. Hardened with a non-root `appuser` (UID 1001), health check probe on `/healthz`, dynamic `PORT` binding, and scale-to-zero capabilities with concurrency set to 80.                                                                                                                                                                   |
| **Google Secret Manager** | Security & Compliance    | `Dockerfile`<br>`src/config/env.js`                             | `GEMINI_API_KEY` and optional `GOOGLE_MAPS_API_KEY` are mounted directly into container environment variables via Cloud Run Secret Manager references (`--set-secrets`), ensuring zero secrets in git, code, or build layers.                                                                                                                                                                      |
| **Google Cloud Logging**  | Observability            | `src/utils/logger.js`<br>`src/middleware/requestLogger.js`      | Emits structured JSON logs to `stdout`/`stderr` adhering to the Google Cloud Logging format (`severity`, `message`, `timestamp`, `httpRequest` with latency and status codes, and `X-Request-Id`). Zero PII logged (queries/cities hashed via SHA-256).                                                                                                                                            |
| **Google Calendar**       | Productivity Integration | `src/services/calendar.js`<br>`src/routes/plan.js`              | Direct Google Calendar event generation URL (`https://calendar.google.com/calendar/render?action=TEMPLATE...`). Pre-populates a recurring 7:00 AM daily check reminder with direct application links. Zero OAuth or user token friction required.                                                                                                                                                  |
| **Google Maps Platform**  | Geocoding API            | `src/services/geocode.js`                                       | Optional enterprise geocoding integration activated via `GOOGLE_MAPS_API_KEY`. Converts city queries into precise lat/long coordinates with server-side caching, gracefully falling back to Open-Meteo if key is not configured.                                                                                                                                                                   |
| **Google Fonts**          | Design & Typography      | `public/index.html`<br>`public/styles.css`                      | High-legibility Google Fonts: **Bricolage Grotesque** (display titles, numerical AQI display) and **Instrument Sans** (body text and data tables). Configured with `display=swap` and fallback system sans-serif stacks.                                                                                                                                                                           |
| **Firebase Hosting**      | Static / Hybrid CDN      | `firebase.json`                                                 | Optional global edge CDN hosting configuration for static shell assets with API rewrites to Google Cloud Run in `asia-south1`.                                                                                                                                                                                                                                                                     |

---

## Code References

### 1. Gemini API Initialization (`src/ai/gemini.js`)

```javascript
import { GoogleGenAI } from '@google/genai';
import { env } from '../config/env.js';

let aiClient = null;
export function getGenAIClient() {
  if (!aiClient && env.GEMINI_API_KEY) {
    aiClient = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  }
  return aiClient;
}
```

### 2. Structured Cloud Logging Output (`src/utils/logger.js`)

```javascript
const entry = {
  severity, // 'INFO' | 'WARNING' | 'ERROR'
  message,
  timestamp: new Date().toISOString(),
  ...meta // httpRequest, requestId, etc.
};
process.stdout.write(JSON.stringify(entry) + '\n');
```

### 3. Google Calendar Direct Template Generation (`src/services/calendar.js`)

```javascript
const params = new URLSearchParams({
  action: 'TEMPLATE',
  text: `Check Air Quality in ${city} (Clear Day)`,
  dates: `${formatGCalDate(tomorrow)}/${formatGCalDate(endTomorrow)}`,
  details: `Review daily winter smog exposure plan: ${appUrl}`,
  location: city,
  recur: 'RRULE:FREQ=DAILY'
});
return `https://calendar.google.com/calendar/render?${params.toString()}`;
```

---

## Upgrade Path: Enterprise Google APIs (Documented Architecture)

1. **Vertex AI Migration**: In production enterprise deployments, the application can switch from Google AI Studio keys to Vertex AI managed models using `@google-cloud/vertexai` with Google Cloud Service Account IAM credentials without modifying frontend contracts.
2. **Google Air Quality API**: The interface in `src/services/airQuality.js` is abstracted so that Google's hyperlocal Air Quality API (`https://airquality.googleapis.com/v1/currentConditions:lookup`) can be plugged in directly with hourly pollutant breakdowns, hourly forecasts, and localized health advice.
