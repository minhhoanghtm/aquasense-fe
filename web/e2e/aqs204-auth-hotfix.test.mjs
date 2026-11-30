import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { getWebUrl } from './loadEnv.mjs';

const frontend = getWebUrl();
const browser = await chromium.launch({ headless: true });

test.after(async () => { await browser.close(); });

async function withPage(run) {
  const page = await browser.newPage();
  try {
    await page.goto(`${frontend}/login`);
    return await run(page);
  } finally { await page.close(); }
}

test('parallel protected requests share one refresh and retry with rotated tokens', async () => {
  const result = await withPage((page) => page.evaluate(async () => {
    localStorage.setItem('accessToken', 'old-access');
    localStorage.setItem('refreshToken', 'old-refresh');
    let refreshCalls = 0;
    let retryCalls = 0;
    window.fetch = async (input, init) => {
      const url = String(input);
      if (url.endsWith('/auth/refresh')) {
        refreshCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 30));
        return new Response(JSON.stringify({ accessToken: 'new-access', refreshToken: 'new-refresh' }), { status: 200 });
      }
      if (url.includes('/ponds') || url.includes('/alerts')) {
        if (init?.headers?.Authorization === 'Bearer new-access') {
          retryCalls += 1;
          return new Response(JSON.stringify({ ok: true }), { status: 200 });
        }
        return new Response('{}', { status: 401 });
      }
      throw new Error(`Unexpected URL: ${url}`);
    };
    const { api } = await import('/src/services/api.ts');
    const responses = await Promise.all([api('/ponds'), api('/alerts')]);
    return { refreshCalls, retryCalls, responses, access: localStorage.getItem('accessToken'), refresh: localStorage.getItem('refreshToken') };
  }));
  assert.deepEqual(result, { refreshCalls: 1, retryCalls: 2, responses: [{ ok: true }, { ok: true }], access: 'new-access', refresh: 'new-refresh' });
});

test('invalid refresh clears account data without retry loop', async () => {
  const result = await withPage((page) => page.evaluate(async () => {
    localStorage.setItem('accessToken', 'old-access');
    localStorage.setItem('refreshToken', 'old-refresh');
    localStorage.setItem('aquasense_user', '{}');
    localStorage.setItem('dashboard:selectedPondId', 'prior-account-pond');
    let calls = 0;
    window.fetch = async () => { calls += 1; return new Response('{}', { status: 401 }); };
    const { forceRefreshToken } = await import('/src/services/api.ts');
    let status;
    try { await forceRefreshToken(); } catch (error) { status = error.status; }
    return { calls, status, access: localStorage.getItem('accessToken'), refresh: localStorage.getItem('refreshToken'), user: localStorage.getItem('aquasense_user'), pond: localStorage.getItem('dashboard:selectedPondId') };
  }));
  assert.deepEqual(result, { calls: 1, status: 401, access: null, refresh: null, user: null, pond: null });
});

test('malformed successful refresh response clears an unusable session', async () => {
  const result = await withPage((page) => page.evaluate(async () => {
    localStorage.setItem('accessToken', 'old-access');
    localStorage.setItem('refreshToken', 'old-refresh');
    window.fetch = async () => new Response('null', { status: 200 });
    const { forceRefreshToken } = await import('/src/services/api.ts');
    let status;
    let code;
    try { await forceRefreshToken(); } catch (error) { status = error.status; code = error.code; }
    return { status, code, access: localStorage.getItem('accessToken'), refresh: localStorage.getItem('refreshToken') };
  }));
  assert.deepEqual(result, { status: 502, code: 'REFRESH_RESPONSE_INVALID', access: null, refresh: null });
});

for (const failure of ['405', '500', 'network']) {
  test(`${failure} refresh failure preserves the refresh token and invalidates stale access`, async () => {
    const result = await withPage((page) => page.evaluate(async (kind) => {
      localStorage.setItem('accessToken', 'old-access');
      localStorage.setItem('refreshToken', 'old-refresh');
      window.fetch = async () => {
        if (kind === 'network') throw new TypeError('Failed to fetch');
        return new Response('{}', { status: Number(kind) });
      };
      const { forceRefreshToken } = await import('/src/services/api.ts');
      let status;
      let code;
      try { await forceRefreshToken(); } catch (error) { status = error.status; code = error.code; }
      return { status, code, access: localStorage.getItem('accessToken'), refresh: localStorage.getItem('refreshToken') };
    }, failure));
    assert.equal(result.status, failure === 'network' ? 0 : Number(failure));
    assert.equal(result.access, null);
    assert.equal(result.refresh, 'old-refresh');
  });
}

test('an old in-flight refresh cannot overwrite a new login session', async () => {
  const result = await withPage((page) => page.evaluate(async () => {
    localStorage.setItem('accessToken', 'old-access');
    localStorage.setItem('refreshToken', 'old-refresh');
    let finishRefresh;
    window.fetch = () => new Promise((resolve) => { finishRefresh = resolve; });
    const { forceRefreshToken } = await import('/src/services/api.ts');
    const pending = forceRefreshToken();
    await new Promise((resolve) => setTimeout(resolve, 0));
    localStorage.setItem('accessToken', 'new-session-access');
    localStorage.setItem('refreshToken', 'new-session-refresh');
    finishRefresh(new Response(JSON.stringify({ accessToken: 'stale-access', refreshToken: 'stale-refresh' }), { status: 200 }));
    await pending;
    return { access: localStorage.getItem('accessToken'), refresh: localStorage.getItem('refreshToken') };
  }));
  assert.deepEqual(result, { access: 'new-session-access', refresh: 'new-session-refresh' });
});

test('logout clears local state only after server acknowledgement', async () => {
  const result = await withPage((page) => page.evaluate(async () => {
    localStorage.setItem('accessToken', 'access');
    localStorage.setItem('refreshToken', 'refresh');
    localStorage.setItem('aquasense_user', '{}');
    localStorage.setItem('dashboard:selectedPondId', 'prior-account-pond');
    let authHeader;
    let requestBody;
    window.fetch = async (_input, init) => {
      authHeader = init?.headers?.Authorization;
      requestBody = JSON.parse(init?.body);
      return new Response(JSON.stringify({ success: true, data: null }), { status: 200 });
    };
    const { logout } = await import('/src/services/authApi.ts');
    await logout();
    return { authHeader, requestBody, access: localStorage.getItem('accessToken'), refresh: localStorage.getItem('refreshToken'), pond: localStorage.getItem('dashboard:selectedPondId') };
  }));
  assert.deepEqual(result, { authHeader: 'Bearer access', requestBody: { refreshToken: 'refresh' }, access: null, refresh: null, pond: null });
});

test('expired access token rotates once before a successful logout', async () => {
  const result = await withPage((page) => page.evaluate(async () => {
    localStorage.setItem('accessToken', 'expired-access');
    localStorage.setItem('refreshToken', 'old-refresh');
    const calls = [];
    window.fetch = async (input, init) => {
      const path = new URL(String(input)).pathname;
      calls.push({ path, auth: init?.headers?.Authorization ?? null });
      if (path === '/auth/refresh') {
        return new Response(JSON.stringify({ accessToken: 'rotated-access', refreshToken: 'rotated-refresh' }), { status: 200 });
      }
      if (path === '/auth/logout' && calls.length === 1) return new Response('{}', { status: 401 });
      if (path === '/auth/logout' && calls.length === 3) return new Response(JSON.stringify({ success: true, data: null }), { status: 200 });
      throw new Error(`Unexpected request: ${path}`);
    };
    const { logout } = await import('/src/services/authApi.ts');
    await logout();
    return { calls, access: localStorage.getItem('accessToken'), refresh: localStorage.getItem('refreshToken') };
  }));
  assert.deepEqual(result, {
    calls: [
      { path: '/auth/logout', auth: 'Bearer expired-access' },
      { path: '/auth/refresh', auth: null },
      { path: '/auth/logout', auth: 'Bearer rotated-access' },
    ],
    access: null,
    refresh: null,
  });
});

test('logout 405 keeps the session and reports the HTTP status', async () => {
  const result = await withPage((page) => page.evaluate(async () => {
    localStorage.setItem('accessToken', 'access');
    localStorage.setItem('refreshToken', 'refresh');
    window.fetch = async () => new Response('{}', { status: 405 });
    const { logout } = await import('/src/services/authApi.ts');
    let status;
    try { await logout(); } catch (error) { status = error.status; }
    return { status, access: localStorage.getItem('accessToken'), refresh: localStorage.getItem('refreshToken') };
  }));
  assert.deepEqual(result, { status: 405, access: 'access', refresh: 'refresh' });
});

test('logout does not claim server revocation when refresh token is missing', async () => {
  const result = await withPage((page) => page.evaluate(async () => {
    localStorage.setItem('accessToken', 'access');
    const { logout } = await import('/src/services/authApi.ts');
    let status;
    let code;
    try { await logout(); } catch (error) { status = error.status; code = error.code; }
    return { status, code, access: localStorage.getItem('accessToken') };
  }));
  assert.deepEqual(result, { status: 400, code: 'REFRESH_MISSING', access: 'access' });
});
