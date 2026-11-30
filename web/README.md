# AquaSense Web Frontend

Frontend quản lý trang trại nuôi tôm thông minh **AquaSense IoT** (React + TypeScript + Vite).

## Yêu cầu môi trường

- Node.js >= 20 (đã kiểm thử trên Node v24.13.0)
- npm >= 10
- Backend `shrimp-core-backend` đang chạy (mặc định `http://localhost:3000`)

## Cài đặt & Chạy Development

1. Cài dependencies:
   ```bash
   npm install
   ```
2. Tạo file `.env` từ mẫu:
   ```bash
   cp .env.example .env
   ```
3. Khởi động dev server:
   ```bash
   npm run dev
   ```
   Mặc định ứng dụng chạy tại `http://localhost:5173` và kết nối tới Backend `http://localhost:3000`.

## Cấu hình nhanh qua `.env`

Tất cả port, host, API URL, WebSocket URL, namespace và timeout được quản lý tập trung qua `.env` và module [`src/config/env.ts`](src/config/env.ts).

- **Đổi port Frontend**: chỉnh `VITE_PORT=5175` trong `.env` và khởi động lại `npm run dev` (không cần sửa `vite.config.ts` hay `package.json`).
  > Lưu ý: nếu đổi sang port mới (ví dụ `5175`), cần đảm bảo `CORS_ORIGIN` phía Backend cho phép origin mới.
- **Đổi Backend / WebSocket URL**: chỉnh `VITE_BACKEND_URL` trong `.env` (các biến `VITE_API_BASE_URL`, `VITE_WS_URL`, `VITE_PROXY_TARGET` tự mở rộng theo `${VITE_BACKEND_URL}`).

Xem hướng dẫn chi tiết tại:
- [docs/FRONTEND_ENV_CONFIGURATION.md](docs/FRONTEND_ENV_CONFIGURATION.md)
- [docs/FRONTEND_ENV_MIGRATION_REPORT.md](docs/FRONTEND_ENV_MIGRATION_REPORT.md)

## Lệnh kiểm tra chất lượng & E2E

```bash
npm run lint
npx tsc --noEmit
npm run build
npm run preview
node --test e2e/env-config.test.mjs
node --test e2e/aqs204-auth-cors-live.test.mjs e2e/aqs204-auth-hotfix.test.mjs e2e/aqs204-revocation-and-ws.test.mjs
```
