#import "../settings.typ": *

#heading_wrapper(level: 1, title: "THÁCH THỨC VÀ GIẢI PHÁP")[
  #table_wrapper(
    lang: "vi",
    columns: (auto, 1.4fr, 2fr),
    header: ("STT", "Thách thức gặp phải", "Giải pháp đã áp dụng"),
    rows: (
      (
        "Kết hợp giao diện Web hiện đại nhưng vẫn tuân thủ quy định chỉ dùng ngôn ngữ Go cho mật mã",
        "Biên dịch trực tiếp mã nguồn mật mã Go sang WebAssembly (crypto.wasm) để thực thi AES-256-GCM, PBKDF2 và ECDH X25519 ngay trên trình duyệt; React + Tailwind CSS chỉ đảm nhiệm giao diện.",
      ),
      (
        "Lưu khóa ghi chú ở localStorage khiến người dùng không thể mở ghi chú khi đổi trình duyệt hoặc thiết bị",
        "Áp dụng mô hình Password-based Key Wrapping: dùng PBKDF2-SHA256 dẫn xuất Master Key từ mật khẩu tại Client để mã hóa note_key thành encrypted_note_key lưu trên Server, vừa đồng bộ đa thiết bị vừa giữ Zero-Knowledge.",
      ),
      (
        "Truyền khóa giải mã qua URL chia sẻ tạm thời mà không làm lộ khóa cho máy chủ hoặc log HTTP",
        "Kết hợp bọc khóa bằng khóa phiên ECDH X25519 và đặt khóa riêng của người nhận vào URL Fragment (#priv=...), đảm bảo trình duyệt không bao giờ gửi khóa này trong HTTP request lên Server.",
      ),
      (
        "Môi trường Windows không cài sẵn Go và Vite hot-reload không nhận sự kiện sửa file qua Docker volume",
        "Đóng gói toàn bộ quy trình biên dịch WASM và Go Backend trong Docker Multi-stage Build; bật cơ chế polling (WATCH_POLLING=true) cho Vite và giữ nguyên node_modules trong container.",
      ),
    ),
    caption: [Tổng hợp các thách thức kỹ thuật và hướng giải quyết],
  )
]
#pagebreak()
