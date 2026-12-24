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
          [Chặn user khác đọc/xóa ghi chú (403); xác nhận `GET /api/shares` trả về `encrypted_recipient_priv` cho chủ sở hữu nhưng `GET /api/share/{token}` ẩn hoàn toàn; chặn truy cập khi vượt `max_views` (410); chặn khi thiếu JWT với `require_auth` (401); thu hồi link (404); từ chối link hết hạn (410).],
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

    #figure_wrapper(
      lang: "vi",
      paths: "assets/test-results.png",
      width: 90%,
      caption: [Kết quả chạy kiểm thử tự động (Go WASM Crypto Core và Backend Integration Test)],
    )

    Chi tiết kết quả từng phần trong ảnh thực thi `.\run_tests.ps1`:

    - *Phần 1 - Unit Test Mật mã (`lab2-wasm`, tổng thời gian `0.365s`):*
      + `TestAESGCMEncryptDecryptAndIntegrity` (`0.00s`, PASS): Kiểm tra mã hóa/giải mã AES-256-GCM khớp bản rõ gốc, sai khóa thất bại và sửa 1 bit bản mã bị thẻ xác thực GCM từ chối.
      + `TestPBKDF2MasterKeyAndKeyWrapping` (`0.36s`, PASS): Kiểm tra tính tất định của PBKDF2-SHA256 (100.000 vòng lặp) khi dẫn xuất Master Key và bọc/mở khóa `noteKey` thành công.
      + `TestECDHX25519KeyExchangeAndE2EEShare` (`0.00s`, PASS): Kiểm tra sinh khóa ECDH X25519 cho hai bên, khóa phiên dẫn xuất trùng khớp 100% và giải mã thành công nội dung ghi chú qua khóa phiên.

    - *Phần 2 - Integration Test Backend API (`lab2-backend`, tổng thời gian `0.366s`):*
      + `TestAuthFlow` (`0.21s`, PASS): Kiểm tra đăng ký mật khẩu ngắn (`400`), đăng ký/đăng nhập hợp lệ (`201`/`200`), trùng tên (`409`), sai mật khẩu (`401`) và kiểm tra `/api/me` khi thiếu, sửa đổi (`401`) hoặc hợp lệ JWT (`200`).
      + `TestNotesFlowAndAuthorization` (`0.07s`, PASS): Kiểm tra tạo ghi chú (`201`), chặn người dùng khác đọc/xóa (`403`), chủ sở hữu đọc/xóa thành công (`200`) và trả về `404` sau khi xóa.
      + `TestShareAccessControl` (`0.07s`, PASS): Kiểm tra `GET /api/shares` trả về `encrypted_recipient_priv` cho chủ sở hữu trong khi `GET /api/share/{token}` ẩn hoàn toàn; kiểm tra giới hạn `max_views` (`410`), `require_auth` (`401`/`200`), thu hồi link (`404`) và link hết hạn (`410`).
  ]

  #heading_wrapper(level: 2, title: "Kiểm thử giao diện thực tế và kịch bản chia sẻ yêu cầu đăng nhập")[
    Bên cạnh bộ kiểm thử tự động, nhóm thực hiện kiểm thử trực tiếp trên trình duyệt Google Chrome tại `http://localhost:5173` với đầy đủ luồng đăng nhập, mã hóa tệp và chia sẻ E2EE:

    #figure_wrapper(
      lang: "vi",
      paths: "assets/ui-login.jpg",
      width: 110%,
      caption: [Giao diện Đăng nhập / Đăng ký],
    )

    Sau khi đăng nhập thành công, người dùng được chuyển vào trang *Tổng quan* để theo dõi danh sách tệp đã bọc Master Key, các liên kết đang chia sẻ và sử dụng nút *Copy link* sao chép nhanh đường dẫn:

    #figure_wrapper(
      lang: "vi",
      paths: "assets/ui-dashboard.png",
      width: 110%,
      caption: [Trang Tổng quan (Dashboard) hiển thị danh sách tệp và danh sách các liên kết chia sẻ đang hoạt động],
    )

    Tiếp theo là mục *Ghi chú & Mã hóa AES-256-GCM* cho phép nhập văn bản hoặc tải lên tệp bất kỳ để mã hóa ngay tại trình duyệt bằng Go WASM trước khi lưu lên máy chủ:

    #figure_wrapper(
      lang: "vi",
      paths: "assets/ui-notes.png",
      width: 110%,
      caption: [Trang Ghi chú & Mã hóa AES-256-GCM đồng bộ qua Master Key],
    )

    Tại mục *Chia sẻ E2EE (ECDH X25519)*, người dùng tạo liên kết chia sẻ tạm thời với thời hạn, giới hạn lượt xem, tùy chọn *Cần đăng nhập* (`require_auth`) và có thể bấm *Copy link* giải mã khóa bọc bằng Master Key để lấy lại đường dẫn bất kỳ lúc nào:

    #figure_wrapper(
      lang: "vi",
      paths: "assets/ui-share-tab.png",
      width: 110%,
      caption: [Trang Chia sẻ E2EE (ECDH X25519)],
    )

    Để kiểm chứng cơ chế kiểm soát truy cập và giải mã E2EE, đường dẫn chia sẻ (`?share=...#priv=...`) được mở trong bốn kịch bản khác nhau. Ở bước đầu tiên khi vừa truy cập đường dẫn, *cả bốn kịch bản* đều hiển thị màn hình chờ với nút *Mở & Giải mã ghi chú* nhằm tránh tiêu tốn lượt xem ngoài ý muốn khi chỉ mở trang; hệ thống chỉ gửi yêu cầu kiểm tra điều kiện truy cập (xác thực JWT, giới hạn lượt xem, thời hạn hiệu lực) lên máy chủ sau khi người dùng nhấn nút này:

    #figure_wrapper(
      lang: "vi",
      paths: "assets/ui-share-auth-ready.jpg",
      width: 110%,
      caption: [Màn hình chờ ban đầu khi mở liên kết chia sẻ (áp dụng chung cho cả 4 kịch bản trước khi bấm nút kiểm tra)],
    )

    #heading_wrapper(level: 3, title: "Kịch bản 1: Truy cập liên kết yêu cầu đăng nhập khi chưa đăng nhập")[
      Sau khi bấm *Mở & Giải mã ghi chú* trên phiên ẩn danh chưa đăng nhập, máy chủ từ chối cấp dữ liệu mã hóa (`401 Unauthorized`) và giao diện hiển thị thông báo *"Liên kết này yêu cầu đăng nhập để truy cập"* kèm nút điều hướng đăng nhập.

      #figure_wrapper(
        lang: "vi",
        paths: "assets/ui-share-unauth.jpg",
        width: 110%,
        caption: [Kết quả sau khi bấm nút ở phiên chưa đăng nhập: bị chặn truy cập (401 Unauthorized)],
      )
    ]

    #heading_wrapper(level: 3, title: "Kịch bản 2: Truy cập hợp lệ và giải mã E2EE thành công")[
      Khi mọi điều kiện kiểm soát đều thỏa mãn (bao gồm trường hợp liên kết không bật yêu cầu đăng nhập, hoặc liên kết có bật yêu cầu đăng nhập và người nhận đã đăng nhập với JWT hợp lệ như phiên `vuhieu`), sau khi bấm *Mở & Giải mã ghi chú*, máy chủ trả về bản mã và `encrypted_note_key`. Go WASM dùng khóa riêng trong `#priv=...` dẫn xuất Session Key để giải mã thành công tệp gốc (`Lượt xem: 1/5`), cho phép tải file về máy và hủy khóa phiên ngay sau đó.

      #figure_wrapper(
        lang: "vi",
        paths: "assets/ui-share-decrypted.jpg",
        width: 110%,
        caption: [Kết quả khi mọi điều kiện thỏa mãn: giải mã E2EE thành công, hủy khóa phiên và cập nhật lượt xem (1/5)],
      )
    ]

    #heading_wrapper(level: 3, title: "Kịch bản 3: Vượt quá giới hạn lượt xem tối đa (max_views)")[
      Khi liên kết đã đạt đủ số lượt xem quy định (nhưng tiến trình dọn dẹp 30 giây chưa quét tới), máy chủ trả về mã `410 Gone` cùng thông báo *"Liên kết đã đạt giới hạn số lượt xem tối đa"*.

      #figure_wrapper(
        lang: "vi",
        paths: "assets/ui-share-max-views.jpg",
        width: 110%,
        caption: [Truy cập liên kết khi đã đạt giới hạn số lượt xem tối đa (410 Gone)],
      )
    ]

    #heading_wrapper(level: 3, title: "Kịch bản 4: Liên kết đã hết hạn hoặc bị xóa / thu hồi")[
      Khi liên kết hết thời hạn (đã bị tiến trình nền dọn dẹp) hoặc chủ sở hữu bấm *Hủy chia sẻ*, máy chủ trả về `404 Not Found` với thông báo *"Liên kết chia sẻ không tồn tại hoặc đã bị xóa"*.

      #figure_wrapper(
        lang: "vi",
        paths: "assets/ui-share-deleted.jpg",
        width: 110%,
        caption: [Truy cập liên kết đã hết hạn bị dọn dẹp hoặc đã bị chủ sở hữu hủy chia sẻ (404 Not Found)],
      )
    ]
  ]

  #heading_wrapper(level: 2, title: "Lệnh thực thi kiểm thử và xác minh biên dịch")[
    Bộ kiểm thử tự động có thể chạy trực tiếp qua Docker (không cần cài đặt Go trên máy) từ thư mục `project_02_test/`:

    - *Trên Windows (PowerShell):*
    ```powershell
    cd project_02_test
    .\run_tests.ps1
    ```

    - *Trên Linux / macOS:*
    ```bash
    cd project_02_test
    sh run_tests.sh
    ```

    Hai script trên tự động khởi chạy container `golang:1.23-alpine` để thực hiện lần lượt:
    - *Bước 1 (Go WASM Crypto Core):* Chạy `go test -v ./...` và biên dịch thử nghiệm WebAssembly (`GOOS=js GOARCH=wasm go build -o /tmp/crypto.wasm .`) trong `frontend/wasm-crypto/`.
    - *Bước 2 (Backend API):* Chạy `go mod tidy && go test -v ./...` trong `backend/`.

    *Trường hợp máy đã cài sẵn Go 1.23+:* Có thể chạy trực tiếp từng lệnh sau:
    ```bash
    # Unit test lõi mật mã & biên dịch WASM
    cd frontend/wasm-crypto && go test -v ./... && GOOS=js GOARCH=wasm go build -o ../web/public/crypto.wasm .

    # Integration test Backend API
    cd ../../backend && go test -v ./...
    ```
  ]
]
#pagebreak()