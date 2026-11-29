# Architecture Specification: Clear Day

Clear Day is architected as an urban resilience engine engineered to operate with high availability, verifiable safety, and mathematical rigor under severe air pollution scenarios.

## 1. High-Level Architecture: Resilient Hybrid Intelligence

Clear Day implements a **3-Tier Resilient Hybrid Intelligence** architecture. The system never depends on GenAI as a single point of failure.

```mermaid
flowchart TD
    subgraph Client ["Client Layer (PWA)"]
        UI["Accessible Responsive UI (Vanilla ES)"]
        SW["Service Worker (Static Shell Cache)"]
        LocalEngine["Offline Fallback Engine"]
    end

    subgraph Server ["Server Layer (Node.js & Express)"]
        Sec["Security Middleware (Strict CSP, Helmet, RateLimit)"]
        Router["Express API Router"]
        Cache["LRU + TTL Memory Cache"]
        Engine["Deterministic Engine (Pure Functions)"]
        Guard["Safety Guardrails (Pre & Post Filters)"]
    end

    subgraph External ["External & Cloud Services"]
        OpenMeteo["Open-Meteo Air Quality (CAMS)"]
        GoogleMaps["Google Maps Geocoding API"]
        GeminiAPI["Google Gemini 2.5 Flash API"]
        GCal["Google Calendar (Template Link)"]
    end

    UI -->|1. Request Plan / Q&A| Sec
    Sec --> Router
    Router --> Cache
    Cache -->|Cache Miss| OpenMeteo
    Cache -->|Optional Geocode| GoogleMaps
    Router --> Engine
    Engine -->|Deterministic Rules| Guard
    Guard -->|Enhanced Personalization| GeminiAPI
    Router --> GCal
    SW -.->|Offline Shell| UI
    LocalEngine -.->|Zero Network Fallback| UI
```

---

## 2. The Three Architectural Tiers

### Tier 1: Deterministic Engine (Offline-First Foundation)

- **Files**: `src/engine/aqiBands.js`, `dayPlan.js`, `indoorTips.js`, `swapTips.js`, `impact.js`
- **Characteristics**: Pure functions with zero external dependencies, zero side effects, and zero network calls.
- **Role**: Computes mathematically verified exposure reduction routines, time slots based on diurnal inversion curves, indoor filtration recommendations, and precise commute CO₂ savings.
- **Guarantee**: If the network is completely severed or API keys are absent, the engine executes client-side or server-side with 100% accuracy.

### Tier 2: Live Environmental Telemetry

- **Files**: `src/services/airQuality.js`, `geocode.js`, `cache.js`
- **Characteristics**: Connects to Open-Meteo CAMS atmospheric forecasts and optional Google Maps Platform Geocoding.
- **Resilience**:
  - In-memory LRU TTL caching (60s for air quality, 3600s for geocoding) reduces external latency to sub-millisecond on warm queries.
  - If upstream APIs time out or return errors, the service automatically flags `{ sample: true }` and serves baseline sample readings with HTTP 200, never returning a 500 error to users.

### Tier 3: GenAI Personalization & Natural Language Q&A

- **Files**: `src/ai/gemini.js`, `prompts.js`, `guardrails.js`, `schema.js`
- **Characteristics**: Uses official `@google/genai` SDK with `gemini-2.5-flash`.
- **Role**: Rewrites deterministic guidelines into warm, culturally contextualized language and answers grounded questions.
- **Constraints**:
  - Strict JSON schema validation (`planRewriteZodSchema`).
  - Pre-generation prompt injection, off-topic, and medical emergency barriers.
  - Post-generation sanitization ensuring numerical fidelity and mandatory medical disclaimers.

---

## 3. Data Flow & Execution Sequence

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Frontend as PWA Frontend (public/app.js)
    participant API as API Server (src/app.js)
    participant Cache as LRU TTL Cache
    participant Engine as Deterministic Engine
    participant Guard as Safety Guardrails
    participant Gemini as Google Gemini API

    User->>Frontend: Enter City & Household Profile
    Frontend->>API: POST /api/plan
    API->>Cache: Check Cached Reading
    alt Cache Miss
        API->>Cache: Fetch Live AQI & Cache (60s TTL)
    end
    API->>Engine: Generate Base Plan (Day, Indoor, Swaps, Impact)
    alt Gemini Key Present & useAi=true
        API->>Guard: Validate Tone Rewrite Prompt
        API->>Gemini: generateContent(schema, prompt)
        Gemini-->>API: JSON Structured Rewrite
        API->>Guard: Validate Schema & Preserve Numbers
    else Gemini Offline or Key Absent
        API->>API: Keep Pure Deterministic Plan
    end
    API-->>Frontend: Return Plan JSON (aiEnhanced: boolean)
    Frontend->>User: Render Accessible Results (Zero innerHTML)
```

---

## 4. Key Module Responsibilities

| Path              | Primary Responsibility                                                   | LOC           |
| ----------------- | ------------------------------------------------------------------------ | ------------- |
| `src/server.js`   | Process lifecycle, graceful shutdown handler (SIGTERM/SIGINT)            | < 45          |
| `src/app.js`      | Express app factory, middleware pipeline, static serving                 | < 70          |
| `src/config/`     | Environment validation (`env.js`), emission factors, global constants    | < 60 each     |
| `src/data/`       | Static geocoding dictionaries (`cities.json`)                            | External data |
| `src/engine/`     | Pure deterministic calculation of exposure, tips, swaps, and impact      | < 90 each     |
| `src/ai/`         | Gemini SDK integration, guardrails, schema definitions, prompt templates | < 130 each    |
| `src/services/`   | Live atmospheric data, geocoding, Google Calendar link, LRU cache        | < 90 each     |
| `src/middleware/` | Helmet CSP security, rate limiting, Zod validation, error handling       | < 80 each     |
| `src/utils/`      | Shared async helpers (`sleep`, `withTimeout`), PII hashing, sanitizers   | < 50 each     |
| `public/js/`      | Modular ES client architecture (dom, state, render, api, share, prefs)   | < 80 each     |
| `public/`         | CSP-compliant accessible UI, CSS styles, PWA service worker, i18n JSON   | < 25 KB total |
