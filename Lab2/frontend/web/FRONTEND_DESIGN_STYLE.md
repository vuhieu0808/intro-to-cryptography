# Phong Cách Thiết Kế Frontend — KTTC Fast Connector (`server`)

Tài liệu này tổng hợp hệ thống thiết kế (Design System) và các quy ước giao diện đang được áp dụng trong ứng dụng web tại thư mục `server/`.

---

## 1. Tech Stack & Nền Tảng Kỹ Thuật

- **Framework:** Next.js 16 (App Router) + React 19 + TypeScript (`package.json`)
- **Styling:** Tailwind CSS 3.4 + `clsx` + `tailwind-merge`
- **Icons:** `lucide-react`
- **Ngôn ngữ giao diện:** Tiếng Việt (`<html lang="vi">` trong `app/layout.tsx`)
- **Chế độ hiển thị:** Light Mode chuyên dụng cho môi trường vận hành & kiểm định kỹ thuật.

---

## 2. Triết Lý & Phong Cách Thẩm Mỹ (Aesthetic Direction)

Giao diện được xây dựng theo hướng **Clean Operational SaaS / Enterprise Light Mode**:

1. **Nền dịu, thẻ nổi rõ ràng:** Sử dụng nền tổng thể xanh xám nhạt (`#f4f7fb`) để làm nổi bật các khối nội dung màu trắng (`bg-white`) với viền mảnh (`border-slate-200/80`) và đổ bóng nhẹ.
2. **Phân cấp thông tin trực quan:** Ưu tiên độ rõ ràng cho dữ liệu bảng, chỉ số KPI, trạng thái máy trạm AI và kết quả kiểm định 9 bước (B1 ➔ B9).
3. **Mã hóa màu theo ngữ nghĩa (Semantic Color Coding):** Trạng thái nghiệp vụ được nhận diện ngay qua bộ màu nền nhạt + viền cùng tông + chữ đậm.

---

## 3. Hệ Thống Màu Sắc (Color Palette)

### 3.1. Màu nền & Bề mặt (Canvas & Surfaces)
| Vai trò | Giá trị / Class | Ghi chú |
| :--- | :--- | :--- |
| Background chính | `#f4f7fb` (`bg-[#f4f7fb]`) | Khai báo trong `app/globals.css` và `app/layout.tsx` |
| Card / Surface chính | `bg-white` | Dùng cho KPI card, bảng dữ liệu, modal, sidebar |
| Surface phụ / Nested box | `bg-slate-50/80`, `bg-slate-50/50` | Dùng cho ô metric phụ, input, card user footer |
| Auth Page Background | `bg-gradient-to-br from-slate-100 via-[#f4f7fb] to-blue-50` | Dùng trên trang `/login` |

### 3.2. Màu chữ (Text Hierarchy)
- **Tiêu đề chính / Số liệu lớn:** `text-slate-900`
- **Nội dung / Nhãn form:** `text-slate-700`, `text-slate-600`
- **Mô tả phụ / Subtitle:** `text-slate-500`
- **Nhãn nhỏ / Placeholder / Icon mờ:** `text-slate-400`

### 3.3. Màu thương hiệu (`brand` trong `tailwind.config.ts`)
- `brand-50`: `#eff6ff`
- `brand-100`: `#dbeafe`
- `brand-500`: `#3b82f6`
- `brand-600`: `#2563eb` (Màu chủ đạo cho nút CTA, logo `FC`, active state)
- `brand-700`: `#1d4ed8`

### 3.4. Màu ngữ nghĩa (Semantic & Status Colors)
| Trạng thái | Tông màu Tailwind | Ngữ cảnh sử dụng |
| :--- | :--- | :--- |
| **Đạt / Sẵn sàng (`PASS`, `ONLINE`)** | `emerald-50`, `emerald-100`, `emerald-200`, `emerald-500`, `emerald-600`, `emerald-700` | Badge `✓ ĐẠT`, tỷ lệ đạt ≥ 80%, máy trạm `ONLINE` |
| **Chưa đạt / Lỗi (`FAIL`, `FAILED`)** | `rose-50`, `rose-100`, `rose-200`, `rose-600`, `rose-700` | Badge `× CHƯA ĐẠT`, phiên lỗi, nút đặt lại |
| **Cảnh báo / Chờ xử lý (`PENDING`)** | `amber-50`, `amber-200`, `amber-600`, `amber-700`, `amber-800` | Thông báo lỗi xác thực, độ tin cậy trung bình (50–79%), hàng đợi |
| **Đang xử lý AI (`BUSY`)** | `purple-50`, `purple-100`, `purple-200`, `purple-600`, `purple-700` | Trạng thái Worker `BUSY` (kèm hiệu ứng `animate-ping`), icon cụm AI |
| **Ngoại tuyến / Trung tính (`OFFLINE`)** | `slate-100`, `slate-200`, `slate-400`, `slate-500` | Worker ngoại tuyến, dữ liệu trống (`—`) |

---

## 4. Typography (Hệ Thống Chữ)

- **Font chính:** `'Be Vietnam Pro'` (Google Fonts, các weight `400`, `500`, `600`, `700`, `800`, `900`), fallback `system-ui, -apple-system, sans-serif`, bật `-webkit-font-smoothing: antialiased`.
- **Font dữ liệu kỹ thuật:** `font-mono` cho địa chỉ IP, loại worker, timestamp, số đếm và `%` độ tin cậy.

### Phân cấp kiểu chữ thường dùng:
- **Page Heading (`h1`):** `text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl`
- **KPI Metric:** `text-3xl font-extrabold text-slate-900 tracking-tight`
- **Card / Section Title:** `text-sm font-extrabold text-slate-900`
- **Overline / Section Label:** `text-[11px] font-bold uppercase tracking-wider text-slate-400` (hoặc `text-xs ... text-slate-500`)
- **Subtitle / Description:** `text-sm font-medium text-slate-500`
- **Micro Badge:** `text-[10px]` hoặc `text-xs font-bold`

---

## 5. Bố Cục & Responsive (`Layout Architecture`)

### 5.1. App Shell (`app/layout.tsx` & `components/Sidebar.tsx`)
- **Desktop (`md:` trở lên):**
  - Sidebar cố định bên trái rộng `w-64` (`fixed left-0 top-0 h-screen border-r border-slate-200/80 bg-white`).
  - Spacer `hidden md:block w-64 shrink-0` để tránh đè nội dung.
  - Vùng `<main>` dùng `flex-1 overflow-y-auto p-4 sm:p-8`, nội dung bọc trong `mx-auto max-w-7xl`.
- **Mobile (`< md`):**
  - Top bar dính trên cùng (`sticky top-0 z-30 h-14 bg-white/95 backdrop-blur`) chứa logo `FC` và nút mở menu.
  - Drawer trượt ngang (`-translate-x-full` / `translate-x-0`, `duration-200 ease-out`) kèm lớp phủ `bg-slate-900/40 backdrop-blur-[1px]`.
- **Trang xác thực (`/login`, `/register`):**
  - Tự động ẩn Sidebar, căn giữa card đăng nhập/đăng ký (`max-w-md`) toàn màn hình.

### 5.2. Khoảng cách & Lưới
- Khoảng cách giữa các section trên trang: `space-y-8` hoặc `space-y-6`.
- Lưới KPI Cards: `grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4`.

---

## 6. Bo Góc, Viền & Đổ Bóng (Shape, Border & Elevation)

### 6.1. Quy ước bo góc (`Border Radius`)
- `rounded-3xl`: Khung trang đăng nhập, container/banner lớn.
- `rounded-2xl`: Card KPI, Card Worker, khối nội dung chính, Popover lọc dữ liệu, Modal.
- `rounded-xl`: Nút bấm (Button), ô nhập liệu (Input), mục điều hướng Sidebar, ô icon (`h-10 w-10` / `h-11 w-11`), node trong Stepper.
- `rounded-full`: Pill badge trạng thái (`Đạt tiêu chuẩn`, `✓ ĐẠT`, `× CHƯA ĐẠT`, `ONLINE`, `BUSY`).
- `rounded-md`: Badge phần trăm độ tin cậy (`font-mono`).

### 6.2. Viền & Đổ bóng
- Viền mặc định của card: `border border-slate-200/80`
- Đường chia nội bộ (header/footer trong card): `border-slate-100`
- Custom shadows trong `tailwind.config.ts`:
  - `shadow-soft`: `0 10px 30px rgba(15, 23, 42, 0.05)`
  - `shadow-card`: `0 14px 34px rgba(15, 23, 42, 0.07)`
  - `shadow-shell`: `0 24px 52px rgba(15, 23, 42, 0.08)`
- Nút CTA chính (`bg-blue-600`): kết hợp bóng màu `shadow-md shadow-blue-600/25` và hover `hover:bg-blue-500`.

---

## 7. Mẫu Component & Tương Tác (Component Patterns)

1. **Sidebar Nav Item (`Sidebar.tsx`):**
   - Active: `bg-blue-50 text-blue-600 font-bold border-l-4 border-blue-600 shadow-sm`
   - Inactive: `text-slate-600 hover:bg-slate-50 hover:text-slate-900`
2. **KPI Card (`KPICards.tsx`):**
   - Gồm 3 tầng: Header (label uppercase + icon box `rounded-xl`), Body (giá trị `text-3xl font-extrabold`), Footer (`border-t border-slate-100` gồm mô tả ngắn + pill badge).
   - Hiệu ứng hover: `hover:shadow-md hover:-translate-y-0.5 duration-150`.
3. **Worker Card (`WorkerCard.tsx`):**
   - Viền thay đổi theo trạng thái (`border-purple-200 ring-1 ring-purple-100` khi `BUSY`; `opacity-70 bg-slate-50/50` khi offline).
   - Badge trạng thái có chấm tròn chỉ báo (`h-1.5 w-1.5 rounded-full`), dùng `animate-ping` khi đang `BUSY`.
4. **Stepper Quy Trình 9 Bước (`StepperFlow.tsx`):**
   - Hiển thị chuỗi `B1` ➔ `B9` dạng flex-wrap với mũi tên `➔` (`text-slate-300`).
   - Mỗi bước là pill/node `rounded-xl border px-3 py-1.5 text-xs font-extrabold` màu `emerald` (✓) hoặc `rose` (×). Riêng `B6` nhúng thêm sub-badges `6A` và `6B`.
5. **Form Input & Filter Popover (`app/login/page.tsx`, `JobsTable.tsx`):**
   - Input chuẩn: `rounded-xl border border-slate-200 bg-slate-50/50 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none transition shadow-sm`.
   - Popover lọc cột bảng: `rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl animate-in fade-in zoom-in-95 duration-150`.
6. **Loading Skeletons (`RouteSkeletons.tsx`):**
   - Sử dụng `animate-pulse` với các khối giả lập `bg-slate-200`, `bg-slate-100`, `bg-slate-50` khớp đúng bố cục của từng trang (Home, Job Detail, Workers, Upload).

---

## 8. Quy Tắc Khi Mở Rộng Giao Diện Mới

- **Giữ nhất quán màu & font:** Dùng `Be Vietnam Pro`, nền `#f4f7fb`, card `bg-white rounded-2xl border-slate-200/80`, màu nhấn `blue-600`.
- **Tránh tự chế màu trạng thái mới:** Tái sử dụng đúng bộ `emerald` (đạt/online), `rose` (lỗi/chưa đạt), `amber` (chờ/cảnh báo), `purple` (AI đang xử lý), `slate` (trung tính/ngoại tuyến).
- **Đồng bộ ngôn ngữ & định dạng:** Toàn bộ nhãn UI viết bằng tiếng Việt chuẩn nghiệp vụ; thời gian/số liệu kỹ thuật dùng `font-mono` khi cần căn chỉnh cột hoặc làm nổi bật thông số.
- **Responsive mặc định:** Mọi lưới và header hành động cần có breakpoint `sm:` / `md:` / `lg:` tương thích cả mobile drawer lẫn desktop sidebar.
