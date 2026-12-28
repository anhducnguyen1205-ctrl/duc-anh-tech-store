chapter(5,'KẾT LUẬN, KIẾN NGHỊ')
H('5.1. Kết luận')
body("""Đề tài đã xây dựng website Đức Anh Tech với 56 mã hàng thuộc bảy nhóm, hai giao diện và bốn vai trò người dùng. Trợ lý hỗ trợ tư vấn bằng tiếng Việt, so sánh, phối bộ phụ kiện và kiểm tra khả năng tương thích. Quản trị viên có thể dùng công cụ AI để soạn thông tin sản phẩm.
Trong phiên thử đơn DA1001, khách đặt một chiếc DAT-11 giá 390.000 đồng từ thẻ gợi ý. Tồn khả dụng giảm từ 32 xuống 31 chiếc và trở lại 32 chiếc sau khi hủy. Hệ thống giữ lịch sử tương tác và loại đơn hủy khỏi số liệu chuyển đổi. Trong 20 lần hai khách cùng đặt mua đơn vị cuối cùng, mỗi lần chỉ có một đơn được tạo.
Cả 61 bài kiểm thử máy chủ và 20 ca đối chiếu giao diện với dữ liệu đều đạt. Mỗi chế độ tư vấn đạt 90/90 lượt theo quy tắc tự động. Trong 22 tình huống có sản phẩm, chế độ cục bộ giữ nguyên thứ tự gợi ý ở 22 tình huống, chế độ bật Gemini ở 18 tình huống. Trung vị thời gian xử lý tương ứng là 172 ms và 1.225 ms.
Trong nhật ký gốc, lời giải thích khớp với thành phần bộ phụ kiện ở 18/18 lượt cục bộ và 12/18 lượt bật Gemini. Sau khi máy chủ tạo lời giải thích từ danh sách đã lọc, cả 18 lượt hồi quy cục bộ đều khớp. Kết quả này chỉ xác nhận cách tạo lời từ các mã đã chọn. Chất lượng tư vấn trực tuyến sau sửa vẫn cần được đo lại.""")
H('5.2. Kiến nghị')
body("""Ưu tiên kiểm tra lại sáu tình huống phối bộ với dịch vụ trực tuyến. Mỗi lượt cần lưu danh mục, phản hồi trước khi lọc, mã cuối cùng và lý do chuyển sang dự phòng. Hai người đánh giá độc lập cần kiểm tra các nhận định kỹ thuật và ghi lại cách giải quyết bất đồng.
Đồng bộ tên sản phẩm trong lời tư vấn với thẻ gợi ý và bổ sung lý do cho từng mẫu khi so sánh. Thử thêm trường hợp một khách đặt giữ và một khách đặt mua cùng đơn vị hàng cuối.
Đo thời gian từ khi khách gửi câu hỏi đến khi trình duyệt hiển thị đầy đủ kết quả. Ghi riêng thời gian truy vấn danh mục, chờ mô hình và hiển thị để xác định nguyên nhân của các lượt chờ kéo dài như ca 07.""")
h('TÀI LIỆU THAM KHẢO',1,True)
para('Tiếng Việt',0,bold=True,line=1.2,before=0,after=2,keep=True)
bib('Bộ Công Thương, 2025. *Cục Thương mại điện tử và Kinh tế số tổng kết công tác năm 2025 và triển khai nhiệm vụ năm 2026*. Ngày 24/12/2025. Địa chỉ: ','https://moit.gov.vn/tin-tuc/cuc-thuong-mai-dien-tu-va-kinh-te-so-tong-ket-cong-tac-nam-2025-va-trien-khai-nhiem-vu-nam-2026.html',True)
bib('Hiệp hội Thương mại điện tử Việt Nam, 2025. *Báo cáo Chỉ số Thương mại điện tử Việt Nam 2025*. Hà Nội: Hiệp hội Thương mại điện tử Việt Nam. Địa chỉ: ','https://vecom.vn/bao-cao-chi-so-thuong-mai-dien-tu-viet-nam-2025',True)
bib('Lê Xuân Cù, 2023a. Nghiên cứu các yếu tố ảnh hưởng đến ý định sử dụng chatbot của khách hàng: Góc nhìn tại Việt Nam. *Tạp chí Khoa học Đại học Mở Thành phố Hồ Chí Minh – Kinh tế và Quản trị Kinh doanh*, 18(5), tr. 32–46. ','https://doi.org/10.46223/HCMCOUJS.econ.vi.18.5.2407.2023')
bib('Lê Xuân Cù, 2023b. Nghiên cứu ý định sử dụng chatbot và mua sắm trực tuyến của khách hàng: Tiếp cận từ lý thuyết chấp nhận công nghệ và đặc trưng của chatbot. *Tạp chí Nghiên cứu Kinh tế và Kinh doanh Châu Á*, 34(9), tr. 37–53. ','https://doi.org/10.24311/jabes/2023.34.9.4')
para('Tiếng Anh',0,bold=True,line=1.2,before=4,after=2,keep=True)
bib('Jannach, D., Manzoor, A., Cai, W. and Chen, L., 2021. A survey on conversational recommender systems. *ACM Computing Surveys*, 54(5), Article 105, pp. 1–36. ','https://doi.org/10.1145/3453154')
bib('Lewis, P., Perez, E., Piktus, A., Petroni, F., Karpukhin, V., Goyal, N., Küttler, H., Lewis, M., Yih, W.-t., Rocktäschel, T., Riedel, S. and Kiela, D., 2020. Retrieval-augmented generation for knowledge-intensive NLP tasks. *Advances in Neural Information Processing Systems*, 33, pp. 9459–9474. Available at: ','https://proceedings.neurips.cc/paper/2020/hash/6b493230205f780e1bc26945df7481e5-Abstract.html',en_online=True)
bib('Li, R., Ebrahimi Kahou, S., Schulz, H., Michalski, V., Charlin, L. and Pal, C., 2018. Towards deep conversational recommendations. *Advances in Neural Information Processing Systems*, 31. Available at: ','https://proceedings.neurips.cc/paper/2018/hash/800de15c79c8d840f4e78d3af937d4d4-Abstract.html',en_online=True)
bib('Liu, Y., Zhang, W., Chen, Y., Zhang, Y., Bai, H., Feng, F., Cui, H., Li, Y. and Che, W., 2023. Conversational recommender system and large language model are made for each other in e-commerce pre-sales dialogue. In: *Findings of the Association for Computational Linguistics: EMNLP 2023*. Singapore: Association for Computational Linguistics, pp. 9587–9605. ','https://doi.org/10.18653/v1/2023.findings-emnlp.643')
bib('Tangarajan, P., Rajasekar, A.A., Rathi, M., Dandin, V.R. and Ersoy, O., 2025. *Contextually aware e-commerce product question answering using RAG*. arXiv preprint, arXiv:2508.01990. ','https://doi.org/10.48550/arXiv.2508.01990')
h('PHỤ LỤC',1,True)
H('Phụ lục 1. Kết quả của 20 ca nghiệp vụ phía máy chủ')
P('Các ca 01–20 tương ứng với các hàm đánh số trong tests/test_shop.py. Mỗi ca dùng lược đồ riêng, ban đầu có hai chuột giá 200.000 đồng/chiếc và một bàn phím giá 300.000 đồng. Cột kết luận chỉ phản ánh kiểm thử phía máy chủ.')
sub('Nhóm tài khoản, phân quyền, danh mục và giỏ hàng')
tb("""Ca|Đầu vào hoặc thao tác|Kết quả quan sát|Kết luận
01|Đăng ký tài khoản mới.|Vai trò trả về là khách hàng.|Đạt
02|Đăng ký lần hai với cùng thông tin.|Từ chối yêu cầu trùng, mã 400.|Đạt
03|Đăng nhập tài khoản vừa tạo.|Email đọc từ mã phiên trùng với email đăng ký.|Đạt
04|Xác thực người dùng khi thiếu mã phiên.|Trả mã 401, yêu cầu xác thực.|Đạt
05|Khách yêu cầu quyền quản trị. Quản trị viên đổi vai trò của khách.|Hệ thống từ chối yêu cầu của khách với mã 403 và chấp nhận thao tác của quản trị viên.|Đạt
06|Lọc giá tối đa 250.000 đồng.|Danh sách có đúng một sản phẩm.|Đạt
07|Mở chi tiết sản phẩm số 1.|Tên khớp mẫu chuột trong dữ liệu thử.|Đạt
08|Tạo đơn với danh sách hàng rỗng.|Trả mã 400 và dừng tạo đơn.|Đạt
09|Gửi hai dòng cùng mã, mỗi dòng một chiếc.|Hai đơn vị được trừ, số lượng còn lại bằng 0.|Đạt
10|Mua ba chiếc khi tồn là hai.|Trả mã 400, tồn giữ nguyên hai chiếc.|Đạt""",[1,5.96,6.89,2.15],12,6,aligns='1001')
note('400, 401 và 403 là mã trạng thái HTTP. Với đầu vào không hợp lệ, ca thử đạt khi hệ thống từ chối đúng yêu cầu.')
P('Ở ca 09, hai dòng cùng mã đều có số lượng một nên tổng số lượng bằng hai. Đề cương minh họa bằng một dòng số lượng một và một dòng số lượng hai. Dữ liệu thử được điều chỉnh để tổng số lượng bằng mức tồn ban đầu.')
sub('Nhóm đặt mua, thu tiền, giữ hàng và quản trị',True)
P('Các ca 11–15 kiểm tra giao nhận, thanh toán và hủy đơn. Các ca 16–20 kiểm tra trạng thái đơn, phiếu giữ, hoàn tiền và nhật ký thao tác.')
tb("""Ca|Đầu vào hoặc thao tác|Kết quả quan sát|Kết luận
11|Chọn hình thức giao không khớp hoặc giao nhanh ngoài vùng.|Ba yêu cầu sai bị từ chối. Yêu cầu giao nhanh đến Thủ Đức, TP.HCM được chấp nhận.|Đạt
12|Tạo đơn COD chưa giao.|Thực thu bằng 0. Chờ thu bằng tổng giá trị đơn.|Đạt
13|Yêu cầu hoàn tất hoặc giao đơn VietQR chưa xác nhận tiền.|Cả hai thao tác bị chặn với mã 409.|Đạt
14|Xác nhận đã nhận tiền qua VietQR, giao hàng và hoàn tất đơn.|Sau khi hoàn tất, doanh thu đã thu bằng đúng giá trị đơn.|Đạt
15|Khách hủy đơn rồi hủy lần nữa.|Lần sau nhận mã 400. Tồn trở lại hai chiếc.|Đạt
16|Chuyển đơn nhận tại quầy sang trạng thái đang giao. Thử hủy sau khi hoàn tất.|Cả hai thao tác bị từ chối với mã 409. Tồn còn một chiếc.|Đạt
17|Tạo hai phiếu giữ rồi thử tạo thêm. Cho hai phiếu hết hạn và quét hai lần.|Phiếu thứ ba bị chặn. Sau hai lần quét, tồn bằng hai.|Đạt
18|Đánh dấu khách đã đến hai lần.|Lần lặp nhận mã 409. Tồn bằng hai.|Đạt
19|Hoàn tiền đơn đã nhận tại quầy, nhập lại hàng và lặp yêu cầu xử lý.|Tồn bằng hai, thực thu về 0. Tra cứu cho biết đã hoàn tiền và yêu cầu đã đóng.|Đạt
20|Quản trị viên hủy đơn và kiểm tra nhật ký.|Mã người thao tác là 2. Nhật ký ghi tồn sau hủy bằng hai.|Đạt""",[1,5.96,6.89,2.15],12,5,aligns='1001')
note('COD là thanh toán khi nhận hàng. Mã 409 cho biết thao tác xung đột với trạng thái hiện tại.')
P('Mục 4.4.2 trình bày kết quả đặt mua đồng thời. Mục 4.1.2 trình bày trường hợp khách hủy đơn sau khi báo đã chuyển tiền.')
H('Phụ lục 2. Danh sách 30 tình huống tư vấn',True)
P('Mỗi ca được lặp ba lần ở từng chế độ. Các cột ID ghi danh sách sản phẩm trả về. Hai cột thời gian ghi trung vị ba lượt, làm tròn đến mili giây (ms). Ca 11–16 nhận trực tiếp ID, ca 17–22 nhận nhãn nhu cầu và ngân sách.')
def read_trials(filename):
 with (DATA/filename).open(encoding='utf-8-sig',newline='') as f:
  rows=list(csv.reader(f))[1:]
 expected=[(str(case),str(attempt)) for case in range(1,31) for attempt in range(1,4)]
 if [(row[0],row[1]) for row in rows]!=expected:
  raise ValueError('Nhật ký cần đủ 30 ca, mỗi ca 3 lượt theo đúng thứ tự.')
 return rows
a_off=read_trials('ai-offline.csv')
a_on=read_trials('ai-online.csv')
def nfmt(x):return f'{x:,.0f}'.replace(',','.')
def situations(lo,hi):
 rows=[['Ca','Đầu vào','ID cục bộ','ID bật Gemini','Cục bộ (ms)','Bật Gemini (ms)']]
 for idx in range(lo-1,hi):
  i=idx*3
  x=a_off[i:i+3];y=a_on[i:i+3]
  def ids(group):
   return ' / '.join(dict.fromkeys(t[7].strip('[]') or '∅' for t in group))
  rows.append([str(idx+1).zfill(2),x[0][3],ids(x),ids(y),*[nfmt(statistics.median(float(t[5]) for t in group)) for group in (x,y)]])
 tb(rows,[1.03,4.73,2.25,3.46,2.05,2.48],11.5,4.2,aligns='100022')
sub('Tư vấn theo nhu cầu và so sánh')
situations(1,16)
note('Dấu gạch chéo phân cách các danh sách khác nhau qua ba lần chạy. Dấu phẩy phân cách các ID trong một danh sách. Mỗi danh sách chỉ ghi một lần theo thứ tự xuất hiện.')
P('Ca 02 và 04 thay đổi thành phần khi bật Gemini. Ca 05 và 09 chỉ thay đổi thứ tự. Với ca 11–16, thứ tự ID được quy định ngay trong đầu vào.')
sub('Phối bộ, làm rõ nhu cầu và thông báo thiếu lựa chọn',True)
situations(17,30)
note('Ký hiệu ∅ chỉ danh sách trống. Các nhãn gaming-pc, hoc-tap, stream và game-mobile lần lượt chỉ chơi game trên máy tính, học tập, phát trực tiếp và chơi game trên thiết bị di động. Số sau nhãn là ngân sách tính bằng đồng.')
sub('Minh họa cách đọc nhật ký')
body("""Ở ca 23, khách chỉ gửi “Tư vấn giúp mình”. Trợ lý hỏi về loại phụ kiện, mục đích sử dụng và số tiền dự kiến. Kết quả không có mã gợi ý là phù hợp với đầu vào chưa rõ.
Ở ca 30, khách hỏi webcam dưới 500.000 đồng. Danh mục có DAT-40 giá 1.990.000 đồng. Trợ lý thông báo chưa có lựa chọn phù hợp và hỏi khách có thể điều chỉnh điều kiện nào.
Khi bật Gemini, ba lượt ca 07 kéo dài 1.355,43 ms, 222.384,81 ms và 44.528,76 ms. Sau khi sắp xếp tăng dần, giá trị giữa là 44.528,76 ms, được làm tròn thành 44.529 ms trong bảng.""")
H('Phụ lục 3. Nhật ký thử đặt đồng thời',True)
P('Mỗi ô khách A hoặc B ghi mã HTTP của một yêu cầu đặt mua DAT-40. Mã 200 cho biết đơn được tạo, mã 400 cho biết yêu cầu bị từ chối. Số dòng chi tiết được cộng dồn riêng theo từng đợt. Trước mỗi vòng, tồn được đặt lại ở mức một chiếc.')
r1=[200,400,200,400,400,200,200,400,200,400]
r2=json.loads((D/'race.json').read_text())
rr=[['Vòng','Đợt 1 khách A','Đợt 1 khách B','Đợt 2 khách A','Đợt 2 khách B','Dòng lũy kế mỗi đợt','Tồn cuối mỗi đợt']]
for i,(a,b) in enumerate(zip(r1,r2),1):
 assert b[3]==i and b[4]==0 and sorted(b[1:3])==[200,400]
 rr.append([i,a,600-a,b[1],b[2],i,0])
tb(rr,[1.6,2.18,2.18,2.18,2.18,3.05,2.63],12,4.2,aligns='1111111')
sub('Đối chiếu dữ liệu trước và sau thao tác')
body("""Bước 1. Khởi tạo một lược đồ độc lập với danh mục mẫu và hai tài khoản khách. Tắt gửi thư và gọi dịch vụ tạo sinh. Kiểm tra chưa có dòng đơn nào của DAT-40.
Bước 2. Đặt tồn bằng một. Đồng bộ hai luồng tại một điểm chờ. Mỗi luồng dùng phiên riêng để gửi yêu cầu mua một chiếc theo hình thức nhận tại quầy.
Bước 3. Sau khi nhận cả hai phản hồi, đếm số dòng chi tiết có mã DAT-40 và đọc tồn sản phẩm. So với lần trước, số dòng phải tăng một. Tồn phải bằng 0.
Bước 4. Lặp đủ 10 vòng, sau đó kết thúc môi trường thử. Mã phản hồi của đợt 1 được lưu trong tệp end.py. Tệp race.json lưu mã phản hồi, số dòng tích lũy và tồn cuối của đợt 2. Thứ tự thành công của hai tài khoản không phản ánh chính sách ưu tiên phục vụ.""")
H('Phụ lục 4. Từ điển dữ liệu và nguồn kiểm chứng',True)
P('Các tên bảng và trường dưới đây được giữ theo mã nguồn. Danh sách chỉ gồm những trường cần cho việc đối chiếu giao dịch và lượt tư vấn.')
tb("""Bảng|Trường tiêu biểu|Nội dung đối chiếu
users|id, role, email|Người thực hiện và vai trò hiện tại.
products|id, sku, price, stock, specs|Định danh, giá, tồn khả dụng và thông số.
orders|order_code, total_amount, status, payment_status, refunded|Mã đơn, tổng tiền và trạng thái xử lý, thanh toán, hoàn tiền.
order_items|order_id, product_id, quantity, price, estimated_unit_cost|Mặt hàng, số lượng, đơn giá và giá vốn ước tính khi đặt.
showroom_reservations|product_id, status, expires_at|Phiếu giữ, hạn và điều kiện giải phóng.
receipts|id, ref, supplier|Phiếu nhập và đơn vị cung cấp.
receipt_lines|receipt_id, product_id, quantity, cost|Số lượng nhập và giá vốn từng dòng.
service_requests|order_id, kind, status|Yêu cầu đổi hàng, hoàn tiền và kết quả.
activity_log|actor, entity, before_qty, after_qty|Người thao tác và biến động số lượng.
chat_metrics|id, source, created_at|Mã lượt, nguồn phản hồi và thời điểm tư vấn.
chat_recommendations|event_id, product_id, viewed_at, added_at|Sản phẩm đã gợi ý, thời điểm mở và thêm giỏ.
chat_conversions|event_id, order_id, product_id|Liên kết sản phẩm trên đơn với thẻ gợi ý.""",[4.67,5.28,6.05],11.5,3.2)
sub('Tệp dùng để kiểm tra lại kết quả')
body("""Trong thư mục docs, tệp ton-dau-ky.csv lưu các dòng nhập mẫu. Hai tệp ai-offline.csv và ai-online.csv lưu kết quả theo từng lượt. Để kiểm tra phần phối bộ, lọc các ca 17–22 và đối chiếu các cột Nguồn, ID và Nội dung. Thư mục bao-cao-source lưu bản trích catalog-2026-12-26.json và bảng doi-chieu-phoi-bo.csv.
Trong thư mục tests, evaluate_ai.py quy định đầu vào và tiêu chí tự động. Các tệp test_shop.py, test_videos.py và browser_smoke.py chứa mã kiểm thử. Quy tắc giao dịch được mô tả trong docs/nghiep-vu.md.""")
H('Phụ lục 5. Đối chiếu giao diện và cơ sở dữ liệu',True)
P('Ngày 27/12/2026, Chrome kết nối với FastAPI và một lược đồ PostgreSQL dành riêng cho phiên thử. Các ca CN01–CN20 chạy theo thứ tự sau khi hủy DA1001. Mỗi ca có ảnh màn hình và kết quả truy vấn tại thời điểm kiểm tra.')
sub('Tài khoản, tìm sản phẩm và giỏ hàng')
tb("""Mã ca|Thao tác và kết quả trên giao diện|Dữ liệu đối chiếu|Kết quả
CN01|Đăng ký thành công, trình đơn hiện tên khách mới.|Một tài khoản mang email đã đăng ký, vai trò khách hàng.|Đạt
CN02|Đăng ký lại cùng email, hệ thống báo trùng.|Vẫn chỉ có một tài khoản mang email này.|Đạt
CN03|Đăng nhập bằng tài khoản vừa tạo, mở thông tin cá nhân.|Email và vai trò trong phiên trùng với tài khoản đã lưu.|Đạt
CN04|Khách chưa đăng nhập chọn thanh toán, biểu mẫu đăng nhập xuất hiện.|Số đơn trước và sau thao tác đều là một.|Đạt
CN05|Khách mở trang quản trị, trình duyệt chuyển về cửa hàng.|Tài khoản vẫn có vai trò khách hàng.|Đạt
CN06|Chọn “Dưới 500k” và mở hết danh sách, nhận 15 mã.|Trùng 15 mã theo truy vấn, giá từ 90.000 đến 490.000 đồng.|Đạt
CN07|Mở trang chi tiết chuột Logitech G102, giá 390.000 đồng.|Tên, mã DAT-11 và giá khớp với danh mục.|Đạt
CN08|Mở giỏ trống, nút thanh toán bị khóa.|Số đơn không đổi, vẫn là một.|Đạt
CN09|Thêm hai lần cùng mã DAT-11, giỏ gộp thành hai chiếc. Đặt tại quầy.|DA1002 có một dòng, hai chiếc, tổng 780.000 đồng. Tồn từ 32 còn 30.|Đạt
CN10|Giỏ có hai chiếc, tồn giảm còn một. Giao diện yêu cầu giảm số lượng.|Tồn thử là một chiếc, số đơn giữ nguyên ở hai.|Đạt""",[1.65,6.37,6.03,1.95],12,3.7,aligns='1001')
note('Số đơn bao gồm cả đơn đã hủy. Ca CN06 không có sản phẩm đúng 500.000 đồng. Ở CN10, chương trình hạ tồn để tạo tình huống thiếu hàng rồi khôi phục mức 30 chiếc.')
sub('Nhận hàng, thu tiền, giữ hàng và hậu mãi',True)
tb("""Mã ca|Thao tác và kết quả trên giao diện|Dữ liệu đối chiếu|Kết quả
CN11|Địa chỉ Hà Nội không có tùy chọn giao hai giờ. Khách chuyển sang nhận tại quầy.|DA1003 nhận tại Thủ Đức, tổng 390.000 đồng, không có phí giao.|Đạt
CN12|Xem báo cáo sau DA1003. Chờ thu 1.170.000 đồng, thực thu bằng 0.|Chờ thu tăng từ 780.000 lên 1.170.000 đồng. Thực thu không đổi.|Đạt
CN13|Xác nhận DA1004 khi chưa nhận tiền VietQR. Không thể chọn giao hay hoàn tất.|Đơn đã xác nhận, chưa thanh toán, tổng 415.000 đồng.|Đạt
CN14|Xác nhận đã nhận tiền, chuyển sang giao và hoàn tất DA1004.|Thực thu tăng 415.000 đồng và giữ nguyên khi hoàn tất.|Đạt
CN15|Khách hủy DA1003, nút hủy biến mất.|Đơn đã hủy. Tồn từ 28 lên 29 chiếc.|Đạt
CN16|Hoàn tất DA1005 tại quầy, không qua bước giao hàng.|Đơn đã hoàn tất và đã thu 390.000 đồng.|Đạt
CN17|Đặt giữ, cho phiếu quá hạn rồi quét hai lần. Phiếu hiện “Hết hạn”.|Tồn lần lượt là 28, 27, 28 và 28 chiếc.|Đạt
CN18|Tạo phiếu khác, xác nhận khách đã đến. Phiếu bị khóa.|Phiếu ghi nhận đã đến. Tồn từ 28 còn 27 rồi về 28 chiếc.|Đạt
CN19|Khách yêu cầu hoàn tiền DA1005. Quản trị viên duyệt và nhập lại hàng.|Thực thu từ 805.000 còn 415.000 đồng. Tồn từ 28 lên 29 chiếc.|Đạt
CN20|Quản trị viên hủy DA1002 và xem lịch sử nhập kho.|Nhật ký ghi đúng tài khoản quản trị. Tồn từ 29 lên 31 chiếc.|Đạt""",[1.65,6.37,6.03,1.95],12,3.7,aligns='1001')
note('DA1004 và DA1005 được tạo qua API để kiểm tra các bước xử lý tiếp theo. Thanh toán và hoàn tiền đều mô phỏng. CN17 đặt hạn về quá khứ để kiểm tra việc trả hàng vào kho.')
sub('Tra cứu minh chứng')
P('Mở tệp index.html trong thư mục docs/bao-cao-source/minh-chung-ch4 để xem ảnh theo mã ca, kết quả truy vấn, bảng đối chiếu 180 phản hồi và 18 lượt kiểm tra hồi quy cục bộ.')
