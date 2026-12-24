#import "../settings.typ": *

#heading_wrapper(level: 1, title: "TỔNG QUAN ỨNG DỤNG")[
  #heading_wrapper(level: 2, title: "Mục tiêu ứng dụng")[
    *SecureNote* là nền tảng lưu trữ và chia sẻ ghi chú bảo mật theo mô hình *Client–Server Zero-Knowledge* (đối với nội dung ghi chú và khóa giải mã), cho phép người dùng mã hóa dữ liệu (văn bản hoặc tệp tin bất kỳ như `.txt`, `.pdf`, `.docx`...) ngay tại máy khách trước khi tải lên máy chủ và chia sẻ an toàn thông qua liên kết tạm thời có kiểm soát thời hạn truy cập. Lưu ý rằng siêu dữ liệu mô tả như tiêu đề (`title`), loại tệp (`mime_type`), kích thước (`size`) và thời gian tạo (`created_at`) vẫn được lưu dạng văn bản thuần trên máy chủ để phục vụ hiển thị danh sách.

    Ứng dụng đáp ứng đầy đủ bốn trụ cột bảo mật trọng tâm của đồ án:
    - *Client-side Encryption:* Toàn bộ nội dung ghi chú được mã hóa tại trình duyệt bằng thuật toán đối xứng *AES-256-GCM* với khóa riêng cho từng ghi chú; máy chủ không bao giờ tiếp cận được nội dung gốc hay khóa giải mã.
    - *User Authentication:* Xác thực người dùng qua mật khẩu được băm bằng *Argon2id* kết hợp *Salt* ngẫu nhiên và *Pepper* phía máy chủ, quản lý phiên làm việc bằng *JWT (HS256)*.
    - *End-to-End Encryption (E2EE):* Chia sẻ ghi chú an toàn bằng giao thức trao đổi khóa *ECDH X25519* để dẫn xuất khóa phiên dùng một lần và hủy ngay sau khi giải mã.
    - *Time-sensitive Access Control:* Liên kết chia sẻ được kiểm soát chặt chẽ qua thời gian hết hạn, giới hạn số lượt xem tối đa, tùy chọn yêu cầu đăng nhập và cơ chế tự động dọn dẹp liên kết hết hạn.
  ]

  #heading_wrapper(level: 2, title: "Các chức năng đã triển khai")[
    + *Đăng ký, Đăng nhập & Mở khóa phiên:* Đăng ký tài khoản mới, đăng nhập nhận JWT, tự động dẫn xuất *Master Key* từ mật khẩu tại trình duyệt bằng PBKDF2-SHA256 và hỗ trợ màn hình mở khóa khi mở tab mới.
    + *Quản lý ghi chú mã hóa đa thiết bị:* Tạo ghi chú văn bản hoặc tải lên tệp bất kỳ; mã hóa AES-256-GCM ở client; bọc khóa ghi chú bằng Master Key để đồng bộ khi đăng nhập từ trình duyệt hoặc thiết bị khác; xem trước, tải tệp gốc và xóa ghi chú.
    + *Chia sẻ E2EE qua URL tạm thời:* Tạo liên kết chia sẻ với thời hạn (1 phút – 24 giờ), số lượt xem tối đa (1, 3, 5 hoặc không giới hạn), tùy chọn bắt buộc đăng nhập; hỗ trợ sao chép lại liên kết đa thiết bị (bọc `#priv=...` bằng Master Key), theo dõi lượt xem và hủy chia sẻ tức thì.
    + *Tự động dọn dẹp:* Tiến trình nền trên máy chủ định kỳ quét và thu hồi các liên kết đã hết hạn hoặc hết lượt truy cập.
  ]

  #heading_wrapper(level: 2, title: "Hướng dẫn biên dịch và chạy chương trình")[
    Hệ thống được đóng gói hoàn chỉnh bằng *Docker Compose*, không yêu cầu cài đặt trước Go hay Node.js trên máy chạy thử:
    - Mở terminal tại thư mục gốc dự án (nơi chứa tệp `docker-compose.yml`).
    - Thực thi lệnh biên dịch và khởi chạy toàn bộ hệ thống (Backend Go, Go WASM và Frontend React/Vite):

    ```bash
    docker compose up --build
    ```
    - Truy cập giao diện web tại `http://localhost:5173` (Backend REST API chạy tại cổng `8080`, kiểm tra trạng thái qua `http://localhost:8080/api/health`).
    - Để dừng các container khi không sử dụng, chạy lệnh:
    ```bash
    docker compose down
    ```
    - Khi phát triển giao diện trong `frontend/web/`, mã nguồn được gắn qua bind-mount kèm hot-reload tự động cập nhật trình duyệt; chỉ cần `--build` lại khi thay đổi mã Go hoặc gói thư viện.
  ]
]
#pagebreak()
