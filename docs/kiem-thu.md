# Báo cáo kiểm thử Đức Anh Tech

## Kết quả trên máy phát triển

| Phạm vi | Kết quả | Cách đo |
|---|---:|---|
| Python | 79/79 | 75 bài trong `test_shop.py` (gồm đặt đơn khách, tra cứu, VietQR, hủy đơn, hoàn tiền và lưu đơn vào tài khoản) và 4 bài kiểm thử video. Các ca PostgreSQL dùng schema riêng và hoàn tác giao dịch. |
| Chrome không giao diện | 6/6 | Hai trang ở chiều rộng 390 và 1440 px và hai vai trò nhân viên ở 390 px, dữ liệu API mô phỏng. |
| Quy tắc, so sánh và tư vấn dự phòng | 90/90 qua kiểm tra tự động | 30 tình huống × 3 lượt. 30/30 tình huống qua đủ ba lần. Lần chạy sau sửa có trung vị khoảng 180 ms. CSV ban đầu được giữ nguyên. |
| Chế độ bật Gemini, số liệu đợt trước | 90/90 qua kiểm tra tự động | 51 lượt Gemini, 15 dự phòng, 24 theo quy tắc. Trung vị toàn bộ 1.225 ms. |
| 20 ca hộp đen theo đề cương | Chưa chấm đủ | Cần ghi cả bằng chứng giao diện và dữ liệu tương ứng cho từng ca. |

Chrome kiểm tra chọn sản phẩm giữ hàng, lưu yêu thích, lịch sử xem, mở chính sách, lưu và đánh giá hội thoại, số tiền chờ thu, trạng thái đã khóa và mở mục Vận hành. Kết quả xác nhận các thao tác đã thử. Chưa đo độ chính xác bố cục trên thiết bị thật, gửi thư, giao dịch ngân hàng hoặc khả năng chịu tải đồng thời.

## Kiểm tra báo cáo Hiệu quả AI

Các bài kiểm thử PostgreSQL bổ sung xác nhận cách đếm khi nhấp lặp, một đơn có nhiều gợi ý, một lượt dẫn đến nhiều đơn, đơn bị hủy hoặc hoàn tiền, mã lượt sai sản phẩm hoặc hết hạn và trường hợp ghi thống kê gặp lỗi. Đơn hàng hợp lệ vẫn được tạo nếu thao tác ghi thống kê thất bại.

Chrome kiểm tra trả lời JSON và NDJSON, thêm giỏ trực tiếp, mở chi tiết từ gợi ý, gửi mã lượt khi đặt hàng, các bộ lọc thời gian và trạng thái báo cáo chưa có dữ liệu. Khi thử API trên dữ liệu riêng, quản trị viên xem được báo cáo. Khách hàng, nhân viên bán hàng và thủ kho nhận HTTP 403.

## Kiểm tra lại ngày 28/12/2026

| Nội dung | Kết quả |
|---|---|
| [92 truy vấn trước và sau](doi-chieu-tim-kiem-2026-12-28.csv) | Trước sửa có 64 truy vấn không trả về sản phẩm. Sau sửa cả 92 đều có kết quả. Từng mã trong 56 mã hàng trả về đúng một sản phẩm. Hai cách gõ “chuột không dây” và “chuot khong day” trả về cùng 4 mẫu. |
| Mua ngay | Trên Chrome ở 360, 390 và 1440 px, đóng đăng nhập rồi bấm mua lại vẫn giữ 1 chiếc DAT-12. Nút thêm giỏ vẫn cộng số lượng. |
| Đánh giá | 53 sản phẩm chưa có nhận xét không có điểm sao. Ba sản phẩm có nhận xét giữ nguyên điểm. Xóa nhận xét cuối cùng trong dữ liệu thử đưa điểm về 0. |
| Combo | Cả 8 bộ đều khớp với số món ít nhất có thể ghép. DAT-52 ghép được 5 bộ, từ chối đặt 6. Hủy đơn 5 bộ trả đủ hàng lẻ. |
| Tranh mua món cuối | Đặt tồn DAT-37 bằng 1 trong kho thử. Cho 3 đơn DAT-37, DAT-55, DAT-56 gửi đồng thời. Cả 6 lượt thử đều ghi nhận đúng một đơn và trả đủ tồn sau khi hủy. |
| Giữ hàng | Hết hạn trả tồn và lượt dùng mã một lần. Đơn nhận tại quầy đã báo chuyển khoản, đã trả tiền và đơn cũ không có hạn đều không bị tự hủy. |
| Giao 2H | Kiểm tra địa chỉ mới, địa chỉ cũ và ngoài vùng. Trong vùng giao, 07:59 và 19:30 không nhận, 08:00 và 19:29 có nhận. |
| Mã ưu đãi | Không hiển thị mã riêng, mã hết hạn, chưa bắt đầu hoặc hết lượt. Số tiền còn thiếu thay đổi theo số lượng trên trang sản phẩm. |
| Mua không cần đăng nhập | Trên Chrome 390×844 và 1440×900 với PostgreSQL schema riêng và email mô phỏng: chọn mua không cần đăng nhập, nhập sai OTP vẫn giữ nguyên giỏ và báo lỗi, nhập đúng OTP tạo đơn thành công, tải lại trang tra cứu bằng mã đơn + email + OTP, tự hủy đơn trả đủ tồn kho, và liên kết đơn vào tài khoản mới đăng ký không phát sinh lỗi JS hay tràn khung. |

Đã đọc danh mục thật qua máy chủ cục bộ. Đơn thử, phiếu giữ thử và thay đổi tồn thử chỉ diễn ra trên dữ liệu riêng. Chưa giao hàng, chuyển tiền, gửi thư hoặc xác nhận thời hạn bảo hành với nhà cung cấp.

## Kiểm tra lại sau khi sửa ngày 26/12/2026

| Tình huống từ [báo cáo rà soát](ra-soat-2026-12-26.md) | Kết quả |
|---|---|
| Hủy VietQR sau khi báo chuyển | Chỉ quản trị viên được đối soát. Xác nhận đã nhận tiền tạo đúng một yêu cầu hoàn, lần xác nhận lặp trả HTTP 409. Không nhận được tiền thì không tạo yêu cầu. Cả hai giữ nguyên tồn đã trả. |
| Mã QR cũ | Chrome 390 và 1440 px đều ẩn mã sau khi báo chuyển hoặc nhận trạng thái hủy. Kiểm tra lại trước khi mở mã từ danh sách cũ. |
| Sửa sản phẩm trong lúc có đơn | Sửa mô tả giữ tồn mới. Chỉnh tồn từ biểu mẫu cũ bị từ chối khi số lượng xung đột. Không thể xóa sản phẩm trong cả ba trạng thái đơn đang xử lý. |
| Số lượng vượt tồn | Chặn tăng khi hết kho, khóa đặt hàng và cho quay lại chỉnh giỏ khi thiếu hàng. Sau khi giảm về số lượng hợp lệ có thể tiếp tục. |
| Mã giảm giá đang dùng | Chặn đổi mã và xóa mã khi có đơn đang xử lý. Khách hoặc nhân viên hủy đơn đều trả đúng lượt. |
| Trạng thái hậu mãi | Tra cứu đơn và danh sách cá nhân cùng trả trạng thái yêu cầu và kết quả hoàn tiền. |
| Chat dự phòng | Giảm ngân sách chuột từ 2 triệu xuống dưới 500k hoặc hỏi “dưới 500 ngàn” đều chỉ gợi ý mẫu 390.000đ trên danh mục mẫu. Combo dưới 300k được hỏi lại. |
| Khởi tạo trống | Đủ 56 sản phẩm và bốn vai trò đăng nhập được. Bước nhập tồn đầu kỳ riêng tạo 6 phiếu cho 48 SKU. |

Các lượt kiểm tra API qua FastAPI TestClient dùng schema thử riêng, mô phỏng gửi thư và tắt Gemini. Chưa chạy lại đánh giá Gemini trực tuyến sau khi sửa.

## Danh sách 20 ca để đối chiếu khi demo

Cột dữ liệu mô tả kết quả mong đợi. Các hàm kiểm thử có cùng số thứ tự sử dụng dữ liệu thử độc lập. Với thử nghiệm giao diện, dùng môi trường demo riêng và ghi lại mã đơn, thời gian, ảnh màn hình cùng dữ liệu sau thao tác.

| Ca | Thao tác | Giao diện mong đợi | Dữ liệu cần đối chiếu |
|---|---|---|---|
| 01 | Đăng ký thông tin hợp lệ | Hiển thị tên tài khoản | Một khách hàng mới |
| 02 | Đăng ký lại cùng email | Báo trùng | Không phát sinh tài khoản thứ hai |
| 03 | Đăng nhập thông tin hợp lệ | Mở được hồ sơ | Danh tính phiên trùng tài khoản |
| 04 | Đặt hàng khi chưa đăng nhập | Yêu cầu đăng nhập | Chưa tạo đơn |
| 05 | Mở quản trị bằng tài khoản khách | Không hiển thị dữ liệu quản trị | Quyền khách giữ nguyên |
| 06 | Lọc giá tối đa 250.000đ | Chỉ có mẫu trong hạn mức | Giá từng mẫu ≤ 250.000đ |
| 07 | Mở chi tiết | Đúng tên và thông số | Khớp ID sản phẩm |
| 08 | Giỏ trống | Không thể thanh toán | Không có đơn mới |
| 09 | Thêm hai lần cùng mẫu | Một dòng số lượng 2 | Khi đặt thành công tồn giảm 2 |
| 10 | Mua quá tồn | Chặn tăng hoặc báo thiếu | Tồn giữ nguyên |
| 11 | Chọn tỉnh ngoài TP.HCM rồi chuyển nhận tại quầy | Ẩn 2H, chỉ cho nhận tại quầy | Loại vận chuyển khớp lựa chọn |
| 12 | Đặt COD | Hiện đơn chờ | Tiền chờ thu tăng, thực thu giữ nguyên |
| 13 | Đặt VietQR chưa đối soát | Không cho giao hoặc hoàn tất | Trạng thái thanh toán chưa phải paid |
| 14 | Xác nhận VietQR, giao, hoàn tất | Hiện đã thu | Ghi doanh thu một lần |
| 15 | Khách hủy đơn chờ | Hiện đã hủy | Trả kho và lượt mã một lần |
| 16 | Hoàn tất đơn tại quầy | Khóa lựa chọn trạng thái | Không thể hủy hoặc chuyển ngược |
| 17 | Giữ hàng và chờ hết hạn | Phiếu chuyển Hết hạn | Tồn giảm khi tạo, phục hồi một lần |
| 18 | Đánh dấu khách đã đến | Khóa phiếu | Giải phóng hàng thử |
| 19 | Yêu cầu hoàn toàn bộ đơn, xác nhận đã hoàn và nhập lại kho | Hiện đã hoàn tiền | Loại khỏi doanh thu, phục hồi tồn một lần |
| 20 | Quản trị viên hủy đơn | Mục Vận hành có bản ghi | Đúng ID người thao tác và chênh lệch kho |

Các ca bổ sung kiểm tra mức tiền tối thiểu khi phối bộ, đánh giá trùng, khởi động lại với cột tồn kho cũ, hoàn tiền đơn đã hủy, phản hồi dạng luồng, phiếu giữ không hợp lệ và thay đổi tồn trong lúc phối bộ.

## Kết quả bật Gemini

[Báo cáo tương tác](bao-cao-ai.html) · [Dữ liệu trực tuyến](ai-online.csv)

| Nhóm | Gemini 3.1 Flash Lite | Dự phòng hoặc danh mục | Quy tắc |
|---|---:|---:|---:|
| Nhu cầu | 29 | 1 | 0 |
| So sánh | 16 | 2 | 0 |
| Phối bộ | 6 | 12 | 0 |
| Thiếu thông tin | 0 | 0 | 12 |
| Không phù hợp | 0 | 0 | 12 |

Gemini cung cấp kết quả cho 51/66 lượt đi qua nhánh có mô hình. Trung vị riêng 51 lượt là khoảng 1.530 ms. Thời gian trực tuyến có tính thời gian gọi dịch vụ. Hai lần chạy dùng cùng bộ câu hỏi, mỗi lần có bản chụp danh mục riêng. Các lượt dự phòng có thể do lỗi dịch vụ hoặc kết quả không qua xác thực. Dữ liệu chưa phân tách hai nguyên nhân.

Kiểm tra tự động chỉ đánh giá các điều kiện trong bảng dưới. Ở ca 17 lần 1, lời giải thích nhắc thêm chuột ngoài danh sách ID 3 và 9. Ca 18 lần 1 nhắc thêm giá đỡ. Đã giữ nguyên dữ liệu đo để đối chiếu. Sau lần đo, ứng dụng chuyển sang dựng lời giải thích từ danh sách cuối cùng. Ca kiểm thử `test_setup_reason_uses_final_products` xác nhận thay đổi này với mô hình mô phỏng. Chưa chấm thủ công toàn bộ, chưa có tỷ lệ chính thức về độ chính xác nội dung.

**Kiểm tra trực tuyến bổ sung.** Với DAT-29 và laptop USB-C PD 65W, Gemini nêu điều kiện chia công suất. Thử nghiệm này tách khỏi 90 lượt tư vấn và chưa đo độ chính xác trên nhiều loại thiết bị.

## Đánh giá tư vấn ngoại tuyến

Dữ liệu gồm 56 sản phẩm hiện có trong một giao dịch chỉ đọc với mức cô lập REPEATABLE READ. Mỗi lượt bắt đầu với lịch sử trống và xóa bộ nhớ đệm AI. Nội dung, ID và thời lượng từng lượt có trong [ai-offline.csv](ai-offline.csv).

| Nhóm | Lượt đạt tự động | Điều kiện tự động | Nguồn |
|---|---:|---|---|
| Tư vấn nhu cầu | 30/30 | Có ID, đúng nhóm, còn hàng, dưới ngân sách và kiểm tra tên không dây ở ca 10 | fallback |
| So sánh | 18/18 | Đúng ID và thứ tự, cùng loại, có bảng đối chiếu | catalog |
| Phối phụ kiện | 18/18 | 2–4 món, không lặp nhóm, có nhãn nhu cầu, đủ tồn, tổng đúng và trong ngân sách | fallback |
| Thiếu thông tin | 12/12 | Hỏi lại và không kèm sản phẩm | rules |
| Không phù hợp | 12/12 | Báo không có và không kèm sản phẩm | rules |

Trung vị đo thời gian xử lý hàm cục bộ, gồm kiểm tra tự động và không gồm mạng hoặc hiển thị. Các ca so sánh dùng ID trong danh mục hiện hành. Nếu thay đổi danh mục cần cập nhật các cặp mẫu tương ứng. Ca kiểm tra ID và thông số sử dụng một số hàm phân loại của chính ứng dụng, nên cần kiểm chứng độc lập.

**Cách chấm theo đề cương.** Với từng lượt, đối chiếu thông số trong câu trả lời với dữ liệu gốc, yêu cầu bắt buộc, mức giá và tính phù hợp thực tế. Chỉ ghi Đạt ở cột cuối khi tất cả điều kiện đạt. Ghi rõ nguồn dự phòng, lỗi và trường hợp không phản hồi. Tỷ lệ chính thức bằng số lượt đã thẩm định đạt chia cho 90. Các kết quả ở trên chưa thay thế phần thẩm định này.

## Chạy lại

Từ thư mục gốc, sau khi cấu hình PostgreSQL và cài thư viện theo README, chạy bằng Python 3.11 trở lên. Bộ kiểm thử PostgreSQL cần quyền tạo schema. Bài thử Chrome dùng hồ sơ tạm, có thể đặt biến CHROME_PATH nếu Chrome được cài ở vị trí khác. Bài đánh giá AI ghi lại tệp CSV.

```powershell
py -3 -B -X utf8 -m unittest discover -v
py -3 -B -X utf8 -m tests.browser_smoke
py -3 -B -X utf8 -m tests.evaluate_ai
# Lệnh sau gọi dịch vụ và có thể dùng hạn mức Gemini
py -3 -B -X utf8 -m tests.evaluate_ai --model gemini-3.1-flash-lite
py -3 -B -X utf8 -m tests.ai_report
```
