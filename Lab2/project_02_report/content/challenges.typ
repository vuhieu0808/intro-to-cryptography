#import "../settings.typ": *

#heading_wrapper(level: 1, title: "THÁCH THỨC VÀ GIẢI PHÁP")[
  #heading_wrapper(level: 2, title: "Tuân thủ ngôn ngữ Go cho mật mã trên giao diện Web hiện đại")[
    - *Thách thức:* Cần xây dựng giao diện Web hiện đại bằng React nhưng vẫn tuân thủ chặt chẽ quy định chỉ sử dụng ngôn ngữ *Go* cho các thuật toán mật mã.
    - *Giải pháp:* Biên dịch trực tiếp mã nguồn mật mã Go sang WebAssembly (`crypto.wasm`) để thực thi AES-256-GCM, PBKDF2-SHA256 và ECDH X25519 ngay trên trình duyệt; React và Tailwind CSS chỉ đảm nhiệm phần hiển thị và tương tác giao diện.
  ]

  #heading_wrapper(level: 2, title: "Đồng bộ khóa ghi chú đa thiết bị theo mô hình Zero-Knowledge")[
    - *Thách thức:* Lưu khóa ghi chú (`note_key`) tại `localStorage` khiến người dùng không thể giải mã ghi chú khi chuyển sang trình duyệt hoặc thiết bị khác.
    - *Giải pháp:* Áp dụng cơ chế *Password-based Key Wrapping*: trình duyệt dùng PBKDF2-SHA256 dẫn xuất *Master Key* từ mật khẩu để mã hóa `note_key` thành `encrypted_note_key` rồi lưu lên máy chủ, vừa đồng bộ được trên mọi thiết bị vừa đảm bảo máy chủ không biết khóa giải mã.
  ]

  #heading_wrapper(level: 2, title: "Truyền khóa giải mã qua liên kết chia sẻ mà không lộ cho máy chủ")[
    - *Thách thức:* Cần gửi khóa giải mã cho người nhận qua URL chia sẻ tạm thời nhưng không được để máy chủ hay nhật ký HTTP (HTTP logs) ghi nhận khóa này.
    - *Giải pháp:* Bọc `note_key` bằng khóa phiên dùng một lần từ giao thức *ECDH X25519* và đặt khóa riêng của người nhận vào phần *URL Fragment* (`#priv=...`), đảm bảo trình duyệt không bao giờ gửi phần khóa này lên máy chủ trong HTTP request.
  ]

  #heading_wrapper(level: 2, title: "Khôi phục và sao chép lại liên kết chia sẻ đa thiết bị")[
    - *Thách thức:* Nếu chủ sở hữu quên sao chép liên kết (`#priv=...`) ngay sau khi tạo hoặc đổi sang thiết bị khác sẽ bị mất hoàn toàn đường dẫn, do máy chủ không được phép lưu khóa riêng dạng rõ.
    - *Giải pháp:* Dùng *Master Key* của chủ sở hữu mã hóa khóa riêng tạm thời (`#priv=...`) bằng AES-256-GCM thành `encrypted_recipient_priv` và `priv_nonce` lưu trên máy chủ. Dữ liệu bọc này chỉ trả về cho chủ sở hữu qua `GET /api/shares` để nút *Copy link* tại trang *Tổng quan* và *Chia sẻ E2EE* giải mã khôi phục lại URL, đồng thời ẩn hoàn toàn khỏi endpoint công khai `GET /api/share/{token}`.
  ]

  #heading_wrapper(level: 2, title: "Tương thích môi trường biên dịch Go/WASM và hot-reload trên Docker")[
    - *Thách thức:* Máy chạy thử trên Windows có thể chưa cài sẵn Go, đồng thời Vite hot-reload mặc định không nhận sự kiện sửa file thông qua Docker bind-mount volume.
    - *Giải pháp:* Đóng gói toàn bộ quy trình biên dịch Go WASM và Backend Go trong *Docker Multi-stage Build*; bật cơ chế polling (`WATCH_POLLING=true`) cho Vite và cô lập `node_modules` trong volume riêng của container.
  ]
]
#pagebreak()
