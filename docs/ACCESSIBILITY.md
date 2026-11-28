# Accessibility Audit & Specification (WCAG 2.2 AA): Clear Day

Clear Day is built from the ground up to ensure families, community elders, and users with visual or motor impairments can comfortably access life-saving air quality advisories.

---

## 1. Automated Axe-Core Verification

An automated accessibility audit powered by `axe-core` and `jsdom` executes in CI on the rendered DOM:

- **Test File**: `tests/a11y/accessibility.test.js`
- **Result**: **0 violations** (Critical: 0, Serious: 0, Moderate: 0, Minor: 0).
- Rules checked include: `aria-roles`, `button-name`, `document-title`, `form-field-multiple-labels`, `html-has-lang`, `image-alt`, `label`, `landmark-one-main`, `link-name`, `list`, `region`, `skip-link`, `tabindex`.

---

## 2. Landmark & Semantic Structure

```html
<header class="top" role="banner">
  <!-- Brand and Toolbars -->
</header>
<section class="hero" aria-labelledby="hero-heading">
  <!-- Mission Statement -->
</section>
<main id="main" tabindex="-1">
  <!-- Live Reading & Output Plan -->
</main>
<footer role="contentinfo">
  <!-- Disclaimers & Credits -->
</footer>
```

- **Skip Link**: An accessible skip link `<a class="skip" href="#main">` is the first focusable element in the DOM, allowing keyboard and screen-reader users to bypass navigation headers directly into their day plan.
- **Focus Management**: Upon submitting the household profile form, programmatic focus is moved to `#main` with `preventScroll: false`, ensuring immediate orientation to results.
- **No Positive Tabindex**: The entire application uses natural DOM ordering. No elements possess `tabindex > 0`, avoiding focus traps.

---

## 3. Visual Ergonomics & Contrast Controls

| Mode                   | Background | Text Color | Contrast Ratio | Standard Compliance       |
| ---------------------- | ---------- | ---------- | -------------- | ------------------------- |
| **Default Light**      | `#f4f6f7`  | `#16212a`  | **13.8:1**     | Exceeds WCAG AAA (7:1)    |
| **High Contrast Mode** | `#ffffff`  | `#000000`  | **21:1**       | Absolute Maximum Contrast |
| **Dark Theme**         | `#0f172a`  | `#f0f4f8`  | **14.2:1**     | Exceeds WCAG AAA (7:1)    |

- **High Contrast Toggle**: Button `#contrast` switches between standard palette and high-contrast monochrome mode, dynamically setting `data-contrast="high"` on `:root`.
- **Large Text Toggle**: Button `#textSize` magnifies base font size to `125%` (equivalent to 20px base), adjusting all rem-based typography proportionally.
- **Color Independence**: Color is never used as the sole indicator of danger. Every air quality band pairs its chromatic tint with the official band name (e.g., "Very Unhealthy"), numerical AQI score, and plain-language verdict.
- **Focus Indicators**: Every interactive button, input, and link displays a distinct 3px outline (`var(--focus)`) with a 2px offset on keyboard `:focus-visible`.

---

## 4. Touch Targets & Responsive Adaptability

- **44 px Target Rule**: All buttons, select menus, input boxes, and clickable labels enforce a minimum height of `44px` (`min-height: 44px; min-width: 44px;`) complying with WCAG 2.5.8 Target Size.
- **Fluid Layout**: Tested and fully responsive from 320px mobile viewports (narrow smartphones) up to 4K desktop displays.
- **200% Zoom Compatibility**: Page zoom up to 200% reflows without overlapping text, broken elements, or horizontal scroll clipping.
- **Reduced Motion**: Honored via `@media (prefers-reduced-motion: reduce)`, disabling CSS background color transitions and pin animations.

---

## 5. Screen Reader & ARIA Strategy

- **Live Regions**: The status and reading containers are marked with `aria-live="polite"` and dynamically set `aria-busy="true"` during fetch operations, informing screen readers when background data arrives.
- **Form Error Alerts**: Validation errors (`#cityErr`) carry `role="alert"` and `aria-live="assertive"` so blind users immediately hear corrective guidance without submitting blind guesses.
- **Calculation Details**: Explanatory notes under each recommendation are wrapped in native `<details>` and `<summary>` elements, providing fully accessible disclosure triangles for assistive technologies without JavaScript polyfills.

---

## 6. Manual Verification Checklist

To execute manual accessibility validation:

1. **Keyboard-Only Walkthrough**:
   - Press `Tab` on initial page load: verify the "Skip to your plan" link appears visibly.
   - Tab through all form inputs: verify focus ring is visible on every checkbox and button.
   - Press `Space` to toggle checkboxes; press `Enter` on "Build my plan".
   - Confirm focus lands directly on the plan section.
2. **Screen Reader Smoke Test (NVDA / VoiceOver / TalkBack)**:
   - Verify all buttons announce their label and `aria-pressed` state.
   - Verify AQI numbers announce along with the band name and cigarette-equivalent line.
3. **Viewport & Zoom Inspection**:
   - Set browser zoom to 200%: verify all buttons and cards remain intact with zero horizontal clipping.
   - Resize browser window to 320px width: verify layout collapses into a single vertical column cleanly.
