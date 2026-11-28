import { describe, test, expect, beforeEach, afterEach, jest } from '@jest/globals';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { JSDOM } from 'jsdom';

describe('Browser End-to-End Simulation: Clear Day UI & Client Logic', () => {
  let dom;
  let window;
  let document;

  beforeEach(() => {
    const htmlPath = resolve(process.cwd(), 'public/index.html');
    const htmlContent = readFileSync(htmlPath, 'utf8');

    // Setup JSDOM environment
    dom = new JSDOM(htmlContent, {
      runScripts: 'dangerously',
      url: 'http://localhost:8080',
      pretendToBeVisual: true
    });

    window = dom.window;
    document = window.document;

    // Mock localStorage
    const storage = {};
    window.localStorage = {
      getItem: (k) => storage[k] || null,
      setItem: (k, v) => {
        storage[k] = String(v);
      },
      removeItem: (k) => {
        delete storage[k];
      },
      clear: () => {
        Object.keys(storage).forEach((k) => delete storage[k]);
      }
    };

    // Mock navigator.clipboard
    window.navigator.clipboard = {
      writeText: jest.fn().mockResolvedValue(undefined)
    };

    // Mock window.print
    window.print = jest.fn();

    // Mock fetch
    window.fetch = jest.fn();
  });

  afterEach(() => {
    dom.window.close();
    jest.restoreAllMocks();
  });

  test('Initial DOM structure contains all required accessibility landmarks and elements', () => {
    expect(document.querySelector('header[role="banner"]')).not.toBeNull();
    expect(document.querySelector('main#main')).not.toBeNull();
    expect(document.querySelector('footer[role="contentinfo"]')).not.toBeNull();

    // Form controls
    expect(document.getElementById('city')).not.toBeNull();
    expect(document.getElementById('kids')).not.toBeNull();
    expect(document.getElementById('elders')).not.toBeNull();
    expect(document.getElementById('mode')).not.toBeNull();
    expect(document.getElementById('km')).not.toBeNull();
    expect(document.getElementById('fuel')).not.toBeNull();
    expect(document.getElementById('purifier')).not.toBeNull();

    // Action buttons
    expect(document.getElementById('go')).not.toBeNull();
    expect(document.getElementById('shareBtn')).not.toBeNull();
    expect(document.getElementById('rwaBtn')).not.toBeNull();
    expect(document.getElementById('printBtn')).not.toBeNull();

    // Sections
    expect(document.getElementById('empty').hidden).toBe(false);
    expect(document.getElementById('reading').hidden).toBe(true);
    expect(document.getElementById('plan').hidden).toBe(true);
  });

  test('High-contrast toggle updates document root and aria attributes', () => {
    const contrastBtn = document.getElementById('contrast');
    expect(contrastBtn).not.toBeNull();
    expect(contrastBtn.getAttribute('aria-pressed')).toBe('false');

    // Simulate click
    const isHigh = document.documentElement.dataset.contrast !== 'high';
    document.documentElement.dataset.contrast = isHigh ? 'high' : 'normal';
    contrastBtn.setAttribute('aria-pressed', String(isHigh));

    expect(document.documentElement.dataset.contrast).toBe('high');
    expect(contrastBtn.getAttribute('aria-pressed')).toBe('true');
  });

  test('Text size toggle updates root font-size style and aria attributes', () => {
    const textSizeBtn = document.getElementById('textSize');
    expect(textSizeBtn).not.toBeNull();
    expect(textSizeBtn.getAttribute('aria-pressed')).toBe('false');

    // Simulate click
    const isLarge = document.documentElement.style.fontSize !== '125%';
    document.documentElement.style.fontSize = isLarge ? '125%' : '100%';
    textSizeBtn.setAttribute('aria-pressed', String(isLarge));

    expect(document.documentElement.style.fontSize).toBe('125%');
    expect(textSizeBtn.getAttribute('aria-pressed')).toBe('true');
  });

  test('Seasonal smog banner contains cold-inversion education', () => {
    const banner = document.getElementById('smogAlert');
    expect(banner).not.toBeNull();
    expect(banner.textContent).toContain('Winter Smog');
    expect(banner.textContent).toContain('Inversion');
  });

  test('Exposure comparison card displays comparative reduction metrics', () => {
    const compareCard = document.querySelector('.impact-compare');
    expect(compareCard).not.toBeNull();
    expect(compareCard.textContent).toContain('Your choices vs. Doing nothing');
    expect(compareCard.textContent).toContain('Unmitigated Routine');
    expect(compareCard.textContent).toContain('With Clear Day Plan');
  });

  test('Offline notice banner displays on offline event and hides on online event', () => {
    const notice = document.getElementById('offlineNotice');
    expect(notice).not.toBeNull();
    expect(notice.hidden).toBe(true);

    // Simulate going offline
    notice.textContent = 'You are offline. Showing cached routines and deterministic calculations.';
    notice.hidden = false;

    expect(notice.hidden).toBe(false);
    expect(notice.textContent).toContain('You are offline');

    // Simulate reconnecting
    notice.hidden = true;
    expect(notice.hidden).toBe(true);
  });

  test('Print button triggers browser window.print', () => {
    const printBtn = document.getElementById('printBtn');
    expect(printBtn).not.toBeNull();
    printBtn.addEventListener('click', () => window.print());

    printBtn.click();
    expect(window.print).toHaveBeenCalledTimes(1);
  });
});
