import { describe, test, expect } from '@jest/globals';
import request from 'supertest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../../src/app.js';
import { stripHtmlTags, escapeHtml, stripControlCharacters } from '../../src/utils/sanitize.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

describe('Security: Hardening & Vulnerability Defenses', () => {
  const app = createApp();

  test('enforces strict Content-Security-Policy with zero unsafe-inline', async () => {
    const res = await request(app).get('/healthz');
    const csp = res.headers['content-security-policy'];

    expect(csp).toBeDefined();
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("script-src 'self'");
    expect(csp).not.toContain("'unsafe-inline'");
    expect(csp).not.toContain("'unsafe-eval'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
  });

  test('enforces standard security headers: HSTS, nosniff, permissions-policy', async () => {
    const res = await request(app).get('/healthz');
    expect(res.headers['strict-transport-security']).toContain('max-age=31536000');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['permissions-policy']).toContain('camera=()');
    expect(res.headers['permissions-policy']).toContain('microphone=()');
    expect(res.headers['permissions-policy']).toContain('geolocation=()');
    expect(res.headers['x-frame-options']).toBe('DENY');
    expect(res.headers['content-security-policy']).toContain('connect-src');
    expect(res.headers['content-security-policy']).toContain(
      'https://generativelanguage.googleapis.com'
    );
    expect(res.headers['content-security-policy']).toContain('https://*.open-meteo.com');
  });

  test('verifies public/app.js contains zero innerHTML usages (static grep check)', () => {
    const appJsPath = path.join(__dirname, '../../public/app.js');
    const content = fs.readFileSync(appJsPath, 'utf8');

    // Strict regex searching for innerHTML assignment or access
    const innerHtmlMatches = content.match(/\.innerHTML\b/g);
    expect(innerHtmlMatches).toBeNull();

    // Also verify all modular client files in public/js
    const jsDir = path.join(__dirname, '../../public/js');
    if (fs.existsSync(jsDir)) {
      for (const file of fs.readdirSync(jsDir)) {
        if (file.endsWith('.js')) {
          const modContent = fs.readFileSync(path.join(jsDir, file), 'utf8');
          expect(modContent.match(/\.innerHTML\b/g)).toBeNull();
        }
      }
    }
  });

  test('inertly escapes or strips XSS payloads in inputs and sanitizers', () => {
    const xss = '<script>alert("pwned")</script><img src=x onerror=alert(1)>';
    const escaped = escapeHtml(xss);
    expect(escaped).not.toContain('<script>');
    expect(escaped).toContain('&lt;script&gt;');

    const stripped = stripHtmlTags(xss);
    expect(stripped).not.toContain('<');
    expect(stripped).not.toContain('>');

    const controlChars = 'Delhi\x00\x08\x1F';
    expect(stripControlCharacters(controlChars)).toBe('Delhi');
  });

  test('does not expose internal environment secrets in API responses', async () => {
    const res = await request(app).get('/readyz');
    const bodyStr = JSON.stringify(res.body);

    expect(bodyStr).not.toContain(process.env.GEMINI_API_KEY || 'SECRET_NOT_PRESENT');
    expect(bodyStr).not.toContain('privateKey');
  });
});
