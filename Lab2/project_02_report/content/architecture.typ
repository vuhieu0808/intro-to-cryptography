#import "../settings.typ": *

#heading_wrapper(level: 1, title: "THIẾT KẾ VÀ KIẾN TRÚC")[
  #heading_wrapper(level: 2, title: "Kiến trúc tổng thể hệ thống")[
    Để đảm bảo yêu cầu chỉ sử dụng ngôn ngữ *Go* cho các thuật toán mật mã nhưng vẫn mang lại trải nghiệm giao diện web hiện đại, hệ thống áp dụng kiến trúc *3 tầng* kết hợp *Go WebAssembly (WASM)*:
    - *Tầng Client Browser:* Giao diện viết bằng React + Tailwind CSS đóng vai trò thu nhận thao tác người dùng và hiển thị kết quả; toàn bộ xử lý mật mã (PBKDF2, AES-256-GCM, ECDH X25519) được thực thi bởi tệp nhị phân `crypto.wasm` biên dịch từ mã nguồn Go.
    - *Tầng Backend (Go REST API):* Cung cấp các endpoint xác thực, lưu trữ bản mã và kiểm soát truy cập liên kết tạm thời. Máy chủ hoàn toàn không biết mật khẩu gốc, Master Key hay khóa giải mã ghi chú.
    - *Tầng Lưu trữ (Docker Volume):* Tách biệt siêu dữ liệu (`users.json`, `notes.json`, `shares.json`) và các tệp bản mã nhị phân (`blobs/*.enc`) với quyền truy cập giới hạn.

    #figure_wrapper(
      lang: "vi",
      paths: "assets/diagram-architecture.svg",
      width: 115%,
      caption: [Sơ đồ kiến trúc tổng thể hệ thống SecureNote],
    )
  ]

  #heading_wrapper(level: 2, title: "Công nghệ và thư viện sử dụng")[
    #table_wrapper(
      lang: "vi",
      columns: (auto, 1.4fr, 0.9fr, 2fr),
      header: ("STT", "Thành phần / Thư viện", "Phiên bản", "Vai trò trong hệ thống"),
      rows: (
        ("Go (golang:1.23-alpine)", "1.23", "Ngôn ngữ Backend REST API và lõi mật mã WebAssembly"),
        ("golang.org/x/crypto", "v0.31.0", "Cài đặt thuật toán băm mật khẩu Argon2id"),
        ("github.com/golang-jwt/jwt/v5", "v5.2.1", "Tạo và xác thực JSON Web Token (HS256)"),
        ("Go Standard Library (crypto/*)", "1.23", "AES-256-GCM, ECDH X25519, SHA-256, HMAC, CSPRNG"),
        ("Node.js (node:22-alpine)", "22", "Môi trường build và chạy Vite dev server cho UI"),
        ("React & Vite", "18.3.1 / 6.0.0", "Xây dựng giao diện người dùng và proxy API"),
        ("Tailwind CSS & Lucide React", "3.4.17 / 1.91.0", "Hệ thống styling sáng và bộ biểu tượng giao diện"),
        ("Docker & Docker Compose", "29.x", "Đóng gói, biên dịch đa tầng và vận hành đồng bộ"),
      ),
      caption: [Danh sách công nghệ, thư viện và phiên bản sử dụng],
    )
  ]

  #heading_wrapper(level: 2, title: "Sơ đồ luồng hoạt động")[
    #figure_wrapper(
      lang: "vi",
      paths: "assets/diagram-seq-auth.svg",
      width: 115%,
      caption: [Luồng đăng ký, đăng nhập và dẫn xuất Master Key phía Client],
    )

    #figure_wrapper(
      lang: "vi",
      paths: "assets/diagram-seq-notes-crypto.svg",
      width: 115%,
      caption: [Luồng mã hóa khi tải lên và giải mã tệp tin ghi chú phía Client],
    )

    #figure_wrapper(
      lang: "vi",
      paths: "assets/diagram-seq-e2ee-share.svg",
      width: 115%,
      caption: [Luồng chia sẻ ghi chú E2EE bằng ECDH X25519 và kiểm soát thời hạn],
    )
  ]
]
#pagebreak()
