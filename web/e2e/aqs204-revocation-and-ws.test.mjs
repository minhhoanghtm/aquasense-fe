import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { getApiUrl, getWebUrl } from './loadEnv.mjs';

const FRONTEND = getWebUrl();
const BACKEND = getApiUrl();

const POND_A1 = 'a0a02040-0003-4000-8000-000000000001';
const POND_A2 = 'a0a02040-0003-4000-8000-000000000002';
const POND_A3 = 'a0a02040-0003-4000-8000-000000000003';
const DEV_A1 = 'a0a02040-0004-4000-8000-000000000001';
const DEV_A2 = 'a0a02040-0004-4000-8000-000000000002';
const DEV_A3 = 'a0a02040-0004-4000-8000-000000000003';

function makeJwt(payload) {
  const b64 = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');
  return `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64(payload)}.sig`;
}

const FARMER_USER = {
  id: 'a0a02040-0001-4000-8000-000000000007',
  userId: 'a0a02040-0001-4000-8000-000000000007',
  fullName: 'Vũ Nông Dân Test D',
  phoneNumber: '0999204007',
  role: 'FARMER',
  isActive: true,
  tokenVersion: 1,
};

const FARMER_TOKEN = makeJwt({ sub: FARMER_USER.userId, role: 'FARMER', tokenVersion: 1, exp: 2000000000 });
const FARMER_ROTATED_TOKEN = makeJwt({ sub: FARMER_USER.userId, role: 'FARMER', tokenVersion: 2, exp: 2000000000 });
const MANAGER_TOKEN = makeJwt({ sub: 'a0a02040-0001-4000-8000-000000000002', role: 'MANAGER', tokenVersion: 1, exp: 2000000000 });

const browser = await chromium.launch({ headless: true });
test.after(async () => { await browser.close(); });

function okEnvelope(data) {
  return JSON.stringify({ success: true, statusCode: 200, message: 'OK', data });
}

function errEnvelope(statusCode, message, errorCode = 'FORBIDDEN') {
  return JSON.stringify({
    success: false,
    statusCode,
    message,
    errorCode,
    timestamp: new Date().toISOString(),
    path: '/mock',
  });
}

function pondPayload(pondId, pondName) {
  return { pondId, pondName, farmId: 'farm-a', areaM2: 1200, depthM: 1.5, shrimpDensity: 80, status: 'ACTIVE' };
}

function devicePayload(deviceId, pondId, name) {
  return { deviceId, pondId, deviceName: name, macAddress: `AA:BB:${deviceId.slice(-2)}:00:00:01`, status: 'ONLINE' };
}

function telemetryPayload(pondId, deviceId, dissolvedOxygen) {
  return [{
    id: '90001',
    deviceId,
    pondId,
    recordedAt: new Date(Date.now() - 60_000).toISOString(),
    temperature: 28.5,
    ph: 7.9,
    dissolvedOxygen,
    salinity: 16.0,
    turbidity: 22.0,
    waterLevel: 1.25,
  }];
}

function thresholdsPayload(pondId) {
  return [
    { configId: `thr-${pondId}-do`, pondId, metricName: 'dissolvedOxygen', minValue: 4.5, maxValue: 8.0, isActive: true },
    { configId: `thr-${pondId}-temp`, pondId, metricName: 'temperature', minValue: 26, maxValue: 33, isActive: true },
  ];
}

function alertsPayload(pondId, message) {
  return [{
    alertId: `alert-${pondId}`,
    pondId,
    metricName: 'dissolvedOxygen',
    triggeredValue: 2.5,
    alertLevel: 'CRITICAL',
    status: 'ACTIVE',
    message,
    createdAt: new Date(Date.now() - 120_000).toISOString(),
  }];
}

async function seedSession(page, selectedPondId) {
  await page.addInitScript(({ user, token, pondId }) => {
    localStorage.setItem('accessToken', token);
    localStorage.setItem('refreshToken', 'mock-refresh');
    localStorage.setItem('aquasense_user', JSON.stringify(user));
    if (pondId) localStorage.setItem('dashboard:selectedPondId', pondId);
  }, { user: FARMER_USER, token: FARMER_TOKEN, pondId: selectedPondId });
}

test('API error classifier distinguishes pond revocation 403 from action 403, 401, 404, 500, and network errors', async () => {
  const page = await browser.newPage();
  try {
    await page.goto(`${FRONTEND}/login`);
    const results = await page.evaluate(async () => {
      const { classifyApiError, isPondResourceRevocationError } = await import('/src/services/pondAccessControl.ts');
      const { ApiError } = await import('/src/services/api.ts');
      return {
        revokedFarmer: classifyApiError(new ApiError('Bạn không được phân công cho ao nuôi này!', 403)),
        revokedManager: classifyApiError(new ApiError('Bạn không có quyền truy cập ao nuôi này!', 403)),
        revokedDevice: classifyApiError(new ApiError('Bạn không có quyền truy cập thiết bị này!', 403)),
        actionThreshold: classifyApiError(new ApiError('FARMER không có quyền chỉnh sửa cấu hình ngưỡng!', 403)),
        actionResolveAlert: classifyApiError(new ApiError('Bạn không có quyền xử lý cảnh báo này!', 403)),
        auth401: classifyApiError(new ApiError('Unauthorized', 401)),
        notFound404: classifyApiError(new ApiError('Not Found', 404)),
        server500: classifyApiError(new ApiError('Server Error', 500)),
        network: classifyApiError(new TypeError('Failed to fetch')),
        wsRevoke: isPondResourceRevocationError({ message: 'Bạn không được phân công cho ao nuôi này!' }, 'ws-subscribe'),
        wsMissingParam: isPondResourceRevocationError({ message: 'Truyền thiếu pondId' }, 'ws-subscribe'),
      };
    });
    assert.deepEqual(results, {
      revokedFarmer: 'RESOURCE_REVOKED_403',
      revokedManager: 'RESOURCE_REVOKED_403',
      revokedDevice: 'RESOURCE_REVOKED_403',
      actionThreshold: 'ACTION_FORBIDDEN_403',
      actionResolveAlert: 'ACTION_FORBIDDEN_403',
      auth401: 'AUTH_401',
      notFound404: 'NOT_FOUND_404',
      server500: 'SERVER_5XX',
      network: 'NETWORK',
      wsRevoke: true,
      wsMissingParam: false,
    });
  } finally {
    await page.close();
  }
});

test('single-pond revocation clears WaterQualityChart, stats, alerts, selectedPondId, unsubscribes WS, and shows AssignmentEmptyState without reload', async () => {
  const page = await browser.newPage();
  let isRevoked = false;
  let telemetryFetchesAfterRevoke = 0;
  const wsActions = [];

  await page.routeWebSocket('**/socket.io/*', (ws) => {
    ws.onMessage((msg) => {
      const text = String(msg);
      if (text === '40/telemetry,') {
        ws.send('40/telemetry,{"sid":"mock-sid-1"}');
      } else if (text.startsWith('40/telemetry,')) {
        ws.send('40/telemetry,{"sid":"mock-sid-1"}');
      } else if (text.startsWith('42/telemetry,')) {
        if (text.includes('"unsubscribe_pond"')) {
          wsActions.push({ type: 'unsubscribe_pond', payload: text });
        } else if (text.includes('"subscribe_pond"')) {
          wsActions.push({ type: 'subscribe_pond', payload: text });
          const ackId = text.match(/^42\/telemetry,(\d+)/)?.[1] ?? '';
          if (isRevoked) {
            ws.send(`43/telemetry,${ackId}[${JSON.stringify({ status: 'error', message: 'Bạn không được phân công cho ao nuôi này!' })}]`);
          } else {
            ws.send(`43/telemetry,${ackId}[${JSON.stringify({ status: 'success', room: `pond:${POND_A3}` })}]`);
          }
        }
      }
    });
    ws.send('0{"sid":"mock-engine-1","upgrades":[],"pingInterval":25000,"pingTimeout":20000}');
  });

  await page.route(`${BACKEND}/**`, async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    if (path === '/ponds') {
      const data = isRevoked ? [] : [pondPayload(POND_A3, 'Pond A3 Demo')];
      return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope({ data, total: data.length, page: 1, limit: 100, totalPages: data.length ? 1 : 0 }) });
    }
    if (path === `/ponds/${POND_A3}`) {
      if (isRevoked) return route.fulfill({ status: 403, contentType: 'application/json', body: errEnvelope(403, 'Bạn không được phân công cho ao nuôi này!') });
      return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope(pondPayload(POND_A3, 'Pond A3 Demo')) });
    }
    if (path === '/devices') {
      const data = isRevoked ? [] : [devicePayload(DEV_A3, POND_A3, 'Device A3')];
      return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope({ data, total: data.length, page: 1, limit: 100, totalPages: 1 }) });
    }
    if (path === `/telemetry/device/${DEV_A3}/history`) {
      if (isRevoked) {
        telemetryFetchesAfterRevoke += 1;
        return route.fulfill({ status: 403, contentType: 'application/json', body: errEnvelope(403, 'Bạn không được phân công cho ao nuôi này!') });
      }
      return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope({ data: telemetryPayload(POND_A3, DEV_A3, 6.42) }) });
    }
    if (path === `/ponds/${POND_A3}/thresholds`) {
      if (isRevoked) return route.fulfill({ status: 403, contentType: 'application/json', body: errEnvelope(403, 'Bạn không được phân công cho ao nuôi này!') });
      return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope(thresholdsPayload(POND_A3)) });
    }
    if (path === '/alerts') {
      const data = isRevoked ? [] : alertsPayload(POND_A3, 'Cảnh báo cũ Pond A3');
      return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope({ data, total: data.length }) });
    }
    if (path === `/predictions/pond/${POND_A3}/latest`) {
      if (isRevoked) return route.fulfill({ status: 403, contentType: 'application/json', body: errEnvelope(403, 'Bạn không được phân công cho ao nuôi này!') });
      return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope({ predictionId: 'pred-a3', pondId: POND_A3, predictedTime: new Date().toISOString(), predictedDO: 6.5, predictedPH: 7.9, riskScore: 0.1, riskLevel: 'LOW', isFallback: true, predictionSource: 'HEURISTIC_RULE' }) });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope([]) });
  });

  try {
    await seedSession(page, POND_A3);
    await page.goto(`${FRONTEND}/dashboard`, { waitUntil: 'networkidle' });
    await page.waitForSelector('text=Pond A3 Demo', { timeout: 10000 });
    await page.waitForSelector('text=Cảnh báo cũ Pond A3', { timeout: 10000 });
    await page.waitForSelector('text=6.42', { timeout: 10000 });

    // Revoke Pond A3 and simulate natural visibility recheck without F5
    isRevoked = true;
    await page.evaluate(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    await page.waitForSelector('text=Bạn chưa được phân công ao nuôi', { timeout: 10000 });
    await page.waitForTimeout(300);

    const postRevoke = await page.evaluate(() => ({
      selectedPondId: localStorage.getItem('dashboard:selectedPondId'),
      bodyText: document.body.innerText,
    }));

    assert.equal(postRevoke.selectedPondId, null);
    assert.ok(!postRevoke.bodyText.includes('Pond A3 Demo'), 'Stale pond name must be gone');
    assert.ok(!postRevoke.bodyText.includes('Cảnh báo cũ Pond A3'), 'Stale pond alert must be gone');
    assert.ok(!postRevoke.bodyText.includes('Xu hướng chất lượng nước'), 'Dashboard chart must not stay mounted');
    assert.ok(wsActions.some((a) => a.type === 'unsubscribe_pond' && a.payload.includes(POND_A3)), `Must emit unsubscribe_pond for Pond A3, saw: ${JSON.stringify(wsActions)}`);
    assert.equal(telemetryFetchesAfterRevoke, 0, 'Must not continue fetching telemetry for revoked Pond A3');
  } finally {
    await page.close();
  }
});

test('multi-pond revocation keeps remaining valid pond data and switches selection without AssignmentEmptyState', async () => {
  const page = await browser.newPage();
  let pondA1Revoked = false;

  await page.route(`${BACKEND}/**`, async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    if (path === '/ponds') {
      const data = pondA1Revoked
        ? [pondPayload(POND_A2, 'Pond A2 Valid')]
        : [pondPayload(POND_A1, 'Pond A1 ToRevoke'), pondPayload(POND_A2, 'Pond A2 Valid')];
      return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope({ data, total: data.length, page: 1, limit: 100, totalPages: 1 }) });
    }
    if (path === `/ponds/${POND_A1}`) {
      if (pondA1Revoked) return route.fulfill({ status: 403, contentType: 'application/json', body: errEnvelope(403, 'Bạn không được phân công cho ao nuôi này!') });
      return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope(pondPayload(POND_A1, 'Pond A1 ToRevoke')) });
    }
    if (path === `/ponds/${POND_A2}`) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope(pondPayload(POND_A2, 'Pond A2 Valid')) });
    }
    if (path === '/devices') {
      const pid = url.searchParams.get('pondId');
      const data = pid === POND_A1
        ? (pondA1Revoked ? [] : [devicePayload(DEV_A1, POND_A1, 'Dev A1')])
        : pid === POND_A2
          ? [devicePayload(DEV_A2, POND_A2, 'Dev A2')]
          : [devicePayload(DEV_A1, POND_A1, 'Dev A1'), devicePayload(DEV_A2, POND_A2, 'Dev A2')];
      return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope({ data, total: data.length, page: 1, limit: 100, totalPages: 1 }) });
    }
    if (path === `/telemetry/device/${DEV_A1}/history`) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope({ data: telemetryPayload(POND_A1, DEV_A1, 5.11) }) });
    }
    if (path === `/telemetry/device/${DEV_A2}/history`) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope({ data: telemetryPayload(POND_A2, DEV_A2, 7.25) }) });
    }
    if (path === `/ponds/${POND_A1}/thresholds`) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope(thresholdsPayload(POND_A1)) });
    }
    if (path === `/ponds/${POND_A2}/thresholds`) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope(thresholdsPayload(POND_A2)) });
    }
    if (path === '/alerts') {
      const pid = url.searchParams.get('pondId');
      const all = pondA1Revoked
        ? alertsPayload(POND_A2, 'Cảnh báo hợp lệ Pond A2')
        : [...alertsPayload(POND_A1, 'Cảnh báo cũ Pond A1'), ...alertsPayload(POND_A2, 'Cảnh báo hợp lệ Pond A2')];
      const filtered = pid ? all.filter((a) => a.pondId === pid) : all;
      return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope({ data: filtered, total: filtered.length }) });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope([]) });
  });

  try {
    await seedSession(page, POND_A1);
    await page.goto(`${FRONTEND}/dashboard`, { waitUntil: 'networkidle' });
    await page.waitForSelector('text=Pond A1 ToRevoke', { timeout: 10000 });
    await page.waitForSelector('text=5.11', { timeout: 10000 });

    // Revoke ONLY Pond A1; Pond A2 stays assigned
    pondA1Revoked = true;
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));

    await page.waitForSelector('text=7.25', { timeout: 10000 });
    await page.waitForSelector('text=Cảnh báo hợp lệ Pond A2', { timeout: 10000 });

    const state = await page.evaluate(() => ({
      selectedPondId: localStorage.getItem('dashboard:selectedPondId'),
      bodyText: document.body.innerText,
    }));
    assert.equal(state.selectedPondId, POND_A2);
    assert.ok(!state.bodyText.includes('Bạn chưa được phân công ao nuôi'), 'Must NOT show AssignmentEmptyState when Pond A2 remains');
    assert.ok(!state.bodyText.includes('Cảnh báo cũ Pond A1'), 'Revoked Pond A1 alerts must be purged');
    assert.ok(state.bodyText.includes('Pond A2 Valid'));
  } finally {
    await page.close();
  }
});

test('late response race condition cannot overwrite cleared state after revocation AND WaterQualityChart shows error state on 500', async () => {
  const page = await browser.newPage();
  let holdSlowTelemetry = true;
  let releaseSlowTelemetry;
  const slowGate = new Promise((res) => { releaseSlowTelemetry = res; });
  let pondErrorMode = 'none'; // 'none' | 'server500' | 'revoked'

  await page.route(`${BACKEND}/**`, async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/ponds') {
      const data = pondErrorMode === 'revoked' ? [] : [pondPayload(POND_A3, 'Pond A3 Race')];
      return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope({ data, total: data.length, page: 1, limit: 100, totalPages: 1 }) });
    }
    if (path === `/ponds/${POND_A3}`) {
      if (pondErrorMode === 'revoked') return route.fulfill({ status: 403, contentType: 'application/json', body: errEnvelope(403, 'Bạn không được phân công cho ao nuôi này!') });
      if (pondErrorMode === 'server500') return route.fulfill({ status: 500, contentType: 'application/json', body: errEnvelope(500, 'Máy chủ tạm thời gián đoạn', 'INTERNAL_ERROR') });
      return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope(pondPayload(POND_A3, 'Pond A3 Race')) });
    }
    if (path === '/devices') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope({ data: [devicePayload(DEV_A3, POND_A3, 'Dev A3')], total: 1 }) });
    }
    if (path === `/telemetry/device/${DEV_A3}/history`) {
      if (holdSlowTelemetry) await slowGate;
      return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope({ data: telemetryPayload(POND_A3, DEV_A3, 6.88) }) });
    }
    if (path === `/ponds/${POND_A3}/thresholds`) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope(thresholdsPayload(POND_A3)) });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope([]) });
  });

  try {
    await seedSession(page, POND_A3);
    await page.goto(`${FRONTEND}/dashboard`);
    await page.waitForSelector('text=Pond A3 Race', { timeout: 10000 });

    // Trigger 500 error on pond dashboard while telemetry is still in-flight -> WaterQualityChart must show error state, never stale/late 6.88
    pondErrorMode = 'server500';
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await page.waitForSelector('text=Không thể tải dữ liệu biểu đồ:', { timeout: 10000 });

    // Now release delayed pre-error telemetry response -> must NOT overwrite chart error or render 6.88
    holdSlowTelemetry = false;
    releaseSlowTelemetry();
    await page.waitForTimeout(300);

    const chartAlerts = await page.locator('[role="alert"]').allInnerTexts();
    assert.ok(chartAlerts.some((t) => t.includes('Không thể tải dữ liệu biểu đồ:')), 'WaterQualityChart must show error state');
    const bodyText = await page.evaluate(() => document.body.innerText);
    assert.ok(!bodyText.includes('6.88'), 'Late telemetry response must not overwrite error state');
  } finally {
    await page.close();
  }
});

test('telemetrySocket cleans listeners on auth-cleared, rotates identity on storage change, and prevents duplicate listeners', async () => {
  const page = await browser.newPage();
  const wsConnections = [];

  await page.routeWebSocket('**/socket.io/*', (ws) => {
    const conn = { authPayloads: [], subscribes: 0, closed: false };
    wsConnections.push(conn);
    ws.onClose(() => { conn.closed = true; });
    ws.onMessage((msg) => {
      const t = String(msg);
      if (t.startsWith('40/telemetry,')) {
        conn.authPayloads.push(t);
        ws.send('40/telemetry,{"sid":"sid-test"}');
      } else if (t.includes('subscribe_pond')) {
        conn.subscribes += 1;
        const ackId = t.match(/^42\/telemetry,(\d+)/)?.[1] ?? '';
        ws.send(`43/telemetry,${ackId}[${JSON.stringify({ status: 'success', room: `pond:${POND_A1}` })}]`);
      }
    });
    ws.send('0{"sid":"eng-test","upgrades":[],"pingInterval":25000,"pingTimeout":20000}');
  });

  try {
    await page.goto(`${FRONTEND}/login`);
    const result = await page.evaluate(async ({ farmerToken, rotatedToken, managerToken, pondA1 }) => {
      const { getTelemetrySocket, subscribeToPond, disconnectTelemetrySocket } = await import('/src/services/telemetrySocket.ts');
      const { clearAuthStorage } = await import('/src/services/api.ts');

      localStorage.setItem('accessToken', farmerToken);
      const s1 = getTelemetrySocket();
      const unsub1 = subscribeToPond(pondA1);
      await new Promise((r) => setTimeout(r, 150));

      // Clear auth -> socket must disconnect cleanly
      clearAuthStorage();
      await new Promise((r) => setTimeout(r, 100));
      const afterClearSocket = getTelemetrySocket();

      // New login session with rotated tokenVersion
      localStorage.setItem('accessToken', rotatedToken);
      const s2 = getTelemetrySocket();
      await new Promise((r) => setTimeout(r, 150));

      // Cross-tab account switch via storage event to MANAGER -> triggers reset and drops FARMER socket
      localStorage.setItem('accessToken', managerToken);
      window.dispatchEvent(new Event('storage'));
      await new Promise((r) => setTimeout(r, 100));

      const s3 = getTelemetrySocket();
      await new Promise((r) => setTimeout(r, 150));
      unsub1();
      disconnectTelemetrySocket();

      return {
        hadS1: Boolean(s1),
        afterClearIsNull: afterClearSocket === null,
        distinctInstances: s1 !== s2 && s2 !== s3,
      };
    }, { farmerToken: FARMER_TOKEN, rotatedToken: FARMER_ROTATED_TOKEN, managerToken: MANAGER_TOKEN, pondA1: POND_A1 });

    assert.deepEqual(result, { hadS1: true, afterClearIsNull: true, distinctInstances: true });
    assert.ok(wsConnections.length >= 3, 'Must create distinct WebSocket sessions across logout and identity switch');
    assert.ok(wsConnections.every((c) => c.closed), 'All sockets must be closed after disconnect');
  } finally {
    await page.close();
  }
});

test('reconnect after offline revocation receives subscribe_pond error and transitions to AssignmentEmptyState without reload', async () => {
  const page = await browser.newPage();
  let revokedWhileOffline = false;
  let activeWs = null;
  let subscribeAttempts = 0;

  await page.routeWebSocket('**/socket.io/*', (ws) => {
    activeWs = ws;
    ws.onMessage((msg) => {
      const t = String(msg);
      if (t.startsWith('40/telemetry,')) {
        ws.send('40/telemetry,{"sid":"sid-off"}');
      } else if (t.includes('subscribe_pond')) {
        subscribeAttempts += 1;
        const ackId = t.match(/^42\/telemetry,(\d+)/)?.[1] ?? '';
        if (revokedWhileOffline) {
          ws.send(`43/telemetry,${ackId}[${JSON.stringify({ status: 'error', message: 'Bạn không được phân công cho ao nuôi này!' })}]`);
        } else {
          ws.send(`43/telemetry,${ackId}[${JSON.stringify({ status: 'success', room: `pond:${POND_A3}` })}]`);
        }
      }
    });
    ws.send('0{"sid":"eng-off","upgrades":[],"pingInterval":25000,"pingTimeout":20000}');
  });

  await page.route(`${BACKEND}/**`, async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/ponds') {
      const data = revokedWhileOffline ? [] : [pondPayload(POND_A3, 'Pond A3 Offline')];
      return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope({ data, total: data.length, page: 1, limit: 100, totalPages: 1 }) });
    }
    if (path === `/ponds/${POND_A3}`) {
      if (revokedWhileOffline) return route.fulfill({ status: 403, contentType: 'application/json', body: errEnvelope(403, 'Bạn không được phân công cho ao nuôi này!') });
      return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope(pondPayload(POND_A3, 'Pond A3 Offline')) });
    }
    if (path === '/devices') {
      const data = revokedWhileOffline ? [] : [devicePayload(DEV_A3, POND_A3, 'Dev A3')];
      return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope({ data, total: data.length }) });
    }
    if (path === `/telemetry/device/${DEV_A3}/history`) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope({ data: telemetryPayload(POND_A3, DEV_A3, 6.2) }) });
    }
    if (path === `/ponds/${POND_A3}/thresholds`) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope(thresholdsPayload(POND_A3)) });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope([]) });
  });

  try {
    await seedSession(page, POND_A3);
    await page.goto(`${FRONTEND}/dashboard`, { waitUntil: 'networkidle' });
    await page.waitForSelector('text=Pond A3 Offline', { timeout: 10000 });
    await page.waitForTimeout(200);
    assert.ok(subscribeAttempts >= 1);

    // Revoke while offline and drop/restore socket
    revokedWhileOffline = true;
    activeWs?.close();
    await page.evaluate(() => window.dispatchEvent(new Event('online')));

    await page.waitForSelector('text=Bạn chưa được phân công ao nuôi', { timeout: 10000 });
    const countAtStop = subscribeAttempts;
    await page.waitForTimeout(500);
    assert.equal(subscribeAttempts, countAtStop, 'Must not continue re-subscribing to revoked pond after rejection');
    assert.equal(await page.evaluate(() => localStorage.getItem('dashboard:selectedPondId')), null);
  } finally {
    await page.close();
  }
});

test('same-identity token refresh replaces telemetry socket, auto re-subscribes without reload, and emits 0 duplicate events', async () => {
  const page = await browser.newPage();
  const token1 = makeJwt({ sub: FARMER_USER.userId, role: 'FARMER', tokenVersion: 1, jti: 'jti-1', exp: 2000000000 });
  const token2 = makeJwt({ sub: FARMER_USER.userId, role: 'FARMER', tokenVersion: 1, jti: 'jti-2', exp: 2000000100 });
  let activeToken = token1;
  let refreshCalls = 0;
  const wsSessions = [];

  await page.routeWebSocket('**/socket.io/*', (ws) => {
    const session = { authTokens: [], subscribes: [], unsubscribes: [], closed: false, ws };
    wsSessions.push(session);
    ws.onClose(() => { session.closed = true; });
    ws.onMessage((msg) => {
      const t = String(msg);
      if (t.startsWith('40/telemetry,')) {
        const json = t.slice('40/telemetry,'.length);
        try {
          session.authTokens.push(JSON.parse(json).token);
        } catch {
          session.authTokens.push(json);
        }
        ws.send(`40/telemetry,${JSON.stringify({ sid: `sid-${wsSessions.length}` })}`);
      } else if (t.includes('"subscribe_pond"')) {
        const ackId = t.match(/^42\/telemetry,(\d+)/)?.[1] ?? '';
        const pondId = t.includes(POND_A2) ? POND_A2 : POND_A1;
        session.subscribes.push(pondId);
        ws.send(`43/telemetry,${ackId}[${JSON.stringify({ status: 'success', room: `pond:${pondId}` })}]`);
      } else if (t.includes('"unsubscribe_pond"')) {
        const pondId = t.includes(POND_A2) ? POND_A2 : POND_A1;
        session.unsubscribes.push(pondId);
      }
    });
    ws.send('0{"sid":"eng-refresh","upgrades":[],"pingInterval":25000,"pingTimeout":20000}');
  });

  await page.route(`${BACKEND}/**`, async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    const authHeader = route.request().headers()['authorization'];
    if (path === '/auth/refresh') {
      refreshCalls += 1;
      activeToken = token2;
      return route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: okEnvelope({ accessToken: token2, refreshToken: 'rotated-refresh-2' }),
      });
    }
    if (authHeader !== `Bearer ${activeToken}`) {
      return route.fulfill({ status: 401, contentType: 'application/json', body: errEnvelope(401, 'Unauthorized', 'UNAUTHORIZED') });
    }
    if (path === '/ponds') {
      const data = [pondPayload(POND_A1, 'Pond A1 Refresh'), pondPayload(POND_A2, 'Pond A2 Refresh')];
      return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope({ data, total: 2, page: 1, limit: 100, totalPages: 1 }) });
    }
    if (path === `/ponds/${POND_A1}`) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope(pondPayload(POND_A1, 'Pond A1 Refresh')) });
    }
    if (path === `/ponds/${POND_A2}`) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope(pondPayload(POND_A2, 'Pond A2 Refresh')) });
    }
    if (path === '/devices') {
      const pid = url.searchParams.get('pondId');
      const allDevices = [devicePayload(DEV_A1, POND_A1, 'Dev A1'), devicePayload(DEV_A2, POND_A2, 'Dev A2')];
      const data = pid ? allDevices.filter((d) => d.pondId === pid) : allDevices;
      return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope({ data, total: data.length }) });
    }
    if (path === `/telemetry/device/${DEV_A1}/history`) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope({ data: telemetryPayload(POND_A1, DEV_A1, 6.15) }) });
    }
    if (path === `/telemetry/device/${DEV_A2}/history`) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope({ data: telemetryPayload(POND_A2, DEV_A2, 7.05) }) });
    }
    if (path === `/ponds/${POND_A1}/thresholds` || path === `/ponds/${POND_A2}/thresholds`) {
      const pid = path.includes(POND_A2) ? POND_A2 : POND_A1;
      return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope(thresholdsPayload(pid)) });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope([]) });
  });

  try {
    await page.addInitScript(({ user, token, pondId }) => {
      localStorage.setItem('accessToken', token);
      localStorage.setItem('refreshToken', 'refresh-1');
      localStorage.setItem('aquasense_user', JSON.stringify(user));
      localStorage.setItem('dashboard:selectedPondId', pondId);
    }, { user: FARMER_USER, token: token1, pondId: POND_A1 });

    await page.goto(`${FRONTEND}/dashboard`, { waitUntil: 'networkidle' });
    await page.waitForSelector('text=Pond A1 Refresh', { timeout: 10000 });
    await page.waitForTimeout(250);
    assert.equal(wsSessions.length, 1);
    assert.deepEqual(wsSessions[0].authTokens, [token1]);
    assert.ok(wsSessions[0].subscribes.includes(POND_A1));

    // Expire server acceptance for token1 and trigger visibility recheck -> API 401 -> /auth/refresh -> token2 (same sub & tokenVersion)
    await page.evaluate(() => {
      window.__telemetryEvents = [];
      window.addEventListener('telemetry-updated', (e) => window.__telemetryEvents.push(e.detail));
    });
    activeToken = 'server-requires-refresh';
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));

    await page.waitForTimeout(600);
    assert.equal(refreshCalls, 1, 'Must refresh exactly once');
    assert.equal(wsSessions.length, 2, 'Must replace stale socket with new socket authenticated using refreshed token');
    assert.equal(wsSessions[0].closed, true, 'Old socket must be closed cleanly');
    assert.equal(wsSessions[1].closed, false, 'Refreshed socket must remain open');
    assert.deepEqual(wsSessions[1].authTokens, [token2], 'New socket must authenticate using token2');
    assert.ok(wsSessions[1].subscribes.includes(POND_A1), 'New socket must auto re-subscribe active Pond A1');

    // Emit one telemetry:new on Pond A1 -> exactly 1 DOM event (0 duplicate listeners)
    wsSessions[1].ws.send(`42/telemetry,["telemetry:new",${JSON.stringify({ id: 99001, pondId: POND_A1, dissolvedOxygen: 6.4 })}]`);
    await page.waitForTimeout(200);
    const evAfterA1 = await page.evaluate(() => window.__telemetryEvents);
    assert.equal(evAfterA1.length, 1, 'Must dispatch telemetry-updated once without duplicate listeners');

    // Switch Pond A1 -> Pond A2 without page reload on the SAME refreshed socket
    await page.locator('text=Pond A2 Refresh').first().click();
    await page.waitForSelector('text=7.05', { timeout: 10000 });
    await page.waitForTimeout(200);
    assert.equal(wsSessions.length, 2, 'Pond switch must reuse refreshed socket without spawning extra sockets');
    assert.ok(wsSessions[1].unsubscribes.includes(POND_A1));
    assert.ok(wsSessions[1].subscribes.includes(POND_A2));

    // Telemetry for old Pond A1 (with explicit pondId OR deviceId-only payload) must be ignored while Pond A2 is active
    wsSessions[1].ws.send(`42/telemetry,["telemetry:new",${JSON.stringify({ id: 99002, pondId: POND_A1, dissolvedOxygen: 5.5 })}]`);
    wsSessions[1].ws.send(`42/telemetry,["telemetry:new",${JSON.stringify({ id: 99003, deviceId: DEV_A1, dissolvedOxygen: 5.6 })}]`);
    wsSessions[1].ws.send(`42/telemetry,["telemetry:new",${JSON.stringify({ id: 99004, deviceId: DEV_A2, dissolvedOxygen: 7.2 })}]`);
    await page.waitForTimeout(200);
    const evAfterSwitch = await page.evaluate(() => window.__telemetryEvents);
    assert.equal(evAfterSwitch.length, 2);
    assert.equal(evAfterSwitch[1].pondId, POND_A2);
  } finally {
    await page.close();
  }
});

test('WS coordinates concurrent expiry recovery via single refresh, recovers from offline token invalidation, and clears session on 401 refresh failure', async () => {
  const page = await browser.newPage();
  const expiredToken = makeJwt({ sub: FARMER_USER.userId, role: 'FARMER', tokenVersion: 1, jti: 'jti-exp', exp: 1000 });
  const freshToken = makeJwt({ sub: FARMER_USER.userId, role: 'FARMER', tokenVersion: 1, jti: 'jti-fresh', exp: 2000000200 });
  let mode = 'success'; // 'success' | 'offline' | 'fail-401'
  let refreshCalls = 0;
  const wsSessions = [];

  await page.routeWebSocket('**/socket.io/*', (ws) => {
    const session = { authTokens: [], closed: false, subscribes: [] };
    wsSessions.push(session);
    ws.onClose(() => { session.closed = true; });
    ws.onMessage((msg) => {
      const t = String(msg);
      if (t.startsWith('40/telemetry,')) {
        const parsed = JSON.parse(t.slice('40/telemetry,'.length));
        session.authTokens.push(parsed.token);
        if (parsed.token === expiredToken) {
          ws.send('44/telemetry,{"message":"Xác thực WebSocket thất bại."}');
        } else {
          ws.send('40/telemetry,{"sid":"sid-recovered"}');
        }
      } else if (t.includes('"subscribe_pond"')) {
        const ackId = t.match(/^42\/telemetry,(\d+)/)?.[1] ?? '';
        session.subscribes.push(POND_A1);
        ws.send(`43/telemetry,${ackId}[${JSON.stringify({ status: 'success', room: `pond:${POND_A1}` })}]`);
      }
    });
    ws.send('0{"sid":"eng-rec","upgrades":[],"pingInterval":25000,"pingTimeout":20000}');
  });

  await page.route(`${BACKEND}/**`, async (route) => {
    const path = new URL(route.request().url()).pathname;
    const authHeader = route.request().headers()['authorization'];
    if (path === '/auth/refresh') {
      refreshCalls += 1;
      await new Promise((r) => setTimeout(r, 40));
      if (mode === 'offline') {
        return route.abort('failed');
      }
      if (mode === 'fail-401') {
        return route.fulfill({ status: 401, contentType: 'application/json', body: errEnvelope(401, 'Refresh token không hợp lệ!', 'UNAUTHORIZED') });
      }
      return route.fulfill({ status: 201, contentType: 'application/json', body: okEnvelope({ accessToken: freshToken, refreshToken: 'refresh-fresh' }) });
    }
    if (authHeader !== `Bearer ${freshToken}`) {
      return route.fulfill({ status: 401, contentType: 'application/json', body: errEnvelope(401, 'Unauthorized', 'UNAUTHORIZED') });
    }
    if (path === '/ponds') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope({ data: [pondPayload(POND_A1, 'Pond A1 Rec')], total: 1, page: 1, limit: 100, totalPages: 1 }) });
    }
    if (path === `/ponds/${POND_A1}`) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope(pondPayload(POND_A1, 'Pond A1 Rec')) });
    }
    if (path === '/devices') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope({ data: [devicePayload(DEV_A1, POND_A1, 'Dev A1')], total: 1 }) });
    }
    if (path === `/telemetry/device/${DEV_A1}/history`) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope({ data: telemetryPayload(POND_A1, DEV_A1, 6.5) }) });
    }
    if (path === `/ponds/${POND_A1}/thresholds`) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope(thresholdsPayload(POND_A1)) });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope([]) });
  });

  try {
    // Part 1: Concurrent expired access token on load shares one refresh and recovers WS cleanly
    await page.addInitScript(({ user, token, pondId }) => {
      if (sessionStorage.getItem('__aqs204_test8_seeded')) return;
      sessionStorage.setItem('__aqs204_test8_seeded', '1');
      localStorage.setItem('accessToken', token);
      localStorage.setItem('refreshToken', 'refresh-1');
      localStorage.setItem('aquasense_user', JSON.stringify(user));
      localStorage.setItem('dashboard:selectedPondId', pondId);
    }, { user: FARMER_USER, token: expiredToken, pondId: POND_A1 });

    await page.goto(`${FRONTEND}/dashboard`, { waitUntil: 'networkidle' });
    await page.waitForSelector('text=Pond A1 Rec', { timeout: 10000 });
    await page.waitForTimeout(300);
    assert.equal(refreshCalls, 1, 'Concurrent API + WS expired-token startup must execute exactly 1 refresh');
    assert.equal(wsSessions.length, 1, 'Must avoid sending a doomed WS handshake with a locally expired JWT');
    assert.deepEqual(wsSessions[0].authTokens, [freshToken]);
    assert.ok(wsSessions[0].subscribes.includes(POND_A1));

    // Part 2: Transient network failure invalidates accessToken while keeping refreshToken -> online recovers WS automatically
    mode = 'offline';
    await page.evaluate(async (expTok) => {
      localStorage.setItem('accessToken', expTok);
      const { forceRefreshToken } = await import('/src/services/api.ts');
      try { await forceRefreshToken(); } catch { /* expected network abort */ }
    }, expiredToken);
    await page.waitForTimeout(150);
    assert.equal(wsSessions[0].closed, true, 'Socket must close when invalidateAccessToken dispatches auth-cleared');
    assert.equal(await page.evaluate(() => localStorage.getItem('accessToken')), null);

    mode = 'success';
    const refreshesBeforeOnline = refreshCalls;
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await page.waitForTimeout(400);
    assert.equal(refreshCalls, refreshesBeforeOnline + 1, 'Online recovery must execute a single refresh after offline invalidation');
    assert.equal(wsSessions.length, 2, 'Online recovery must spin up new socket automatically without reload');
    assert.equal(wsSessions[1].closed, false);
    assert.ok(wsSessions[1].subscribes.includes(POND_A1));

    // Part 3: Refresh 401 failure cleans storage, closes socket, and redirects to /login?expired=1
    mode = 'fail-401';
    await page.evaluate(async (expTok) => {
      localStorage.setItem('accessToken', expTok);
      const { forceRefreshToken } = await import('/src/services/api.ts');
      try { await forceRefreshToken(); } catch { /* expected 401 */ }
    }, expiredToken);
    await page.waitForURL((u) => u.pathname === '/login' && u.searchParams.get('expired') === '1', { timeout: 10000 });
    await page.waitForTimeout(200);
    const cleaned = await page.evaluate(() => ({
      access: localStorage.getItem('accessToken'),
      refresh: localStorage.getItem('refreshToken'),
      user: localStorage.getItem('aquasense_user'),
      pond: localStorage.getItem('dashboard:selectedPondId'),
    }));
    assert.deepEqual(cleaned, { access: null, refresh: null, user: null, pond: null });
    assert.ok(wsSessions.every((s) => s.closed), 'All WS sockets must be closed after 401 refresh failure');
  } finally {
    await page.close();
  }
});

test('navigating /alerts -> /monitoring -> /profile -> /dashboard across same-identity refreshes reconnects WS without reload', async () => {
  const page = await browser.newPage();
  const token1 = makeJwt({ sub: FARMER_USER.userId, role: 'FARMER', tokenVersion: 1, jti: 'route-1', exp: 2000000000 });
  const token2 = makeJwt({ sub: FARMER_USER.userId, role: 'FARMER', tokenVersion: 1, jti: 'route-2', exp: 2000000100 });
  const token3 = makeJwt({ sub: FARMER_USER.userId, role: 'FARMER', tokenVersion: 1, jti: 'route-3', exp: 2000000200 });
  let activeToken = token1;
  let nextRefreshToken = token2;
  const wsSessions = [];

  await page.routeWebSocket('**/socket.io/*', (ws) => {
    const session = { authTokens: [], subscribes: [], unsubscribes: [], closed: false, ws };
    wsSessions.push(session);
    ws.onClose(() => { session.closed = true; });
    ws.onMessage((msg) => {
      const t = String(msg);
      if (t.startsWith('40/telemetry,')) {
        session.authTokens.push(JSON.parse(t.slice('40/telemetry,'.length)).token);
        ws.send(`40/telemetry,${JSON.stringify({ sid: `sid-route-${wsSessions.length}` })}`);
      } else if (t.includes('"subscribe_pond"')) {
        const ackId = t.match(/^42\/telemetry,(\d+)/)?.[1] ?? '';
        const pid = t.includes(POND_A2) ? POND_A2 : POND_A1;
        session.subscribes.push(pid);
        ws.send(`43/telemetry,${ackId}[${JSON.stringify({ status: 'success', room: `pond:${pid}` })}]`);
      } else if (t.includes('"unsubscribe_pond"')) {
        const pid = t.includes(POND_A2) ? POND_A2 : POND_A1;
        session.unsubscribes.push(pid);
      }
    });
    ws.send('0{"sid":"eng-route","upgrades":[],"pingInterval":25000,"pingTimeout":20000}');
  });

  await page.route(`${BACKEND}/**`, async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    const authHeader = route.request().headers()['authorization'];
    if (path === '/auth/refresh') {
      activeToken = nextRefreshToken;
      return route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: okEnvelope({ accessToken: nextRefreshToken, refreshToken: `ref-${nextRefreshToken}` }),
      });
    }
    if (authHeader !== `Bearer ${activeToken}`) {
      return route.fulfill({ status: 401, contentType: 'application/json', body: errEnvelope(401, 'Unauthorized', 'UNAUTHORIZED') });
    }
    if (path === '/ponds') {
      const data = [pondPayload(POND_A1, 'Pond A1 Nav'), pondPayload(POND_A2, 'Pond A2 Nav')];
      return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope({ data, total: 2, page: 1, limit: 100, totalPages: 1 }) });
    }
    if (path === `/ponds/${POND_A1}`) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope(pondPayload(POND_A1, 'Pond A1 Nav')) });
    }
    if (path === `/ponds/${POND_A2}`) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope(pondPayload(POND_A2, 'Pond A2 Nav')) });
    }
    if (path === '/devices') {
      const pid = url.searchParams.get('pondId');
      const all = [devicePayload(DEV_A1, POND_A1, 'Dev A1'), devicePayload(DEV_A2, POND_A2, 'Dev A2')];
      const data = pid ? all.filter((d) => d.pondId === pid) : all;
      return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope({ data, total: data.length }) });
    }
    if (path === `/telemetry/device/${DEV_A1}/history`) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope({ data: telemetryPayload(POND_A1, DEV_A1, 6.21) }) });
    }
    if (path === `/ponds/${POND_A1}/thresholds`) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope(thresholdsPayload(POND_A1)) });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: okEnvelope([]) });
  });

  try {
    await page.addInitScript(({ user, token, pondId }) => {
      if (sessionStorage.getItem('__aqs204_test9_seeded')) return;
      sessionStorage.setItem('__aqs204_test9_seeded', '1');
      localStorage.setItem('accessToken', token);
      localStorage.setItem('refreshToken', 'refresh-route-1');
      localStorage.setItem('aquasense_user', JSON.stringify(user));
      localStorage.setItem('dashboard:selectedPondId', pondId);
    }, { user: FARMER_USER, token: token1, pondId: POND_A1 });

    // 1. Open /alerts (subscribes both Pond A1 and Pond A2)
    await page.goto(`${FRONTEND}/alerts`, { waitUntil: 'networkidle' });
    await page.waitForSelector('text=Danh sách cảnh báo', { timeout: 10000 });
    await page.waitForTimeout(250);
    assert.equal(wsSessions.length, 1);
    assert.ok(wsSessions[0].subscribes.includes(POND_A1));
    assert.ok(wsSessions[0].subscribes.includes(POND_A2));

    // 2. Expire token1 and navigate /alerts -> /monitoring without F5
    activeToken = 'expired-require-t2';
    nextRefreshToken = token2;
    await page.locator('a[href="/monitoring"]').first().click();
    await page.waitForSelector('input[aria-label="Tìm tên ao"]', { timeout: 10000 });
    await page.waitForTimeout(350);

    assert.equal(wsSessions.length, 2, 'Refreshing during /alerts -> /monitoring must replace WS1 with WS2 without F5');
    assert.equal(wsSessions[0].closed, true);
    assert.equal(wsSessions[1].closed, false);
    assert.deepEqual(wsSessions[1].authTokens, [token2]);
    assert.ok(wsSessions[1].subscribes.includes(POND_A1), 'Monitoring page must subscribe Pond A1 on refreshed WS2');

    // 3. Navigate to /profile (no pond-specific hook) and rotate token2 -> token3 -> MainLayout keeps WS3 connected
    await page.locator('header button:has-text("TD")').first().click();
    await page.locator('a[href="/profile"]').first().click();
    await page.waitForTimeout(250);
    activeToken = 'expired-require-t3';
    nextRefreshToken = token3;
    await page.evaluate(async () => {
      const { forceRefreshToken } = await import('/src/services/api.ts');
      await forceRefreshToken();
    });
    await page.waitForTimeout(300);

    assert.equal(wsSessions.length, 3, 'MainLayout useTelemetrySession must reconnect WS3 with token3 even on /profile');
    assert.equal(wsSessions[1].closed, true);
    assert.equal(wsSessions[2].closed, false);
    assert.deepEqual(wsSessions[2].authTokens, [token3]);

    // 4. Navigate back to /dashboard -> reuses WS3 without spawning WS4 and receives 1 telemetry event
    await page.evaluate(() => {
      window.__routeEvents = [];
      window.addEventListener('telemetry-updated', (e) => window.__routeEvents.push(e.detail));
    });
    await page.locator('a[href="/dashboard"]').first().click();
    await page.waitForSelector('text=Pond A1 Nav', { timeout: 10000 });
    await page.waitForTimeout(250);
    assert.equal(wsSessions.length, 3, 'Returning to /dashboard must reuse existing WS3');
    wsSessions[2].ws.send(`42/telemetry,["telemetry:new",${JSON.stringify({ id: 99101, deviceId: DEV_A1, dissolvedOxygen: 6.6 })}]`);
    await page.waitForTimeout(200);
    const routeEvs = await page.evaluate(() => window.__routeEvents);
    assert.equal(routeEvs.length, 1);
  } finally {
    await page.close();
  }
});
