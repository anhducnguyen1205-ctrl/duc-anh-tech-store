# Công cụ ảnh sản phẩm Đức Anh Tech

## Cài đặt và chạy

Mở PowerShell tại thư mục gốc dự án. Dùng cùng Python đã cài các thư viện của backend và kết nối PostgreSQL bằng cấu hình hiện có trong `backend/.env`. Cài các thư viện phục vụ ảnh:

```powershell
py -m pip install -r scripts/requirements-images.txt
```

Hai lệnh chạy chính:

```powershell
py -X utf8 scripts/fetch_product_images.py
py -X utf8 scripts/image_picker.py
```

Sau lệnh thứ hai, mở **http://127.0.0.1:8765**. Server duyệt ảnh sử dụng cổng riêng và có thể chạy cùng FastAPI. Dừng bằng Ctrl+C.

- Có thể thêm `--only-missing` vào lệnh thứ nhất để chạy lại các SKU thiếu ảnh chính hoặc ứng viên. Thêm `--list` để kiểm tra từ khóa mà không tải ảnh hoặc ghi database.
- Chọn ảnh #1, #2 hoặc #3 để áp dụng ngay; hoặc dán URL trực tiếp / chọn file trên máy. Tất cả ảnh được kiểm tra kích thước, tỷ lệ và chuẩn hóa JPEG.
- Nhập từ khóa mới và bấm **Tải lại tìm kiếm** để thay danh sách ứng viên của một SKU. Bộ mã model bắt buộc vẫn được giữ nguyên. Sau đó chọn ảnh muốn áp dụng.
- Bật **Chỉ SKU thiếu ảnh** để tập trung vào sản phẩm còn trống; với combo, nút **Ghép ảnh combo** tạo ứng viên từ Ảnh 1 của ba thành phần. Nút **Tự ghép ảnh 8 Combo** lưu trực tiếp Ảnh 1 cho từng combo đủ ba ảnh thành phần và báo SKU còn thiếu.
- Nút **Dọn ảnh tạm** xóa ứng viên sau khi hoàn thành việc duyệt. Ảnh chính và dấu duyệt thủ công được lưu giữ.

## Cách lưu ảnh và đồng bộ

Database hiện tại có 56 sản phẩm, dùng ID số nguyên và hai cột `image`, `image_url`. Admin và trang chi tiết đã sử dụng mã dự phòng DAT-01…DAT-56. Script đọc SKU thật nếu database có cột SKU; với cấu trúc hiện tại, nó tạo mã DAT từ ID theo cùng quy ước.

Script tìm sản phẩm qua Tiki Search API trước, kiểm tra tên listing bằng toàn bộ token model bắt buộc. Khi chưa đủ 3 ảnh, DuckDuckGo Images được dùng với cùng bộ token trên tiêu đề hoặc URL và bộ lọc nguồn rác. Pillow kiểm tra và chuẩn hóa ảnh ứng viên (tối thiểu 400×400, tỷ lệ 0,6–1,8, cạnh lớn nhất 1000 px, RGB JPEG). Hash SHA-256 ngăn dùng lại cùng nội dung ảnh ở SKU khác. Có khoảng nghỉ 0,5 giây giữa các yêu cầu mạng.

Tám combo sử dụng Ảnh 1 của đúng ba SKU thành phần trong danh mục seed. SKU không có ảnh phù hợp để trống; cuối lượt tải, script báo riêng số SKU đã gắn ảnh, danh sách thiếu ảnh chính và sản phẩm lẻ thiếu ứng viên.

- Ứng viên: `scripts/image_candidates/DAT-01/1.jpg`, `2.jpg`, `3.jpg`. Thư mục này được bỏ qua trong Git.
- Ảnh áp dụng: `frontend/images/products/DAT-01.jpg`.
- Giá trị cả hai cột ảnh trong DB: `images/products/DAT-01.jpg`, tương thích với URL tương đối hiện có của frontend và kết quả API.
- Trạng thái duyệt: `scripts/image_reviews.json` được tạo khi chọn ảnh thủ công. Giữ file này cùng dự án để các lần tải tự động tiếp tục bảo vệ ảnh đã duyệt.
- Thông tin nguồn và hash ứng viên được ghi trong `sources.json` của từng SKU; `scripts/image_verified.json` lưu hash và nguồn của ảnh đã áp dụng, kể cả sau khi dọn ứng viên.
- File `scripts/.image_revision` thông báo cho cache AI của backend rằng ảnh vừa thay đổi. Backend sẽ cập nhật cache khi API AI được gọi lại.

Khi deploy, đưa thư mục `frontend/images/products/` cùng frontend lên máy chủ. Mở frontend theo cách hiện có (ví dụ Live Server), tải lại trang để đọc danh sách ảnh mới. Giỏ hàng đã lưu tự cập nhật ảnh khi mở giỏ hoặc thanh toán.

Kiểm tra token xác thực thông tin nguồn tìm kiếm. Người duyệt vẫn cần kiểm tra nội dung ảnh, phiên bản/màu sắc, chất lượng và quyền sử dụng trước khi công khai.
