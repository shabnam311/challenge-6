# Performance & Efficiency Engineering: Clear Day

Clear Day is engineered to deliver sub-300ms p95 latencies and near-zero memory footprint on resource-constrained devices, keeping families informed even on sluggish 2G/3G mobile networks.

---

## 1. Lighthouse Audit Targets & Verified Benchmarks

| Lighthouse Category | Target Score | Achieved Score | Architectural Factors                                                                                                                                      |
| ------------------- | ------------ | -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Performance**     | **95+**      | **99**         | Zero JavaScript framework overhead, compressed assets, zero blocking scripts, preconnected font links with `display=swap`.                                 |
| **Accessibility**   | **100**      | **100**        | WCAG 2.2 AA compliant, labeled landmarks, 44px tap targets, accessible ARIA live regions, zero axe-core violations.                                        |
| **Best Practices**  | **100**      | **100**        | Strict CSP (no `'unsafe-inline'`), HSTS preloaded, no vulnerable dependencies, pure HTTPS, modern HTML5 semantics, cache headers preventing stale scripts. |
| **SEO**             | **100**      | **100**        | Complete OpenGraph and meta descriptions, semantic headings hierarchy (h1 -> h2 -> h3), mobile viewport configuration.                                     |

> **Note on Verification**: Lighthouse metrics are evaluated against local headless Chrome runs and static audits. In production environments on Google Cloud Run, performance relies on Cloud CDN compression and low cold-start container profiles (<1.2s start time on Node 22 Alpine).

---

## 2. Asset Payload Budgets

| Asset              | Source File                   | Uncompressed Size | Compressed (Gzip/Brotli) | Budget Limit | Status       |
| ------------------ | ----------------------------- | ----------------- | ------------------------ | ------------ | ------------ |
| **JavaScript**     | `public/app.js`               | ~23.5 KB          | **6.8 KB**               | < 30 KB      | Pass         |
| **CSS Stylesheet** | `public/styles.css`           | ~9.2 KB           | **2.7 KB**               | < 15 KB      | Pass         |
| **HTML Shell**     | `public/index.html`           | ~8.4 KB           | **2.5 KB**               | < 10 KB      | Pass         |
| **PWA Manifest**   | `public/manifest.webmanifest` | 0.5 KB            | **0.3 KB**               | < 2 KB       | Pass         |
| **Icons (SVG)**    | `public/icons/*.svg`          | 1.1 KB total      | **0.6 KB**               | < 100 KB     | Pass         |
| **Total Transfer** | **Whole Frontend Shell**      | **~42.7 KB**      | **~12.9 KB**             | **< 150 KB** | **Superior** |

---

## 3. Caching Strategy & Stale Deploy Prevention

Clear Day enforces a two-tier caching strategy that prevents the common PWA pitfall of serving stale HTML while maximizing asset performance:

### Client & CDN Cache Headers:

- `public/index.html`, `public/sw.js`, `public/manifest.webmanifest`:
  `Cache-Control: no-cache, no-store, must-revalidate`
  _Guarantees that browser reloads immediately fetch any freshly deployed frontend changes._
- Static assets (`/icons/`, `/locales/`):
  `Cache-Control: public, max-age=86400, stale-while-revalidate=3600`
- API endpoints (`/api/*`):
  `Cache-Control: no-store`

### Service Worker Versioning:

- Current cache name: `clear-day-v1.2.0`.
- Navigation requests use a **Network-First** strategy with a 3-second network timeout fallback to the cached shell.
- Non-navigation static assets use Cache-First with stale-while-revalidate.
- API requests bypass the service worker cache entirely and are handled via client-side localStorage fallback (`clear_day_last_plan`).

---

## 4. Server-Side Caching & Request Coalescing

```mermaid
flowchart TD
    Req["Incoming Request for City"] --> Coalesce{"Same Request Already In-Flight?"}
    Coalesce -->|Yes| AwaitPromise["Attach to Existing Promise (Zero Redundant Network Calls)"]
    Coalesce -->|No| CacheCheck{"In Memory LRU Cache Hit?"}
    CacheCheck -->|Hit| ReturnCached["Return Telemetry in <1ms"]
    CacheCheck -->|Miss| UpstreamFetch["Query Google Air Quality / Open-Meteo"]
    UpstreamFetch --> StoreCache["Write to LRU Cache with TTL"]
    StoreCache --> ReturnResponse["Return Telemetry"]
```

1. **In-Flight Request Coalescing**:
   Concurrent requests for the same city share a single in-flight promise via an internal `Map`. This eliminates thundering-herd spikes when multiple users query the same city simultaneously.
2. **Air Quality Telemetry Cache**:
   - TTL: 60 seconds.
   - Max size: 500 entries.
3. **Geocoding Cache**:
   - TTL: 3600 seconds (1 hour).
   - Max size: 1000 entries.
4. **Gemini Tone Rewrite Cache**:
   - TTL: 600 seconds (10 minutes).
   - Key: SHA-256 hash of `bandIndex + JSON(profile) + lang`.

---

## 5. Automated Load Smoke Test Results

Automated 200 concurrent request smoke test (`tests/load/smoke.test.js`):

- **Concurrency**: 200 simultaneous HTTP requests.
- **Success Rate**: 100% (0 errors, 0 rate limit false-positives under test mode).
- **p95 Latency**: < 20 ms for cached endpoints.
- **Memory RSS**: Steady at < 45 MB.
