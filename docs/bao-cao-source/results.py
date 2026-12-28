chapter(4,'KẾT QUẢ, THẢO LUẬN')
H('4.1. Mô hình dữ liệu và đặc tả nghiệp vụ')
S('4.1.1. Danh mục 56 mã hàng')
P('Bản trích ngày 26/12/2026 gồm 56 mã hàng khác nhau, chia đều cho bảy nhóm. Bảng 4.1 trình bày khoảng giá và tồn khả dụng của từng nhóm.')
table('4.1','Cơ cấu danh mục, khoảng giá và tồn khả dụng',"""Nhóm sản phẩm|Dải mã|Giá thấp nhất (đồng)|Giá cao nhất (đồng)|Tồn
Bàn phím cơ|01–08|450.000|4.890.000|116
Chuột và lót chuột|09–16|290.000|3.290.000|180
Âm thanh|17–24|650.000|4.590.000|132
Sạc nhanh và cáp|25–32|140.000|1.590.000|176
Phụ kiện góc máy|33–40|320.000|1.990.000|168
Phụ kiện chơi game di động|41–48|90.000|1.690.000|176
Bộ sản phẩm|49–56|990.000|9.290.000|126""",[4.65,2.3,3.69,3.69,1.67],12,4.4,aligns='01222')
note('Dải mã lược bỏ tiền tố DAT-. Cột tồn ghi số đơn vị có thể bán. Tám bộ sản phẩm được quản lý theo mã riêng và được tách khỏi tổng số mặt hàng đơn.')
body("""Tệp đầu kỳ ghi nhận 952 đơn vị hàng đơn với tổng giá nhập mô phỏng 603.730.000 đồng. Bản trích ngày 26/12/2026 còn 948 đơn vị. Chênh lệch bốn đơn vị thuộc hai mã. DAT-04 giảm từ 16 xuống 15 và DAT-11 giảm từ 28 xuống 25. Để xác định giao dịch gây ra biến động này, cần đối chiếu thêm nhật ký kho.
Mức giá thấp nhất của nhóm chuột và lót chuột là 290.000 đồng, ứng với tấm lót DAT-09. Chiếc chuột rẻ nhất là DAT-11, giá 390.000 đồng. Với câu hỏi “Chuột rẻ nhất bao nhiêu?”, việc lấy giá thấp nhất của cả nhóm sẽ làm kết quả thấp hơn giá thực tế 100.000 đồng. Trường hợp này cho thấy cần phân biệt loại sản phẩm trước khi so sánh giá.""")
S('4.1.2. Dữ liệu giao dịch và trách nhiệm xử lý',True)
body("""Mô hình đã triển khai liên kết tài khoản với đơn hàng, sản phẩm với chi tiết bán và phiếu nhập, cùng lượt tư vấn với thẻ gợi ý. Phụ lục 4 liệt kê các trường dùng để truy vết. Từ cùng một mã hàng, quản trị viên có thể kiểm tra số lượng còn bán, giá đã ghi trên đơn và nguồn tư vấn liên quan.
Thêm vào giỏ, đặt giữ và đặt mua đều thể hiện ý định của khách, nhưng chỉ hai thao tác sau làm giảm tồn khả dụng. Bảng 4.2 trình bày kết quả khi người dùng lặp thao tác hoặc thay đổi dữ liệu trong lúc giao dịch đang mở.""")
table('4.2','Kết quả kiểm tra thao tác lặp và xung đột dữ liệu',"""Tình huống|Kết quả quan sát|Ý nghĩa
Xử lý hết hạn hai lần|Hai phiếu đã quá hạn trả lại hai đơn vị. Lần quét sau giữ nguyên tồn.|Tránh cộng trùng hàng được giải phóng.
Xác nhận khách đã đến hai lần|Lần lặp bị từ chối, tồn giữ ở hai đơn vị.|Ngăn tái sử dụng phiếu đã kết thúc.
Đổi mô tả khi có giao dịch|Giữ số tồn mới. Cập nhật số lượng từ biểu mẫu cũ bị chặn khi có xung đột.|Tránh ghi đè số lượng đã bán.
Hủy đơn khi chờ đối soát|Sau khi xác nhận đã nhận tiền, hệ thống tạo một yêu cầu hoàn và từ chối lần xác nhận tiếp theo.|Tách xử lý hoàn tiền khỏi việc trả hàng vào kho.
Xử lý hoàn tiền lần hai|Yêu cầu đã đóng không được giải quyết lại. Tồn sau khi hoàn tiền giữ nguyên.|Ngăn nhập kho lặp.""",[4.14,6.6,5.26],12,5)
body("""Ở các ca hết hạn phiếu, hủy đơn và hoàn tiền, máy chủ kiểm tra trạng thái hiện tại trước khi xử lý. Nhờ đó, việc gửi lại cùng một yêu cầu không làm thay đổi tồn kho lần thứ hai.
Khi ước tính lãi gộp, hệ thống đếm riêng các đơn thiếu giá vốn để tránh tính nhầm chi phí bằng 0. Giá nhập trên phiếu mẫu chỉ phục vụ kiểm tra phương pháp tính.""")
H('4.2. Website thương mại điện tử',True)
S('4.2.1. Giao diện khách hàng')
P('Trang chủ ở Hình 4.1 hiển thị bảy nhóm sản phẩm. Khách có thể kết hợp từ khóa với bộ lọc nhu cầu và khoảng giá để thu hẹp danh sách.')
pic('4.1','Trang chủ và các bộ lọc của cửa hàng Đức Anh Tech','home')
body("""Khách có thể lọc theo các mục đích như học tập, chơi trò chơi trên máy tính hoặc phát trực tiếp. Từ danh sách kết quả, khách mở từng sản phẩm để xem thông số, kiểm tra khả năng tương thích và đặt giữ nếu muốn thử tại cửa hàng.
Trong phiên thử, khách hỏi “Chuột dưới 500 ngàn”. Trợ lý cục bộ gợi ý chuột Logitech G102 (DAT-11) giá 390.000 đồng. Khách mở thẻ gợi ý để xem thông số rồi thêm sản phẩm vào giỏ từ trang chi tiết.
Phiên thử ngày 27/12/2026 bắt đầu với 32 chiếc DAT-11, độc lập với 28 chiếc trong tệp đầu kỳ và 25 chiếc trong danh mục ngày 26/12/2026. Các ảnh từ Hình 4.2 đến Hình 4.7 được chụp trong cùng phiên, từ lúc khách nhận gợi ý đến khi hủy đơn.""")
S('4.2.2. Chi tiết sản phẩm và xác nhận mua',True)
P('Hình 4.2 cho thấy mã DAT-11, giá bán 390.000 đồng và 32 chiếc còn trong kho trước khi khách xác nhận đặt mua.')
pic('4.2','Trang chi tiết DAT-11 được mở từ thẻ tư vấn','minh-chung-ch4/detail.jpg',13.7)
P('Khách mua một chiếc và trả tiền tại quầy. Hình 4.3 cho thấy tổng tiền là 390.000 đồng, không có phí giao hàng hay khoản giảm giá.')
pic('4.3','Xác nhận đơn một sản phẩm và nhận tại cửa hàng','minh-chung-ch4/checkout.jpg',13.7)
S('4.2.3. Giao diện quản trị và liên kết đơn với tư vấn',True)
P('Hình 4.4 ghi nhận đơn DA1001 trị giá 390.000 đồng. Khách chọn nhận tại cửa hàng Thủ Đức. Đơn đang chờ xác nhận và chưa thu tiền.')
pic('4.4','Đơn DA1001 trên màn hình quản lý đơn hàng','minh-chung-ch4/orders.jpg',14.05)
P('Báo cáo ở Hình 4.5 ghi nhận một lượt tư vấn có thẻ, một lượt mở chi tiết, một lượt thêm vào giỏ và một đơn đặt từ thẻ gợi ý.')
pic('4.5','Báo cáo hiệu quả tư vấn trước khi hủy đơn thử DA1001','minh-chung-ch4/before.jpg',14.05)
P('Sau khi khách gửi yêu cầu hủy qua API, máy chủ trả mã HTTP 200. Bảng 4.3 đối chiếu số liệu của đơn DA1001 trước và sau thao tác này.',br=True,keep=True)
table('4.3','Trạng thái của đơn DA1001 và liên kết tư vấn',"""Chỉ tiêu|Sau đặt|Sau hủy
Tồn khả dụng của DAT-11 (chiếc)|31|32
Lượt tư vấn có thẻ (N)|1|1
Lượt mở chi tiết từ thẻ|1|1
Lượt thêm giỏ có nguồn tư vấn|1|1
Đơn còn hiệu lực từ tư vấn|1|0
Lượt tư vấn dẫn đến đơn còn hiệu lực (M)|1|0
Đơn đã hoàn tất|0|0
Tỷ lệ chuyển đổi (C)|100%|0%""",[10.6,2.7,2.7],12,3.2,aligns='011')
P('Theo công thức (3.2), khi đơn còn hiệu lực, M = N = 1 nên C = 100%. Sau khi hủy, N vẫn bằng 1 và M giảm về 0. Hình 4.6 cho thấy ba bước tương tác đầu vẫn được ghi nhận. Cả hai thời điểm đều chưa có đơn hoàn tất, nên tỷ lệ 100% ban đầu chỉ cho biết khách đã đặt hàng.',before=5)
pic('4.6','Báo cáo hiệu quả tư vấn sau khi hủy đơn DA1001','minh-chung-ch4/after.jpg',15.3)
H('4.3. Trợ lý AI tư vấn sản phẩm',True)
S('4.3.1. Tư vấn theo nhu cầu và hỏi lại')
P('Khi khách hỏi “Chuột dưới 500 ngàn”, tấm lót DAT-09 có giá thấp hơn nhưng khác loại, còn chuột DAT-12 vượt ngân sách. Thẻ DAT-11 đáp ứng cả loại hàng và giá. Khi khách mở thẻ, website chuyển đến đúng trang chi tiết ở Hình 4.2.')
body("""Trong kịch bản nói trên, dịch vụ mô hình được tắt. Hình 4.7 cho thấy phần trả lời và thẻ sản phẩm được tạo từ danh mục cục bộ.""")
pic('4.7','Gợi ý chuột dưới 500.000 đồng trong chế độ cục bộ','minh-chung-ch4/chat.jpg',15.3)
body("""Khả năng ghi nhớ yêu cầu được kiểm tra riêng trên một danh mục nhỏ.
Sau câu “Tìm chuột dưới 500 nghìn”, khách yêu cầu “Chỉ lấy loại Bluetooth”. Chương trình giữ lại chuột Bluetooth giá 420.000 đồng, loại chuột giá 890.000 đồng và bàn phím giá 390.000 đồng. Khi đặt tồn của mẫu phù hợp về 0, kết quả không còn thẻ gợi ý.
Với yêu cầu “Tìm giúp mình cáp sạc phù hợp”, trợ lý hỏi thêm về đầu kết nối và không gửi kèm sản phẩm. Cả hai ca bổ sung đều nằm ngoài bộ 30 tình huống tư vấn.""")
S('4.3.2. So sánh, phối bộ và đối chiếu thiết bị',True)
P('Hình 4.8 minh họa cách trình bày hai mẫu chuột cùng loại. Cả hai đều có giá dưới 800.000 đồng. Người mua có thể đối chiếu giá, kết nối và thông số trước khi chọn.')
pic('4.8','Giao diện so sánh chi tiết hai mẫu chuột DAT-11 và DAT-12','compare_ai',13.6)
P('Bảng 4.4 tóm tắt các thuộc tính trong danh mục thử và số tiền còn lại nếu khách đặt mua một chiếc với ngân sách 800.000 đồng.',keep=True)
table('4.4','Đối chiếu hai mẫu chuột trong tình huống tư vấn',"""Thuộc tính|DAT-11, Logitech G102|DAT-12, Logitech G304
Giá bán|390.000 đồng|750.000 đồng
Kết nối|USB có dây|Đầu thu không dây 2,4 GHz
Khối lượng|85 g|99 g kèm pin
Nguồn điện|Qua dây kết nối|Một pin AA
Số nút lập trình|6|6
Khoản còn lại từ 800.000 đồng|410.000 đồng|50.000 đồng""",[4.5,5.5,6],12,5)
note('USB là chuẩn kết nối nối tiếp đa dụng. Các mức giá thuộc dữ liệu mô phỏng của cửa hàng.')
body("""G304 đắt hơn G102 360.000 đồng. G304 phù hợp nếu khách muốn dùng chuột không dây và có cổng cho đầu thu. Nếu khách yêu cầu kết nối Bluetooth, thông số trong danh mục chưa đủ để xác nhận mẫu nào đáp ứng.
Với ngân sách 1.500.000 đồng dành cho chơi game trên máy tính, chế độ cục bộ đề xuất tấm lót DAT-09, bàn phím DAT-01 và tai nghe DAT-17. Tổng giá 1.390.000 đồng, thấp hơn hạn mức 110.000 đồng. Hình 4.9 minh họa bộ ba món này.""")
pic('4.9','Bộ phụ kiện chơi game với ngân sách 1.500.000 đồng','setup_builder',13.8)
body("""Với cùng đầu vào, ba lượt bật Gemini trong nhật ký đều trả về bàn phím DAT-03 và tấm lót DAT-09, tổng giá đối chiếu là 1.180.000 đồng. Hai bộ đều nằm trong ngân sách nhưng khác số món. Thông tin về thiết bị khách đã có sẽ giúp phân biệt nhu cầu mua thêm tai nghe với nhu cầu thay bàn phím.
Với củ sạc DAT-29, danh mục ghi công suất tối đa 65 W, hai cổng USB-C, một cổng USB-A và giao thức cấp nguồn PD. Do công suất được chia theo số cổng đang dùng, trợ lý cần hỏi khách có sạc đồng thời thiết bị khác hay không trước khi tư vấn cho máy tính cần nguồn 65 W.
Trên trang quản trị, công cụ AI hỗ trợ soạn mô tả, thông số và từ khóa. Quản trị viên cần đối chiếu thông tin trước khi lưu. Chức năng biên tập và kiểm tra tương thích chưa được đánh giá trong bộ 30 tình huống.""")
H('4.4. Kết quả kiểm thử và đánh giá',True)
S('4.4.1. Kết quả chức năng')
P('Ngày 27/12/2026, cả 61 bài kiểm thử máy chủ đều đạt trong 36,357 giây. Bảng 4.5 tách kết quả này khỏi các phép thử trên trình duyệt và thử đặt hàng đồng thời.')
table('4.5','Kết quả kiểm thử chức năng và giao dịch',"""Phạm vi|Đạt/tổng|Bằng chứng quan sát
Nghiệp vụ chính|20/20|Đăng ký, phân quyền, sản phẩm, đặt đơn, xác nhận tiền, giải phóng tồn và hậu mãi.
Các bài còn lại trong mô-đun cửa hàng|37/37|Nhập kho, giá vốn, tư vấn, ghi nhận tương tác và cập nhật sản phẩm khi có giao dịch.
Mô-đun video|4/4|Đường dẫn, tìm kiếm, xếp hạng và xử lý lỗi video.
Chrome, API mô phỏng|6/6|Kiểm tra trang mua hàng và quản trị ở hai độ rộng 390 và 1.440 pixel, thêm hai lượt kiểm tra theo vai trò.
Chrome kết nối PostgreSQL qua FastAPI|20/20|Đối chiếu thao tác trên giao diện với dữ liệu tài khoản, sản phẩm, đơn hàng, giữ hàng và hậu mãi.
Đặt hàng đồng thời|20/20|Hai đợt, mỗi đợt 10 cặp yêu cầu. Mỗi cặp ghi đúng một đơn có sản phẩm thử.""",[4.5,2.15,9.35],12,3.8,aligns='010')
body("""Ba dòng đầu của Bảng 4.5 hợp thành 61 bài kiểm thử. Phụ lục 1 trình bày 20 ca nghiệp vụ phía máy chủ. Phụ lục 5 trình bày 20 ca bổ sung trên trình duyệt. Đầu vào ở hai bộ có thể khác nhau. Chẳng hạn, ca 06 trên máy chủ đặt giá tối đa 250.000 đồng, còn CN06 chọn bộ lọc “Dưới 500k” trên website và thu được đúng 15 mã theo truy vấn.
Ở CN10, giỏ đã có hai chiếc khi tồn giảm còn một. Giao diện yêu cầu giảm số lượng và khóa nút thanh toán. Số đơn vẫn là hai. Ca này đạt vì hệ thống ngăn giao dịch vượt tồn trước khi gửi đơn.
Ở CN14, xác nhận thanh toán VietQR làm số tiền thực thu tăng từ 0 lên 415.000 đồng. Khi đơn chuyển sang hoàn tất, số tiền vẫn là 415.000 đồng. Kết quả này cho thấy hệ thống chỉ ghi nhận khoản thu một lần trong kịch bản thử.""")
S('4.4.2. Kết quả khi hai khách cùng mua đơn vị cuối',True)
P('Bảng 4.6 tổng hợp hai đợt thử khi hai khách cùng đặt chiếc DAT-40 cuối cùng. Phụ lục 3 ghi mã phản hồi của từng cặp yêu cầu.',keep=True)
table('4.6','Kết quả đặt đồng thời khi chỉ còn một chiếc DAT-40',"""Đợt thử|Số cặp|Số yêu cầu|Chấp nhận|Từ chối|Số đơn mới|Số lần hết hàng
Đợt 1|10|20|10|10|10|10
Đợt 2|10|20|10|10|10|10
Tổng|20|40|20|20|20|20""",[2,1.7,2.2,2.3,1.9,2.2,3.7],12,6,aligns='0111111',strong=True)
body("""Với cả 20 cặp, một yêu cầu nhận mã HTTP 200 và yêu cầu kia nhận mã 400. Mỗi cặp chỉ tạo một dòng chi tiết chứa DAT-40 và tồn cuối bằng 0. Như vậy, tổng cộng có 20 đơn được tạo từ 40 yêu cầu. Ở đợt 2, chương trình còn xác nhận phản hồi 400 có thông báo về số lượng trong kho.
Kết quả phù hợp với cơ chế khóa dòng. Nếu giao dịch thứ nhất đang giữ khóa trên dòng DAT-40, giao dịch thứ hai phải chờ. Sau khi giao dịch thứ nhất trừ chiếc cuối cùng và hoàn tất, giao dịch thứ hai đọc được tồn bằng 0 nên yêu cầu bị từ chối.
Trường hợp này cũng làm rõ ý nghĩa của tồn hiển thị khi tư vấn. Cả hai khách có thể nhìn thấy một chiếc còn bán trước khi đặt. Nếu chỉ dựa vào con số trên giao diện, cả hai đều có thể gửi đơn hợp lệ về hình thức. Việc đọc lại số lượng sau khi khóa dòng giúp máy chủ quyết định đơn nào còn đủ hàng.
Phép thử đồng bộ thời điểm gửi yêu cầu, còn thứ tự thực thi phụ thuộc vào hệ điều hành và kết nối cơ sở dữ liệu. Hai mươi lần lặp chưa bao quát tình huống một khách mua trong lúc khách khác đặt giữ cùng mặt hàng. Chưa thể dùng kết quả này để suy ra số đơn hệ thống xử lý được trong một giây.""")
S('4.4.3. Kết quả kiểm tra quy tắc tư vấn',True)
P('Bảng 4.7 trình bày kết quả theo năm nhóm. Mỗi chế độ có 30/30 tình huống đạt đủ ba lần theo tiêu chí tự động trong Bảng 3.4. Phụ lục 2 liệt kê từng đầu vào và thời gian xử lý.',keep=True)
table('4.7','Kết quả kiểm tra tự động theo nhóm tình huống',"""Nhóm tình huống|Mã ca|Cục bộ|Bật Gemini|Số ca đạt cả ba lần ở mỗi chế độ
Tư vấn theo nhu cầu|01–10|30/30|30/30|10/10
So sánh|11–16|18/18|18/18|6/6
Phối bộ phụ kiện|17–22|18/18|18/18|6/6
Thiếu thông tin|23–26|12/12|12/12|4/4
Không có lựa chọn|27–30|12/12|12/12|4/4
Tổng cộng|01–30|90/90|90/90|30/30""",[4.78,1.93,2.4,2.62,4.27],12,3.1,aligns='01111',strong=True)
note('Hai cột chế độ ghi số lượt đạt trên số lượt thử. Cột cuối đếm tình huống, mỗi tình huống gồm ba lượt.')
P('Đọc lại 24 phản hồi không kèm sản phẩm ở mỗi chế độ cho thấy ca 23 hỏi về loại hàng, mục đích và ngân sách. Các ca 24–26 dùng cùng một câu hỏi về thiết bị, tính năng và mức chi. Các ca 27–30 đều thông báo chưa có lựa chọn và hỏi khách muốn nới điều kiện nào. Phép kiểm tra tự động chỉ xét mã trả về và dấu hiệu trong câu chữ, nên chưa đo được mức độ cụ thể của lời tư vấn.')
S('4.4.4. Nguồn phản hồi và độ ổn định của danh sách')
P('Hình 4.10 phân chia 90 lượt của chế độ bật Gemini theo nguồn trả lời. Quy tắc xử lý toàn bộ 24 lượt cần hỏi thêm hoặc thông báo chưa có lựa chọn phù hợp.')
pic('4.10','Nguồn phản hồi theo nhóm khi bật Gemini','sources',14.2)
body("""Trong 66 lượt còn lại, Gemini cung cấp 51 phản hồi (77,27%). Nếu tính trên toàn bộ 90 lượt, tỷ lệ này là 56,67%. Có 13 lượt dùng phương án dự phòng và hai lượt dùng bảng so sánh từ danh mục. Nhật ký chưa tách được trường hợp dịch vụ gặp lỗi với trường hợp gợi ý bị loại khi kiểm tra.
Bảng 4.8 phân tích độ ổn định của 22 tình huống có mã hàng. Tám tình huống còn lại được thiết kế để không trả về sản phẩm nên được loại khỏi phép tính.""")
table('4.8','Độ ổn định của danh sách gợi ý qua ba lần lặp',"""Nhóm tình huống|Cục bộ, cùng tập mã|Cục bộ, cùng thứ tự|Bật Gemini, cùng tập mã|Bật Gemini, cùng thứ tự
Tư vấn theo nhu cầu|10/10|10/10|8/10|6/10
So sánh|6/6|6/6|6/6|6/6
Phối bộ phụ kiện|6/6|6/6|6/6|6/6
Tổng cộng|22/22|22/22|20/22|18/22""",[4.28,2.79,2.75,3.09,3.09],12,4,aligns='01111',strong=True)
note('Mỗi ô ghi số tình huống thỏa tiêu chí trên tổng số tình huống của nhóm. Cùng thứ tự đòi hỏi các dãy mã giống nhau ở cả ba lần.')
P('Cả bốn thay đổi đều thuộc nhóm tư vấn theo nhu cầu. Ca 02 (bàn phím) và 04 (tai nghe) thay đổi thành phần. Ca 05 (củ sạc) và 09 (tay cầm) chỉ đổi thứ tự. Sáu ca so sánh nhận sẵn danh sách ID nên kết quả 6/6 ở nhóm này phản ánh việc giữ đúng đầu vào.')
S('4.4.5. Thời gian xử lý và các lượt kéo dài bất thường')
P('Hình 4.11 so sánh trung vị thời gian xử lý từng nhóm. Chênh lệch lớn nhất thuộc nhóm so sánh, từ 88 ms ở chế độ cục bộ lên 1.538 ms khi bật Gemini.')
pic('4.11','Trung vị thời gian xử lý từng nhóm ở hai chế độ','latency',14.2)
P('Bảng 4.9 trình bày thêm trung bình và giá trị lớn nhất để nhận diện các lượt chờ kéo dài. Các số liệu được làm tròn đến mili giây.',keep=True)
table('4.9','Thống kê thời gian xử lý của bộ thử theo chế độ',"""Chế độ|Số lượt|Trung vị (ms)|Trung bình (ms)|Lớn nhất (ms)
Cục bộ|90|172|167|268
Bật Gemini|90|1.225|3.881|222.385
Bật Gemini, loại ca 07|87|1.141|931|4.003""",[5,2,2.7,3.2,3.1],12,4,aligns='02222')
note('Đơn vị ms là mili giây. Dòng cuối chỉ dùng để phân tích độ nhạy. Hai dòng đầu giữ đủ 90 lượt của từng chế độ.')
body("""Ba lượt bật Gemini ở ca 07 (“Webcam dưới 2 triệu”) đều trả về DAT-40 và lần lượt kéo dài 1,36 giây, 222,38 giây và 44,53 giây. Ba lượt chiếm 76,8% tổng thời gian. Khi tách ca này, trung bình giảm từ 3.881 ms xuống 931 ms, trung vị giảm 84 ms.
Trung vị của 51 lượt do Gemini trả lời là 1.530 ms. Riêng nhóm phối bộ có 12/18 lượt dùng dự phòng. Vì vậy, trung vị 322 ms của cả nhóm không thể hiện tốc độ xử lý riêng của mô hình.""")
S('4.4.6. Độ nhất quán giữa lời giải thích và bộ phụ kiện')
P('Cả 18 lượt phối bộ khi bật Gemini đều đạt kiểm tra tự động. Bảng 4.10 đối chiếu lời giải thích với các mã được chọn và giá ngày 26/12/2026.',keep=True)
table('4.10','Đối chiếu thành phần và lời giải thích khi bật Gemini',"""Ca|Nhu cầu|Hạn mức|Mã đã chọn|Tổng giá|Số lượt khớp
17|Chơi game máy tính|1.500|03, 09|1.180|0/3
18|Học tập|1.000|11, 01|840|0/3
19|Phát trực tiếp|3.000|09, 33, 03, 23|2.690|3/3
20|Chơi game di động|1.500|41, 25, 17|880|3/3
21|Chơi game máy tính|3.000|09, 01, 17, 36|2.040|3/3
22|Học tập|2.000|25, 09, 33, 01|1.200|3/3""",[1.1,3.97,2.34,3.53,2.45,2.61],12,3.4,aligns='102021')
note('Giá và hạn mức tính bằng nghìn đồng. Mã lược tiền tố DAT-. Lượt khớp là lượt không mô tả thêm món ngoài danh sách.')
P('Ở ca 17, bàn phím DAT-03 giá 890.000 đồng và tấm lót DAT-09 giá 290.000 đồng có tổng giá 1.180.000 đồng. Cả ba lời giải thích đều nhắc đến chuột không dây và đề xuất phương án khác với danh sách trên thẻ. Nếu đặt đúng bộ hiển thị, khách chỉ nhận bàn phím và tấm lót.',br=True)
body("""Ở ca 18, chuột DAT-11 và bàn phím DAT-01 có tổng giá 840.000 đồng. Cả ba lời giải thích đều mô tả thêm giá đỡ máy tính. Nếu thêm giá đỡ DAT-33 giá 320.000 đồng, khách phải trả 1.160.000 đồng, vượt ngân sách 160.000 đồng.
Ở chế độ cục bộ, cả 18/18 lượt khớp về thành phần. Khi bật Gemini, 12/18 lượt khớp (66,67%), đều thuộc nhánh dự phòng. Sáu lượt do Gemini trực tiếp trả lời đều mô tả thừa món. Sáu lượt này chỉ thuộc hai tình huống, mỗi tình huống lặp ba lần.
Sau đợt đo, máy chủ lọc các mã theo nhóm hàng và ngân sách rồi lấy tên và thông số của từng món đã chọn để viết lời giải thích.""")
S('4.4.7. Kiểm tra hồi quy sau khi sửa cách giải thích')
P('Bảng 4.11 trình bày kết quả chạy lại sáu tình huống với danh mục ngày 26/12/2026. Mỗi tình huống lặp ba lần, có xóa bộ nhớ đệm trước mỗi lượt. Cả 18 lượt đều chạy cục bộ.',keep=True)
table('4.11','Kết quả kiểm tra hồi quy cục bộ đối với bộ phụ kiện',"""Ca|Đầu vào mô phỏng|Giữ nguyên mã và thứ tự|Lời khớp với bộ
17–18|Sáu danh sách mã kèm lời giải thích cũ có món thừa.|6/6|6/6
19–22|Danh sách trống để kích hoạt phương án dự phòng.|12/12|12/12
Tổng|Sáu tình huống, mỗi ca ba lần.|18/18|18/18""",[1.65,7.55,3.65,3.15],12,4.5,aligns='1011',strong=True)
note('Lời khớp khi các tên trong phần giải thích trùng với tên của từng mã đã chọn, đúng thứ tự và không có món thừa.')
body("""Với ca 18, lời mới chỉ nêu chuột DAT-11 và bàn phím DAT-01. Tổng giá là 840.000 đồng, còn dư 160.000 đồng. Cả 18 bộ đều gồm hai đến bốn món khác nhóm, còn hàng, đúng nhãn nhu cầu và không vượt hạn mức.
Nhật ký chỉ lưu các mã cuối cùng, thiếu phản hồi gốc trước khi lọc. Vì vậy, phép thử xác nhận cách tạo lời giải thích từ mã đã chọn. Chưa có số đo trực tuyến sau sửa để kết luận về khả năng chọn mã của Gemini.""")
S('4.4.8. Đối chiếu nội dung của 180 phản hồi đã lưu',True)
P('Bảng 4.12 trình bày kết quả khi áp dụng thêm các tiêu chí về nội dung cho từng nhóm trong nhật ký gốc. Các lượt hồi quy ở mục 4.4.7 được tính riêng.',keep=True)
table('4.12','Số lượt đáp ứng tiêu chí đối chiếu nội dung theo nhóm',"""Nhóm|Điều kiện đối chiếu|Cục bộ|Bật Gemini
Nhu cầu|Tập tên mẫu nhận diện trong lời trùng với tập mã trên thẻ.|30/30|24/30
So sánh|Đúng mã, đúng chênh lệch giá và có lý do cho từng mẫu.|9/18|18/18
Phối bộ|Lời giải thích không nêu thêm món ngoài bộ.|18/18|12/18
Thiếu thông tin|Hỏi thêm về loại hàng hoặc thiết bị, nhu cầu và mức chi, không gửi mã.|12/12|12/12
Không có lựa chọn|Ngân sách dưới giá thấp nhất, báo không có hàng phù hợp và hỏi khách muốn nới điều kiện nào.|12/12|12/12""",[3.36,7.55,2.38,2.71],12,4.1,aligns='0011')
note('Mẫu số là số lượt trong từng nhóm của mỗi chế độ. Cột bật Gemini gồm cả các lượt hệ thống trả lời bằng quy tắc, danh mục hoặc phương án dự phòng.')
body("""Ở ca 02 và 04, cả sáu lượt bật Gemini đều nêu bốn mẫu nhưng chỉ trả ba mã. Lần đầu của ca 02, lời tư vấn nhắc bàn phím E-DRA EK368L Alpha giá 490.000 đồng trong khi các thẻ chỉ có DAT-01, DAT-03 và DAT-04. Mẫu được nhắc thêm vẫn dưới một triệu đồng, nhưng khách không thể mở mẫu đó từ các thẻ đi kèm.
Ở ca 14–16, cả chín lượt so sánh cục bộ đều nêu đúng chênh lệch giá nhưng chỉ giải thích lý do chọn mẫu rẻ nhất. Chẳng hạn, ở ca 15, khách biết DAT-28 rẻ hơn DAT-29 100.000 đồng, còn phần lý do chọn DAT-29 để trống.
Một lượt có đủ mã và lý do vẫn có thể chứa nhận định chưa kiểm chứng. Ở lần thứ ba của ca 09, lời tư vấn mô tả tay cầm DAT-48 là “không độ trễ”. Danh mục chỉ ghi kết nối USB-C trực tiếp và không cung cấp số đo độ trễ. Tương tự, ở lần đầu của ca 15, nhận định công nghệ GaN5 “mới hơn” chưa thể kiểm chứng từ các trường dữ liệu đã lưu.
Mỗi nhóm có tiêu chí riêng. Vì vậy, các tỷ lệ trong Bảng 4.12 giúp xác định phần cần sửa ở từng chức năng và không được gộp thành một điểm chính xác chung.""")
H('4.5. Thảo luận',True)
S('4.5.1. Điều kiện để một gợi ý có thể chuyển thành đơn')
body("""Trong phiên DA1001, thẻ gợi ý đáp ứng yêu cầu về loại chuột và mức giá. Tuy nhiên, số lượng trên thẻ có thể thay đổi trước khi khách đặt mua. Ở cả 20 cặp yêu cầu mua chiếc DAT-40 cuối cùng, chỉ một khách đặt được hàng. Máy chủ vì vậy cần kiểm tra lại giá và tồn ngay khi ghi đơn.
Lê Xuân Cù (2023a) ghi nhận mối liên hệ giữa chất lượng thông tin với sự tin tưởng và cảm nhận hữu ích. Ở ca 18, người mua có thể hiểu rằng giá 840.000 đồng đã gồm giá đỡ. Nghiên cứu chưa khảo sát ảnh hưởng của sai lệch này đến quyết định mua.""")
S('4.5.2. Vai trò của mô hình và quy tắc')
body("""Liu et al. (2023) nhận thấy hiệu quả kết hợp hệ gợi ý với mô hình ngôn ngữ phụ thuộc vào tác vụ. Trong đợt đo này, Gemini trả lời 29/30 lượt tư vấn theo nhu cầu và 6/18 lượt phối bộ. Phối bộ đòi hỏi xét đồng thời số món, nhóm hàng và tổng giá. Nhật ký chưa ghi rõ lý do chuyển sang dự phòng ở từng lượt.
Việc cấp dữ liệu danh mục trước khi sinh câu trả lời vận dụng nguyên tắc truy xuất của Lewis et al. (2020). Sai lệch ở ca 17 và 18 cho thấy hệ thống còn phải đồng bộ lời giải thích với các mã giữ lại sau khi lọc.
Với DAT-29, công suất tối đa 65 W chưa cho biết công suất từng cổng khi sạc nhiều thiết bị. Trợ lý cần nêu rõ phần thông tin còn thiếu, phù hợp với cách tiếp cận của Tangarajan et al. (2025).""")
S('4.5.3. Giới hạn của thực nghiệm')
body("""Ba lần lặp chỉ phản ánh độ ổn định trên cùng cách diễn đạt. Bộ thử dùng chung một số hàm phân loại với ứng dụng. Các từ khóa đối chiếu tên mẫu cũng chỉ bao quát danh mục và bộ câu hỏi đã chọn.
Trong sáu ca phối bộ khi bật Gemini, hai ca luôn dùng mô hình và bốn ca luôn dùng dự phòng. Sự khác biệt giữa các tình huống và việc thiếu bản sao danh mục tại thời điểm đo khiến nghiên cứu chưa thể tách riêng ảnh hưởng của mô hình.
Thực nghiệm diễn ra trên một máy, với thanh toán và giá vốn mô phỏng. Phiên DA1001 chỉ gồm một đơn đặt rồi hủy, chưa đủ để ước lượng tỷ lệ mua, lợi nhuận hay mức độ hài lòng của khách hàng.""")

