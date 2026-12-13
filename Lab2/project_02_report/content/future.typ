#import "../settings.typ": *

#heading_wrapper(level: 1, title: "CẢI TIẾN TƯƠNG LAI")[
  Trong các phiên bản tiếp theo, nhóm đề xuất mở rộng thêm các tính năng sau để nâng cao tính bảo mật và khả năng mở rộng thực tế:
  + *Refresh Token & Thu hồi phiên chủ động:* Tách JWT thành Access Token ngắn hạn (15 phút) kết hợp Refresh Token lưu trong `HttpOnly` Cookie kèm danh sách thu hồi ở phía máy chủ khi người dùng đăng xuất hoặc phát hiện bất thường.
  + *Chia sẻ trực tiếp theo danh bạ người dùng:* Lưu trữ Public Key dài hạn (ECDH X25519) của mỗi tài khoản đã đăng ký, cho phép chia sẻ ghi chú trực tiếp cho một tài khoản cụ thể mà không cần gửi URL qua kênh ngoài.
  + *Hỗ trợ đổi mật khẩu an toàn:* Cung cấp tính năng dẫn xuất Master Key mới và thực hiện giải mã – bọc lại toàn bộ `encrypted_note_key` phía client khi người dùng thay đổi mật khẩu đăng nhập.
  + *Nâng cấp cơ sở dữ liệu:* Chuyển đổi lớp lưu trữ metadata từ tệp JSON sang SQLite hoặc PostgreSQL để hỗ trợ truy vấn phân trang và chịu tải đồng thời lớn hơn.
]
#pagebreak()
