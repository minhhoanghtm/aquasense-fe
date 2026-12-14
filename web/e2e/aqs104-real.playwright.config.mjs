import { defineConfig } from '@playwright/test';
import { getApiUrl, loadFrontendEnv } from './loadEnv.mjs';

loadFrontendEnv();

const host = process.env.AQS104_FE_WEB_HOST ?? process.env.VITE_HOST ?? '127.0.0.1';
const port = Number(process.env.AQS104_FE_WEB_PORT ?? 4301);
const backend = process.env.AQS104_FE_BACKEND_URL ?? getApiUrl();

export default defineConfig({
  // This config resides in e2e/, so use its own directory rather than e2e/e2e.
  testDir: '.',
  testMatch: 'aqs104-real.spec.mjs',
  timeout: 45_000,
  workers: 1,
  reporter: 'line',
  use: { baseURL: `http://${host}:${port}`, browserName: 'chromium', headless: true, trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  webServer: {
    reuseExistingServer: true,
    command: `npm run dev -- --host ${host} --port ${port}`,
    url: `http://${host}:${port}`,
    timeout: 30_000,
    env: {
      ...process.env,
      VITE_BACKEND_URL: backend,
      VITE_API_BASE_URL: backend,
      VITE_WS_URL: backend,
    },
  },
});
