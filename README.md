# Đức Anh Tech — Website Thương mại điện tử Phụ kiện Công nghệ & Trợ lý AI

Hệ thống thương mại điện tử bán lẻ bàn phím cơ, chuột gaming, âm thanh, sạc nhanh GaN, phụ kiện setup và thiết bị Mobile Gaming theo mô hình **O2O (Giao hỏa tốc 2H TP.HCM & Trải nghiệm tại Cửa hàng Thủ Đức)**, tích hợp **5 tính năng hỗ trợ bằng Gemini AI** và **Trang Quản trị (Admin Dashboard)**.

---

## Tài liệu và kiểm thử

- [Sơ đồ vai trò, ERD và quy tắc nghiệp vụ](docs/nghiep-vu.md)
- [Báo cáo kiểm thử và lệnh chạy lại](docs/kiem-thu.md)
- [Dữ liệu 90 lượt đánh giá ngoại tuyến](docs/ai-offline.csv)

Máy chủ tự cập nhật cấu trúc PostgreSQL khi khởi động. Với cơ sở dữ liệu đang dùng, giữ nguyên dữ liệu hiện có và bỏ qua bước tạo mẫu. Sau khi tải lại trang, vào **Quản trị → Vận hành** để xử lý hậu mãi và xem biến động kho, sản phẩm bán chậm, phiếu sắp hết hạn, nhật ký và thống kê tư vấn.

## Demo các chức năng mới

### Hiệu quả tư vấn AI

Đăng nhập bằng tài khoản quản trị và chọn **Hiệu quả AI** trong thanh bên hoặc [mở báo cáo trên máy đang chạy cửa hàng](http://127.0.0.1:8000/store/admin.html#tab-advice). Chọn **7 ngày**, **30 ngày** hoặc **Tất cả** theo ngày tư vấn. Nhấn **Làm mới** để cập nhật sau khi thử.

1. Trong cửa hàng, dùng tài khoản khách hàng thử hỏi chatbot “Chuột dưới 500 ngàn”. Chọn **Xem chi tiết** trên thẻ gợi ý rồi thêm sản phẩm, hoặc chọn trực tiếp **+ Giỏ**.
2. Đặt đơn thử bằng COD. Có thể mở hai hồ sơ trình duyệt riêng để giữ phiên khách hàng và quản trị viên cùng lúc.
3. Làm mới báo cáo. Đơn được tính nếu chứa đúng sản phẩm thêm từ thẻ trong vòng 7 ngày kể từ lúc tư vấn. Hủy đơn và làm mới lần nữa để thấy số đơn giảm trong khi lượt tương tác được giữ nguyên.

Tỷ lệ chuyển đổi bằng số lượt tư vấn dẫn đến ít nhất một đơn còn hiệu lực chia cho số lượt có thẻ gợi ý. Dữ liệu cũ chưa ghi thẻ chỉ góp vào tổng lượt tư vấn. [Xem quy tắc tính và giới hạn](docs/nghiep-vu.md#hiệu-quả-tư-vấn-ai).

### Nhập kho và đánh giá tư vấn

Kho mẫu có [6 phiếu tồn đầu kỳ cho 48 sản phẩm đơn](docs/ton-dau-ky.csv), từ PN-DK-01 đến PN-DK-06. Số lượng lấy từ tồn sẵn có, không cộng thêm lần nữa. Giá nhập và nhà cung cấp là giả lập, dùng để minh họa lãi gộp cho đơn mới. Giá vốn của 8 combo được tính từ giá nhập mới nhất của từng món trong danh sách thành phần. Vào **Nhập kho → Lãi gộp ước tính** để xem giá vốn và lãi dự kiến trước giảm giá. Để tạo lại trên cơ sở dữ liệu demo đã có danh mục và đã khởi tạo bảng, chạy `py -3 -X utf8 -m scripts.seed_opening_stock`. Lệnh bỏ qua phiếu đã tạo và không thay đổi số tồn.

1. Trong chi tiết sản phẩm, mở **Kiểm tra tương thích thiết bị**. Thử DAT-29 với “Có dùng cho máy tính đc k?” rồi nhập “Laptop USB-C PD 65W”. Công cụ đối chiếu khả năng nhận sạc, công suất và việc dùng chung các cổng. Khi thiếu dữ liệu, kết quả nêu điều kiện sử dụng và thông tin cần bổ sung. Khi bật Gemini, câu hỏi được gửi kèm thông số sản phẩm và kết quả đối chiếu. Nếu Gemini không phản hồi hoặc thay đổi kết luận, trang dùng câu trả lời cục bộ. Có thể đặt biến `GEMINI_DISCOVERY_MODEL` cho chức năng này, mặc định `gemini-3.1-flash-lite`.
2. Quản trị → **Tài khoản** để cấp quyền bán hàng hoặc thủ kho. Nhân viên tải lại cửa hàng sau khi đổi quyền. Trong **Nhập kho**, kiểm tra mã phiếu tự tạo, nhập nhà cung cấp, chọn sản phẩm theo tên hoặc mã rồi nhập số lượng và đơn giá. Nhấn **Thêm sản phẩm** để thêm dòng. Kiểm tra tổng tiền và tồn dự kiến trước khi xác nhận. Mở từng phiếu trong lịch sử để xem chi tiết. Ba chỉ số đầu trang phản ánh kết quả lọc trong 100 phiếu gần nhất. Quản trị viên có thêm phần lãi gộp ước tính bên dưới.
3. Mở [báo cáo AI tương tác](docs/bao-cao-ai.html) bằng trình duyệt. Chọn cục bộ hoặc bật Gemini, xem từng lượt, mở thông số, chấm và tải CSV. [Phương pháp và giới hạn](docs/kiem-thu.md).

## 1. Tính năng nổi bật

- **Cửa hàng khách hàng (`frontend/index.html`):**
  - Danh mục 56 sản phẩm (`DAT-01` → `DAT-56`) chia theo 7 nhóm ngành hàng, thư viện tối đa 3 ảnh/sản phẩm kèm Lightbox phóng to.
  - Tìm kiếm có dấu hoặc không dấu, theo mã hàng, mẫu máy và khoảng giá. Có thể thử `DAT-12`, `G-304`, `chuot khong day duoi 1 trieu`. Xem [kết quả 92 truy vấn trước và sau sửa](docs/doi-chieu-tim-kiem-2026-12-28.csv).
  - [Tồn combo và thời hạn giữ hàng](docs/nghiep-vu.md#cách-tính-tồn-combo). DAT-49 đến DAT-56 được ghép từ hàng lẻ khi có đơn. Quản lý tồn tại từng món thành phần.
  - Giỏ hàng, thanh toán O2O (Hỏa tốc 2H / Giao nhanh trước 11h / Tiêu chuẩn / Nhận & giữ hàng 24h tại Cửa hàng Thủ Đức), hỗ trợ **Mua không cần đăng nhập (xác minh OTP email)** song song với thanh toán thành viên, thanh toán **COD** hoặc **VietQR động**, áp dụng mã giảm giá công khai & mã chào mừng riêng tư `DA50-*` (chống trùng Email & SĐT).
  - Tài khoản thành viên (Đăng ký, Đăng nhập JWT, Hồ sơ & địa chỉ hành chính Việt Nam, Quên mật khẩu qua OTP 6 số Gmail SMTP), tra cứu đơn hàng (thành viên hoặc khách vãng lai qua mã đơn + OTP email, hỗ trợ lưu đơn khách vào tài khoản) và đánh giá sản phẩm có huy hiệu *Đã mua hàng*.
  - Hỗ trợ đầy đủ **Light Mode / Dark Mode** và giao diện Responsive Mobile/Tablet.
- **5 tính năng AI (Google Gemini + Fallback nội bộ từ PostgreSQL):**
  1. **Trợ lý AI Chatbot (`/api/chat`):** Tư vấn theo kho hàng thật (hỗ trợ Streaming NDJSON), tư vấn theo từng sản phẩm đang xem.
  2. **AI Setup Builder (`/api/ai/setup-builder`):** Tự động phối 2–4 phụ kiện sẵn kho theo ngân sách và nhu cầu.
  3. **So sánh sản phẩm AI (`/api/ai/compare`):** Phân tích bảng thông số khác biệt, chấm điểm và gợi ý mua hàng giữa 2–3 sản phẩm cùng loại.
  4. **Admin AI (`/api/admin/ai/generate-product`):** Tự động viết mô tả, thông số kỹ thuật, 3 tag nổi bật và nhóm nhu cầu cho sản phẩm mới.
  5. **Đối chiếu thiết bị** (`/api/ai/compatibility`).
- **Trang Quản trị (`frontend/admin.html`):**
  - Dashboard KPI & biểu đồ doanh thu / tỷ trọng danh mục (Chart.js), báo cáo doanh thu chi tiết & xuất CSV.
  - Quản lý Sản phẩm (CRUD + **Studio 3 ảnh** hỗ trợ tải file, kéo thả, dán `Ctrl + V`, dán URL và tự chuẩn hóa Pillow).
  - Quản lý Đơn hàng O2O (xác nhận VietQR, cập nhật trạng thái, in phiếu đơn hàng), Phiếu giữ hàng 24h, Tài khoản, Đánh giá và Mã giảm giá.

---

## 2. Cấu trúc thư mục

```text
tech_store/
├── backend/
│   ├── main.py              # FastAPI server (auth JWT, O2O, AI, Admin)
│   ├── database.py          # Kết nối PostgreSQL và khởi tạo bảng
│   ├── operations.sql       # Phiếu giữ hàng, nhật ký kho, đổi trả và đo lường chat
│   ├── commerce.py          # Quy tắc đơn hàng, giữ hàng, hoàn tiền
│   ├── guest.py             # Xác minh OTP email, phiên đơn khách và lưu đơn vào tài khoản
│   ├── operations.py        # API hậu mãi, thống kê và phản hồi AI
│   ├── chat_analytics.py    # Liên kết thẻ gợi ý với đơn và tính tỷ lệ chuyển đổi
│   ├── schemas.py           # Mô hình dữ liệu đầu vào
│   ├── advice.py            # Điều kiện chọn sản phẩm và hỏi lại
│   ├── catalog.py           # Danh mục và chuyển đổi dữ liệu
│   ├── comparison.py        # Phân nhóm và đối chiếu thông số
│   ├── product_images.py    # Chuẩn hóa ảnh sản phẩm bằng Pillow
│   ├── seed.py              # Khởi tạo dữ liệu mẫu 56 sản phẩm & tài khoản demo
│   ├── update_catalog.py    # Cập nhật danh mục theo SKU giữ nguyên ID
│   └── .env                 # Biến môi trường (không commit lên Git)
├── frontend/
│   ├── index.html           # Giao diện khách hàng
│   ├── app.js               # Logic cửa hàng, giỏ hàng, thanh toán, AI Setup & Compare
│   ├── guest.js             # Luồng xác minh OTP email khi đặt và tra cứu đơn khách
│   ├── store-tools.js       # Yêu thích, đã xem, báo hàng và đổi trả
│   ├── operations.js        # Giao diện Vận hành trong quản trị
│   ├── chat-analytics.js    # Báo cáo Hiệu quả AI theo kỳ, nguồn và sản phẩm
│   ├── chat.js              # Widget Chatbot AI Streaming
│   ├── styles.css           # Design system Light/Dark Mode khách hàng
│   ├── admin.html           # Giao diện Quản trị viên
│   ├── admin.js             # Logic Dashboard, CRUD, Studio 3 ảnh, Voucher
│   ├── admin.css            # Style trang Quản trị
│   ├── vietnam-addresses.js # Dữ liệu địa chỉ hành chính Việt Nam
│   └── images/              # Ảnh banner, danh mục và sản phẩm
├── scripts/                 # Công cụ hỗ trợ tải/chọn/cắt viền trắng ảnh sản phẩm
├── chay_server.bat          # Script khởi chạy nhanh Backend trên Windows
├── requirements.txt         # Thư viện Python cho Backend
└── README.md
```

---

## 3. Yêu cầu hệ thống & Cài đặt

- **Python** 3.11+
- **PostgreSQL** 14+ (tạo sẵn database tên `tech_store`)

### Bước 1: Cài đặt thư viện Python
```bash
pip install -r requirements.txt
```

### Bước 2: Cấu hình file `backend/.env`
Tạo file `backend/.env` với các biến môi trường sau:
```env
DB_HOST=localhost
DB_PORT=5432
DB_NAME=tech_store
DB_USER=postgres
DB_PASSWORD=your_db_password

JWT_SECRET=your_random_64_char_secret_key
GEMINI_API_KEY=your_gemini_api_key

# Tùy chọn: cấu hình Gmail App Password để gửi email OTP & xác nhận đơn hàng
SMTP_USER=your_gmail@gmail.com
SMTP_PASSWORD=your_gmail_app_password

# Thông tin tài khoản nhận chuyển khoản VietQR
VIETQR_BANK_ID=MB
VIETQR_ACCOUNT_NO=0385133564
VIETQR_ACCOUNT_NAME=NGUYEN DUC ANH
VIETQR_TEMPLATE=compact2
```

### Bước 3: Khởi tạo dữ liệu mẫu (chỉ chạy lần đầu)
```bash
python -m backend.seed
```

Lệnh trên tạo danh mục và bốn tài khoản demo. Trên cơ sở dữ liệu mẫu mới, chạy thêm `python -m scripts.seed_opening_stock` nếu cần minh họa giá vốn với 6 phiếu đầu kỳ. Video được thêm riêng trong trang quản trị. Nếu đã có dữ liệu đang dùng, bỏ qua bước khởi tạo mẫu.

### Bước 4: Khởi chạy hệ thống
- **Cách 1 (Windows):** Nhấp đúp file `chay_server.bat`.
- **Cách 2 (Terminal):**
  ```bash
  python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload
  ```
- Mở [cửa hàng](http://127.0.0.1:8000/store/) trên máy tính.
- Để thử trên điện thoại hoặc iPad, chạy `chay_server.bat` trên máy tính trong mạng Wi-Fi tin cậy. Mở địa chỉ có đuôi `/store/` in dưới dòng `Dien thoai / iPad cung Wi-Fi` trên thiết bị cùng mạng. File BAT lắng nghe trên mọi giao diện mạng ở cổng 8000. Lệnh ở Cách 2 chỉ phục vụ máy tính cục bộ.
- API Docs (Swagger UI): `http://127.0.0.1:8000/docs`

---

## 4. Tài khoản Demo mặc định

| Vai trò | Email | Mật khẩu |
|---|---|---|
| **Quản trị viên (`admin`)** | `admin@ducanhtech.vn` | `admin123` |
| **Nhân viên bán hàng (`sales`)** | `sales@ducanhtech.vn` | `sales123` |
| **Thủ kho (`warehouse`)** | `warehouse@ducanhtech.vn` | `warehouse123` |
| **Khách hàng (`customer`)** | `khachhang@ducanhtech.vn` | `123456` |

## Đối soát VietQR sau khi hủy đơn

Trong **Quản trị → Đơn hàng**, chọn **Đã hủy** và **VietQR • Chờ đối soát** để tìm đơn khách đã báo chuyển khoản. Chỉ quản trị viên được xác nhận kết quả sau khi kiểm tra sao kê.

- Chọn **Đã nhận tiền** nếu đã nhận đủ tiền. Sau khi hoàn tiền cho khách bên ngoài hệ thống, vào **Vận hành → Đổi hàng và hoàn tiền** và chọn **Đã hoàn tiền**.
- Chọn **Không nhận được tiền** nếu đã kiểm tra và xác nhận giao dịch không phát sinh. Nếu còn chờ ngân hàng, giữ đơn ở trạng thái chờ đối soát.

Đơn vẫn bị hủy. Hệ thống không cộng kho lần nữa và không ghi nhận doanh thu cho đơn đó.

## Video review YouTube

Bật [YouTube Data API v3](https://developers.google.com/youtube/v3/getting-started) trong Google Cloud và tạo API key cho backend. Giới hạn key cho API này. Thêm dòng sau vào `backend/.env`, thay giá trị mẫu bằng key của bạn và khởi động lại `chay_server.bat`.

```dotenv
YOUTUBE_API_KEY=your_key_here
```

- Trong Admin → Sản phẩm → Thêm hoặc Sửa, nhập tên, chọn **Tự động tìm video**, xem trước rồi lưu. Có thể chọn kết quả khác, xóa hoặc dán link thủ công kể cả khi chưa có key.
- **Tìm video còn thiếu** duyệt toàn bộ danh mục, kể cả sản phẩm ngoài bộ lọc. Sau khi xác nhận, kết quả đầu tiên phù hợp sẽ được đăng ngay. Giữ trang mở, có thể dừng sau sản phẩm hiện tại. Sản phẩm đã có video sẽ được bỏ qua. Video bị xóa thủ công có thể được tìm lại ở lần chạy sau.
- Mỗi lần tìm dùng một yêu cầu search.list và tối đa một videos.list. Hệ thống xét video 4–20 phút, ưu tiên tiếng Việt và đối chiếu tên mẫu. Hãy kiểm tra lại kết quả vì tiêu đề có thể thiếu hoặc sai thông tin.
- Mở cửa hàng qua http://127.0.0.1:8000/store/ để trình phát có thông tin nguồn trang. Khách chỉ tải trình phát khi bấm ảnh thu nhỏ có nút phát màu đỏ. Đóng cửa sổ video bằng nút ×, phím Esc hoặc nhấn vùng tối bên ngoài.
