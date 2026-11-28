import { describe, test, expect } from '@jest/globals';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

describe('PWA: Manifest & Service Worker Specifications', () => {
  test('manifest.webmanifest exists and contains valid JSON with required PWA fields', () => {
    const manifestPath = path.join(__dirname, '../../public/manifest.webmanifest');
    expect(fs.existsSync(manifestPath)).toBe(true);

    const raw = fs.readFileSync(manifestPath, 'utf8');
    const json = JSON.parse(raw);

    expect(json.name).toBe('Clear Day - Urban Air Quality Assistant');
    expect(json.short_name).toBe('Clear Day');
    expect(json.start_url).toBe('/');
    expect(json.display).toBe('standalone');
    expect(json.icons.length).toBeGreaterThanOrEqual(2);

    const has192 = json.icons.some((i) => i.sizes === '192x192');
    const has512 = json.icons.some((i) => i.sizes === '512x512');
    expect(has192).toBe(true);
    expect(has512).toBe(true);
  });

  test('sw.js exists and defines install, activate, and fetch cache handling', () => {
    const swPath = path.join(__dirname, '../../public/sw.js');
    expect(fs.existsSync(swPath)).toBe(true);

    const content = fs.readFileSync(swPath, 'utf8');
    expect(content).toContain("addEventListener('install'");
    expect(content).toContain("addEventListener('activate'");
    expect(content).toContain("addEventListener('fetch'");
    expect(content).toContain('SHELL_ASSETS');
  });

  test('icons exist and are under 100 KB size constraint', () => {
    const icon192 = path.join(__dirname, '../../public/icons/icon-192.svg');
    const icon512 = path.join(__dirname, '../../public/icons/icon-512.svg');

    expect(fs.existsSync(icon192)).toBe(true);
    expect(fs.existsSync(icon512)).toBe(true);

    const size192 = fs.statSync(icon192).size;
    const size512 = fs.statSync(icon512).size;

    expect(size192).toBeLessThan(100 * 1024); // < 100 KB
    expect(size512).toBeLessThan(100 * 1024); // < 100 KB
  });
});
