# Hướng dẫn kiểm thử — Lab 02 (SecureNote)

Bộ kiểm thử tự động bao phủ đầy đủ 4 nhóm yêu cầu trong `Lab02.pdf`:

1. **Xác thực (`backend/app_test.go` — `TestAuthFlow`):**
   - Đăng ký tài khoản mới (`201 Created`), kiểm tra mật khẩu ngắn (`400`), trùng tên đăng nhập (`409`).
   - Đăng nhập sai mật khẩu (`401`), đăng nhập đúng (`200` + JWT + `key_salt`).
   - Truy cập endpoint được bảo vệ (`/api/me`) khi thiếu JWT (`401`), JWT bị sửa đổi (`401`), và JWT hợp lệ (`200`).

2. **Mã hóa / Giải mã & Toàn vẹn (`frontend/wasm-crypto/crypto_core_test.go`):**
   - `TestAESGCMEncryptDecryptAndIntegrity`: Mã hóa/giải mã AES-256-GCM khớp dữ liệu gốc; sai khóa phải thất bại; sửa 1 bit ciphertext phải bị GCM từ chối.
   - `TestPBKDF2MasterKeyAndKeyWrapping`: Kiểm tra tính nhất quán của PBKDF2-HMAC-SHA256 Master Key và bọc/mở `note_key`.

3. **Giới hạn truy cập & Phân quyền (`backend/app_test.go` — `TestNotesFlowAndAuthorization`, `TestShareAccessControl`):**
   - Chặn người dùng khác đọc/xóa ghi chú (`403 Forbidden`).
   - Giới hạn lượt xem `max_views` (`410 Gone` khi vượt lượt).
   - Bảo vệ link bằng `require_auth` (`401` khi chưa đăng nhập, `200` khi có JWT).
   - Thu hồi liên kết (`DELETE /api/share/{token}` $\rightarrow$ `404`) và từ chối liên kết hết hạn (`410 Gone`).
   - Kiểm tra `GET /api/shares` trả về `encrypted_recipient_priv` cho chủ sở hữu để khôi phục link, còn `GET /api/share/{token}` công khai không làm lộ trường này.

4. **Mã hóa đầu-cuối E2EE (`frontend/wasm-crypto/crypto_core_test.go` — `TestECDHX25519KeyExchangeAndE2EEShare`):**
   - Sinh cặp khóa ECDH X25519 cho Alice và Bob, đối chiếu khóa phiên chung khớp 100%, bọc `note_key` bằng khóa phiên và giải mã thành công nội dung ghi chú.

---

## Cách chạy kiểm thử (bằng Docker — không cần cài Go trên máy)

Tại thư mục `Lab2/project_02_test/`:

* **Windows (PowerShell):**
  ```powershell
  .\run_tests.ps1
  ```
* **Linux / macOS:**
  ```bash
  sh run_tests.sh
  ```

*(Nếu máy đã cài sẵn Go 1.23+, có thể chạy trực tiếp `go test -v ./...` tại `Lab2/frontend/wasm-crypto` và `Lab2/backend`).*
