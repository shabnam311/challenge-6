# Contributing to Clear Day

Thank you for your interest in improving Clear Day! This project is engineered to provide reliable, accessible, and scientifically grounded air quality guidance for families and communities facing severe urban air pollution.

---

## Development Workflow

### Prerequisites

- Node.js 20.x or 22.x LTS
- npm 10+
- (Optional) Docker for container verification

### Setup

```bash
# 1. Clone repository
git clone https://github.com/shabnam311/challenge-6.git
cd challenge-6

# 2. Install dependencies
npm ci

# 3. Verify environment and test suite
npm test
npm run lint
```

---

## Quality Gates & Verification Standards

All pull requests must pass the following quality gates before merging:

1. **Zero Lint & Style Warnings**:

   ```bash
   npm run lint          # Must report 0 errors, 0 warnings
   npm run format        # Checks Prettier formatting
   ```

2. **100% Passing Automated Tests**:

   ```bash
   npm test              # All 118 tests must pass
   npm run test:coverage # Must maintain >90% lines/statements/functions and >80% branches
   ```

3. **Security Standards**:
   - Zero `'unsafe-inline'` or `'unsafe-eval'` in Content Security Policy.
   - Zero `innerHTML` usage with dynamic strings in `public/app.js`.
   - `npm run audit` must report 0 high/critical vulnerabilities.
   - No credentials, tokens, or private keys committed to source control.

4. **Accessibility (WCAG 2.2 AA)**:
   - Automated axe-core check (`tests/a11y/accessibility.test.js`) must pass with 0 violations.
   - Minimum 44px touch targets on interactive controls.
   - Keyboard navigable throughout with clear focus indicators.

5. **Scientific Grounding**:
   - All claims regarding health, particulate filtration, or emissions must be cited with peer-reviewed references in `docs/SOURCES.md`.

---

## License

This project is licensed under the Apache 2.0 License.
