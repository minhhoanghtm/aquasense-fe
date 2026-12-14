# Báo cáo Chuẩn hóa Cấu hình Môi trường Frontend (`AquaSense`)

- **Ngày thực hiện:** 2026-11-26
- **Phạm vi:** `D:\Khóa Luận\Project\Smart Shrimp Farm\web` (Frontend React + TypeScript + Vite)
- **Backend tham chiếu (chỉ đọc):** `D:\Khóa Luận\Project\shrimp-core-backend`

---

## 1. Kết quả Audit trước khi Chỉnh sửa

Kiểm tra đối chiếu cả Frontend và Backend xác nhận:
1. **Backend (`shrimp-core-backend`):**
   - `src/main.ts` không gọi `setGlobalPrefix('api')`; toàn bộ REST API phục vụ ở root (`/auth/*`, `/farms`, `/ponds`, `/devices`, `/telemetry/*`, `/alerts`, `/predictions/*`, `/users/*`, `/thresholds/*`), chỉ Swagger UI nằm ở `/api/docs`. Do đó `VITE_API_BASE_URL` **không** được tự thêm `/api`.
   - `src/modules/telemetry/telemetry.gateway.ts` dùng `@WebSocketGateway({ namespace: '/telemetry' })` với path mặc định `/socket.io`.
   - `src/http-app.config.ts` & `.env` cấu hình `CORS_ORIGIN=http://localhost:3000,http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174`.
2. **Các điểm hardcode / chưa tập trung tại Frontend:**
   - `vite.config.ts`: chưa dùng `loadEnv`, chưa cấu hình `server` (`host`, `port`, `strictPort`, `proxy`) và `preview`.
   - `.env`: chỉ có 1 dòng `VITE_API_BASE_URL=http://localhost:3000`; thiếu `.env.example`, `.env.development`, `.env.production`, `.env.staging.example`.
   - `src/vite-env.d.ts`: chưa tồn tại.
   - `src/services/api.ts`: đọc trực tiếp `import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3000"` (có fallback `localhost` cả ở production) và chưa có request timeout (`VITE_API_TIMEOUT`).
   - `src/services/telemetrySocket.ts`: đọc `import.meta.env.VITE_SOCKET_URL || getApiBaseUrl()` và hardcode `/telemetry`, chưa cấu hình `path` (`VITE_WS_PATH`) và `namespace` (`VITE_WS_NAMESPACE`).
   - `e2e/*.mjs` (`aqs101`, `aqs104`, `aqs204-*`): hardcode `http://localhost:3000`, `http://127.0.0.1:5173`, `6380`, `1883` và không nạp `.env` cho tiến trình Node.js.
   - `Dockerfile` / `docker-compose.yml` / `.github/workflows` trong `web/`: không tồn tại (chỉ có `shrimp-infrastructure/docker-compose.yml` cho hạ tầng DB/Redis/RabbitMQ/Mosquitto).

---

## 2. Danh sách File đã Tạo & Cập nhật (trong phạm vi task này)

### Tạo mới
- `src/config/envSchema.ts` — Module kiểm tra & chuẩn hóa biến môi trường thuần TypeScript (dùng chung cho Vite build/dev và browser runtime).
- `src/config/env.ts` — Module đọc `import.meta.env`, cache & fail-fast với `EnvConfigError`.
- `src/vite-env.d.ts` — Khai báo kiểu TypeScript cho toàn bộ biến `VITE_*`.
- `.env.example` — Mẫu cấu hình đầy đủ, không chứa secrets.
- `.env.development` — Khai báo `VITE_APP_ENV=development` (không shadow cấu hình local trong `.env`).
- `.env.production` — Reset `VITE_BACKEND_URL=`, `VITE_API_BASE_URL=${VITE_BACKEND_URL}`, `VITE_WS_URL=${VITE_BACKEND_URL}`, `VITE_PROXY_TARGET=` để không rò rỉ `localhost` vào bản build production.
- `.env.staging.example` — Mẫu cấu hình staging không dùng domain giả làm cấu hình hoạt động.
- `e2e/loadEnv.mjs` — Helper nạp `.env` cho Node.js & Playwright test scripts.
- `e2e/env-config.test.mjs` — Bộ kiểm thử Scenarios 01–04 cho cấu hình môi trường.
- `docs/FRONTEND_ENV_CONFIGURATION.md` — Tài liệu hướng dẫn cấu hình môi trường.
- `docs/FRONTEND_ENV_MIGRATION_REPORT.md` — Báo cáo kiểm thử & migration này.

### Cập nhật
- `.env` — Chuẩn hóa theo bộ biến mới (đã backup `.env` gốc trước khi sửa; khôi phục về `VITE_PORT=5173`, `VITE_BACKEND_URL=http://localhost:3000` sau khi test).
- `.gitignore` — Bổ sung `.env.staging` và `.env.*.local` để bảo vệ file cấu hình local.
- `vite.config.ts` — Dùng `loadEnv` + `resolveViteServerEnv` để cấu hình `server`, `preview` và `server.proxy`.
- `tsconfig.node.json` — Bổ sung `src/config/envSchema.ts` cho typecheck config Vite.
- `src/services/api.ts` — Dùng `getEnv().apiBaseUrl` và `getEnv().apiTimeout` (kết hợp `AbortSignal` của caller với timeout), giữ nguyên toàn bộ logic AQS-204 (refresh rotation, queue lock, network/405/5xx preservation).
- `src/services/telemetrySocket.ts` — Dùng `getEnv().wsUrl`, `getEnv().wsPath`, `getEnv().wsNamespace`, giữ nguyên toàn bộ logic AQS-204 (auth recovery, identity switch, revocation, reconnect).
- `src/main.tsx` — Validate `getEnv()` khi khởi động; hiển thị màn hình lỗi cấu hình rõ ràng nếu thiếu/sai biến môi trường (fail-fast, không fallback `localhost`).
- `e2e/aqs101.playwright.config.mjs`, `e2e/aqs101-ui.spec.mjs`, `e2e/aqs104-real.playwright.config.mjs`, `e2e/aqs204-auth-cors-live.test.mjs`, `e2e/aqs204-auth-hotfix.test.mjs`, `e2e/aqs204-revocation-and-ws.test.mjs`, `e2e/aqs204-port3000-live-retest.mjs` — Nạp biến môi trường qua `e2e/loadEnv.mjs` thay cho hardcode URL/port; bổ sung `redis.quit()` để `aqs204-port3000-live-retest.mjs` thoát sạch.
- `README.md` — Bổ sung hướng dẫn `.env`, đổi port/backend và lệnh kiểm thử.

> Ghi chú: Toàn bộ thay đổi hotfix AQS-204 đang có trong working tree trước đó (`src/services/pondAccessControl.ts`, các hooks/pages/components) được giữ nguyên vẹn và không bị ghi đè.

---

## 3. Kết quả Kiểm thử

### 3.1. Scenarios 01–05 (`e2e/env-config.test.mjs` & AQS-204 suite)

| Kịch bản | Kết quả | Chi tiết quan sát |
| --- | --- | --- |
| **Scenario 01 — Cấu hình mặc định (`5173` -> `3000`)** | **PASS** | Login `ADMIN` (`0999204001`) thành công, API `/auth/login` & `/ponds` gọi `http://localhost:3000`, Socket.IO handshake qua `/socket.io` namespace `/telemetry` thành công, `subscribe_pond` Pond A1 (`a0a02040-0003-4000-8000-000000000001`) trả `status: "success"`. |
| **Scenario 02 — Đổi Frontend port (`VITE_PORT=5175` trong `.env`)** | **FE PASS / BE CORS Blocker** | Vite dev server tự khởi động tại `http://localhost:5175` không cần sửa code hay `package.json`; trình duyệt đọc đúng `apiBaseUrl = http://localhost:3000`. Khi gọi Backend `http://localhost:3000/ponds` từ origin `http://localhost:5175`, Backend chặn theo CORS (`Failed to fetch`) vì `CORS_ORIGIN` phía Backend chỉ cho phép `3000, 5173, 5174` (không sửa Backend theo ràng buộc). |
| **Scenario 03 — Đổi Backend URL (`http://127.0.0.1:3999`)** | **PASS** | Khi đặt `VITE_BACKEND_URL=http://127.0.0.1:3999`, `api.ts`, Vite proxy (`/api/proxy-health` -> `127.0.0.1:3999/proxy-health`), và Socket.IO `/telemetry` cùng kết nối tới `http://127.0.0.1:3999`. |
| **Scenario 04 — Biến môi trường không hợp lệ & Port-in-use** | **PASS** | Kiểm thử đơn vị & runtime: port `0`/`65536`/`-1`/`abc`, URL `not-a-url`/`ftp://...`, thiếu `VITE_BACKEND_URL`/`VITE_API_BASE_URL`, sai `VITE_WS_NAMESPACE` (`""`, `"telemetry"`, `"/bad space"`, `"/telemetry?x=1"`), sai `VITE_API_TIMEOUT`, `http://`/`localhost` ở production đều báo `EnvConfigError`; port `5177` bị chiếm với `VITE_STRICT_PORT=true` thoát lỗi rõ ràng; bản build prod thiếu URL hiển thị UI lỗi cấu hình và phát `0` request về `localhost:3000`. |
| **Scenario 05 — Regression AQS-204** | **PASS (21/21 + Live MQTT/WS)** | `aqs204-auth-cors-live.test.mjs` + `aqs204-auth-hotfix.test.mjs` + `aqs204-revocation-and-ws.test.mjs`: **21/21 PASS** (CORS, refresh token, rotation, reconnect, WS sau refresh, pond switching, revocation, deactivation/account switching, logout cleanup). Live MQTT -> `alert:triggered` over WS -> token refresh -> logout qua `aqs204-port3000-live-retest.mjs` cũng chạy thành công trên port `3000`. |

### 3.2. Quality Gates & Regression khác

- `npx tsc --noEmit`: **PASS** (`0` errors).
- `npm run build` (`tsc -b && vite build`): **PASS**, bundle mới `dist/assets/*.js` không chứa `localhost:3000`.
- `npm run lint`: **PASS** (`0` errors; giữ nguyên `139` baseline warnings của template/components cũ).
- `git diff --check`: **PASS** (`0` lỗi whitespace).
- `node --test test-permissions.ts`: **PASS** (`13/13`).
- `npm run test:e2e:aqs101`: `17/19 PASS` (`2` test `AQS202-FE-01` và `AQS202-FE-02` fail do locator `getByText('Cảm biến & Thiết bị')` trùng giữa menu điều hướng và thẻ `<h1>`, là lỗi selector có sẵn trước khi chuẩn hóa env).
- Secret scan trên toàn bộ `src/`, `e2e/`, `.env*`, `docs/`: **0 secrets leaked**.
- Runtime `.env` đã được khôi phục nguyên trạng mặc định (`VITE_HOST=localhost`, `VITE_PORT=5173`, `VITE_BACKEND_URL=http://localhost:3000`).
