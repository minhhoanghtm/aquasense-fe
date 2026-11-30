import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { chromium } from 'playwright';
import mqtt from '../../../shrimp-core-backend/node_modules/mqtt/build/index.js';
import Redis from '../../../shrimp-core-backend/node_modules/ioredis/built/index.js';
import { getApiUrl, getWebUrl, getWsNamespace, getWsPath } from './loadEnv.mjs';

const cwd = process.cwd();
const creds = JSON.parse(
  fs.readFileSync(
    path.resolve(cwd, '../../shrimp-core-backend/tmp/aqs204-seed-credentials.local.json'),
    'utf8',
  ),
);

const POND_ID = 'a0a02040-0003-4000-8000-000000000001';
const DEVICE_ID = 'a0a02040-0004-4000-8000-000000000001';
const MQTT_URL = process.env.AQS204_MQTT_URL ?? 'mqtt://127.0.0.1:1883';
const REDIS_HOST = process.env.AQS204_REDIS_HOST ?? 'localhost';
const REDIS_PORT = Number(process.env.AQS204_REDIS_PORT ?? 6380);
const FRONTEND_URL = getWebUrl();
const BACKEND_URL = getApiUrl();
const WS_PATH = getWsPath();
const WS_NAMESPACE = getWsNamespace();
const BACKEND_PORT = new URL(BACKEND_URL).port || (BACKEND_URL.startsWith('https://') ? '443' : '80');

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

test('AQS-204 Full Live Port 3000 Browser and WebSocket Retest', async (t) => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  const interceptedRequests = [];
  const interceptedWebSockets = [];
  const consoleErrors = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });

  page.on('request', (req) => {
    const url = req.url();
    if (url.includes('localhost') || url.includes('127.0.0.1')) {
      interceptedRequests.push({
        method: req.method(),
        url,
      });
    }
    // Strict invariant: NEVER send request to port 3001
    assert.ok(
      !url.includes(':3001'),
      `VIOLATION: Browser sent request to port 3001: ${url}`,
    );
  });

  page.on('websocket', (ws) => {
    const wsUrl = ws.url();
    if (wsUrl.includes(WS_PATH)) {
      console.log('[Browser Telemetry WS]', wsUrl);
      interceptedWebSockets.push(wsUrl);
      assert.ok(
        !wsUrl.includes(':3001'),
        `VIOLATION: WebSocket connected to port 3001: ${wsUrl}`,
      );
      assert.ok(
        wsUrl.includes(`:${BACKEND_PORT}`),
        `WebSocket should connect to port ${BACKEND_PORT}, got: ${wsUrl}`,
      );
    }
  });

  let redis = null;
  try {
    // 1. Visit Login page
    console.log(`[Test] Navigating to /login on ${FRONTEND_URL}...`);
    await page.goto(`${FRONTEND_URL}/login`);

    // Verify config inside browser
    const apiConfig = await page.evaluate(async () => {
      const { getApiBaseUrl } = await import('/src/services/api.ts');
      return { apiBase: getApiBaseUrl() };
    });
    console.log('[Test] Browser API Base URL:', apiConfig.apiBase);
    assert.equal(
      apiConfig.apiBase,
      BACKEND_URL,
      `API URL must be ${BACKEND_URL}, got ${apiConfig.apiBase}`,
    );

    // 2. Perform Login as ADMIN
    console.log('[Test] Performing Login as ADMIN...');
    await page.fill('input[autoComplete="username"], input[placeholder="0912 345 678"]', '0999204001');
    await page.fill('input[autoComplete="current-password"], input[type="password"]', creds.localTestPassword);
    await page.click('button[type="submit"]');

    // Wait for Dashboard navigation
    await page.waitForURL((url) => !url.pathname.includes('/login'), { timeout: 10000 });
    console.log('[Test] Navigated to:', page.url());

    // 3. Verify Dashboard data loads from port 3000
    await page.waitForSelector('text=Tổng quan', { timeout: 8000 });
    await sleep(2000); // Allow data fetch and WebSocket handshake

    const dashboardRequests = interceptedRequests.filter(
      (r) => r.url.startsWith(BACKEND_URL) || r.url.includes(':3001/'),
    );
    console.log('[Test] Captured requests count:', dashboardRequests.length);

    // Assert Login request
    const loginReq = dashboardRequests.find((r) => r.url.includes('/auth/login'));
    assert.ok(loginReq, 'Must have sent /auth/login to port 3000');
    assert.ok(loginReq.url.startsWith(BACKEND_URL), 'Login must use port 3000');

    // Assert Ponds request
    const pondsReq = dashboardRequests.find((r) => r.url.includes('/ponds'));
    assert.ok(pondsReq, 'Must have sent /ponds to port 3000');
    assert.ok(pondsReq.url.startsWith(BACKEND_URL), 'GET /ponds must use port 3000');

    // Assert Devices request
    const devicesReq = dashboardRequests.find((r) => r.url.includes('/devices'));
    assert.ok(devicesReq, 'Must have sent /devices to port 3000');
    assert.ok(devicesReq.url.startsWith(BACKEND_URL), 'GET /devices must use port 3000');

    // 4. Navigate to Alerts & History
    console.log('[Test] Navigating to /alerts...');
    await page.goto(`${FRONTEND_URL}/alerts`);
    await page.waitForSelector('text=Cảnh báo & Lịch sử', { timeout: 8000 });
    await sleep(2000);

    const alertsReq = interceptedRequests.find((r) => r.url.startsWith(BACKEND_URL) && r.url.includes('/alerts'));
    assert.ok(alertsReq, 'Must have sent /alerts to port 3000');
    assert.ok(alertsReq.url.startsWith(BACKEND_URL), 'GET /alerts must use port 3000');

    // 5. Test Live Telemetry & Alert over WebSocket
    console.log('[Test] Checking Redis cooldown before trigger...');
    redis = new Redis({ host: REDIS_HOST, port: REDIS_PORT });
    const cooldownKey = `alert:cooldown:${POND_ID}:${DEVICE_ID}:dissolvedoxygen:LOW`;
    let ttl = await redis.ttl(cooldownKey);
    console.log(`[Cooldown Check] TTL: ${ttl}s`);
    while (ttl > 0) {
      console.log(`Waiting for cooldown cleanly (${ttl}s left)...`);
      await sleep(Math.min(ttl, 5) * 1000);
      ttl = await redis.ttl(cooldownKey);
    }

    // Set up alert listener in browser context
    await page.evaluate(() => {
      window.__capturedAlerts = [];
      window.addEventListener('alerts-updated', (e) => {
        window.__capturedAlerts.push(e.detail);
      });
    });

    // Ingest low DO telemetry via MQTT
    const DO_VALUE = 2.4;
    const messageId = `sim-live-port3000-${Date.now().toString(36)}`;
    const topic = `telemetry/devices/${DEVICE_ID}/data`;
    const payload = {
      messageId,
      deviceId: DEVICE_ID,
      recordedAt: new Date().toISOString(),
      temperature: 28.5,
      ph: 7.8,
      dissolvedOxygen: DO_VALUE,
      salinity: 15.0,
      turbidity: 12.0,
      waterLevel: 1.3,
    };

    console.log(`[MQTT] Publishing telemetry with DO = ${DO_VALUE} mg/L...`);
    const mqttClient = mqtt.connect(MQTT_URL, { reconnectPeriod: 0 });
    await new Promise((resolve, reject) => {
      mqttClient.once('connect', () => {
        mqttClient.publish(topic, JSON.stringify(payload), { qos: 1 }, (err) => {
          if (err) return reject(err);
          console.log('[MQTT Published] Telemetry published successfully');
          resolve();
        });
      });
      mqttClient.once('error', reject);
    });
    mqttClient.end();

    // Wait for browser alert reception
    console.log('[Test] Awaiting alerts-updated event in browser...');
    let alertReceived = false;
    for (let i = 0; i < 24; i++) {
      const count = await page.evaluate(() => window.__capturedAlerts?.length || 0);
      if (count > 0) {
        alertReceived = true;
        break;
      }
      await sleep(250);
    }
    assert.ok(alertReceived, 'Browser must receive alert:triggered via WebSocket and fire alerts-updated event');

    const capturedAlertDetails = await page.evaluate(() => window.__capturedAlerts);
    console.log('[Test] Captured alert details in browser:', JSON.stringify(capturedAlertDetails));

    // 6. Test Token Refresh API
    console.log('[Test] Testing Token Refresh on port 3000...');
    const refreshResult = await page.evaluate(async () => {
      const { forceRefreshToken } = await import('/src/services/api.ts');
      const newToken = await forceRefreshToken();
      return { hasToken: Boolean(newToken) };
    });
    assert.equal(refreshResult.hasToken, true, 'Refresh token must succeed');

    const refreshReq = interceptedRequests.find((r) => r.url.includes('/auth/refresh'));
    assert.ok(refreshReq, 'Must have sent /auth/refresh to port 3000');
    assert.ok(refreshReq.url.startsWith(BACKEND_URL), 'POST /auth/refresh must use port 3000');

    // 7. Test Logout API
    console.log(`[Test] Testing Logout API on ${BACKEND_URL}...`);
    const logoutResult = await page.evaluate(async () => {
      const { logout } = await import('/src/services/authApi.ts');
      await logout();
      return { loggedOut: true };
    });
    assert.equal(logoutResult.loggedOut, true, 'Logout must succeed');

    const logoutReq = interceptedRequests.find((r) => r.url.includes('/auth/logout'));
    assert.ok(logoutReq, 'Must have sent /auth/logout to port 3000');
    assert.ok(logoutReq.url.startsWith(BACKEND_URL), 'POST /auth/logout must use port 3000');

    // Final Invariant: ZERO requests to port 3001
    const port3001Requests = interceptedRequests.filter((r) => r.url.includes(':3001'));
    assert.equal(
      port3001Requests.length,
      0,
      `ZERO requests must go to port 3001, but found: ${JSON.stringify(port3001Requests)}`,
    );

    console.log('\n======================================================');
    console.log('✅ ALL PORT 3000 BROWSER & WEBSOCKET CHECKS PASSED!');
    console.log('======================================================');
  } finally {
    if (redis) await redis.quit().catch(() => {});
    await page.close();
    await browser.close();
  }
});
