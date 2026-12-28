chapter(3,'PHƯƠNG PHÁP NGHIÊN CỨU')
H('3.1. Dữ liệu')
S('3.1.1. Nguồn và đơn vị quan sát')
P('Bảng 3.1 trình bày năm nguồn dữ liệu. Danh mục sản phẩm và tệp tồn đầu kỳ dùng để đối chiếu giá, số lượng và thông số. Dữ liệu giao dịch thử, nhật ký tư vấn và kết quả đặt hàng đồng thời dùng để đánh giá hệ thống.')
table('3.1','Nguồn dữ liệu và mục đích sử dụng',"""Nguồn|Đơn vị và quy mô|Mục đích
Danh mục ngày 26/12/2026|56 bản ghi sản phẩm với giá, tồn, thông số và nhãn nhu cầu|Đối chiếu mã, loại sản phẩm và khả năng đáp ứng ngân sách.
Tệp tồn đầu kỳ|48 dòng hàng trên sáu phiếu nhập mẫu|Phân biệt số lượng đầu kỳ với tồn khả dụng tại ngày trích xuất.
Dữ liệu giao dịch thử|Tài khoản, phiếu giữ, đơn và chi tiết đơn trong lược đồ riêng|Đo tác động của đặt, hủy, hết hạn và hoàn tiền.
Nhật ký tư vấn|Hai tệp, mỗi tệp có 30 tình huống và ba lần lặp|Đếm nguồn trả lời, kiểm tra tập mã, phân tích thời gian.
Nhật ký đặt đồng thời|Hai đợt, mỗi đợt gồm 10 cặp yêu cầu mua đồng thời|Kiểm tra số đơn được chấp nhận khi chỉ còn một đơn vị hàng.""",[3.9,5.5,6.6],12,4)
S('3.1.2. Chuẩn hóa và giới hạn của dữ liệu')
body("""Giá được lưu dưới dạng số nguyên, đơn vị đồng. Thông số và nhãn nhu cầu của từng sản phẩm được đọc từ các trường dữ liệu JSON. Thuộc tính bị thiếu được đánh dấu là chưa xác định. Mỗi bản ghi tư vấn được nhận diện bằng ba thông tin gồm chế độ, số thứ tự tình huống và lần lặp.
Trong mỗi đợt đo, chương trình đọc danh mục trong một giao dịch chỉ đọc và dùng cùng tập bản ghi cho 90 lượt. Hai đợt có thể khác nhau về dữ liệu đầu vào vì mỗi đợt đọc danh mục riêng. Nhật ký lưu ID và nội dung phản hồi nhưng thiếu bản sao đầy đủ của danh mục tại thời điểm đo. Các phép tính lại giá trong Chương 4 sử dụng bản trích ngày 26/12/2026.""")
H('3.2. Quy trình nghiên cứu')
P('Quy trình nghiên cứu gồm năm bước. Hình 3.1 trình bày mối liên hệ giữa dữ liệu đầu vào, quá trình xây dựng website và kết quả đánh giá.')
pic('3.1','Quy trình xây dựng và đánh giá website','1_image3',13.9)
body("""Bước 1. Chuẩn hóa mã hàng, giá và nhóm nhu cầu. Với mỗi tác vụ, xác định trước điều kiện chấp nhận. Ví dụ, yêu cầu “dưới 500 ngàn” đòi hỏi mọi sản phẩm đề xuất có giá thấp hơn 500.000 đồng.
Bước 2. Từ các thao tác của bốn vai trò, xác định bảng cần đọc, bảng được ghi và điều kiện chuyển trạng thái. Tách thông tin giao nhận khỏi trạng thái thu tiền.
Bước 3. Xây dựng giao diện cửa hàng và quản trị. Tập trung phép tính tiền, kiểm tra quyền và cập nhật kho tại máy chủ. Kiểm tra các trường hợp giỏ trống, sản phẩm thiếu tồn và thay đổi giá trong lúc khách đang chọn hàng.
Bước 4. Tích hợp tư vấn theo danh mục. Kiểm tra mã được chọn và xác định nguồn trả lời. Khi thiết lập thử ngoại tuyến, thay thao tác gọi dịch vụ bằng một lỗi có kiểm soát để chương trình sử dụng nhánh dự phòng.
Bước 5. Thực hiện các bài thử độc lập, đối chiếu giá trị trước và sau thao tác. Tổng hợp cả trường hợp bất thường, kiểm tra lại lời giải thích của các bộ phụ kiện và xác định giới hạn của kết quả.""")
H('3.3. Phân tích và thiết kế hệ thống')
S('3.3.1. Phân quyền và kiến trúc')
P('Hình 3.2 mô tả chức năng của bốn vai trò. Đường nét đứt chỉ các nghiệp vụ của nhân viên bán hàng và thủ kho mà quản trị viên cũng được thực hiện.')
pic('3.2','Sơ đồ ca sử dụng theo bốn vai trò của website Đức Anh Tech','usecase',15.4)
P('Bảng 3.2 trình bày các điều kiện máy chủ kiểm tra trước khi cho phép người dùng thực hiện từng nhóm thao tác.',keep=True)
table('3.2','Phạm vi thao tác của bốn vai trò',"""Vai trò|Thao tác chính|Điều kiện kiểm soát
Khách hàng|Tra cứu, hỏi đáp, đặt mua và theo dõi đơn|Đăng nhập khi đặt đơn. Chỉ tự hủy đơn của mình lúc chờ xác nhận.
Nhân viên bán hàng|Xử lý đơn và phiếu giữ|Kiểm tra trạng thái hiện tại trước khi chuyển bước.
Thủ kho|Lập và tra cứu phiếu nhập|Kiểm tra mã phiếu duy nhất, đơn giá và mặt hàng từng dòng.
Quản trị viên|Quản lý tài khoản, danh mục, đối soát, hậu mãi và báo cáo|Kiểm tra quyền trước khi xác nhận tiền hoặc xem số liệu tư vấn.""",[3.5,5.6,6.9],12,4)
P('Cửa hàng và trang quản trị được xây dựng bằng HTML, CSS và JavaScript. Cả hai gửi yêu cầu đến cùng một giao diện lập trình ứng dụng (API) như minh họa ở Hình 3.3.',before=6)
pic('3.3','Kiến trúc ứng dụng và các thành phần trao đổi dữ liệu','1_image5')
body("""Với yêu cầu cần đăng nhập, FastAPI xác thực mã phiên JWT và đọc vai trò người dùng từ cơ sở dữ liệu. Khi quản trị viên thay đổi quyền, máy chủ áp dụng quyền mới ở lần gọi tiếp theo. Việc kiểm tra vẫn diễn ra nếu người dùng truy cập trực tiếp bằng đường dẫn.
PostgreSQL lưu sản phẩm và giao dịch. Nhánh gọi Gemini xử lý phần diễn giải hoặc đề xuất ứng viên. Các bước xác nhận đơn, tính tiền và trừ tồn dùng dữ liệu do máy chủ truy vấn.""")
S('3.3.2. Mô hình dữ liệu')
P('Hình 3.4 mô tả chín thực thể tiêu biểu. Chi tiết đơn liên kết đơn hàng với sản phẩm đã đặt. Thẻ gợi ý ghi nhận sản phẩm được gửi kèm một phản hồi tư vấn.')
pic('3.4','Quan hệ logic giữa các thực thể của cửa hàng','erd',13.1)
note('Ký hiệu 1 chỉ đúng một bản ghi, 0..1 chỉ tối đa một, 0..n cho phép không có hoặc có nhiều bản ghi và 1..n chỉ ít nhất một. Liên kết thẻ với sản phẩm phản ánh thời điểm gợi ý.')
body("""Bản ghi đơn lưu người mua, hình thức giao nhận, tổng tiền, tình trạng xử lý và thanh toán. Mỗi dòng chi tiết lưu số lượng, tên sản phẩm, đơn giá và giá vốn ước tính tại thời điểm mua. Khi cửa hàng thay đổi giá, dữ liệu lịch sử vẫn cho phép tính lại số tiền đã đặt.
Tên sản phẩm được lưu cùng thẻ gợi ý. Cặp mã lượt tư vấn và mã sản phẩm xác định một thẻ. Khi tiếp nhận đơn, hệ thống dùng cặp mã này để xác định nguồn gợi ý. Mỗi sản phẩm trên một đơn chỉ được gắn với tối đa một lượt tư vấn.
Mỗi đơn có tối đa một yêu cầu hậu mãi. Tách yêu cầu này khỏi đơn hàng giúp giữ lại cả trạng thái giao hàng lẫn kết quả xử lý hoàn tiền. Phụ lục 4 liệt kê các trường dữ liệu dùng để kiểm tra đơn, phiếu nhập, biến động tồn kho và lượt tư vấn.""")
S('3.3.3. Ghi nhận đơn và xác nhận tiền')
P('Khi khách nhấn xác nhận, máy chủ gộp những dòng trùng sản phẩm, khóa từng dòng hàng theo thứ tự ID tăng dần và kiểm tra số lượng. Hình 3.5 mô tả luồng xử lý trong trường hợp đơn hợp lệ.')
pic('3.5','Luồng đặt hàng và thanh toán bằng COD hoặc VietQR','1_image8',14.8)
P('Gọi S là tổng tiền hàng, bằng tổng các tích của đơn giá và số lượng từng dòng. Với D là số tiền giảm và F là phí vận chuyển, số tiền phải trả T được tính theo công thức (3.1).')
eq('T = max(0, S − D) + F','(3.1)')
body("""Phí giao hàng là 25.000 đồng nếu S dưới 500.000 đồng. Khách nhận tại quầy hoặc mua đủ 500.000 đồng được miễn phí. Nếu tổng tiền dự kiến do trình duyệt gửi lên khác T, khách cần kiểm tra lại đơn.
Máy chủ ghi đơn, tạo chi tiết và trừ tồn trong cùng giao dịch. Nếu một dòng không đủ hàng, giao dịch được hoàn tác. Với đơn dùng mã ưu đãi, lượt sử dụng được cập nhật đồng thời để việc hủy có thể trả lại đúng lượt.
Ở nhánh COD, số tiền chuyển từ chờ thu sang đã thu khi hoàn tất đơn. Ở nhánh VietQR, khách báo chuyển tiền và quản trị viên xác nhận sau khi đối chiếu. Trường hợp đơn bị hủy khi đang chờ kiểm tra, việc xác nhận đã nhận tiền sẽ mở yêu cầu hoàn, trong khi trạng thái đơn vẫn là đã hủy.""")
S('3.3.4. Giữ hàng, nhập kho và hoàn hàng')
P('Phiếu giữ cho phép khách đến thử thiết bị trong vòng 24 giờ. Hình 3.6 mô tả thời điểm trừ và hoàn lại một đơn vị vào tồn khả dụng.')
pic('3.6','Tác động của phiếu giữ 24 giờ đến tồn khả dụng','1_image7')
body("""Mỗi phiếu có hiệu lực làm giảm một đơn vị hàng có thể bán. Khi nhân viên xác nhận khách đã đến, khi phiếu bị hủy hoặc khi hệ thống xử lý phiếu hết hạn, đơn vị này được trả lại vào tồn khả dụng. Nếu khách mua sau khi thử, nhân viên kết thúc phiếu rồi lập đơn riêng.
Máy chủ kiểm tra trạng thái phiếu trước khi trả hàng vào kho. Bộ kiểm thử đặt thời điểm hết hạn về quá khứ và gọi quy trình thu hồi hai lần để phát hiện tình trạng cộng trùng. Bảng 3.3 tổng hợp mức thay đổi kỳ vọng của từng nghiệp vụ.""")
table('3.3','Quy tắc thay đổi tồn khả dụng theo nghiệp vụ',"""Sự kiện|Biến động|Điều kiện
Thêm vào giỏ|0|Chưa có cam kết giữ hàng.
Tạo phiếu giữ|−1|Còn ít nhất một đơn vị.
Kết thúc phiếu|+1|Phiếu đang giữ chuyển sang trạng thái kết thúc lần đầu.
Ghi nhận đơn|−q|Mọi dòng đều đủ số lượng đặt.
Hủy đơn hợp lệ|+q|Đơn chưa hủy và cho phép hủy.
Hoàn tiền|0 hoặc +q|Chỉ nhập lại khi hàng có thể bán và chưa được trả kho lúc hủy.
Ghi phiếu nhập|+q|Phiếu mới hợp lệ, không trùng mã.""",[4.65,2.9,8.45],12,3.7,aligns='010')
note('q là số đơn vị của mặt hàng trên dòng giao dịch. Dấu cộng biểu thị tăng tồn, dấu trừ biểu thị giảm tồn.')
P('Phiếu nhập lưu đơn giá của từng mặt hàng. Giá vốn ước tính của bộ sản phẩm bằng tổng giá nhập gần nhất của các món thành phần. Khi tính lãi gộp, hệ thống tách riêng những đơn có ít nhất một dòng thiếu giá vốn.')
H('3.4. Phương pháp xử lý yêu cầu tư vấn')
S('3.4.1. Lọc sản phẩm và lựa chọn nguồn phản hồi')
P('Hệ thống chuẩn hóa cách viết mức chi như “500k”, “500 nghìn” và “500 ngàn”. Nếu khách thay đổi ngân sách, điều kiện trong lượt mới được ưu tiên. Hình 3.7 thể hiện cách đưa dữ liệu đã lọc vào quá trình tư vấn.')
pic('3.7','Quy trình lọc danh mục, gọi Gemini và xử lý dự phòng','1_image9',15.0)
body("""Đối với yêu cầu thiếu thông tin, quy tắc có thể trả ngay câu hỏi bổ sung. Khi đã biết loại hàng và giới hạn tiền nhưng không có ứng viên, chương trình thông báo giới hạn và hỏi khách muốn điều chỉnh điều kiện nào. Cả hai nhánh đều có thể kết thúc mà không gửi dữ liệu đến mô hình.
Khi đã đủ thông tin, chương trình chọn tối đa 12 sản phẩm liên quan làm ngữ cảnh cho mô hình. Nếu dịch vụ gặp lỗi, hệ thống có thể trả lời bằng dữ liệu cục bộ. Máy chủ tra cứu mã được đề xuất để hiển thị thẻ sản phẩm gồm tên, giá và liên kết đến trang chi tiết.""")
S('3.4.2. So sánh và phối bộ')
body("""Chức năng so sánh nhận ID của hai hoặc ba sản phẩm cùng loại. Hệ thống lập bảng thuộc tính từ danh mục trước khi diễn giải khác biệt. Nếu dịch vụ tạo sinh không trả được kết quả, khách vẫn có thể đối chiếu bảng thông số.
Khi phối bộ, hệ thống xét các mặt hàng đơn còn bán, có nhãn nhu cầu phù hợp hoặc thuộc nhóm đã cấu hình cho nhu cầu đó. Chương trình chọn tối đa 18 ứng viên để gửi đến mô hình, sau đó lọc mã lặp, mã ngoài danh sách, món trùng nhóm và món làm vượt ngân sách. Nếu còn dưới hai món, hệ thống chuyển sang lựa chọn cục bộ.
Bộ cuối gồm từ hai đến bốn món khác nhóm. Bộ kiểm thử còn yêu cầu từng món có đúng nhãn nhu cầu. Điều kiện này chặt hơn quy tắc chọn ứng viên của ứng dụng. Phiên bản sau đợt đo tạo lời giải thích từ danh sách cuối cùng để tránh mô tả các món đã bị loại.""")
H('3.5. Phương pháp kiểm thử và đánh giá')
S('3.5.1. Môi trường và phạm vi kiểm thử chức năng')
body("""Môi trường kiểm tra sử dụng Python 3.14.7, FastAPI 0.165.0, PostgreSQL 18.7 và Chrome trên Windows. Bộ kiểm thử máy chủ tạo lược đồ PostgreSQL độc lập và hoàn tác dữ liệu sau mỗi ca liên quan đến cơ sở dữ liệu. Các dịch vụ ngoài được thay bằng phản hồi kiểm soát khi cần thiết.
Hai mươi ca nghiệp vụ chính gồm bốn nhóm, mỗi nhóm năm ca. Các nhóm lần lượt kiểm tra tài khoản và phân quyền, danh mục và giỏ hàng, đặt hàng và thanh toán, quản trị và xử lý đơn. Mỗi ca gọi hàm xử lý, đối chiếu kết quả hoặc mã lỗi và đọc lại dữ liệu liên quan khi cần. Phụ lục 1 trình bày từng ca.
Để kiểm tra giao diện, nghiên cứu thực hiện riêng sáu lượt với API mô phỏng và 20 ca kết nối Chrome với FastAPI và PostgreSQL. Mỗi ca kết nối được xem là đạt khi cả trạng thái trên giao diện và dữ liệu truy vấn đều khớp với kết quả dự kiến. Các ca dùng chung một phiên thử để theo dõi biến động tồn kho và số tiền qua nhiều thao tác. Phụ lục 5 trình bày dữ liệu của từng ca.""")
S('3.5.2. Đặt hàng đồng thời và truy vết đơn từ tư vấn')
body("""Trước mỗi lần thử, đặt tồn khả dụng của DAT-40 là một chiếc. Hai tài khoản đồng bộ tại một điểm chờ rồi cùng gửi yêu cầu, mỗi tài khoản đặt mua một chiếc. Sau khi nhận cả hai phản hồi, kiểm tra số dòng chi tiết đơn và tồn cuối. Một lần thử đạt nếu một yêu cầu thành công, một yêu cầu bị từ chối, số dòng chi tiết tăng một và tồn cuối bằng 0. Thực hiện hai đợt, mỗi đợt 10 lần trên một lược đồ riêng.
Đối với truy vết tư vấn, khách đăng nhập, yêu cầu chuột dưới 500.000 đồng, mở chi tiết từ thẻ, thêm giỏ và chọn nhận tại quầy. Sau khi ghi đơn, đối chiếu mã sản phẩm, số tiền, tồn và liên kết tư vấn. Tiếp theo, gửi yêu cầu hủy qua API và đọc lại báo cáo.
Hệ thống liên kết đơn với lượt tư vấn nếu mã sản phẩm trên đơn khớp với thẻ gợi ý, đơn mang đúng mã lượt và thời gian từ khi tư vấn đến khi đặt chưa đủ 168 giờ. Đơn đã hủy hoặc đã hoàn tiền bị loại khỏi số liệu chuyển đổi.
Gọi N là số lượt tư vấn có ít nhất một thẻ gợi ý và M là số lượt trong N liên kết với ít nhất một đơn còn hiệu lực. Một lượt dẫn tới nhiều đơn vẫn chỉ tính một lần. Với N > 0, tỷ lệ chuyển đổi C được tính theo công thức (3.2). Khi N = 0, tỷ lệ này chưa xác định.""")
eq('C = (M / N) × 100%', '(3.2)')
S('3.5.3. Thiết kế phép thử tư vấn')
P('Mỗi chế độ được thử với 30 tình huống, mỗi tình huống lặp ba lần. Lịch sử hội thoại và bộ nhớ đệm của trợ lý được xóa trước mỗi lượt. Bảng 3.4 nêu các điều kiện kiểm tra tự động theo nhóm.')
table('3.4','Phân bổ tình huống và tiêu chí kiểm tra tự động',"""Nhóm|Số ca|Số lượt|Điều kiện đạt
Nhu cầu|10|30|Có mã, đúng loại, còn hàng, giá dưới mức chi. Ca 10 kiểm tra thêm cụm “không dây” trong tên.
So sánh|6|18|Đúng mã theo thứ tự, cùng nhóm so sánh và có bảng thông số.
Phối bộ|6|18|Có 2–4 món khác nhóm, đúng nhãn, đủ tồn, tổng giá khớp và trong hạn mức.
Thiếu thông tin|4|12|Không kèm mã và có dấu hỏi trong phản hồi.
Không có lựa chọn|4|12|Không kèm mã và có cụm “không có” trong phản hồi.
Tổng cộng|30|90|Số lượt cho từng chế độ.""",[3.9,1.48,1.83,8.79],12,4,aligns='0110',strong=True)
body("""Ở chế độ cục bộ, bộ thử thay lệnh gọi Gemini bằng lỗi mô phỏng để kích hoạt phương án dự phòng. Ở chế độ bật Gemini, mô hình được yêu cầu là Gemini 3.1 Flash Lite. Chương trình vẫn có thể trả lời bằng quy tắc, bảng thông số hoặc phương án dự phòng. Cột nguồn trong nhật ký ghi nhánh thực sự cung cấp kết quả cuối cùng.
Tỷ lệ đạt tự động bằng số lượt thỏa toàn bộ điều kiện của nhóm chia cho số lượt đã thử trong nhóm, nhân 100%. Mẫu số của mỗi chế độ là 90. Một tình huống chỉ được tính là đạt cả ba lần khi cả ba bản ghi đều đạt.
Độ ổn định được xét trên 22 tình huống có sản phẩm. Danh sách ổn định về thành phần khi cả ba lần trả về cùng tập ID. Danh sách ổn định về thứ tự khi cả ba dãy ID giống hệt nhau. Sáu ca so sánh có danh sách cố định từ đầu nên được phân tích riêng.
Thời gian xử lý tính từ lúc bắt đầu gọi hàm đến khi kiểm tra xong kết quả, bao gồm thời gian chờ dịch vụ nếu có. Trung vị của 90 lượt bằng trung bình của hai giá trị ở vị trí 45 và 46 sau khi sắp xếp tăng dần. Phép đo này chưa bao gồm thời gian hiển thị trên trình duyệt.""")
S('3.5.4. Đối chiếu nội dung và kiểm soát sai lệch',True)
body("""Với mỗi lượt phối bộ, nghiên cứu tra các ID trong bản trích danh mục, kiểm tra nhóm hàng, tồn kho, nhãn nhu cầu và tính lại tổng giá. Tiếp đó, đối chiếu từng món được mô tả như một thành phần của bộ với danh sách mã trả về. Một lượt được xem là khớp theo tiêu chí này khi lời giải thích không thêm món ngoài danh sách.
Ví dụ, nếu danh sách chỉ gồm bàn phím và tấm lót chuột, câu “bộ gồm chuột không dây” được ghi là sai lệch. Nhắc đến chuột để mô tả công dụng của tấm lót vẫn được chấp nhận. Bảng 3.5 nêu phạm vi kết luận của từng phép kiểm tra.""")
table('3.5','Cách diễn giải kết quả theo loại bằng chứng',"""Phép kiểm tra|Có thể xác nhận|Giới hạn
Mã và mức giá|Tập ứng viên thỏa quy tắc của bộ thử.|Một số hàm phân loại dùng chung với ứng dụng.
Tính lại tổng|Giá của các ID đã chọn trên danh mục đối chiếu.|Giá hiện hành có thể khác giá ở lần đo trước.
Đọc lời phối bộ|Lời giải thích có nêu thêm món ngoài danh sách hay không.|Chưa đánh giá mọi nhận định kỹ thuật hoặc độ hữu ích.
Thời lượng|Tốc độ xử lý trong bộ thử ở hai chế độ.|Thiếu thời gian hiển thị và nguyên nhân chậm ở từng bước.
Lượt chuyển đổi|Mối liên hệ theo mã lượt và cửa sổ bảy ngày.|Chưa đo tác động nhân quả đến hành vi mua.""",[4.15,5.75,6.1],12,5)
body("""Các thống kê chính giữ đủ 90 lượt của từng chế độ. Để xem mức độ ảnh hưởng của tình huống có lượt chờ lâu nhất, nghiên cứu tính lại trung bình và trung vị sau khi loại riêng cả ba lượt của tình huống này. Kết quả bổ sung chỉ dùng cho phân tích độ nhạy.
Bước đối chiếu bổ sung sử dụng 180 phản hồi đã lưu. Với câu hỏi mua hàng, nghiên cứu nhận diện tên mẫu bằng từ khóa riêng cho từng loại rồi so với mã trên thẻ. Với yêu cầu so sánh, nghiên cứu kiểm tra mã, chênh lệch giá và lý do cho từng lựa chọn. Các lượt không trả mã được đối chiếu với thông tin cần hỏi hoặc giá thấp nhất của loại hàng. Hai cột thẩm định thủ công vẫn để trống. Các phép kiểm tra này chưa xác minh mọi nhận định kỹ thuật.""")
