#import "../settings.typ": *

#heading_wrapper(level: 1, title: "KIỂM THỬ HỆ THỐNG")[
  #heading_wrapper(level: 2, title: "Phương pháp và công cụ kiểm thử")[
    Hệ thống được kiểm thử tự động hoàn toàn bằng framework chuẩn `testing` của Go và gói `net/http/httptest`, thực thi thông qua container `golang:1.23-alpine` qua script `project_02_test/run_tests.ps1`. Dữ liệu kiểm thử của từng test case được cô lập trong thư mục tạm (`t.TempDir()`) để đảm bảo tính độc lập và lặp lại chính xác.
  ]

  #heading_wrapper(level: 2, title: "Kết quả kiểm thử theo 4 nhóm yêu cầu")[
    #table_wrapper(
      lang: "vi",
      columns: (auto, 1.45fr, 1.95fr, auto),
      header: ("STT", "Nhóm kiểm thử", "Các kịch bản đã kiểm chứng", "Kết quả"),
      rows: (
        (
          [Xác thực \ #text(size: 8.5pt)[`TestAuthFlow`]],
          [Đăng ký hợp lệ (201), mật khẩu ngắn (400), trùng tên (409), sai mật khẩu (401), `/api/me` thiếu hoặc giả mạo JWT (401), JWT hợp lệ (200).],
          align(center)[Đạt],
        ),
        (
          [Mã hóa / Giải mã \ #text(size: 8pt)[`TestAESGCMEncrypt`#sym.zws`DecryptAndIntegrity` \ `TestPBKDF2MasterKey`#sym.zws`AndKeyWrapping`]],
          [AES-256-GCM giải mã khớp dữ liệu gốc; sai khóa thất bại; sửa 1 bit ciphertext bị GCM từ chối; PBKDF2 Master Key nhất quán và bọc/mở khóa thành công.],
          align(center)[Đạt],
        ),
        (
          [Giới hạn truy cập \ #text(size: 8pt)[`TestNotesFlowAnd`#sym.zws`Authorization` \ `TestShareAccessControl`]],
          [Chặn user khác đọc/xóa ghi chú (403); chặn truy cập khi vượt `max_views` (410); chặn khi thiếu JWT với `require_auth` (401); thu hồi link (404); từ chối link hết hạn (410).],
          align(center)[Đạt],
        ),
        (
          [Mã hóa đầu-cuối \ #text(size: 8pt)[`TestECDHX25519Key`#sym.zws`ExchangeAndE2EEShare`]],
          [Sinh cặp khóa ECDH X25519 cho Alice và Bob, đối chiếu khóa phiên chung khớp 100%, bọc và giải mã thành công nội dung ghi chú qua khóa phiên.],
          align(center)[Đạt],
        ),
      ),
      caption: [Tổng hợp các kịch bản kiểm thử tự động trong project_02_test],
    )
  ]
]
#pagebreak()