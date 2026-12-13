# Lab 02 - Secure Note Sharing (Go Backend + Go WASM + Node.js UI)

## Cấu trúc thư mục

- `backend/`: HTTP Server viết bằng Go (REST API, Auth, Storage, Share URL).
- `frontend/wasm-crypto/`: Thư viện mật mã viết bằng Go (AES-256-GCM, ECDH X25519), biên dịch sang WebAssembly (`crypto.wasm`).
- `frontend/web/`: Giao diện Web chạy bằng Node.js (Vite) gọi trực tiếp các hàm Go WASM.
- `docker-compose.yml`: Chạy toàn bộ hệ thống bằng Docker mà không cần cài Go trên máy.

## Cách chạy bằng Docker

Tại thư mục `Lab2/`:

```bash
docker compose up --build
```

- **Frontend:** http://localhost:5173
- **Backend healthcheck:** http://localhost:8080/api/health
