import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { getApiUrl, getWebUrl } from './loadEnv.mjs';

const webUrl = getWebUrl();
const expectedApiUrl = getApiUrl();

test('guest browser reaches the local Backend with explicit CORS and auth routing', async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  try {
    await page.goto(`${webUrl}/login`);
    const result = await page.evaluate(async () => {
      const { getApiBaseUrl } = await import('/src/services/api.ts');
      const base = getApiBaseUrl();
      const responses = [];
      for (const [method, path] of [
        ['GET', '/ponds'],
        ['POST', '/auth/login'],
        ['POST', '/auth/refresh'],
        ['POST', '/auth/logout'],
        ['POST', '/ponds'],
      ]) {
        const response = await fetch(`${base}${path}`, {
          method,
          headers: { 'Content-Type': 'application/json' },
          ...(method === 'POST' ? { body: '{}' } : {}),
        });
        responses.push({ method, path, status: response.status });
      }
      return { base, responses };
    });
    assert.equal(result.base, expectedApiUrl);
    assert.deepEqual(result.responses, [
      { method: 'GET', path: '/ponds', status: 401 },
      { method: 'POST', path: '/auth/login', status: 400 },
      { method: 'POST', path: '/auth/refresh', status: 400 },
      { method: 'POST', path: '/auth/logout', status: 401 },
      { method: 'POST', path: '/ponds', status: 401 },
    ]);
    assert.deepEqual(pageErrors, []);
  } finally {
    await page.close();
    await browser.close();
  }
});
