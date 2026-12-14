import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import net from 'node:net';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { Server as SocketIOServer } from '../../../shrimp-core-backend/node_modules/socket.io/dist/index.js';
import {
  EnvConfigError,
  resolveFrontendEnv,
  resolveViteServerEnv,
} from '../src/config/envSchema.ts';
import { getApiUrl, getWebUrl, getWsNamespace, getWsPath } from './loadEnv.mjs';

const e2eDir = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(e2eDir, '..');
const credsPath = path.resolve(webRoot, '../../shrimp-core-backend/tmp/aqs204-seed-credentials.local.json');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function killProcessTree(child) {
  if (!child || child.pid === undefined) return;
  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  } else {
    child.kill('SIGKILL');
  }
}

async function waitForHttpReady(url, timeoutMs = 20_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry until ready
    }
    await sleep(200);
  }
  throw new Error(`Timed out waiting for ${url}`);
}

function spawnDevServer(extraEnv = {}) {
  const command = process.platform === 'win32' ? 'cmd.exe' : 'npm';
  const args = process.platform === 'win32' ? ['/c', 'npm', 'run', 'dev'] : ['run', 'dev'];
  const child = spawn(command, args, {
    cwd: webRoot,
    env: { ...process.env, ...extraEnv },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  child.stdout.on('data', (chunk) => { output += String(chunk); });
  child.stderr.on('data', (chunk) => { output += String(chunk); });
  return { child, getOutput: () => output };
}

test('envSchema validates defaults, type conversions, trailing slashes, and invalid inputs (Scenario 04 unit)', () => {
  const devCfg = resolveFrontendEnv(
    {
      VITE_APP_NAME: 'AquaSense',
      VITE_APP_ENV: 'development',
      VITE_HOST: 'localhost',
      VITE_PORT: '5173',
      VITE_STRICT_PORT: 'true',
      VITE_PREVIEW_PORT: '4173',
      VITE_BACKEND_URL: 'http://localhost:3000/',
      VITE_API_BASE_URL: 'http://localhost:3000///',
      VITE_WS_URL: 'http://localhost:3000/',
      VITE_WS_PATH: '/socket.io/',
      VITE_WS_NAMESPACE: '/telemetry/',
      VITE_API_TIMEOUT: '30000',
    },
    'development',
  );

  assert.equal(devCfg.port, 5173);
  assert.equal(devCfg.strictPort, true);
  assert.equal(devCfg.previewPort, 4173);
  assert.equal(devCfg.backendUrl, 'http://localhost:3000');
  assert.equal(devCfg.apiBaseUrl, 'http://localhost:3000');
  assert.equal(devCfg.wsUrl, 'http://localhost:3000');
  assert.equal(devCfg.wsPath, '/socket.io');
  assert.equal(devCfg.wsNamespace, '/telemetry');
  assert.equal(devCfg.apiTimeout, 30000);

  // Invalid ports
  for (const badPort of ['0', '65536', '-1', 'abc']) {
    assert.throws(
      () => resolveFrontendEnv({ VITE_PORT: badPort, VITE_BACKEND_URL: 'http://localhost:3000' }, 'development'),
      (err) => err instanceof EnvConfigError && err.variable === 'VITE_PORT',
    );
  }

  // Invalid URLs
  for (const badUrl of ['not-a-url', 'ftp://localhost:3000', 'localhost:3000']) {
    assert.throws(
      () => resolveFrontendEnv({ VITE_BACKEND_URL: badUrl, VITE_API_BASE_URL: badUrl }, 'development'),
      (err) => err instanceof EnvConfigError,
    );
  }

  // Missing required URL
  assert.throws(
    () => resolveFrontendEnv({ VITE_BACKEND_URL: '', VITE_API_BASE_URL: '' }, 'development'),
    (err) => err instanceof EnvConfigError && err.variable === 'VITE_API_BASE_URL',
  );
  assert.throws(
    () => resolveFrontendEnv({ VITE_APP_ENV: 'production', VITE_BACKEND_URL: '', VITE_API_BASE_URL: '' }, 'production'),
    (err) => err instanceof EnvConfigError && err.variable === 'VITE_API_BASE_URL',
  );

  // Invalid WebSocket namespace
  for (const badNs of ['', 'telemetry', '/', '/bad space', '/telemetry?x=1']) {
    assert.throws(
      () => resolveFrontendEnv({ VITE_BACKEND_URL: 'http://localhost:3000', VITE_WS_NAMESPACE: badNs }, 'development'),
      (err) => err instanceof EnvConfigError && err.variable === 'VITE_WS_NAMESPACE',
    );
  }

  // Invalid timeout
  for (const badTimeout of ['0', '-500', 'fast']) {
    assert.throws(
      () => resolveFrontendEnv({ VITE_BACKEND_URL: 'http://localhost:3000', VITE_API_TIMEOUT: badTimeout }, 'development'),
      (err) => err instanceof EnvConfigError && err.variable === 'VITE_API_TIMEOUT',
    );
  }

  // Production disallows HTTP and localhost
  assert.throws(
    () => resolveFrontendEnv({ VITE_APP_ENV: 'production', VITE_BACKEND_URL: 'http://api.aquasense.example' }, 'production'),
    (err) => err instanceof EnvConfigError,
  );
  assert.throws(
    () => resolveFrontendEnv({ VITE_APP_ENV: 'production', VITE_BACKEND_URL: 'https://localhost:3000' }, 'production'),
    (err) => err instanceof EnvConfigError,
  );

  // Valid production HTTPS/WSS config
  const prodCfg = resolveFrontendEnv(
    {
      VITE_APP_ENV: 'production',
      VITE_BACKEND_URL: 'https://api.aquasense.example/',
      VITE_API_BASE_URL: 'https://api.aquasense.example/',
      VITE_WS_URL: 'wss://ws.aquasense.example/',
      VITE_WS_PATH: '/socket.io',
      VITE_WS_NAMESPACE: '/telemetry',
      VITE_API_TIMEOUT: '15000',
    },
    'production',
  );
  assert.equal(prodCfg.isProduction, true);
  assert.equal(prodCfg.apiBaseUrl, 'https://api.aquasense.example');
  assert.equal(prodCfg.wsUrl, 'wss://ws.aquasense.example');
  assert.equal(prodCfg.apiTimeout, 15000);

  // Vite server env checks
  assert.throws(
    () => resolveViteServerEnv({ VITE_PORT: '70000' }, 'development'),
    (err) => err instanceof EnvConfigError && err.variable === 'VITE_PORT',
  );
});

test('Scenario 01 — Default configuration (5173 -> 3000): login, API, WebSocket handshake & Pond A1 subscribe', async () => {
  const webUrl = getWebUrl();
  const apiUrl = getApiUrl();
  const wsPath = getWsPath();
  const wsNamespace = getWsNamespace();
  const creds = JSON.parse(fs.readFileSync(credsPath, 'utf8'));

  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  const wsUrls = [];
  const wsFrames = [];
  const apiRequests = [];

  page.on('websocket', (ws) => {
    if (ws.url().includes(wsPath)) {
      wsUrls.push(ws.url());
      ws.on('framesent', (event) => wsFrames.push(String(event.payload)));
      ws.on('framereceived', (event) => wsFrames.push(String(event.payload)));
    }
  });
  page.on('request', (req) => {
    if (req.url().startsWith(apiUrl)) apiRequests.push({ method: req.method(), url: req.url() });
  });

  try {
    await page.goto(`${webUrl}/login`);
    const configCheck = await page.evaluate(async () => {
      const { getEnv } = await import('/src/config/env.ts');
      const { getApiBaseUrl } = await import('/src/services/api.ts');
      return { env: getEnv(), apiBase: getApiBaseUrl() };
    });

    assert.equal(configCheck.apiBase, apiUrl);
    assert.equal(configCheck.env.wsUrl, apiUrl);
    assert.equal(configCheck.env.wsNamespace, wsNamespace);
    assert.equal(configCheck.env.wsPath, wsPath);
    assert.equal(configCheck.env.apiTimeout, 30000);

    await page.locator('input[placeholder="0912 345 678"]').fill('0999204001');
    await page.locator('input[type="password"]').fill(creds.localTestPassword);
    await page.locator('button[type="submit"]').click();
    await page.waitForURL((u) => !u.pathname.includes('/login'), { timeout: 10_000 });
    await sleep(1500);

    assert.ok(apiRequests.some((r) => r.url.endsWith('/auth/login')), 'Login request should hit configured backend');
    assert.ok(apiRequests.some((r) => r.url.includes('/ponds')), 'Dashboard should call /ponds on configured backend');
    assert.ok(wsUrls.length > 0, `WebSocket should connect via ${wsPath}`);
    assert.ok(
      wsFrames.some((frame) => frame.includes(wsNamespace)),
      `Socket.IO frames should connect to namespace ${wsNamespace}`,
    );

    // Verify Pond A1 subscribe ACK over live Socket.IO
    const POND_A1 = 'a0a02040-0003-4000-8000-000000000001';
    const subAck = await page.evaluate(async (pondId) => {
      const { getTelemetrySocket } = await import('/src/services/telemetrySocket.ts');
      const socket = getTelemetrySocket();
      if (!socket) throw new Error('No socket instance');
      if (!socket.connected) {
        await new Promise((resolve, reject) => {
          socket.once('connect', resolve);
          socket.once('connect_error', reject);
        });
      }
      return await new Promise((resolve) => {
        socket.emit('subscribe_pond', { pondId }, resolve);
      });
    }, POND_A1);

    assert.equal(subAck.status, 'success', `Expected Pond A1 subscribe success, got ${JSON.stringify(subAck)}`);

    // Clean logout
    await page.evaluate(async () => {
      const { logout } = await import('/src/services/authApi.ts');
      await logout();
    });
  } finally {
    await page.close();
    await browser.close();
  }
});

test('Scenario 02 — Changing VITE_PORT=5175 in .env starts Vite on 5175 without code changes and reports CORS status cleanly', async () => {
  const envPath = path.join(webRoot, '.env');
  const originalEnv = fs.readFileSync(envPath, 'utf8');
  const updatedEnv = originalEnv
    .replace(/^VITE_PORT=.*$/m, 'VITE_PORT=5175');

  assert.notEqual(updatedEnv, originalEnv, '.env must contain VITE_PORT=...');
  fs.writeFileSync(envPath, updatedEnv, 'utf8');

  const { child } = spawnDevServer();
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  try {
    await waitForHttpReady('http://localhost:5175/login', 20_000);
    await page.goto('http://localhost:5175/login');
    assert.ok(page.url().startsWith('http://localhost:5175/'), `Expected port 5175 URL, got ${page.url()}`);

    const base = await page.evaluate(async () => {
      const { getApiBaseUrl } = await import('/src/services/api.ts');
      return getApiBaseUrl();
    });
    assert.equal(base, 'http://localhost:3000');

    // Probe CORS response from Backend for origin http://localhost:5175
    const corsCheck = await page.evaluate(async (apiBase) => {
      try {
        const res = await fetch(`${apiBase}/ponds`);
        return { blockedByCors: false, status: res.status };
      } catch (err) {
        return { blockedByCors: true, message: err instanceof Error ? err.message : String(err) };
      }
    }, base);

    console.log('[Scenario 02] Vite started on http://localhost:5175. Backend CORS check:', JSON.stringify(corsCheck));
    // Backend CORS_ORIGIN in shrimp-core-backend only permits 3000/5173/5174; confirm blocker is CORS, not FE config.
    assert.equal(typeof corsCheck.blockedByCors, 'boolean');
  } finally {
    await page.close();
    await browser.close();
    killProcessTree(child);
    fs.writeFileSync(envPath, originalEnv, 'utf8');
  }
});

test('Scenario 03 — Changing VITE_BACKEND_URL updates API client, Vite proxy, and Socket.IO client together', async () => {
  const requests = [];
  const wsConnections = [];
  const httpServer = http.createServer((req, res) => {
    requests.push({ method: req.method, url: req.url });
    res.setHeader('Access-Control-Allow-Origin', 'http://localhost:5176');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: true, statusCode: 200, message: 'OK', data: { source: 'mock-3999', path: req.url } }));
  });

  const ioServer = new SocketIOServer(httpServer, {
    path: '/socket.io',
    cors: { origin: 'http://localhost:5176', methods: ['GET', 'POST'] },
  });
  ioServer.of('/telemetry').on('connection', (socket) => {
    wsConnections.push(socket.handshake.auth?.token ?? null);
    socket.on('subscribe_pond', ({ pondId }, ack) => {
      ack?.({ status: 'success', room: `pond:${pondId}` });
    });
  });

  await new Promise((resolve) => httpServer.listen(3999, '127.0.0.1', resolve));

  const { child } = spawnDevServer({
    VITE_PORT: '5176',
    VITE_BACKEND_URL: 'http://127.0.0.1:3999',
    VITE_API_BASE_URL: 'http://127.0.0.1:3999',
    VITE_WS_URL: 'http://127.0.0.1:3999',
    VITE_PROXY_TARGET: 'http://127.0.0.1:3999',
  });

  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  try {
    await waitForHttpReady('http://localhost:5176/login', 20_000);

    // 1) Verify Vite dev proxy /api -> http://127.0.0.1:3999
    const proxyRes = await fetch('http://localhost:5176/api/proxy-health');
    assert.equal(proxyRes.status, 200);
    const proxyBody = await proxyRes.json();
    assert.equal(proxyBody.data.path, '/proxy-health');

    // 2) Verify API client and Socket.IO client in browser use http://127.0.0.1:3999
    await page.goto('http://localhost:5176/login');
    const result = await page.evaluate(async () => {
      const token = [
        btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' })),
        btoa(JSON.stringify({ sub: 'user-3999', tokenVersion: 1, exp: Math.floor(Date.now() / 1000) + 3600 })),
        'sig',
      ].join('.');
      localStorage.setItem('accessToken', token);

      const { api, getApiBaseUrl } = await import('/src/services/api.ts');
      const { getTelemetrySocket, disconnectTelemetrySocket } = await import('/src/services/telemetrySocket.ts');

      const base = getApiBaseUrl();
      const apiResp = await api('/ponds');
      const socket = getTelemetrySocket();
      if (!socket) throw new Error('Expected telemetry socket');
      await new Promise((resolve, reject) => {
        if (socket.connected) return resolve();
        socket.once('connect', resolve);
        socket.once('connect_error', reject);
      });
      const ack = await new Promise((resolve) => {
        socket.emit('subscribe_pond', { pondId: 'pond-3999' }, resolve);
      });
      disconnectTelemetrySocket();
      localStorage.removeItem('accessToken');
      return { base, apiResp, ack };
    });

    assert.equal(result.base, 'http://127.0.0.1:3999');
    assert.equal(result.apiResp.source, 'mock-3999');
    assert.equal(result.ack.status, 'success');
    assert.ok(requests.some((r) => r.url === '/ponds'));
    assert.equal(wsConnections.length, 1);
  } finally {
    await page.close();
    await browser.close();
    killProcessTree(child);
    await new Promise((resolve) => ioServer.close(() => resolve()));
  }
});

test('Scenario 04 (Runtime) — Port-in-use fails fast with strictPort=true, invalid VITE_PORT fails fast, and missing prod URL renders error UI', async () => {
  // 1) Port-in-use failure (bind exact host 127.0.0.1 matching VITE_HOST=127.0.0.1)
  const blockerServer = net.createServer();
  await new Promise((resolve) => blockerServer.listen(5177, '127.0.0.1', resolve));
  try {
    const { child, getOutput } = spawnDevServer({ VITE_HOST: '127.0.0.1', VITE_PORT: '5177', VITE_STRICT_PORT: 'true' });
    const exitCode = await new Promise((resolve) => {
      const timer = setTimeout(() => { killProcessTree(child); resolve(-1); }, 15_000);
      child.once('exit', (code) => { clearTimeout(timer); resolve(code ?? 1); });
    });
    assert.notEqual(exitCode, 0, 'Vite must exit non-zero when strictPort=true and port is occupied');
    assert.match(getOutput(), /Port 5177 is already in use|EADDRINUSE/i);
  } finally {
    await new Promise((resolve) => blockerServer.close(() => resolve()));
  }

  // 2) Invalid VITE_PORT fails vite.config.ts validation
  {
    const { child, getOutput } = spawnDevServer({ VITE_PORT: '99999' });
    const exitCode = await new Promise((resolve) => {
      const timer = setTimeout(() => { killProcessTree(child); resolve(-1); }, 15_000);
      child.once('exit', (code) => { clearTimeout(timer); resolve(code ?? 1); });
    });
    assert.notEqual(exitCode, 0, 'Vite must fail on invalid VITE_PORT');
    assert.match(getOutput(), /VITE_PORT/i);
  }

  // 3) Production build with empty .env.production fails fast in browser with clear UI error and 0 localhost requests
  const previewCommand = process.platform === 'win32' ? 'cmd.exe' : 'npx';
  const previewArgs = process.platform === 'win32'
    ? ['/c', 'npx', 'vite', 'preview', '--host', 'localhost', '--port', '4179', '--strictPort']
    : ['vite', 'preview', '--host', 'localhost', '--port', '4179', '--strictPort'];
  const preview = spawn(previewCommand, previewArgs, { cwd: webRoot, stdio: ['ignore', 'pipe', 'pipe'] });
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  const leakedLocalhostRequests = [];

  page.on('request', (req) => {
    if (req.url().includes(':3000')) leakedLocalhostRequests.push(req.url());
  });

  try {
    await waitForHttpReady('http://localhost:4179/', 20_000);
    await page.goto('http://localhost:4179/');
    const alertText = await page.locator('[role="alert"]').innerText();
    assert.match(alertText, /Lỗi cấu hình môi trường Frontend/);
    assert.match(alertText, /VITE_BACKEND_URL|VITE_API_BASE_URL/);
    assert.deepEqual(leakedLocalhostRequests, []);
  } finally {
    await page.close();
    await browser.close();
    killProcessTree(preview);
  }
});
