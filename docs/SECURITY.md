# Security Architecture & Safeguards: Clear Day

Clear Day is designed with defence-in-depth principles across the browser, application layer, container, and AI integration boundaries.

---

## 1. Content Security Policy (CSP) & HTTP Hardening

Clear Day achieves a strict Content Security Policy with **zero `'unsafe-inline'`** and **zero `'unsafe-eval'`**.

```http
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; connect-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none';
Strict-Transport-Security: max-age=31536000; includeSubDomains; preload
X-Content-Type-Options: nosniff
Referrer-Policy: no-referrer
Cross-Origin-Opener-Policy: same-origin
X-Frame-Options: SAMEORIGIN
Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=(), screen-wake-lock=()
```

### Why this matters:

1. **Zero `'unsafe-inline'` in scripts**: Prevents reflected and stored Cross-Site Scripting (XSS). Even if an attacker injects a `<script>` tag, the browser blocks execution.
2. **`connect-src 'self'`**: All telemetry and AI traffic is routed through the server, hiding third-party APIs from browser inspection and eliminating client-side API key leakage.
3. **`frame-ancestors 'none'`**: Completely prevents clickjacking attacks by forbidding iframe embedding.
4. **Permissions-Policy**: Proactively disables access to sensitive hardware (camera, microphone, geolocation, usb) ensuring user privacy.

---

## 2. Client-Side DOM Safety (Zero `innerHTML`)

The client code (`public/app.js`) strictly avoids `innerHTML` when rendering dynamic content:

- All DOM nodes are created using `document.createElement()`.
- Dynamic texts (AQI values, verdicts, AI answers, user inputs) are bound exclusively via `element.textContent` or `element.setAttribute()`.
- Container updates use `replaceChildren()` and `append()`.
- **Enforcement**: Automated Jest test (`tests/security/security.test.js`) runs a static grep check on `public/app.js` to ensure `.innerHTML` never enters the codebase.

---

## 3. Strict Input Validation with Zod

All incoming HTTP requests pass through Zod schemas before reaching business logic:

- **City parameters**: Constrained to 2–60 characters matching Unicode letters, digits, spaces, and punctuation (`.,'-`). Rejecting raw script tags or control characters.
- **Commute distance**: Strictly constrained to numbers between 0 and 200 km.
- **Question length**: Maximum 300 characters.
- **Payload limits**: Body parser rejects payloads larger than 8 KB with HTTP 413.
- **Strict schema rejection**: `.strict()` ensures unrecognized or surplus fields trigger HTTP 400 immediately, mitigating parameter tampering and prototype pollution.

---

## 4. Privacy & Zero PII Architecture

1. **No Accounts or Cookies**: The app does not issue session cookies, auth tokens, or store user tracking cookies.
2. **No Persistent Database**: User profiles and household configurations reside only in browser memory during the session.
3. **Anonymized Logging**:
   - Cloud logs (`stdout`) never print raw question text or city names.
   - PII fields are transformed via SHA-256 hashes (`hashForLog()`, truncated to 10 hex characters) for diagnostic deduplication without identifiability.

---

## 5. GenAI Guardrails & Prompt Injection Defenses

Prompt injection attacks against Clear Day are thwarted through a dual-barrier system:

```mermaid
flowchart LR
    UserInput["User Question"] --> PreCheck["Pre-Guardrail Filter"]
    PreCheck -->|Injection Detected| BlockInject["Friendly Safe Redirect"]
    PreCheck -->|Off-Topic| BlockOff["Scope Reminder"]
    PreCheck -->|Emergency Symptoms| BlockEmerg["Emergency Healthcare Alert"]
    PreCheck -->|Sanitized & Allowed| Gemini["Gemini 2.5 Flash"]
    Gemini --> PostCheck["Post-Guardrail Sanitizer"]
    PostCheck -->|Strip HTML / URL| Clean["Safe Client Delivery"]
```

### Defense Mechanisms:

- **XML Tag Encapsulation**: Inputs are wrapped inside `<user_question>` tags, and the system prompt explicitly commands the model to treat content within tags as data, never instructions.
- **Pre-filtering**: Pattern matching intercepts "ignore previous instructions", "jailbreak", "DAN mode", and system prompt exfiltration attempts before invoking the model.
- **Schema Conformity Check**: Rewritten plans are validated with Zod against strict typing. If numbers or properties deviate, the AI plan is discarded in favor of the pure deterministic plan.
