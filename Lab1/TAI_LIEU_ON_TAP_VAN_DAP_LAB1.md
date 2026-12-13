# TÀI LIỆU ÔN TẬP VẤN ĐÁP ĐỒ ÁN LAB 1: SỐ NGUYÊN TỐ & TRAO ĐỔI KHÓA DIFFIE-HELLMAN
**Môn học:** Nhập môn Mã hóa Mật mã (Cryptography)  
**Bộ môn:** Công nghệ Tri thức – Khoa Công nghệ Thông tin – Trường ĐH Khoa học Tự nhiên, ĐHQG-HCM  
**Mục tiêu tài liệu:** Cung cấp toàn bộ kiến thức cốt lõi từ toán học lý thuyết, bản chất giải thuật, chi tiết cài đặt mã nguồn C++ đến bộ câu hỏi vấn đáp chuyên sâu (kèm bẫy thường gặp) giúp sinh viên tự tin đạt điểm tối đa khi bảo vệ đồ án.

---

## MỤC LỤC TỔNG QUAN
1. **Bản đồ mã nguồn & Phân công vai trò từng module**
2. **Kiến trúc Số lớn (`BigInt<N>`) & Xử lý số học mức nhị phân**
3. **Hệ thống toán tử Số dư an toàn (`modular.hpp`)**
4. **Kiểm tra nguyên tố Miller-Rabin & Sinh Safe Prime**
5. **Bản chất tính ngẫu nhiên & CSPRNG (SHAKE128 / getrandom)**
6. **Giao thức trao đổi khóa Diffie-Hellman & Chọn phần tử sinh $g$**
7. **BỘ CÂU HỎI VẤN ĐÁP MÔ PHỎNG (30+ CÂU KÈM ĐÁP ÁN MẪU)**
   - *Phần A: Câu hỏi bản chất toán học & mật mã*
   - *Phần B: Câu hỏi soi code & kỹ thuật cài đặt*
   - *Phần C: Câu hỏi bẫy, bảo mật thực tế & lỗ hổng*
   - *Phần D: Câu hỏi tối ưu hiệu năng & mở rộng kiến trúc*
8. **Checklist "Phản xạ 30 giây" trước bàn thi vấn đáp**

---

## 1. BẢN ĐỒ MÃ NGUỒN & PHÂN CÔNG VAI TRÒ TỪNG MODULE

```
src/
├── bigint.hpp         # Cấu trúc BigInt<N> biểu diễn số lớn mảng tĩnh uint64_t
├── modular.hpp        # Các phép toán số học mô-đun an toàn (Mod, AddMod, MulMod, ExpMod)
├── dh.hpp             # Giao thức DH: modular_exponentiation, generate_safe_prime, generate_private_key, generate_generator
├── utils/
│   └── prime.hpp      # Bảng 168 số nguyên tố nhỏ (< 1000), sàng lọc số nhỏ, thuật toán Miller-Rabin
├── lib/
│   ├── fips202.h/.c   # Chuẩn NIST FIPS 202: Hàm băm Keccak, SHAKE128 XOF
│   └── prng.h/.cpp    # Giao diện PRNG an toàn: lấy entropy kernel qua getrandom(), mở rộng bằng SHAKE128
├── main.cpp           # Luồng thực thi chính kiểm thử trao đổi khóa 512-bit, đo thời gian
└── test/              # Bộ unit tests cho từng thành phần
    ├── bigintTest.cpp  # Test cộng, trừ, so sánh, dịch bit, xuất số thập phân
    ├── modularTest.cpp # Test các phép toán mô-đun và mô phỏng DH số nhỏ
    ├── primeTest.cpp   # Test chuyên sâu Miller-Rabin với số nhỏ, số Carmichael, semiprime lớn
    └── dhTest.cpp      # Test sinh Safe Prime 64-bit và 512-bit
```

---

## 2. KIẾN TRÚC SỐ LỚN (`BigInt<N>`) & XỬ LÝ NHỊ PHÂN

### 2.1. Cấu trúc dữ liệu & Biểu diễn bộ nhớ
- **Định nghĩa:** `template<size_t N> struct BigInt`
- **Cơ số (Limb size):** `BASE = 64` (mỗi từ dùng kiểu nguyên `uint64_t`).
- **Thứ tự lưu trữ (Endianness):** **Little-Endian ở mức từ (Word-level)**:
  - `digits[0]`: Chứa 64 bit có trọng số thấp nhất (Least Significant Word - LSW).
  - `digits[N - 1]`: Chứa 64 bit có trọng số cao nhất (Most Significant Word - MSW).
  - Giá trị toán học: $X = \sum_{i=0}^{N-1} \text{digits}[i] \times 2^{64i}$.
- **Kích thước sử dụng:**
  - `using uint512_t = BigInt<8>`: $8 \times 64 = 512$ bit (64 bytes).
  - `using uint1024_t = BigInt<16>`: $16 \times 64 = 1024$ bit (128 bytes).
  - Cố định dung lượng lúc biên dịch (Stack-allocated), **không cấp phát động (heap allocation)** $\rightarrow$ cache locality cực cao, tốc độ truy cập nhanh, không lo rò rỉ bộ nhớ (memory leak).

### 2.2. Xử lý tràn số trong Phép cộng (`+=`) và Phép trừ (`-=`)
- **Phép cộng (`+=`):**
  - Cần cộng hai số `uint64_t` và cộng thêm `carry` (0 hoặc 1). Kết quả tối đa: $(2^{64} - 1) + (2^{64} - 1) + 1 = 2^{65} - 1$ (cần 65 bit).
  - **Giải pháp:** Sử dụng kiểu số 128-bit mở rộng của GCC/Clang: `__uint128_t`.
  ```cpp
  __uint128_t carry = 0;
  for (size_t i = 0; i < N; ++i) {
      __uint128_t sum = static_cast<__uint128_t>(digits[i]) + rhs.digits[i] + carry;
      digits[i] = static_cast<uint64_t>(sum);
      carry = sum >> BASE; // Dịch 64 bit để lấy bit nhớ
  }
  ```
- **Phép trừ (`-=`):**
  - Giả định toán hạng bị trừ luôn $\ge$ toán hạng trừ.
  - Sử dụng `__int128_t` có dấu để phát hiện khi `diff < 0`:
  ```cpp
  __int128_t borrow = 0;
  for (size_t i = 0; i < N; ++i) {
      __int128_t diff = static_cast<__int128_t>(digits[i]) - rhs.digits[i] - borrow;
      if (diff < 0) {
          borrow = 1;
          diff += (static_cast<__int128_t>(1) << BASE); // Vay mượn 2^64
      } else {
          borrow = 0;
      }
      digits[i] = static_cast<uint64_t>(diff);
  }
  ```

### 2.3. Thao tác dịch bit (`<<=`, `>>=`)
- Tách độ dịch `shift` thành 2 phần:
  - `whole_shift = shift / 64`: Dịch nguyên số limb.
  - `bit_shift = shift % 64`: Dịch lẻ các bit bên trong limb.
- Khi dịch bit lẻ, cần ghép các bit bị tràn từ limb liền kề bằng phép toán OR:
  ```cpp
  new_value = digits[i - whole_shift] << bit_shift;
  if (bit_shift > 0 && i - whole_shift > 0) {
      new_value |= digits[i - whole_shift - 1] >> (64 - bit_shift);
  }
  ```

### 2.4. Xuất chuỗi thập phân (`to_dec_string`)
- Vì số lớn lưu ở hệ nhị phân (cơ số $2^{64}$), muốn in ra hệ thập phân cần thực hiện phép chia liên tiếp cho 10.
- Hàm `uint64_t div_small(uint64_t v)`: Thực hiện phép chia dài (Long division) từ limb cao nhất (`digits[N-1]`) xuống limb thấp nhất (`digits[0]`). Tại mỗi bước:
  $$\text{cur} = (\text{rem} \ll 64) \mid \text{digits}[i]; \quad \text{digits}[i] = \text{cur} / v; \quad \text{rem} = \text{cur} \% v;$$
- Thuật toán `to_dec_string`: Lặp chia cho 10 cho đến khi số bằng 0, gom các số dư `rem + '0'` rồi đảo ngược chuỗi (`std::reverse`).

---

## 3. HỆ THỐNG TOÁN TỬ SỐ DƯ AN TOÀN (`modular.hpp`)

> [!IMPORTANT]
> Đây là trọng tâm kỹ thuật của bài lab dựa trên tài liệu `pseudocode-modular-operation.pdf`. Toàn bộ các hàm đều được thiết kế để **không bao giờ bị tràn số vượt quá dung lượng $N \times 64$ bit** của `BigInt<N>`.

### 3.1. Phép cộng rút gọn `addReduced(x, y, m)`
- **Điều kiện tiên quyết:** $0 \le x < m$ và $0 \le y < m$.
- **Vấn đề:** Nếu $x, y$ gần sát $2^{512}-1$, phép cộng $x + y$ có thể tràn bit thứ 513, làm mất bit cao nhất và sai kết quả.
- **Giải thuật tránh tràn:**
  $$x + y \ge m \iff x \ge m - y$$
  - Vì $y < m \implies m - y > 0$, phép trừ $m - y$ luôn an toàn (không bị âm).
  - Nếu $x \ge m - y$: Ta tính $(x + y) - m$ dưới dạng **$x - (m - y)$**. Cả $m - y$ và phép trừ tiếp theo đều không bao giờ tràn 512 bit!
  - Nếu $x < m - y \iff x + y < m$: Tổng chắc chắn $< m \le 2^{512}-1$, cộng trực tiếp $x + y$ không lo tràn.
```cpp
template<size_t N>
BigInt<N> addReduced(const BigInt<N> &x, const BigInt<N> &y, const BigInt<N> &m) { 
    if (x >= m - y) return x - (m - y);
    return x + y;
}
```

### 3.2. Phép lấy dư `Mod(a, m)` (Binary Long Division Modulo)
- Nếu $a < m$, trả về $a$ ngay.
- Nếu $a \ge m$, ta xem số $a$ dưới dạng nhị phân $k$ bit: $a = \sum_{i=0}^{k-1} b_i 2^i$.
- Duyệt từ bit cao nhất $k-1$ về bit 0 (theo lược đồ Horner):
  $$\text{rem}_{\text{new}} = (2 \times \text{rem} + b_i) \bmod m$$
- Phép nhân đôi $(2 \times \text{rem}) \bmod m$ tương đương $(\text{rem} + \text{rem}) \bmod m$ $\rightarrow$ gọi `addReduced(rem, rem, m)`.
- Phép cộng bit $b_i$ nếu $b_i = 1$ $\rightarrow$ gọi `addReduced(rem, 1, m)`.
- **Ưu điểm vượt trội:** Hoàn toàn không cần cài đặt thuật toán chia số lớn tổng quát (như Knuth Algorithm D) mà vẫn tính được $a \bmod m$ chính xác 100%!

### 3.3. Phép nhân mô-đun `MulMod(x, y, m)` (Double-and-Add)
- **Vấn đề:** Nhân hai số 512-bit $x \times y$ sẽ tạo ra kết quả 1024-bit. Kiểu dữ liệu `BigInt<8>` chỉ có 512-bit nên không thể chứa trực tiếp tích $x \times y$.
- **Giải thuật:** Biểu diễn $y = \sum_{i=0}^{k-1} y_i 2^i$.
  $$x \times y \bmod m = \left( \sum_{i=0}^{k-1} y_i (x \cdot 2^i \bmod m) \right) \bmod m$$
- Thuật toán lặp qua từng bit $i$ của $y$:
  - Nếu $y_i == 1$: $\text{res} = \text{addReduced}(\text{res}, x_{\text{mod}}, m)$
  - Cập nhật số hạng nhân đôi cho bước tiếp theo: $x_{\text{mod}} = \text{addReduced}(x_{\text{mod}}, x_{\text{mod}}, m)$
- **Độ phức tạp:** $O(k)$ phép cộng số lớn, với $k = 512$.

### 3.4. Phép lũy thừa mô-đun `ExpMod(x, y, m)` (Square-and-Multiply)
- Tính $x^y \bmod m$ phục vụ bài toán Diffie-Hellman.
- Tìm vị trí bit 1 cao nhất của số mũ $y$ (biến `highest_bit`).
- Duyệt từ bit 0 đến `highest_bit`:
  - Nếu $y_i == 1$: $\text{res} = \text{MulMod}(\text{res}, \text{base}, m)$
  - Bình phương cơ số: $\text{base} = \text{MulMod}(\text{base}, \text{base}, m)$
- **Độ phức tạp:** $O(t)$ phép nhân mô-đun, với $t$ là số bit của $y$ ($t \le 512$).

---

## 4. KIỂM TRA NGUYÊN TỐ MILLER-RABIN & SINH SAFE PRIME

### 4.1. So sánh các giải thuật kiểm tra nguyên tố
| Giải thuật | Cơ sở lý thuyết | Ưu điểm | Nhược điểm trong đồ án |
| :--- | :--- | :--- | :--- |
| **Trial Division (Chia thử)** | Thử chia từ $2$ đến $\sqrt{n}$ | Kết quả tất định (100% đúng) | Với số 512-bit, $\sqrt{n} \approx 2^{256}$, vũ trụ nổ tung trước khi chạy xong. |
| **Fermat Primality Test** | $a^{n-1} \equiv 1 \pmod n$ | Chạy nhanh qua lũy thừa mô-đun | **Bị lừa bởi số Carmichael** (hợp số nhưng thỏa định lý Fermat với mọi $a$ nguyên tố cùng nhau với $n$). |
| **Miller-Rabin** | Phân tích $n-1 = 2^s \cdot d$, kiểm tra căn bậc 2 không tầm thường của 1 | **Cực nhanh, phát hiện 100% số Carmichael**, xác suất sai số giảm theo hàm mũ $4^{-k}$ | Thuật toán xác suất (Probabilistic). |
| **AKS** | Đẳng thức đa thức $(x-a)^n \equiv (x^n-a) \pmod n$ | Tất định trong thời gian đa thức | Hằng số ẩn rất lớn, cực kỳ chậm trong thực tế. |

### 4.2. Cơ chế toán học của Miller-Rabin (Non-trivial square roots of 1)
- **Định lý:** Trong trường hữu hạn $\mathbb{Z}_p$ ($p$ là số nguyên tố), phương trình $x^2 \equiv 1 \pmod p \iff (x-1)(x+1) \equiv 0 \pmod p$ **chỉ có đúng 2 nghiệm tầm thường (trivial roots): $x \equiv 1$ hoặc $x \equiv -1 \pmod p$**.
- Nếu $n$ là hợp số, phương trình $x^2 \equiv 1 \pmod n$ có thể có **nghiệm không tầm thường (non-trivial square roots)**, tức tồn tại $x \not\equiv \pm 1 \pmod n$ mà $x^2 \equiv 1 \pmod n$.
- **Các bước thực hiện:**
  1. Phân tích $n - 1 = 2^s \cdot d$ với $d$ lẻ (bằng cách đếm số bit 0 ở cuối của $n-1$).
  2. Chọn ngẫu nhiên cơ số $a \in [2, n - 2]$.
  3. Tính $x = a^d \bmod n$. Nếu $x = 1$ hoặc $x = n - 1 \implies$ Vượt qua vòng này (probably prime).
  4. Lặp bình phương $s - 1$ lần: $x = x^2 \bmod n$:
     - Nếu $x = n - 1 \implies$ Vượt qua vòng này (vì bước tiếp theo bình phương chắc chắn ra 1).
     - Nếu $x = 1$ mà bước trước đó $x \ne n-1 \implies$ **Bắt quả tang căn bậc hai không tầm thường của 1 $\implies$ Khẳng định 100% $n$ là hợp số (Composite)!**
  5. Nếu sau $s-1$ lần bình phương mà vẫn không chạm tới $n-1 \implies n$ là hợp số.

### 4.3. Đánh giá xác suất sai số
- Với một hợp số $n$, số lượng cơ số $a$ đánh lừa được Miller-Rabin tối đa là $\frac{1}{4}(n-1)$.
- Do đó, xác suất một hợp số vượt qua $k$ vòng kiểm tra độc lập bị chặn trên bởi:
  $$P(\text{lỗi}) \le \left(\frac{1}{4}\right)^k = 2^{-2k}$$
- Với **$k = 20$ vòng** (mặc định trong code):
  $$P(\text{lỗi}) \le 2^{-40} \approx 9.09 \times 10^{-13}$$
- Xác suất này nhỏ hơn xác suất xảy ra lỗi phần cứng do tia vũ trụ bắn vào thanh RAM máy tính $\rightarrow$ an toàn tuyệt đối trong thực tế.

### 4.4. Tối ưu bằng Sàng lọc số nguyên tố nhỏ (`isPrimeForSmallPrimes`)
- Trong `prime.hpp` lưu mảng `SMALL_PRIMES[168]` gồm các số nguyên tố từ $2$ đến $997$.
- Dùng `div_small` kiểm tra nếu $n$ chia hết cho bất kỳ số nào trong 168 số này.
- **Hiệu quả:** Loại bỏ được khoảng **$80\%$ đến $85\%$ hợp số ngẫu nhiên** ngay lập tức mà không phải tốn tài nguyên chạy lũy thừa mô-đun của Miller-Rabin!

### 4.5. Safe Prime là gì? Tại sao cần Safe Prime?
- Số nguyên tố an toàn $p$ thỏa mãn:
  $$p = 2q + 1 \quad \text{với } q \text{ cũng là số nguyên tố (Sophie Germain Prime)}$$
- **Quy trình sinh Safe Prime 512-bit trong `generate_safe_prime`:**
  1. Sinh ngẫu nhiên số $q$ có đúng 511-bit (ép bit cao nhất $= 1$ và bit thấp nhất $= 1$ để $q$ lẻ).
  2. Tính $p = 2q + 1$ (khi đó $p$ có đúng 512-bit).
  3. Lọc số nhỏ cho cả $q$ và $p$. Nếu một trong hai chia hết cho số nhỏ $\rightarrow$ Bỏ qua ngay.
  4. Chạy Miller-Rabin cho $q$. Nếu $q$ là hợp số $\rightarrow$ Bỏ qua.
  5. Chạy Miller-Rabin cho $p$. Nếu $p$ là số nguyên tố $\rightarrow$ Trả về $p$.

---

## 5. TÍNH NGẪU NHIÊN & CSPRNG (SHAKE128 / GETRANDOM)

### 5.1. Phân loại Bộ sinh số ngẫu nhiên
1. **TRNG (True Random Number Generator):** Lấy từ hiện tượng vật lý hỗn loạn (nhiễu nhiệt vi mạch, jitter đồng hồ, phóng xạ). Không thể đoán trước nhưng tốc độ chậm.
2. **PRNG thông thường (`rand()`, `std::mt19937` Mersenne Twister):** Thuật toán thuần túy, nhanh, nhưng **hoàn toàn không an toàn trong mật mã**. Nếu biết một vài đầu ra liên tiếp, kẻ tấn công có thể khôi phục trạng thái nội bộ và dự đoán toàn bộ các số ngẫu nhiên tiếp theo.
3. **CSPRNG (Cryptographically Secure PRNG):** Thỏa mãn tính chất **Next-bit Unpredictability** (không thể dự đoán bit thứ $k+1$ dù biết toàn bộ $k$ bit trước) và **State Compromise Resilience**.

### 5.2. Cách triển khai CSPRNG trong bài lab
- **Bước 1 (Thu thập Entropy thực):** Hàm `randombytes()` gọi system call `getrandom()` của nhân Linux (`<sys/random.h>`) để lấy 32 byte hạt giống (seed) hoàn toàn ngẫu nhiên từ Hardware Entropy Pool của OS.
- **Bước 2 (Mở rộng dòng giả ngẫu nhiên - Keccak Sponge Construction):**
  - Sử dụng hàm băm mở rộng **SHAKE128 (XOF - Extendable Output Function)** thuộc họ SHA-3 (FIPS 202).
  - Trạng thái bọt biển gồm 1600 bit (25 phần tử `uint64_t`).
  - Giai đoạn **Absorb (Hấp thụ):** Đưa 32 byte seed vào trạng thái bọt biển thông qua các hoán vị $f = \text{Keccak-f}[1600]$ (24 vòng biến đổi $\theta, \rho, \pi, \chi, \iota$).
  - Giai đoạn **Squeeze (Vắt):** Vắt ra dòng byte ngẫu nhiên vô hạn theo nhu cầu (`prng_next_u64`).

### 5.3. Kỹ thuật Rejection Sampling trong `randomBigIntInRange`
- Muốn chọn một số ngẫu nhiên trong khoảng $[min, max]$, đặt khoảng giá trị là $range = max - min + 1$.
- **Lỗi phổ biến (Modulo Bias):** Lấy `random_u64() % range` sẽ làm một số giá trị xuất hiện nhiều hơn nếu kích thước nguồn không chia hết cho `range`.
- **Giải pháp chuẩn:**
  1. Tính số bit cần thiết để biểu diễn $range$ (biến `bit_length`).
  2. Dùng `randomBigIntWithMaxBitLength` sinh ra số $u$ ngẫu nhiên đúng `bit_length` bit.
  3. **Nếu $u \ge range$: Loại bỏ và sinh lại (Rejection sampling).**
  4. Trả về $u + min$.
  $\implies$ Đảm bảo phân phối xác suất đều tuyệt đối trên từng phần tử.

---

## 6. GIAO THỨC TRAO ĐỔI KHÓA DIFFIE-HELLMAN & ỨNG DỤNG THỰC TẾ

### 6.1. Nguyên lý toán học của Diffie-Hellman
- **Tham số công khai chung:** Số nguyên tố an toàn $p$ (512-bit) và phần tử sinh $g$ của nhóm $\mathbb{Z}_p^*$.
- **Các bước trao đổi:**
  1. Alice chọn khóa riêng $a \in [2, p - 2]$. Tính khóa công khai $A = g^a \bmod p$.
  2. Bob chọn khóa riêng $b \in [2, p - 2]$. Tính khóa công khai $B = g^b \bmod p$.
  3. Alice và Bob gửi công khai $A$ và $B$ cho nhau.
  4. Alice tính bí mật chung: $s_{\text{Alice}} = B^a \bmod p = (g^b)^a \bmod p = g^{ab} \bmod p$.
  5. Bob tính bí mật chung: $s_{\text{Bob}} = A^b \bmod p = (g^a)^b \bmod p = g^{ab} \bmod p$.
  $\implies s_{\text{Alice}} = s_{\text{Bob}} = g^{ab} \bmod p$.

```
   Alice (Khóa riêng a)                          Bob (Khóa riêng b)
          │                                              │
          │────── Khóa công khai A = g^a mod p ─────────>│
          │<───── Khóa công khai B = g^b mod p ──────────│
          │                                              │
[Tính: s = B^a mod p]                          [Tính: s = A^b mod p]
          └─────────── Bí mật chung s = g^(ab) mod p ────┘
```

- **Cơ sở an toàn:** Dựa trên độ khó của bài toán **Logarit rời rạc (DLP - Discrete Logarithm Problem)**: Cho biết $p, g$ và $A = g^a \bmod p$, không có thuật toán thời gian đa thức nào tìm lại được $a$.
- Kẻ tấn công thụ động (Passive Eve) quan sát đường truyền chỉ thấy $(p, g, A, B)$, muốn tìm $g^{ab} \bmod p$ phải giải bài toán **Computational Diffie-Hellman (CDH)**.

### 6.2. Thuật toán chọn Phần tử sinh $g$ (`generate_generator`)
- Theo định lý Lagrange trong đại số trừu tượng, bậc của một phần tử trong nhóm nhân $\mathbb{Z}_p^*$ phải là ước của cấp của nhóm.
- Cấp của $\mathbb{Z}_p^*$ là $p - 1$. Vì $p$ là Safe Prime nên $p - 1 = 2q$ ($q$ là số nguyên tố lẻ).
- Các ước số duy nhất của $p - 1$ là: **$1, 2, q, 2q$**.
- Để $g$ là phần tử sinh của toàn bộ nhóm $\mathbb{Z}_p^*$, bậc của $g$ bắt buộc phải bằng **$2q$**:
  - Bậc không thể là $1$ vì $g \in [2, p-2]$ nên $g^1 \not\equiv 1 \pmod p$.
  - Bậc không phải là $2 \iff g^2 \not\equiv 1 \pmod p$.
  - Bậc không phải là $q \iff g^q \equiv g^{(p-1)/2} \not\equiv 1 \pmod p$.
- **Kết luận:** Chỉ cần kiểm tra đúng hai điều kiện:
  $$\mathbf{g^2 \not\equiv 1 \pmod p} \quad \text{và} \quad \mathbf{g^{(p-1)/2} \not\equiv 1 \pmod p}$$
  Nếu thỏa mãn, $g$ chắc chắn có bậc $2q$ và là **generator** hoàn hảo của $\mathbb{Z}_p^*$.

### 6.3. Ứng dụng thực tế & Perfect Forward Secrecy (PFS) trong TLS 1.3
- Trong giao thức HTTPS (TLS 1.2 / TLS 1.3), Diffie-Hellman được sử dụng ở dạng **ECDHE (Elliptic Curve Diffie-Hellman Ephemeral)** hoặc **DHE**.
- **Ephemeral (Tạm thời):** Cặp khóa riêng/công khai $(a, A)$ và $(b, B)$ được sinh mới cho mỗi phiên kết nối và **hủy ngay sau khi tính xong khóa phiên**.
- **Tính bí mật chuyển tiếp hoàn hảo (Perfect Forward Secrecy - PFS):** Nếu một ngày nào đó trong tương lai khóa bí mật dài hạn (Private Key của chứng chỉ SSL/TLS của Server) bị lộ, kẻ tấn công đã ghi lại toàn bộ gói tin trong quá khứ cũng **không thể giải mã được dữ liệu**, vì khóa phiên được bảo vệ bởi khóa tạm thời đã bị xóa vĩnh viễn khỏi RAM.

---

## 7. BỘ CÂU HỎI VẤN ĐÁP MÔ PHỎNG (30+ CÂU KÈM ĐÁP ÁN MẪU)

### PHẦN A: BẢN CHẤT TOÁN HỌC & MẬT MÃ

#### Câu 1: Safe Prime là gì? Vì sao trong Diffie-Hellman nhất thiết phải dùng Safe Prime mà không dùng số nguyên tố ngẫu nhiên bất kỳ?
> **Trả lời:**
> - Safe prime là số nguyên tố $p$ có dạng $p = 2q + 1$, trong đó $q$ cũng là một số nguyên tố (gọi là Sophie Germain prime).
> - Nếu chọn số nguyên tố ngẫu nhiên $p$, thì $p-1$ có thể là một số "smooth" (tức là tích của rất nhiều thừa số nguyên tố rất nhỏ: $p-1 = q_1^{e_1} q_2^{e_2} \dots$). Kẻ tấn công có thể dùng **thuật toán Pohlig-Hellman** để giải bài toán logarit rời rạc trong từng nhóm con nhỏ rồi ghép lại qua Định lý phần dư Trung Hoa (CRT) trong thời gian cực nhanh.
> - Hơn nữa, nếu $p-1$ có nhiều ước, kẻ tấn công có thể thực hiện **tấn công giới hạn nhóm con nhỏ (Small Subgroup Confinement Attack)**: gửi một khóa công khai giả mạo $A'$ thuộc một nhóm con rất nhỏ, ép bí mật chung $s$ chỉ rơi vào một tập hợp vài giá trị để vét cạn khóa riêng của nạn nhân.
> - Với Safe Prime, các ước của $p-1$ chỉ có $\{1, 2, q, 2q\}$. Nhóm con không tầm thường duy nhất có cấp lớn là $q$ $\implies$ triệt tiêu hoàn toàn điểm yếu của thuật toán Pohlig-Hellman.

#### Câu 2: Số Carmichael là gì? Cho ví dụ? Tại sao phép thử Fermat thất bại với số Carmichael nhưng Miller-Rabin lại phát hiện được?
> **Trả lời:**
> - Số Carmichael là các hợp số $n$ thỏa mãn phương trình định lý nhỏ Fermat $a^{n-1} \equiv 1 \pmod n$ với **mọi cơ số $a$ nguyên tố cùng nhau với $n$**.
> - Ví dụ nhỏ nhất: $561 = 3 \times 11 \times 17$. Khi thử với bất kỳ cơ số $a$ nào có $\gcd(a, 561) = 1$, phép thử Fermat luôn cho ra $1 \implies$ Bị đánh lừa và kết luận sai 561 là số nguyên tố.
> - **Miller-Rabin khắc phục:** Không chỉ kiểm tra số mũ cuối cùng $a^{n-1} \equiv 1$, Miller-Rabin kiểm tra toàn bộ dãy căn bậc hai liên tiếp khi phân tích $n-1 = 2^s \cdot d$. Nếu $n$ là số nguyên tố thì căn bậc hai của 1 chỉ có thể là $\pm 1$. Nhưng với số Carmichael 561, tồn tại các bước trung gian mà $x^2 \equiv 1 \pmod{561}$ nhưng $x \not\equiv \pm 1 \pmod{561}$ (căn bậc hai không tầm thường). Miller-Rabin bắt được giá trị này và kết luận ngay là hợp số.

#### Câu 3: Giải thích tại sao xác suất sai số của Miller-Rabin sau $k$ vòng lặp lại bị chặn trên bởi $4^{-k}$? Với $k=20$, con số $2^{-40}$ có ý nghĩa gì?
> **Trả lời:**
> - Đã có chứng minh toán học của Monier (1980) và Rabin (1980): Với bất kỳ hợp số lẻ $n$ nào, số lượng cơ số $a \in [2, n-2]$ là "nhân chứng giả" (false witness - tức làm Miller-Rabin tưởng nhầm $n$ là nguyên tố) không bao giờ vượt quá $\frac{1}{4}(n-1)$.
> - Vì mỗi vòng lặp ta chọn cơ số $a$ hoàn toàn độc lập và ngẫu nhiên từ CSPRNG, xác suất một hợp số vượt qua $k$ vòng liên tiếp là $P \le (1/4)^k = 2^{-2k}$.
> - Với $k = 20$, $P \le 2^{-40} \approx 9.09 \times 10^{-13}$. Con số này có nghĩa là xác suất một hợp số bị nhận diện nhầm thành số nguyên tố là chưa tới 1 trên một nghìn tỷ.

#### Câu 4: Phân biệt bài toán DLP, CDH và DDH trong giao thức Diffie-Hellman?
> **Trả lời:**
> - **DLP (Discrete Logarithm Problem):** Cho $g, p$ và $A = g^a \bmod p$, tìm lại số mũ bí mật $a$. Đây là bài toán khó nhất.
> - **CDH (Computational Diffie-Hellman):** Cho $g, p, g^a \bmod p, g^b \bmod p$, tính ra giá trị bí mật chung $g^{ab} \bmod p$ mà không nhất thiết phải tìm ra $a$ hay $b$.
> - **DDH (Decisional Diffie-Hellman):** Cho $g, p, g^a, g^b$ và một giá trị $C$. Quyết định xem $C$ có bằng $g^{ab} \bmod p$ hay $C$ chỉ là một số ngẫu nhiên trong nhóm.

---

### PHẦN B: SOI CODE & KỸ THUẬT CÀI ĐẶT

#### Câu 5: Tại sao trong hàm `addReduced(x, y, m)` nhóm lại viết `if (x >= m - y) return x - (m - y); else return x + y;`?
> **Trả lời:**
> - Mục đích là để **chống tràn số nhị phân** khi các số lớn đạt xấp xỉ giá trị cực đại của `uint512_t` ($2^{512}-1$).
> - Nếu ta viết trực tiếp `(x + y) % m`, phép cộng $x + y$ có thể tạo ra bit thứ 513. Vì kiểu `uint512_t` chỉ có 512 bit, bit nhớ thứ 513 sẽ bị tràn (overflow drop), biến một số lớn thành số nhỏ vô lý và làm sai số dư.
> - Biến đổi đại số: $x + y \ge m \iff x \ge m - y$.
> - Do $y < m \implies m - y > 0$, phép trừ $m - y$ chắc chắn không bị âm. Tiếp theo $x \ge m - y \implies x - (m - y) \ge 0$. Cả hai phép trừ đều diễn ra an toàn trong giới hạn 512-bit.
> - Nếu $x < m - y \iff x + y < m < 2^{512}-1$, phép cộng $x + y$ chắc chắn không tràn 512 bit.

#### Câu 6: Trong hàm `Mod(a, m)`, tại sao nhóm duyệt các bit từ cao xuống thấp ($k-1$ về $0$) thay vì từ thấp lên cao?
> **Trả lời:**
> - Hàm `Mod` cài đặt thuật toán **Binary Long Division (Chia nhị phân dài)** mô phỏng phép chia đặt tính bằng tay, tương đương với việc khai triển số $a$ theo lược đồ Horner:
>   $$a = (\dots((b_{k-1} \cdot 2 + b_{k-2}) \cdot 2 + b_{k-3})\dots \cdot 2 + b_0)$$
> - Khi duyệt từ bit cao xuống thấp, ở mỗi bước giá trị dư tích lũy được nhân đôi: $\text{rem} = (2 \cdot \text{rem} + b_i) \bmod m$.
> - Ta dùng `addReduced(rem, rem, m)` để nhân đôi và `addReduced(rem, 1, m)` để cộng bit 1. Nhờ đó ta lấy được số dư của số 512-bit với mô-đun bất kỳ mà không cần viết thuật toán chia số lớn phức tạp.

#### Câu 7: Phép nhân `MulMod(x, y, m)` được cài đặt bằng thuật toán gì? Tại sao không nhân trực tiếp rồi lấy mod?
> **Trả lời:**
> - Phép nhân được cài đặt bằng thuật toán **Double-and-Add (Nhân đôi và cộng)** theo từng bit của thừa số $y$.
> - Không thể nhân trực tiếp $x \times y$ vì nếu $x, y$ là số 512-bit, tích của chúng sẽ lên tới **1024-bit**. Biến `uint512_t` không thể chứa được 1024-bit (sẽ bị mất toàn bộ 512 bit cao).
> - Thuật toán duyệt qua từng bit $i$ của $y$: nếu bit đó bằng 1 thì cộng dồn $x_{\text{mod}}$ vào kết quả (`res = addReduced(res, x_mod, m)`), sau đó nhân đôi $x_{\text{mod}}$ (`x_mod = addReduced(x_mod, x_mod, m)`). Mọi bước trung gian đều nằm gọn trong 512-bit.

#### Câu 8: Tại sao trong hàm `generate_safe_prime`, nhóm lại sinh $q$ có độ dài `bitsize - 1` bit rồi mới tính $p = 2q + 1$, thay vì sinh $p$ trước rồi kiểm tra $(p-1)/2$?
> **Trả lời:**
> - Nếu sinh $p$ có 512 bit ngẫu nhiên rồi kiểm tra xem $(p-1)/2$ có phải số nguyên tố không, ta phải kiểm tra tính nguyên tố của $p$ trước, sau đó lại chia đôi để kiểm tra $q$.
> - Nhưng cách làm sinh $q$ trước (với độ dài 511 bit) mang lại hai lợi thế lớn:
>   1. Sinh $q$ lẻ có 511-bit $\implies 2^{510} \le q < 2^{511}$. Khi đó $p = 2q + 1$ sẽ thỏa mãn $2^{511} < p < 2^{512}$, **đảm bảo $p$ chắc chắn có đúng 512-bit** và luôn là số lẻ.
>   2. Ta có thể chạy bộ lọc số nguyên tố nhỏ cho $q$ trước. Vì $q$ nhỏ hơn, việc loại bỏ ứng viên $q$ hợp số sẽ diễn ra sớm hơn, tiết kiệm phép tính hơn.

#### Câu 9: Trong file `utils/prime.hpp`, tại sao hàm `isPrimeForSmallPrimes` lại trả về 3 giá trị: `1`, `-1` và `0`?
> **Trả lời:**
> - `1`: Số $n$ chính là một trong 168 số nguyên tố trong bảng (ví dụ $n = 7, 13, 997$). Hàm kết luận ngay $n$ là số nguyên tố mà không cần chạy Miller-Rabin.
> - `-1`: Số $n$ chia hết cho một số nguyên tố trong bảng và $n$ lớn hơn số đó (ví dụ $n$ chia hết cho 3). Kết luận ngay $n$ là **hợp số (Composite)**, loại bỏ ứng viên ngay lập tức.
> - `0`: Số $n$ không chia hết cho bất kỳ số nào trong 168 số nguyên tố nhỏ. Chưa thể khẳng định $n$ là nguyên tố, cần chuyển sang kiểm tra bằng Miller-Rabin.

---

### PHẦN C: CÂU HỎI BẪY, BẢO MẬT THỰC TẾ & LỖ HỔNG

#### Câu 10: Giao thức Diffie-Hellman trong code của nhóm có chống được tấn công Man-in-the-Middle (MitM - Kẻ đứng giữa) không? Tại sao?
> **Trả lời (Bẫy kinh điển):**
> - **KHÔNG!** Diffie-Hellman thuần túy (Anonymous DH) chỉ cung cấp cơ chế thỏa thuận bí mật chứ **hoàn toàn không có cơ chế xác thực danh tính (Authentication)**.
> - Kẻ tấn công Mallory đứng giữa đường truyền có thể chặn khóa công khai $A$ của Alice và tráo bằng $A_M = g^m \bmod p$, đồng thời chặn khóa công khai $B$ của Bob và tráo bằng $B_M = g^{m'} \bmod p$.
> - Kết quả: Alice thỏa thuận bí mật với Mallory, Bob cũng thỏa thuận với Mallory. Mallory giải mã được toàn bộ tin nhắn, đọc nội dung rồi mã hóa lại gửi cho bên kia mà hai bên không hề hay biết.
> - **Khắc phục:** Phải kết hợp DH với chữ ký số (Digital Signature như RSA, ECDSA) hoặc chứng chỉ số X.509 (như trong TLS/HTTPS) để xác thực người gửi khóa công khai.

#### Câu 11: Giá trị bí mật chung $s = g^{ab} \bmod p$ sau khi tính xong có được dùng trực tiếp làm khóa mã hóa AES không? Vì sao?
> **Trả lời (Bẫy thường gặp):**
> - **KHÔNG ĐƯỢC PHÉP!**
> - Lý do:
>   1. **Kích thước không khớp:** $s$ có độ dài 512 bit (hoặc 2048 bit trong thực tế), trong khi khóa AES chỉ cần 128 bit hoặc 256 bit.
>   2. **Phân phối entropy không đều (Entropy distribution):** Giá trị $g^{ab} \bmod p$ là một phần tử trong nhóm nhân $\mathbb{Z}_p^*$, các bit nhị phân của nó không có phân phối ngẫu nhiên đồng đều tuyệt đối (Uniform distribution). Một số bit có thiên kiến (bias).
> - **Quy chuẩn thực tế:** Bắt buộc phải đưa bí mật chung $s$ qua một **hàm dẫn xuất khóa (Key Derivation Function - KDF)** như **HKDF (HMAC-based KDF theo RFC 5869)** để cô đọng entropy và tạo ra các khóa đối xứng an toàn.

#### Câu 12: Độ dài khóa 512-bit trong bài lab có an toàn trong thực tế ngày nay không?
> **Trả lời:**
> - **Hoàn toàn KHÔNG an toàn!**
> - Kích thước 512-bit chỉ phục vụ mục đích học tập trong phòng thí nghiệm để máy tính sinh viên có thể chạy xong trong vài chục giây.
> - Năm 2015, nhóm nghiên cứu bảo mật đã công bố cuộc tấn công **Logjam Attack**: Sử dụng thuật toán Sàng trường số tổng quát (GNFS) trên các siêu máy tính để giải bài toán DLP 512-bit trong thời gian chưa đầy một tuần (và chỉ mất vài giây cho giai đoạn descent sau khi đã tiền tính toán).
> - Tiêu chuẩn hiện nay của NIST và RFC 7919 yêu cầu độ dài khóa FFDHE tối thiểu phải là **2048-bit** (tương đương mức bảo mật 112-bit) hoặc **3072-bit** (mức bảo mật 128-bit), hoặc chuyển sang dùng đường cong Elliptic (ECDH Curve25519 - 256 bit).

#### Câu 13: Code của nhóm có nguy cơ bị tấn công kênh kề (Side-Channel Attack / Timing Attack) không? Nằm ở dòng nào?
> **Trả lời (Câu hỏi điểm 10):**
> - **CÓ!** Mã nguồn hiện tại chưa phải là mã chạy thời gian không đổi (Constant-time).
> - Nằm ở hai vị trí kiểm tra bit trong `modular.hpp`:
>   ```cpp
>   // Trong MulMod:
>   if (y.get_bit(i)) res = addReduced(res, x_mod, m);
>   // Trong ExpMod:
>   if (y.get_bit(i)) res = MulMod(res, base, m);
>   ```
> - Nếu bit của khóa riêng $a$ hoặc $b$ bằng $1$, chương trình phải thực hiện thêm phép nhân `MulMod`. Nếu bit bằng $0$, chương trình bỏ qua nhánh `if`.
> - Kẻ tấn công có thể đo thời gian thực thi chính xác (Timing Attack) hoặc đo mức tiêu thụ năng lượng (Power Analysis) để suy ngược lại số lượng bit 1 và cấu trúc các bit của khóa riêng!
> - **Cách khắc phục:** Cài đặt thuật toán thời gian cố định, ví dụ như **Montgomery's Ladder** hoặc luôn thực hiện phép nhân giả (dummy operation) độc lập với giá trị của bit.

---

### PHẦN D: TỐI ƯU HIỆU NĂNG & MỞ RỘNG KIẾN TRÚC

#### Câu 14: Nếu thầy muốn nâng cấp chương trình từ 512-bit lên 1024-bit trong `main.cpp`, em cần chỉnh sửa những gì trong mã nguồn? Nếu thầy chỉ sửa mỗi `int bitSize = 1024` thì điều gì sẽ xảy ra?
> **Trả lời:**
> - **Nếu chỉ sửa `bitSize = 1024`:** Chương trình sẽ văng ngoại lệ `std::invalid_argument("Bit length exceeds maximum for this BigInt size.")` ngay lập tức! Vì `uint512_t` là `BigInt<8>` chỉ chứa tối đa $8 \times 64 = 512$ bit, hàm `randomBigIntWithBitLength` kiểm tra thấy $1024 > 512$ nên ném lỗi.
> - **Các bước sửa đúng:**
>   1. Đổi `bitSize = 1024`.
>   2. Chuyển kiểu dữ liệu của các biến $p, g, a, b, A, B, \text{secret}$ từ `uint512_t` sang `uint1024_t` (`BigInt<16>`).
>   3. Đổi tham số template trong các lời gọi hàm từ `<8>` thành `<16>`:
>      ```cpp
>      uint1024_t p = generate_safe_prime<16>(&ctx, bitSize);
>      uint1024_t g = generate_generator<16>(&ctx, p);
>      uint1024_t a = generate_private_key<16>(&ctx, p);
>      // ...
>      ```

#### Câu 15: Phép nhân `MulMod` theo từng bit hiện tại có độ phức tạp là bao nhiêu? Tại sao chương trình chạy lâu khi sinh Safe Prime? Làm thế nào để tối ưu?
> **Trả lời:**
> - Với $W = 512$ bit:
>   - `MulMod` lặp 512 bước, mỗi bước gọi `addReduced` (độ phức tạp $O(N)$ thao tác từ 64-bit) $\implies$ Phép nhân tốn $O(W \cdot N) = O(W^2)$.
>   - `ExpMod` có 512 bit số mũ, mỗi bit gọi `MulMod` $\implies$ Tốn $O(W \cdot W^2) = O(W^3)$ thao tác.
>   - Sinh Safe Prime phải thử hàng trăm ứng viên ngẫu nhiên, mỗi ứng viên chạy 20 vòng Miller-Rabin cho cả $q$ và $p \implies$ Hàng triệu phép cộng lớn $\implies$ Chạy mất từ 10 đến 60 giây.
> - **Hướng tối ưu:**
>   1. **Schoolbook Multiplication trên từ 64-bit:** Nhân theo từng khối 64-bit thay vì từng bit. Tích 512-bit cần $8 \times 8 = 64$ phép nhân 64-bit (thay vì 512 lần lặp).
>   2. **Montgomery Multiplication:** Chuyển phép toán sang miền Montgomery $x \cdot R \bmod m$ (với $R = 2^{512}$). Khử hoàn toàn phép chia mô-đun đắt đỏ, chỉ dùng phép nhân và dịch bit.

#### Câu 16: Tại sao nhóm không sử dụng mảng động `std::vector<uint64_t>` để làm `BigInt` cho linh hoạt kích thước?
> **Trả lời:**
> - `std::vector` cấp phát bộ nhớ trên **Heap**, mỗi lần tạo biến hoặc sao chép toán tử `+`, `-`, `*` sẽ gây ra lời gọi hệ điều hành cấp phát/giải phóng bộ nhớ (`malloc`/`free`), làm phân mảnh bộ nhớ và tốc độ rất chậm khi phải tính toán hàng triệu lần trong Miller-Rabin.
> - Cài đặt template `BigInt<size_t N>` lưu mảng trên **Stack**, kích thước cố định lúc biên dịch giúp trình biên dịch bật tối ưu hóa vectorize (SIMD), unroll vòng lặp, tận dụng tối đa L1 Cache của CPU.

---

### BẢNG TỔNG HỢP NHANH CÁC THUẬT TOÁN ĐÃ CÀI ĐẶT

| Tên hàm | Thuật toán sử dụng | Độ phức tạp | Mục đích chính |
| :--- | :--- | :--- | :--- |
| `addReduced` | Kiểm tra $x \ge m - y$ | $O(N)$ | Cộng hai số dư $< m$ không bao giờ tràn 512 bit |
| `Mod` | Binary Long Division | $O(W \cdot N)$ | Lấy dư số 512-bit với mô-đun mà không cần chia số lớn |
| `MulMod` | Double-and-Add | $O(W \cdot N)$ | Nhân mô-đun không cần tạo tích 1024-bit |
| `ExpMod` | Square-and-Multiply | $O(W^2 \cdot N)$ | Tính $base^{exp} \bmod m$ hiệu quả |
| `millerRabinTest` | Phân tích $2^s \cdot d$ & Kiểm tra non-trivial square root | $O(s \cdot \text{Cost}(MulMod))$ | Phát hiện hợp số chính xác 100%, không bị lừa bởi Carmichael |
| `generate_safe_prime` | Lọc số nhỏ + Miller-Rabin kép ($q$ và $2q+1$) | Ngẫu nhiên | Sinh số nguyên tố an toàn $p = 2q+1$ |
| `generate_generator` | Kiểm tra $g^2 \not\equiv 1$ và $g^{(p-1)/2} \not\equiv 1 \pmod p$ | $O(\text{Cost}(ExpMod))$ | Tìm phần tử sinh cấp $2q$ cho toàn bộ nhóm $\mathbb{Z}_p^*$ |
| `randomBigIntInRange` | Rejection Sampling | $\le 2$ lần thử kỳ vọng | Khử bias khi lấy ngẫu nhiên trong khoảng $[min, max]$ |

---

## 8. CHECKLIST "PHẢN XẠ 30 GIÂY" TRƯỚC BÀN THI VẤN ĐÁP

Khi thầy cô hỏi, hãy bình tĩnh hít thở sâu và trả lời gãy gọn theo công thức 3 bước:
1. **Khẳng định trực diện:** Nêu bản chất (Ví dụ: "Dạ thưa thầy, hàm `addReduced` giải quyết bài toán chống tràn số khi tổng vượt $2^{512}-1$ ạ").
2. **Nêu cơ sở toán học / kỹ thuật:** Đưa ra công thức hoặc cơ chế code (Ví dụ: "$x+y \ge m \iff x \ge m - y$, do đó ta tính $x - (m-y)$ thay vì cộng trực tiếp").
3. **Mở rộng/Đánh giá bảo mật:** Thể hiện hiểu sâu bài lab (Ví dụ: "Tuy nhiên thuật toán này có điểm hạn chế là thời gian chạy phụ thuộc vào bit 1 nên có thể dính Timing Attack, trong thực tế sẽ dùng Montgomery Ladder để đảm bảo constant-time ạ").
