#import "../settings.typ": *

#heading_wrapper(level: 1, title: "CHI TIẾT CÀI ĐẶT VÀ TỐI ƯU")[
  #heading_wrapper(level: 2, title: "Xác thực người dùng (Argon2id + Salt/Pepper + JWT)")[
    Khi người dùng đăng ký, máy chủ sinh ngẫu nhiên một chuỗi `salt` (16 bytes) dùng riêng cho quá trình băm mật khẩu và một chuỗi `key_salt` (16 bytes) riêng biệt dùng cho việc dẫn xuất khóa phía client. Mật khẩu được ghép thêm biến môi trường bí mật `AUTH_PEPPER` trước khi băm bằng *Argon2id* @RFC9106Argon2 với thông số `time = 1`, `memory = 64 MiB`, `threads = 4`, độ dài khóa 32 bytes. Mức bộ nhớ 64 MiB vượt ngưỡng tối thiểu `m = 46 MiB, t = 1, p = 1` trong hướng dẫn của OWASP @OWASPPasswordStorage (lưu ý rằng tăng số luồng `p` giúp tận dụng CPU nhưng không nhất thiết làm chậm tốc độ đoán mật khẩu trên phần cứng song song). Khi đăng nhập, việc đối chiếu hash sử dụng hàm so sánh thời gian hằng số (`ConstantTimeCompare`) nhằm phòng chống tấn công đo thời gian (timing attack). Phiên làm việc được duy trì bằng *JWT* ký HMAC-SHA256 @RFC7519JWT có thời hạn 24 giờ.
  ]

  #heading_wrapper(level: 2, title: "Mã hóa phía Client và đồng bộ bằng Master Key")[
    Ngay sau khi đăng nhập thành công, *Go WASM* sử dụng thuật toán *PBKDF2-HMAC-SHA256* theo đặc tả RFC 8018 @RFC8018PBKDF2 (bản thay thế cho RFC 2898) với *100.000 vòng lặp*, kết hợp mật khẩu người dùng và `key_salt` để dẫn xuất *Master Key* (32 bytes). Giá trị 100.000 vòng hiện đang thấp hơn khuyến nghị `600.000` vòng đối với PBKDF2-HMAC-SHA256 của OWASP @OWASPPasswordStorage. Khóa này chỉ tồn tại ở phiên trình duyệt (`sessionStorage`), tuyệt đối không gửi lên máy chủ.

    Mỗi ghi chú mới được mã hóa bằng một khóa đối xứng ngẫu nhiên riêng (`note_key`, 32 bytes) theo chế độ *AES-256-GCM* @NISTSP80038D (nonce ngẫu nhiên 12 bytes và thẻ xác thực toàn vẹn 16 bytes). Sau đó, `note_key` được bọc lại bằng `Master Key` cũng qua AES-256-GCM để tạo ra `encrypted_note_key`. Nhờ cơ chế *Key Wrapping* này, người dùng có thể đăng nhập trên bất kỳ thiết bị nào để tự động giải mã nội dung ghi chú mà máy chủ không bao giờ nắm giữ bản rõ hay khóa giải mã.
  ]

  #heading_wrapper(level: 2, title: "Chia sẻ E2EE (ECDH X25519) và kiểm soát truy cập tạm thời")[
    Khi tạo liên kết chia sẻ, trình duyệt dùng Go WASM sinh cặp khóa tạm thời *(ephemeral)* trên đường cong *X25519* @RFC7748X25519 cho cả bên gửi và bên nhận, dẫn xuất *Session Key* qua phép nhân khóa ECDH kết hợp hàm băm SHA-256, rồi bọc `note_key` bằng khóa phiên này. Khóa riêng của bên nhận được gắn vào phần *URL Fragment* (`#priv=...`) của liên kết; theo đặc tả *URI Generic Syntax* (RFC 3986 §3.5) @RFC3986URI, phần sau dấu `#` chỉ được xử lý phía client và không bao giờ được trình duyệt gửi trong yêu cầu HTTP lên máy chủ.

        Để khắc phục tình trạng mất liên kết nếu chủ sở hữu quên sao chép ngay sau khi tạo (hoặc muốn sao chép lại từ một thiết bị khác), hệ thống đồng thời dùng *Master Key* của chủ sở hữu để bọc khóa riêng tạm thời này bằng AES-256-GCM (`encrypted_recipient_priv` và `priv_nonce`) rồi lưu kèm trên máy chủ. Dữ liệu bọc này chỉ được trả về qua API quản lý của chủ sở hữu (`GET /api/shares`) để nút *Copy link* tại trang *Tổng quan* và *Chia sẻ E2EE* tự giải mã và khôi phục lại đầy đủ URL `?share=<token>#priv=...`, và tuyệt đối không được trả về qua endpoint công khai `GET /api/share/{token}`.

    Trên máy chủ, mọi yêu cầu truy cập liên kết đều đi qua bộ kiểm tra tuần tự: tồn tại liên kết (các liên kết bị chủ sở hữu thu hồi sẽ bị xóa ngay lập tức và trả về mã `404`), thời gian hiện tại chưa vượt quá `expires_at`, số lượt xem hiện tại nhỏ hơn `max_views`, và xác thực JWT nếu bật cờ `require_auth`. Một tiến trình nền (goroutine) tự động quét và xóa bỏ các liên kết đã hết hạn hoặc hết lượt mỗi 30 giây.
  ]

  #heading_wrapper(level: 2, title: "Tối ưu lưu trữ và hiệu năng biên dịch")[
    - *Tách metadata và tệp nhị phân mã hóa:* Thay vì nhúng chuỗi Base64 của các tệp lớn vào một tệp JSON duy nhất (gây chậm khi đọc/ghi toàn bộ danh sách), hệ thống lưu metadata gọn nhẹ trong `notes.json` và ghi từng bản mã nhị phân xuống `blobs/<note_id>.enc`. Cách này giúp thao tác liệt kê ghi chú không phải đọc toàn bộ nội dung bản mã ngay cả khi người dùng tải lên tệp `.pdf` hoặc `.docx` dung lượng tới 25 MiB.
    - *Docker Multi-stage Build:* Cả Backend Go (`alpine:3.20`) và Frontend WASM đều dùng build đa tầng, giảm kích thước image thực thi và loại bỏ hoàn toàn yêu cầu cài đặt trình biên dịch Go trên máy người dùng cuối.
  ]
]
#pagebreak()
