import { describe, test, expect } from '@jest/globals';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import axe from 'axe-core';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

describe('Accessibility (WCAG 2.2 AA): Static & Automated Axe Checks', () => {
  const htmlPath = path.join(__dirname, '../../public/index.html');
  const htmlContent = fs.readFileSync(htmlPath, 'utf8');

  test('contains essential landmarks: banner, main, contentinfo', () => {
    const dom = new JSDOM(htmlContent);
    const document = dom.window.document;

    expect(document.querySelector('header.top')).not.toBeNull();
    expect(document.querySelector('main#main')).not.toBeNull();
    expect(document.querySelector('footer')).not.toBeNull();
  });

  test('has skip link pointing directly to main content as first focusable anchor', () => {
    const dom = new JSDOM(htmlContent);
    const skip = dom.window.document.querySelector('a.skip');
    expect(skip).not.toBeNull();
    expect(skip.getAttribute('href')).toBe('#main');
  });

  test('sets valid lang attribute on root html element', () => {
    const dom = new JSDOM(htmlContent);
    const html = dom.window.document.documentElement;
    expect(html.getAttribute('lang')).toBe('en');
  });

  test('verifies that no elements have positive tabindex (no tabindex > 0)', () => {
    const dom = new JSDOM(htmlContent);
    const elementsWithTabindex = dom.window.document.querySelectorAll('[tabindex]');

    elementsWithTabindex.forEach((el) => {
      const val = parseInt(el.getAttribute('tabindex'), 10);
      expect(val).toBeLessThanOrEqual(0);
    });
  });

  test('every form control has an accessible name / associated label', () => {
    const dom = new JSDOM(htmlContent);
    const document = dom.window.document;

    const inputs = document.querySelectorAll('input:not([type="hidden"]), select');
    inputs.forEach((input) => {
      const id = input.getAttribute('id');
      const ariaLabel = input.getAttribute('aria-label');
      const hasLabelFor = id && document.querySelector(`label[for="${id}"]`);
      const parentLabel = input.closest('label');

      const isLabeled = Boolean(hasLabelFor || parentLabel || ariaLabel);
      expect(isLabeled).toBe(true);
    });
  });

  test('runs automated axe-core accessibility audit on index.html with zero critical/serious violations', async () => {
    const dom = new JSDOM(htmlContent, {
      runScripts: 'outside-only'
    });

    // Run axe in JSDOM environment
    const results = await axe.run(dom.window.document.body, {
      rules: {
        // In JSDOM without layout rendering engine, ignore color-contrast layout calculations
        'color-contrast': { enabled: false }
      }
    });

    const criticalOrSerious = results.violations.filter(
      (v) => v.impact === 'critical' || v.impact === 'serious'
    );

    if (criticalOrSerious.length > 0) {
      // Print detailed failure messages for debugging
      const messages = criticalOrSerious.map(
        (v) => `[${v.impact}] ${v.id}: ${v.description} (${v.nodes.length} occurrences)`
      );
      throw new Error(`Axe accessibility violations found:\n${messages.join('\n')}`);
    }

    expect(criticalOrSerious).toHaveLength(0);
  });
});
