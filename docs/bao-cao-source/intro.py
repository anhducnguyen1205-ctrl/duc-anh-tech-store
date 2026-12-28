chapter(1,'MỞ ĐẦU')
H('1.1. Tính cấp thiết của đề tài')
body("""Theo Bộ Công Thương (2025), quy mô thương mại điện tử (TMĐT) Việt Nam năm 2025 đạt khoảng 31 tỷ USD, tăng 25,5%. Khi mua thiết bị công nghệ trực tuyến, khách hàng thường phải tự đối chiếu giá bán, chuẩn kết nối và thông số của nhiều sản phẩm. Tên gọi chung của một nhóm hàng đôi khi che khuất khác biệt quyết định khả năng sử dụng.
Chẳng hạn, một khách hàng cần chuột Bluetooth giá dưới 500.000 đồng. Trong danh mục của cửa hàng mô phỏng Đức Anh Tech, Logitech G102 có giá 390.000 đồng nhưng dùng dây USB. Logitech G304 có giá 750.000 đồng và kết nối qua đầu thu 2,4 GHz. Nếu chỉ lọc theo giá hoặc tìm từ khóa “không dây”, người mua có thể chọn nhầm. Với yêu cầu này, trợ lý cần giải thích điều kiện chưa đáp ứng và hỏi khách có thể điều chỉnh điều kiện nào.
Đức Anh Tech mô phỏng hoạt động giao hàng tại Thành phố Hồ Chí Minh (TP.HCM) và giữ hàng để khách đến thử tại Thủ Đức. Trong lúc một người xem gợi ý, người khác có thể đặt giữ chiếc cuối cùng. Hệ thống vì thế cần kiểm tra tồn kho cả khi tư vấn lẫn khi tiếp nhận đơn.
Jannach et al. (2021) phân tích cách khai thác sở thích qua nhiều lượt trao đổi. Liu et al. (2023) nghiên cứu việc kết hợp hệ gợi ý với mô hình ngôn ngữ trong tư vấn trước bán hàng. Khi áp dụng vào cửa hàng, một câu hỏi thực tiễn là liệu người mua có nhận đúng những món được mô tả với mức giá đã dự kiến hay không.
Từ yêu cầu đó, đề tài xây dựng website liên kết từng gợi ý với dữ liệu sản phẩm và giao dịch. Liên kết này giúp đối chiếu lời tư vấn với mặt hàng khách có thể đặt mua và xác định thời điểm phát sinh sai lệch.""")
H('1.2. Mục tiêu nghiên cứu')
S('1.2.1. Mục tiêu tổng quát')
P('Xây dựng website kinh doanh thiết bị và phụ kiện công nghệ tích hợp trợ lý trí tuệ nhân tạo (AI) tư vấn bằng tiếng Việt dựa trên nhu cầu của khách hàng và dữ liệu sản phẩm của cửa hàng.')
S('1.2.2. Mục tiêu cụ thể')
body("""– Phân tích nghiệp vụ của khách hàng, nhân viên bán hàng, thủ kho và quản trị viên để thiết kế cơ sở dữ liệu cho 56 mã hàng thuộc bảy nhóm và các giao dịch liên quan.
– Xây dựng giao diện mua hàng và giao diện quản trị, kết nối các bước tìm kiếm, giữ hàng, đặt mua, thanh toán, cập nhật kho và xử lý sau bán hàng.
– Tích hợp bốn chức năng tư vấn theo nhu cầu, so sánh sản phẩm, phối bộ phụ kiện theo ngân sách và kiểm tra khả năng tương thích của thiết bị. Xây dựng công cụ hỗ trợ quản trị viên biên tập thông tin sản phẩm.
– Đánh giá chức năng website qua 20 ca nghiệp vụ chính và đánh giá trợ lý qua 30 tình huống. Các chỉ tiêu gồm tỷ lệ đạt theo quy tắc, độ ổn định của danh sách gợi ý, thời gian xử lý và mức độ nhất quán giữa lời giải thích với các món trong bộ phụ kiện.""")
H('1.3. Đối tượng và phạm vi nghiên cứu')
body("""Đối tượng nghiên cứu là quy trình lựa chọn và đặt mua thiết bị, phụ kiện công nghệ trên website, từ khi khách mô tả nhu cầu bằng tiếng Việt đến khi hệ thống ghi nhận đơn hàng hoặc phiếu giữ hàng.
Phạm vi nghiên cứu là cửa hàng mô phỏng Đức Anh Tech tại Thủ Đức, TP.HCM. Thời gian thực hiện theo đề cương từ tháng 11/2026 đến tháng 3/2027. Danh mục đối chiếu được trích ngày 26/12/2026. Giá bán, giá vốn và các giao dịch đều phục vụ thử nghiệm.
Các phép thử được tiến hành trên máy phát triển, với quy trình xác nhận chuyển khoản mô phỏng. Nghiên cứu chưa khảo sát người mua thực tế, chưa đo ảnh hưởng đến doanh số và chưa đánh giá khả năng chịu tải khi triển khai tại nhiều cửa hàng.""")
chapter(2,'TỔNG QUAN TÀI LIỆU')
H('2.1. Lựa chọn thiết bị và phụ kiện trên website bán lẻ')
S('2.1.1. Mã hàng và thuộc tính kỹ thuật')
body("""Mỗi mặt hàng trong danh mục Đức Anh Tech có một mã quản lý kho (SKU), từ DAT-01 đến DAT-56. Cơ sở dữ liệu dùng mã định danh nội bộ (ID) để liên kết các bảng. Chẳng hạn, ID 11 ứng với SKU DAT-11 trong bản trích dùng để đối chiếu. Khi phân tích nhật ký, cần tra quan hệ này trên đúng danh mục vì ID có thể thay đổi khi khởi tạo lại dữ liệu.
Khách hàng thường mô tả mục đích sử dụng trước khi nêu thông số. Một câu hỏi về bàn phím cho góc học tập có thể liên quan đến chiều rộng mặt bàn, số phím hoặc kiểu kết nối. Bảng 2.1 trình bày cách chuyển một số yêu cầu thành điều kiện có thể kiểm tra trực tiếp.""")
table('2.1','Thuộc tính cần đối chiếu theo yêu cầu mua hàng',"""Yêu cầu|Dữ liệu cần đọc|Thông tin cần làm rõ
Bàn phím nhỏ gọn|Số phím, kích thước, kiểu kết nối|Khách cần cụm phím số riêng hay ưu tiên tiết kiệm diện tích?
Chuột không dây|Giao thức kết nối và đầu thu đi kèm|Máy có cổng cho đầu thu hay chỉ dùng Bluetooth?
Sạc máy tính 65 W|Cổng ra, giao thức, cách chia công suất|Khách định sạc một hay nhiều thiết bị cùng lúc?
Bộ phụ kiện học tập|Loại phụ kiện, giá từng món và tổng giá|Khách đã có những món nào và cần bổ sung món nào?""",[4,5.3,6.7],12,4.5)
S('2.1.2. Điều kiện bắt buộc và sở thích')
body("""Điều kiện bắt buộc xác định sản phẩm nào được đưa vào danh sách. Chẳng hạn, yêu cầu “dưới 900.000 đồng” loại cả sản phẩm có giá đúng 900.000 đồng. Sở thích giúp xếp thứ tự ưu tiên trong các lựa chọn còn lại. Nếu khách chỉ nói “thích màu sáng”, việc loại mọi mẫu chưa ghi màu có thể bỏ sót sản phẩm phù hợp.
Trong trường hợp chưa có thông tin về một thuộc tính bắt buộc, trợ lý cần nêu phần còn thiếu. Việc tìm thấy đúng tên cổng chưa đủ căn cứ để kết luận hai thiết bị dùng được với nhau ở mọi chế độ.""")
H('2.2. Bối cảnh mua trực tuyến và nhận tại cửa hàng')
body("""Hiệp hội Thương mại điện tử Việt Nam (2025) đưa dữ liệu chuyển phát theo địa phương vào chỉ số TMĐT bán lẻ. Ở phạm vi một cửa hàng, hình thức nhận hàng cũng chi phối cách quản lý số lượng có thể bán. Tại Đức Anh Tech, khách có thể chọn giao tiêu chuẩn, giao nhanh trong khu vực hỗ trợ hoặc đến nhận tại quầy. Khách muốn trải nghiệm thiết bị trước khi mua có thể đặt giữ trong 24 giờ.
Tồn khả dụng là số đơn vị cửa hàng có thể bán tại thời điểm truy vấn. Khi khách thêm sản phẩm vào giỏ, số lượng này giữ nguyên. Khi máy chủ chấp nhận đơn hoặc tạo phiếu giữ, tồn khả dụng giảm. Nếu khách không đến, hệ thống trả lại hàng vào tồn khả dụng khi xử lý phiếu hết hạn.
Trạng thái giao hàng và trạng thái thanh toán được theo dõi riêng. Với hình thức thanh toán khi nhận hàng (COD), đơn mới tạo làm tăng số tiền chờ thu. Với VietQR, khách có thể báo đã chuyển khoản trước khi quản trị viên xác nhận đã nhận tiền. Nếu đơn bị hủy trong khoảng thời gian này, cửa hàng vẫn phải đối soát khoản tiền khách đã báo chuyển.""")
H('2.3. Cơ sở phương pháp tư vấn sản phẩm')
S('2.3.1. Khai thác nhu cầu qua hội thoại')
body("""Jannach et al. (2021) phân loại các hệ tư vấn hội thoại theo ý định người dùng, nguồn tri thức và cách đánh giá. Một đặc điểm quan trọng là người mua có thể bổ sung, sửa đổi hoặc bác bỏ gợi ý. Hệ thống cần xác định phần yêu cầu nào còn hiệu lực sau mỗi lượt.
Ví dụ, câu đầu “Tìm chuột dưới 2 triệu” xác định loại sản phẩm và giới hạn giá. Câu tiếp theo “Giảm xuống dưới 500 ngàn” thay đổi mức chi nhưng vẫn giữ loại chuột. Nếu ghép hai câu rồi lấy số tiền đầu tiên, hệ thống có thể đề xuất G304 giá 750.000 đồng. Vì vậy, một ca thử nhiều lượt phải đối chiếu kết quả với điều kiện mới nhất.
Một tình huống khác là khách chưa cho biết cáp sẽ nối thiết bị nào. Câu hỏi bổ sung về hai đầu kết nối có giá trị hơn một danh sách dài cáp cùng mức giá. Tiêu chí chấm cần ghi nhận cả khả năng hỏi lại đúng lúc.""")
S('2.3.2. Truy xuất danh mục trước khi sinh câu trả lời',True)
body("""Lewis et al. (2020) đề xuất phương pháp sinh văn bản tăng cường truy xuất (RAG), kết hợp tri thức trong mô hình với thông tin lấy từ nguồn bên ngoài. Bộ truy xuất tìm đoạn văn liên quan trong chỉ mục vectơ. Với cửa hàng, dữ liệu cần tra cứu chủ yếu là các bản ghi có cấu trúc, trong đó giá và số lượng có thể thay đổi sau mỗi giao dịch.
Đề tài sử dụng nguyên tắc truy xuất trước khi sinh văn bản. Chương trình đọc dữ liệu từ PostgreSQL, lọc sản phẩm bằng quy tắc và gửi thông tin liên quan cho mô hình ngôn ngữ lớn (LLM). Hình 2.1 trình bày quy trình này. Hệ thống không huấn luyện bộ truy xuất vectơ.""")
pic('2.1','Các bước tư vấn dựa trên dữ liệu sản phẩm','1_image2',13.35)
S('2.3.3. Kiểm tra danh sách và lời giải thích')
body("""Một câu trả lời có thể chứa hai phần. Phần thứ nhất gồm các mã sản phẩm dùng để dựng thẻ mua hàng. Phần thứ hai giải thích vì sao người mua nên chọn những sản phẩm đó. Hai phần có thể khác nhau nếu bộ lọc loại một món sau khi mô hình đã soạn lời giải thích.
Phép kiểm tra thứ nhất xác nhận từng mã tồn tại, đúng nhóm, đủ tồn và phù hợp mức chi. Phép kiểm tra thứ hai đối chiếu các món được nhắc tới và những khẳng định kỹ thuật trong câu chữ. Cách tách này cho phép định vị sai lệch ngay cả khi khách vẫn có thể đặt hàng thành công.""")
H('2.4. Tình hình nghiên cứu trong và ngoài nước',True)
S('2.4.1. Nghiên cứu tại Việt Nam')
body("""Lê Xuân Cù (2023a) khảo sát 307 người mua hàng trực tuyến tại Việt Nam có ý định sử dụng chatbot. Tác giả vận dụng lý thuyết xem xét kỹ lưỡng để nghiên cứu vai trò của thông tin đối với sự tin tưởng và cảm nhận hữu ích. Kết quả cho thấy độ chính xác, sự phù hợp và tính tin cậy của thông tin có liên hệ tích cực với các yếu tố này. Đây là cơ sở để bổ sung việc đối chiếu lời giải thích với danh mục khi đánh giá tư vấn.
Trong nghiên cứu về ý định mua sắm trực tuyến tại Việt Nam, Lê Xuân Cù (2023b) thu thập dữ liệu của 412 người mua và kiểm định các giả thuyết bằng mô hình cấu trúc tuyến tính. Khả năng phản hồi nhanh, tương tác và cá nhân hóa đều có liên hệ với ý định sử dụng chatbot. Nghiên cứu gợi ý nên quan sát thời gian xử lý bên cạnh chất lượng câu trả lời. Phép đo thời gian trong tiểu luận chỉ phản ánh hoạt động của chương trình, chưa cho biết khách có sẵn sàng chờ hay không.""")
S('2.4.2. Nghiên cứu quốc tế')
body("""Li et al. (2018) xây dựng ReDial gồm hơn 10.000 cuộc hội thoại về đề xuất phim và thử nghiệm cách phối hợp các thành phần xử lý hội thoại với hệ gợi ý. Công trình cho thấy có thể khai thác sở thích được nêu ngay trong đối thoại. Khi chuyển sang bán lẻ thiết bị, cần bổ sung điều kiện về hàng còn bán và giá tại thời điểm mua.
Liu et al. (2023) nghiên cứu đối thoại tư vấn trước bán hàng trên dữ liệu TMĐT thực tế. Nhóm tác giả thử hai hướng phối hợp giữa hệ gợi ý và mô hình ngôn ngữ trên bốn tác vụ. Hiệu quả phụ thuộc vào tác vụ và cách phối hợp. Do đó, tỷ lệ phản hồi do mô hình cung cấp trong tiểu luận được phân tích riêng cho tư vấn, so sánh và phối bộ.
Tangarajan et al. (2025) đề xuất hệ hỏi đáp sản phẩm kết hợp lịch sử hội thoại, hồ sơ người dùng và thuộc tính hàng hóa. Bản tiền công bố mô tả cách phát hiện khoảng trống thông tin trong danh mục. Với Đức Anh Tech, một ứng dụng trực tiếp là nêu rõ thông số còn thiếu khi người mua hỏi về tương thích.""")
H('2.5. Vấn đề nghiên cứu và tiêu chí đối chiếu')
P('Các nghiên cứu về ý định sử dụng chatbot chủ yếu dựa vào đánh giá của người dùng. Trong khi đó, nhật ký cửa hàng cho phép xác định mã được đề xuất, giá có thể kiểm tra và giao dịch phát sinh. Bảng 2.2 liên hệ các công trình đã khảo cứu với những câu hỏi có thể trả lời bằng dữ liệu của đề tài.')
table('2.2','Mối liên hệ giữa cơ sở nghiên cứu và phép đo',"""Cơ sở nghiên cứu|Câu hỏi áp dụng tại cửa hàng|Bằng chứng sử dụng
Lê Xuân Cù (2023a, 2023b)|Lời tư vấn có khớp dữ liệu và phản hồi có bị chậm bất thường?|Nội dung, mã hàng, thời gian xử lý từng lượt.
Li et al. (2018) và Jannach et al. (2021)|Khi khách đổi mức chi, trợ lý có giữ đúng loại hàng và điều kiện mới?|Ca hồi quy nhiều lượt và các trường hợp cần hỏi lại.
Lewis et al. (2020) và Liu et al. (2023)|Những tác vụ nào dùng phản hồi mô hình, những tác vụ nào cần xử lý tại chỗ?|Nguồn phản hồi của từng tác vụ và danh sách mã trả về.
Tangarajan et al. (2025)|Khi thiếu thông số, hệ thống có đủ căn cứ để khẳng định khả năng sử dụng?|Thông tin cổng, giao thức và những điều kiện còn thiếu.""",[4.35,6.1,5.55],12,5)
body("""Từ cơ sở trên, nghiên cứu tập trung vào ba câu hỏi.
Thứ nhất, khi khách đặt rồi hủy một đơn từ thẻ gợi ý, hệ thống ghi nhận mã hàng, số tiền, tồn kho và lượt chuyển đổi như thế nào?
Thứ hai, tỷ lệ đạt theo quy tắc, độ ổn định của danh sách gợi ý và thời gian xử lý khác nhau ra sao giữa chế độ cục bộ và chế độ bật Gemini?
Thứ ba, khi khách chọn một bộ phụ kiện theo ngân sách, lời giải thích có mô tả thêm món nào ngoài danh sách có thể đặt mua hay không?""")
