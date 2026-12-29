# Minh chứng bổ sung cho Báo cáo TLTN của Nguyễn Đức Anh

Phiên bản ứng dụng `b680149` được kiểm tra ngày 29/12/2026 trên Windows với Python 3.14.7, FastAPI 0.165.0, PostgreSQL 18.7 và Chrome. Báo cáo trình bày kết quả ở Chương 4 và cách đọc các tệp ở Phụ lục 6.

## Đối chiếu nhanh

| Nội dung | Kết quả và giới hạn | Tệp |
|---|---|---|
| Bài thử Python | 95 bài về cửa hàng và 4 bài về video đều đạt. Các bài liên quan đến PostgreSQL dùng lược đồ riêng và hoàn tác sau khi thử. | [Danh sách bài thử và kết quả](python.txt) |
| Chrome với API mô phỏng | Sáu lượt đạt ở các chiều rộng 390 và 1.440 pixel, gồm hai lượt kiểm tra quyền bán hàng và thủ kho. | [Kết quả Chrome](chrome.txt) |
| Màu và bộ phụ kiện | Tổng tồn theo 92 cặp mã và màu khớp 939 đơn vị của 48 mã hàng đơn. Số bộ ghép được khớp cả 8 mã bộ khi xét riêng từng bộ. | [Bản trích sản phẩm](danh-muc.json) |
| Tìm kiếm | 56 mã cho kết quả duy nhất đúng mã. 36 từ khóa có kết quả. Cả 92 dãy mã trùng ngày 28/12. Chưa chấm mức phù hợp của từng kết quả từ khóa. | [Kết quả tìm kiếm](tim-kiem.csv) |
| Tư vấn ngoại tuyến | 90/90 lượt qua quy tắc tự động. Chín lượt ở ca 14–16 thiếu lý do cho ít nhất một mẫu. | [Phản hồi](tu-van.csv) và [đối chiếu từng lượt](noi-dung.csv) |
| Hỏi tự do theo đề cương | TV01 và TV04 đạt cả ba lần. TV02 thiếu DAT-02, TV03 chưa tìm được cặp chuột và bàn phím trong tổng ngân sách. Mỗi ví dụ lặp ba lần. TV01 có hai lượt trao đổi. | [Lịch sử 12 lần thử](de-cuong.json) |
| Minh họa cửa hàng | Chụp giao diện hiện tại bằng Chrome với danh mục cục bộ và API mô phỏng. Không gửi mã hoặc tạo đơn. | [Màu DAT-01](mau.jpg), [mua bằng OTP](otp.jpg), [giỏ sau khi thêm 1 rồi 2 chiếc](gio-hang.jpg) |

Hai mươi ca CN01–CN20 của [phiên kiểm thử có kết nối PostgreSQL ngày 27/12](../minh-chung-ch4/index.html) có mã riêng theo thứ tự thao tác. Ví dụ CN01 trong đề cương là thao tác thêm hàng vào giỏ, còn CN01 của phiên ngày 27/12 là đăng ký. Hai nhật ký [cục bộ](../../ai-offline.csv) và [bật Gemini](../../ai-online.csv) của đợt trước được giữ nguyên. Chưa đo lại Gemini trực tuyến, gửi thư thật hoặc xác nhận giao dịch ngân hàng thật.

## Chạy lại bằng bản trích đã lưu

Tại thư mục gốc dự án, dùng môi trường Python đã cài thư viện của dự án. Ba lệnh sau ghi tệp vào cùng một thư mục kết quả mới và không gọi Gemini hoặc truy cập PostgreSQL.

```powershell
$mc = "docs/bao-cao-source/minh-chung-2026-12-29"
$kq = Join-Path $env:TEMP ("tltn-" + [guid]::NewGuid().ToString("N"))
py -3 -B -X utf8 "$mc/doi_chieu.py" $kq
py -3 -B -X utf8 "$mc/kiem_tra_noi_dung.py" $kq
py -3 -B -X utf8 "$mc/tinh_huong_de_cuong.py" $kq
```

Tệp `doi_chieu.py` dùng lại hàm chấm từng tình huống trong `tests/evaluate_ai.py`. Bộ đo cũ đọc bảng `products`, trong khi phiên bản ứng dụng được kiểm tra truy vấn khung nhìn `shop_products`. Để tái lập đúng dữ liệu, chương trình đọc bản trích của khung nhìn từ `danh-muc.json`, cấp hai thứ tự sắp xếp như trong ứng dụng và mô phỏng dịch vụ tạo sinh không hoạt động. Thông tin màu trong bản trích chỉ giữ tên và số lượng. Thời gian xử lý không bao gồm bước trích xuất dữ liệu, trình duyệt hoặc đường truyền. Khi chạy lại, thời gian và thời điểm ghi nhận có thể khác.

Kết quả bổ sung ở `noi-dung.csv` được kiểm tra bằng các quy tắc đặt ra cho từng nhóm. Việc một lý do có nội dung chưa xác nhận mọi khẳng định kỹ thuật. Các lượt hỏi trực tiếp được đối chiếu theo yêu cầu trong Phụ lục 1 của đề cương và được tính riêng khỏi 90 lượt.

## Kiểm thử ứng dụng

Hai lệnh sau cần cấu hình PostgreSQL cục bộ cho phần thử máy chủ và Chrome cho phần thử giao diện. Phiên thử dùng dữ liệu riêng và mô phỏng thông báo thanh toán.

```powershell
py -3 -B -X utf8 -m unittest discover -v
py -3 -B -X utf8 -m tests.browser_smoke
```

