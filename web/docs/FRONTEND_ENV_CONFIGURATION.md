# Hướng dẫn Cấu hình Môi trường Frontend (`AquaSense`)

Tài liệu này mô tả toàn bộ hệ thống cấu hình môi trường tập trung cho Frontend (`D:\Khóa Luận\Project\Smart Shrimp Farm\web`) sử dụng Vite + TypeScript.

---

## 1. Kiến trúc & Thứ tự ưu tiên `.env` trong Vite

Cấu hình được đọc tập trung tại:
- [`src/config/envSchema.ts`](../src/config/envSchema.ts): kiểm tra kiểu dữ liệu, phạm vi port (`1..65535`), định dạng URL, WebSocket path/namespace, timeout và quy tắc an toàn production.
- [`src/config/env.ts`](../src/config/env.ts): đọc `import.meta.env`, cache và xuất hàm `getEnv()` dùng chung cho HTTP client (`src/services/api.ts`), Socket.IO client (`src/services/telemetrySocket.ts`) và entry point (`src/main.tsx`).
- [`vite.config.ts`](../vite.config.ts): sử dụng `loadEnv(mode, process.cwd(), 'VITE_')` để cấu hình `server`, `preview` và `server.proxy`.

### Thứ tự ưu tiên nạp biến của Vite (cao xuống thấp)

1. Biến môi trường tiến trình (`process.env`, ví dụ CI/CD hoặc shell override)
2. `.env.[mode].local` (gitignored, ghi đè theo mode trên máy local)
3. `.env.local` (gitignored, ghi đè mọi mode trên máy local)
4. `.env.[mode]` (`.env.development`, `.env.production`, `.env.staging`)
5. `.env` (gitignored, file cấu hình local chính cho development)

> **Quy tắc tránh ghi đè ngoài ý muốn:** `.env.development` chỉ đặt `VITE_APP_ENV=development` và **không** lặp lại `VITE_PORT` hay `VITE_BACKEND_URL`. Nhờ đó khi bạn sửa `.env` trong lúc phát triển local, giá trị trong `.env` có hiệu lực ngay mà không bị `.env.development` che mất. Ngược lại, `.env.production` đặt rỗng `VITE_BACKEND_URL=` và `VITE_PROXY_TARGET=` để giá trị `http://localhost:3000` trong `.env` không bao giờ lọt vào bản build production.

---

## 2. Danh sách Biến môi trường

| Biến | Bắt buộc | Mặc định (`.env.example`) | Kiểu / Định dạng | Ý nghĩa |
| --- | --- | --- | --- | --- |
| `VITE_APP_NAME` | Không | `AquaSense` | String | Tên ứng dụng hiển thị/nhận diện môi trường |
| `VITE_APP_ENV` | Không | Theo Vite `mode` (`development`) | `development \| staging \| production \| test` | Xác định chế độ kiểm tra an toàn (production cấm `http://` & `localhost`) |
| `VITE_HOST` | Không | `localhost` | Hostname / IP | Host lắng nghe của Vite dev & preview server |
| `VITE_PORT` | Không | `5173` | Số nguyên `1..65535` | Port của Vite dev server (`npm run dev`) |
| `VITE_STRICT_PORT` | Không | `true` | Boolean (`true`/`false`) | Nếu `true`, báo lỗi ngay khi port đang bị chiếm thay vì tự nhảy port khác |
| `VITE_PREVIEW_PORT` | Không | `4173` | Số nguyên `1..65535` | Port của Vite preview server (`npm run preview`) |
| `VITE_BACKEND_URL` | **Có** (hoặc `VITE_API_BASE_URL`) | `http://localhost:3000` | URL (`http`/`https`; prod bắt buộc `https`, cấm `localhost`) | URL gốc của Backend NestJS |
| `VITE_API_BASE_URL` | **Có** (hoặc `VITE_BACKEND_URL`) | `${VITE_BACKEND_URL}` | URL (`http`/`https`; prod bắt buộc `https`, cấm `localhost`) | Base URL cho toàn bộ HTTP API client (Backend phục vụ route tại root, không có prefix `/api`) |
| `VITE_WS_URL` | Không (mặc định theo `VITE_BACKEND_URL`) | `${VITE_BACKEND_URL}` | URL (`http`/`https`/`ws`/`wss`; prod bắt buộc `https`/`wss`, cấm `localhost`) | Origin kết nối Socket.IO |
| `VITE_WS_PATH` | Không | `/socket.io` | Path bắt đầu bằng `/` | Engine.IO / Socket.IO handshake path |
| `VITE_WS_NAMESPACE` | Có giá trị hợp lệ nếu khai báo | `/telemetry` | Namespace bắt đầu bằng `/` | Socket.IO namespace của `TelemetryGateway` |
| `VITE_API_TIMEOUT` | Không | `30000` | Số nguyên dương `1..600000` (ms) | Timeout cho các yêu cầu HTTP `fetch` |
| `VITE_PROXY_TARGET` | Không | `${VITE_BACKEND_URL}` (rỗng ở prod) | URL (`http`/`https`) hoặc rỗng | Đích proxy cho `/api` (rewrite bỏ `/api`) và `VITE_WS_PATH` trong Vite dev |
| `AQS204_WEB_URL` | E2E only | `http://${VITE_HOST}:${VITE_PORT}` | URL | URL Frontend dùng cho Node.js / Playwright E2E (không đóng gói vào client JS) |
| `AQS204_API_URL` | E2E only | `${VITE_BACKEND_URL}` | URL | URL Backend dùng cho Node.js / Playwright E2E (không đóng gói vào client JS) |

---

## 3. Hướng dẫn Vận hành theo Kịch bản

### 3.1. Chạy Development

```bash
cp .env.example .env
npm run dev
```
- Dev server lắng nghe theo `VITE_HOST` và `VITE_PORT` (`http://localhost:5173`).
- API gọi tới `VITE_API_BASE_URL` (`http://localhost:3000`).
- WebSocket kết nối tới `${VITE_WS_URL}${VITE_WS_NAMESPACE}` với path `VITE_WS_PATH` (`http://localhost:3000/telemetry`, path `/socket.io`).

### 3.2. Đổi Port Frontend

1. Mở `.env` và sửa:
   ```dotenv
   VITE_PORT=5175
   ```
2. Khởi động lại `npm run dev` (không cần sửa `vite.config.ts`, `package.json`, hay source code).
3. Nếu port đã có tiến trình khác chiếm giữ và `VITE_STRICT_PORT=true`, Vite sẽ dừng ngay với thông báo `Port 5175 is already in use`.

### 3.3. Xử lý CORS khi Đổi Port Frontend

Backend (`shrimp-core-backend`) kiểm soát danh sách origin hợp lệ qua `CORS_ORIGIN` trong `.env` của Backend (mặc định cho phép `http://localhost:3000`, `http://localhost:5173`, `http://127.0.0.1:5173`, `http://localhost:5174`, `http://127.0.0.1:5174`).

Nếu chạy Frontend trên port khác (ví dụ `5175`), trình duyệt sẽ gặp lỗi CORS (`Failed to fetch` / `Access-Control-Allow-Origin` blocked) cho đến khi đội vận hành/Backend bổ sung `http://localhost:5175` vào `CORS_ORIGIN` của Backend và khởi động lại Backend. **Không** tắt CORS để làm workaround.

### 3.4. Đổi Backend URL & Cấu hình WebSocket

Để trỏ Frontend sang Backend mới (ví dụ `http://localhost:3005`):
```dotenv
VITE_BACKEND_URL=http://localhost:3005
VITE_API_BASE_URL=${VITE_BACKEND_URL}
VITE_WS_URL=${VITE_BACKEND_URL}
VITE_PROXY_TARGET=${VITE_BACKEND_URL}
```
Nếu WebSocket chạy trên host/path/namespace riêng:
```dotenv
VITE_WS_URL=wss://realtime.example.com
VITE_WS_PATH=/socket.io
VITE_WS_NAMESPACE=/telemetry
```

### 3.5. Staging

1. Sao chép `.env.staging.example` thành `.env.staging.local` (hoặc truyền qua CI/CD env):
   ```dotenv
   VITE_APP_ENV=staging
   VITE_BACKEND_URL=https://staging-api.your-domain.com
   VITE_API_BASE_URL=${VITE_BACKEND_URL}
   VITE_WS_URL=${VITE_BACKEND_URL}
   ```
2. Build với mode staging:
   ```bash
   npx vite build --mode staging
   ```

### 3.6. Build Production

1. Không dùng `localhost` hoặc `http://` trong production. Cung cấp biến thật lúc build (qua CI/CD hoặc `.env.production.local`):
   ```bash
   # Linux/macOS
   VITE_BACKEND_URL=https://api.your-domain.com npm run build
   ```
   ```powershell
   # PowerShell
   $env:VITE_BACKEND_URL="https://api.your-domain.com"
   npm run build
   ```
2. Nếu build mà thiếu `VITE_BACKEND_URL` / `VITE_API_BASE_URL` (chỉ có giá trị rỗng trong `.env.production`), bản build hoàn tất nhưng không chứa `localhost`; khi chạy trên trình duyệt, `src/main.tsx` + `src/config/env.ts` sẽ fail-fast và hiển thị thông báo lỗi cấu hình rõ ràng.

---

## 4. Lưu ý Bảo mật & Docker Build-Time

- **Mọi biến `VITE_*` đều được Vite đóng gói công khai vào bundle JavaScript client.**
- **Tuyệt đối không** đưa `JWT_SECRET`, mật khẩu Database/Redis/RabbitMQ/SMTP, OpenAI API key, Firebase private key, hay secret bên thứ ba vào `.env` của Frontend.
- **Docker / Container build-time:** Khi build image Docker cho Frontend tĩnh, Vite nhúng giá trị `VITE_*` tại **build time** (`npm run build`). Thay đổi biến môi trường ở **runtime** (ví dụ `docker run -e VITE_API_BASE_URL=...`) **không** tự cập nhật bundle JavaScript đã biên dịch; muốn đổi endpoint sau khi đóng gói phải build lại bundle hoặc dùng reverse proxy cùng origin.

---

## 5. Lỗi thường gặp

| Triệu chứng | Nguyên nhân | Cách xử lý |
| --- | --- | --- |
| `Biến môi trường VITE_PORT="..." không hợp lệ` | Port không phải số nguyên trong `1..65535` | Đặt `VITE_PORT` hợp lệ (ví dụ `5173`) |
| `Port 5173 is already in use` | Port đã có tiến trình khác chiếm giữ và `VITE_STRICT_PORT=true` | Tắt tiến trình cũ hoặc đổi `VITE_PORT` trong `.env` |
| `Thiếu biến môi trường bắt buộc: cần cấu hình VITE_BACKEND_URL hoặc VITE_API_BASE_URL` | Thiếu URL Backend lúc chạy dev hoặc build prod chưa truyền endpoint | Bổ sung `VITE_BACKEND_URL` (HTTPS nếu production) |
| `... không được trỏ tới localhost/127.0.0.1 trong môi trường production` | Dùng URL local hoặc `http://` khi `VITE_APP_ENV=production` | Đổi sang URL `https://` / `wss://` hợp lệ |
| `Biến môi trường VITE_WS_NAMESPACE="..." không hợp lệ` | Thiếu dấu `/` đầu hoặc chứa ký tự không hợp lệ / rỗng | Đặt `VITE_WS_NAMESPACE=/telemetry` |
| `Failed to fetch` khi đổi `VITE_PORT` | Backend `CORS_ORIGIN` chưa cho phép origin/port mới | Thêm origin mới vào `CORS_ORIGIN` phía Backend |
