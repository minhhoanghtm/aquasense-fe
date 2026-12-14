import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const e2eDir = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(e2eDir, '..');

function parseEnvContent(content) {
  const result = {};
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    result[key] = value;
  }
  return result;
}

function expandValues(merged) {
  const expanded = { ...merged };
  for (let pass = 0; pass < 4; pass += 1) {
    let changed = false;
    for (const [key, val] of Object.entries(expanded)) {
      if (typeof val !== 'string' || !val.includes('${')) continue;
      const next = val.replace(/\$\{([A-Za-z0-9_]+)\}/g, (_, ref) => expanded[ref] ?? process.env[ref] ?? '');
      if (next !== val) {
        expanded[key] = next;
        changed = true;
      }
    }
    if (!changed) break;
  }
  return expanded;
}

/**
 * Loads Vite-style .env files for Node.js/Playwright test scripts without
 * overwriting variables already passed via process.env.
 */
export function loadFrontendEnv(mode = process.env.NODE_ENV || 'development') {
  const files = [
    '.env',
    `.env.${mode}`,
    '.env.local',
    `.env.${mode}.local`,
  ];

  let collected = {};
  for (const filename of files) {
    const fullPath = path.join(webRoot, filename);
    if (!fs.existsSync(fullPath)) continue;
    collected = { ...collected, ...parseEnvContent(fs.readFileSync(fullPath, 'utf8')) };
  }

  // Allow process.env to participate in ${VAR} expansion as highest priority.
  const preExisting = {};
  for (const key of Object.keys(collected)) {
    if (process.env[key] !== undefined) {
      preExisting[key] = process.env[key];
    }
  }

  const expanded = expandValues({ ...collected, ...preExisting });
  for (const [key, val] of Object.entries(expanded)) {
    if (process.env[key] === undefined && val !== '') {
      process.env[key] = val;
    }
  }

  return process.env;
}

export function getWebUrl() {
  loadFrontendEnv();
  if (process.env.AQS204_WEB_URL) {
    return process.env.AQS204_WEB_URL.replace(/\/+$/, '');
  }
  const host = process.env.VITE_HOST || 'localhost';
  const port = process.env.VITE_PORT || '5173';
  return `http://${host}:${port}`;
}

export function getApiUrl() {
  loadFrontendEnv();
  const url =
    process.env.AQS204_API_URL ||
    process.env.VITE_API_BASE_URL ||
    process.env.VITE_BACKEND_URL;
  if (!url) {
    throw new Error('Missing AQS204_API_URL / VITE_API_BASE_URL / VITE_BACKEND_URL in environment or .env');
  }
  return url.replace(/\/+$/, '');
}

export function getWsNamespace() {
  loadFrontendEnv();
  return (process.env.VITE_WS_NAMESPACE || '/telemetry').replace(/\/+$/, '');
}

export function getWsPath() {
  loadFrontendEnv();
  return (process.env.VITE_WS_PATH || '/socket.io').replace(/\/+$/, '');
}
