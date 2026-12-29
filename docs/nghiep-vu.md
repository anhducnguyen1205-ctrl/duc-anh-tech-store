# Đức Anh Tech · Đặc tả cho buổi demo

## Vai trò

```mermaid
flowchart LR
    K[Khách hàng] --> D[Tìm kiếm, lọc, xem chi tiết]
    K --> L[Yêu thích, vừa xem, theo dõi hàng]
    K --> H[Đặt giữ tại cửa hàng]
    K --> A[Tư vấn, so sánh, phối bộ và đánh giá]
    K --> M[Đăng ký, đăng nhập, hồ sơ]
    M --> O[Đặt hàng và tra cứu đơn]
    O --> R[Yêu cầu đổi hàng hoặc hoàn tiền]
    Q[Quản trị viên] --> P[Sản phẩm, ảnh, thông số AI]
    Q --> U[Tài khoản, đánh giá, ưu đãi]
    Q --> V[Đối soát VietQR, trạng thái đơn và giữ hàng]
    Q --> T[Doanh thu, tồn kho, nhật ký, thống kê AI]
    Q --> R
    Q --> N[Nhập kho, xem phiếu nhập]
    W[Thủ kho] --> N
    B[Nhân viên bán hàng] --> S[Xử lý đơn và giữ hàng]
    K --> I[Kiểm tra tương thích thiết bị]
```

## Quan hệ dữ liệu chính

```mermaid
erDiagram
    RECEIPTS ||--|{ RECEIPT_LINES : "gồm"
    PRODUCTS o|--o{ RECEIPT_LINES : "nhập"
    USERS o|--o{ ORDERS : "đặt"
    USERS o|--o{ REVIEWS : "viết"
    ORDERS ||--|{ ORDER_ITEMS : "gồm"
    PRODUCTS o|--o{ ORDER_ITEMS : "tham chiếu"
    PRODUCTS ||--o{ REVIEWS : "nhận"
    PRODUCTS o|--o{ SHOWROOM_RESERVATIONS : "giữ"
    ORDERS ||--o| SERVICE_REQUESTS : "hậu mãi"
    USERS {
        int id PK
        string email UK
        string role
    }
    PRODUCTS {
        int id PK
        string sku
        string category
        int price
        int stock
        jsonb specs
        jsonb use_cases
    }
    ORDERS {
        int id PK
        int user_id FK
        string order_code UK
        string status
        string payment_method
        string payment_status
        int total_amount
        boolean refunded
    }
    ORDER_ITEMS {
        int id PK
        int order_id FK
        int product_id FK
        int price
        int quantity
    }
    SHOWROOM_RESERVATIONS {
        int id PK
        int product_id FK
        string status
        datetime expires_at
    }
    SERVICE_REQUESTS {
        int id PK
        int order_id FK
        string kind
        string status
        string reason
    }
```

| Trường hoặc bảng | Quy ước |
|---|---|
| products.stock | Tồn có thể bán của món lẻ. Số cũ của 8 combo ghép được giữ để xử lý giao dịch cũ, không dùng để báo số bộ còn bán được. |
| shop_products.stock | Tồn hiển thị và dùng khi bán. Với combo ghép, lấy số nhỏ nhất trong các món thành phần. Thiếu mã hoặc trùng mã thành phần thì báo hết hàng. |
| order_items.stock_parts, showroom_reservations.stock_parts | Danh sách ID thực tế đã trừ theo mỗi bộ. Giá trị trống áp dụng cho món đơn và giao dịch cũ đã trừ trực tiếp. |
| orders.pickup_expires_at | Hạn nhận tại quầy của đơn mới. Đơn cũ không có mốc này không bị tự hủy. |
| products.specs, highlights, tags, use_cases | Các mảng JSON. Để trống thuộc tính chưa có căn cứ. |
| products.price, order_items.price | VND nguyên. Giá chi tiết đơn lấy tại thời điểm đặt hàng. |
| orders.total_amount | Tổng giá hàng trừ ưu đãi, tối thiểu bằng 0, sau đó cộng phí giao hàng. |
| vouchers | Quản lý mã, thời hạn, mức giảm, giới hạn và số lượt sử dụng. orders.voucher_code lưu mã đã áp dụng. |
| showroom_reservations | Mỗi phiếu giữ một đơn vị. Mốc hết hạn tính từ lúc đăng ký. Phiếu cũ không liên kết sản phẩm sẽ không làm thay đổi kho. |
| service_requests | Lưu lịch sử yêu cầu `exchange` hoặc `refund` theo đơn (tối đa một yêu cầu `pending` cùng lúc). Ghi nhận danh sách món trả (`items`), số tiền hoàn (`refund_amount`) và cờ nhập lại kho (`restocked`). |
| activity_log | Lưu mã người quản trị nếu có, đối tượng, thao tác, số lượng trước và sau. Trình quản trị hiển thị 100 thay đổi gần nhất mỗi danh sách. |
| chat_metrics | Mã lượt, nguồn, thời gian xử lý máy chủ, đánh giá +1 hoặc −1. Không lưu nội dung chat trong bảng này. |
| chat_recommendations | Mỗi cặp lượt tư vấn và sản phẩm xuất hiện một lần. Lưu tên tại thời điểm gợi ý và thời điểm mở chi tiết, thêm giỏ lần đầu. |
| chat_conversions | Liên kết một sản phẩm trong đơn với lượt tư vấn đã gợi ý đúng sản phẩm đó. Mỗi cặp đơn và sản phẩm có tối đa một liên kết. |
| otp_codes, newsletter_subscribers | Phục vụ khôi phục tài khoản và đăng ký nhận ưu đãi. |
| guest_access | Lưu thử thách OTP 6 số và phiên xác minh cho khách mua không cần đăng nhập, tách riêng khỏi mã đặt lại mật khẩu. |

## Màu sắc và tồn kho

1. Trong Admin, mở **Sản phẩm → Chỉnh sửa → Màu sắc & tồn kho → + Thêm màu**. Dòng đầu lấy sẵn ảnh và số lượng hiện có. Nhập tên màu tương ứng với ảnh.
2. Thêm từng màu còn lại. Bấm **Ảnh** trên dòng cần chỉnh để tải từ 1 đến 3 ảnh. Ảnh đầu tiên của màu đầu tiên là ảnh bìa. Các màu dùng chung giá bán.
3. Khi chia kho lần đầu, giảm số lượng ở dòng đầu và chuyển số đó sang các dòng khác. Kiểm tra tổng khớp với tồn hiện tại rồi lưu. Những lần nhập hàng sau, chọn đúng màu trên phiếu nhập.
4. Trang sản phẩm hiện lựa chọn khi có ít nhất hai màu. Đặt số lượng một màu bằng 0 để tạm ngừng bán màu đó. Với combo, chỉnh màu trên từng món lẻ.

Đơn hàng và phiếu giữ lưu màu đã chọn. Khi hủy hoặc hoàn, hệ thống trả hàng về đúng màu. Nếu đơn cũ chưa ghi màu và sản phẩm hiện có nhiều màu, Admin báo lượng hàng chờ xác định. Kiểm tra hàng thực tế rồi cộng số lượng đó vào các màu tương ứng để bán lại.

## Cách tính tồn combo

DAT-49 đến DAT-56 ghép từ hàng lẻ, mỗi mã thành phần một chiếc theo `components` trong `backend/seed.py`. Nhập hàng, kiểm kê và điều chỉnh tồn trên **từng món lẻ**. Không cộng số bộ có thể ghép vào tổng tồn vật lý.

Ví dụ, khi DAT-08 còn 5, DAT-16 còn 11 và DAT-21 còn 16, shop ghép được 5 bộ DAT-52. Nếu khách mua thêm 1 DAT-08, cùng đơn chỉ có thể mua tối đa 4 bộ. DAT-55 và DAT-56 cùng cần DAT-37, nên cả hai cùng dùng số DAT-37 còn lại.

Khi đặt hoặc giữ hàng, hệ thống cộng nhu cầu của từng món trong cả giỏ, kiểm tra kho rồi trừ trong cùng giao dịch. Khi hủy, hết hạn hoặc hoàn tiền kèm nhập lại kho, hệ thống trả đúng các món đã trừ. Không trừ lại đơn cũ khi cập nhật phần mềm.

## Nhân viên và nhập kho

- Quản trị viên cấp vai trò và xác nhận thanh toán VietQR. Nhân viên bán hàng được xem, chuyển trạng thái đơn và phiếu giữ. Thủ kho được tạo và xem phiếu nhập. Máy chủ đọc vai trò từ cơ sở dữ liệu khi xác thực.
- Mã phiếu được chuẩn hóa thành chữ hoa và chống trùng. Tạo phiếu, cộng tồn và ghi nhật ký nằm trong cùng giao dịch. Phiếu giữ tên sản phẩm khi sản phẩm bị xóa.
- Mỗi phiếu có 1–100 dòng. Có thể nhập nhiều màu của cùng một mã trên một phiếu, mỗi cặp mã và màu chỉ xuất hiện một lần. Mã chưa chia màu chỉ có một dòng. Tổng nhập bằng tổng số lượng nhân đơn giá của từng dòng. Phiếu cũ được chuyển thành phiếu một dòng và giữ nguyên tồn kho.
- **Sắp hết hàng** cảnh báo khi một màu còn dưới 5 chiếc, kể cả khi đã hết. Với mã chưa chia màu, hệ thống xét tổng tồn của mã. Combo ghép từ hàng lẻ không được tính thêm. Tổng quan đếm riêng số mã bị ảnh hưởng và số màu dưới ngưỡng. Bộ lọc trong Sản phẩm dùng cùng quy tắc.
- Bấm thẻ cảnh báo trên Tổng quan hoặc mở **Nhập kho → Sắp hết hàng**. Tìm theo mã, tên hoặc màu rồi chọn **Thêm vào phiếu**. Chọn lại một màu sẽ đưa đến dòng đã có. Kiểm tra số lượng, giá nhập và nhà cung cấp trước khi xác nhận. Chỉ khi ghi phiếu thành công, hệ thống mới cộng tồn và cập nhật cảnh báo.
- Khi đặt hàng, hệ thống lưu giá nhập gần nhất của từng sản phẩm theo đúng màu vào chi tiết đơn. Lần nhập sau không thay đổi giá vốn đã lưu. Quản trị viên xem lãi gộp ước tính của các đơn hoàn tất chưa hoàn tiền, tính bằng tiền hàng sau giảm giá trừ giá vốn, không gồm vận chuyển và chi phí vận hành. Nếu bất kỳ dòng nào thiếu giá vốn, toàn bộ đơn được đếm riêng và loại khỏi phép tính. Ba đơn hoàn tất DA1003, DA1005, DA1015 đã được bổ sung giá vốn ước tính theo phiếu tồn đầu kỳ mẫu. Đơn cũ còn thiếu giá vốn vẫn được đếm riêng.
- Giá vốn combo DAT-49 đến DAT-56 là tổng giá nhập gần nhất của từng mã thành phần trong `backend/seed.py`. Thiếu giá một món thì cả combo chưa đủ giá vốn. Biên lãi gộp bằng lãi gộp chia doanh thu hàng hóa sau giảm giá của những đơn đủ giá vốn. Biểu đồ phân nhóm theo thời điểm đặt hàng. Thống kê tổng hợp dùng toàn bộ thời gian.
- Máy chủ kiểm tra giá sản phẩm, mã giảm giá và phí vận chuyển. Khi tổng tiền thay đổi, khách cần kiểm tra lại trước khi đặt hàng.
- Khi mở giỏ hoặc thanh toán, cửa hàng cập nhật số lượng còn bán. Nếu thiếu hàng, khách cần giảm số lượng hoặc xóa món đã hết trước khi đặt.
- Khi sửa mô tả hoặc giá sản phẩm, biểu mẫu giữ nguyên tồn kho mới nhất. Khi chỉnh số lượng, biểu mẫu gửi kèm tồn lúc mở. Nếu tồn đã thay đổi, quản trị viên cần kiểm tra lại trước khi ghi số lượng khác.
- Trong lúc còn đơn chờ xác nhận, đã xác nhận hoặc đang giao, quản trị viên chưa thể xóa sản phẩm hoặc đổi tên, xóa mã giảm giá liên quan. Có thể tạm ngưng ưu đãi để ngăn lượt dùng mới.

## Đặt hàng và thanh toán

```mermaid
flowchart TD
    A[Giỏ hàng] --> B[Kiểm tra đăng nhập, địa chỉ và cách nhận]
    B --> C[Gộp dòng, khóa sản phẩm theo ID, tính giá và kiểm tra mã]
    C -->|Thiếu hàng hoặc mã sai| X[Hoàn tác]
    C -->|Đủ hàng| D[Trừ kho và tạo đơn chờ xác nhận]
    D --> E{Thanh toán}
    E -->|VietQR| F[Khách báo chuyển tiền]
    F --> G[Quản trị viên đối soát và xác nhận tiền]
    E -->|COD| I[Xác nhận đơn]
    G --> J{Nhận hàng}
    I --> J
    J -->|Giao tận nơi| K[Đang giao]
    J -->|Nhận tại quầy| L[Hoàn tất]
    K --> L
    L --> M[COD được ghi nhận đã thu]
```

| Trạng thái | Bước tiếp theo hợp lệ | Ảnh hưởng |
|---|---|---|
| Chờ xác nhận | Xác nhận hoặc hủy | Khách chỉ tự hủy ở bước này. |
| Đã xác nhận | Đang giao, hoàn tất tại quầy hoặc hủy | VietQR cần được xác nhận tiền trước khi giao hoặc hoàn tất. |
| Đang giao | Hoàn tất hoặc hủy | Hủy trả lại tồn và lượt mã. Chỉ hủy khi hàng thực sự có thể bán lại. |
| Hoàn tất | Đóng đơn | Quản trị viên xử lý hậu mãi trong mục Vận hành. |
| Đã hủy | Đóng đơn | Hoàn kho một lần. Đơn đã nhận tiền tạo yêu cầu hoàn tiền khi hủy. |

Sau khi khách báo chuyển khoản, giao diện ẩn mã QR để tránh chuyển trùng. Cửa sổ thanh toán kiểm tra trạng thái mỗi 3 giây và dừng khi nhận trạng thái đã hủy. Khi mở lại mã từ danh sách đơn, cửa hàng kiểm tra lại trạng thái trước khi hiển thị.

Nếu hủy đơn VietQR lúc chờ kiểm tra chuyển khoản, quản trị viên đối soát trong **Đơn hàng**. Xác nhận nhận đủ tiền chuyển thanh toán sang `paid` và tạo một yêu cầu hoàn tiền. Xác nhận không nhận được tiền chuyển thanh toán sang `unpaid`. Cả hai thao tác giữ nguyên trạng thái hủy, tồn và lượt mã.

Thực thu gồm đơn đã thanh toán hoặc COD hoàn tất trừ phần đã hoàn (`refunded_amount`), loại đơn hủy và đơn đã hoàn tiền toàn bộ. Chờ thu là phần giá trị còn lại của đơn hợp lệ. Báo cáo chia kỳ theo thời điểm tạo đơn, nên xác nhận tiền hôm nay có thể đổi số liệu của kỳ trước.

Hoàn tiền là thao tác xác nhận sau khi đối soát bên ngoài hệ thống, hỗ trợ hoàn toàn bộ hoặc từng phần theo dòng hàng, màu và số lượng. Giảm giá được phân bổ theo tỷ lệ giá trị hàng trả; phí vận chuyển chỉ hoàn khi trả hết đơn. Chỉ chọn nhập lại kho khi nhận lại đúng số lượng và màu đủ điều kiện bán lại. Đơn hủy không cộng lần nữa. Đổi hàng chỉ ghi nhận kết quả xử lý, cần điều chỉnh tồn riêng nếu đổi khác mẫu.

### Mua không cần đăng nhập (Guest Checkout)

- Khách có thể chọn **Mua không cần đăng nhập** ngay tại cửa sổ đăng nhập khi thanh toán. Hệ thống yêu cầu xác minh email bằng mã OTP 6 chữ số (hiệu lực 5 phút, tối đa 5 lần nhập sai, giãn cách 60 giây giữa hai lần gửi và tối đa 5 mã trong 15 phút).
- Mỗi email hoặc số điện thoại khách vãng lai chỉ được có tối đa **3 đơn khách chưa thanh toán** đang chờ xử lý (`pending` hoặc `confirmed`).
- Sau khi đặt hoặc tra cứu bằng mã đơn + email + OTP, khách nhận phiên xác minh tạm thời (30 phút) chỉ áp dụng cho đúng đơn hàng đó để xem tiến độ, báo chuyển khoản VietQR, tự hủy đơn chờ hoặc gửi yêu cầu đổi trả/hoàn tiền khi đơn hoàn tất.
- Khách có thể chọn **Lưu đơn này vào tài khoản** (đăng ký hoặc đăng nhập bằng đúng email đặt hàng) để gán đơn vào tài khoản thành viên và hủy phiên khách trước đó.

## Giao hàng và nhận tại quầy

- Ngay dưới giá sản phẩm còn hàng, khách có thể chọn khu vực để xem giờ giao hỏa tốc và khoảng ngày giao tiêu chuẩn. Giờ hỏa tốc tính từ lúc xem cộng 2 giờ. Giao tiêu chuẩn tính từ 2 đến 4 ngày theo lịch Việt Nam, chưa trừ ngày lễ. Phí dự kiến tính theo giỏ hàng khi bấm **Mua ngay**.
- Khu vực chọn trên trang sản phẩm chỉ dùng trong phiên xem và không sửa hồ sơ. Khi thanh toán, khách bổ sung số nhà và tên đường nếu chưa có địa chỉ đầy đủ tại khu vực đó.
- Từ 08:00 đến trước 19:30 theo giờ Việt Nam, khách trong vùng có thể chọn Hỏa tốc 2H (`express_2h`). Từ 19:30 đến hết ngày, giao nhanh buổi sáng (`express_morning`) hẹn trước 11:00 hôm sau. Đơn đặt từ 00:00 đến trước 08:00 hẹn trước 11:00 cùng ngày. Giao tiêu chuẩn luôn có sẵn.
- Cả hai dịch vụ dùng cùng danh sách phường và quận trong `backend/delivery.py`. Shop chưa đo khoảng cách từ tọa độ. Ngoài vùng hoặc chưa xác định được địa chỉ thì chỉ giao tiêu chuẩn.
- Máy chủ kiểm tra lại ngày và khung giờ khi đặt. Nếu khung giờ thay đổi, khách cần xem lại rồi xác nhận. Hạn giao lưu trong `orders.delivery_by` theo múi giờ, hiển thị theo giờ Việt Nam cho khách và nhân viên. Hạn giao độc lập với thời hạn giữ hàng tại quầy.
- Đơn giao tận nơi được miễn phí từ 500.000đ tiền hàng trước mã giảm giá. Dưới mức đó phí là 25.000đ. Nhận tại quầy miễn phí.
- Đơn nhận tại quầy mới có hạn 24 giờ từ lúc tạo. Hệ thống tự hủy đơn chờ hoặc đã xác nhận nếu trạng thái vẫn là chưa thanh toán khi đến hạn. Kho và lượt dùng mã được trả lại một lần.
- Khách chuyển tiền qua VietQR cần bấm **Tôi đã chuyển khoản**. Đơn đang chờ đối soát hoặc đã thanh toán được giữ lại để nhân viên xử lý. Hệ thống không tự đọc sao kê ngân hàng.

## Phiếu giữ hàng

```mermaid
flowchart LR
    A[Chọn sản phẩm và khung giờ] --> B{Tồn lớn hơn 0}
    B -->|Có| C[Trừ một và tạo phiếu 24 giờ]
    B -->|Không| D[Báo hết hàng]
    C --> E[Đã đến, hủy hoặc hết hạn]
    E --> F[Trả lại một đơn vị đúng một lần]
    F --> G[Nếu khách mua, tạo đơn bán riêng]
```

Đặt lịch thử và đơn nhận tại quầy là hai nghiệp vụ riêng. Hẹn giờ Việt Nam. Máy chủ kiểm tra khi khởi động và mỗi 30 giây. Mục Vận hành liệt kê phiếu còn tối đa hai giờ. Chọn Đã đến trước khi tạo đơn tại quầy để sử dụng lại sản phẩm đã giữ.

## Hiệu quả tư vấn AI

Chỉ quản trị viên truy cập báo cáo tại `GET /api/admin/chat-conversion` với `period` bằng `7d`, `30d` hoặc `all`. Mặc định là 30 ngày, tính cả hôm nay theo giờ Việt Nam. Kỳ báo cáo dựa trên ngày trả lời. Số liệu của kỳ cũ có thể thay đổi khi khách đặt đơn, hủy hoặc nhận hoàn tiền.

- **Lượt tư vấn** gồm các câu trả lời từ cửa sổ chat, kể cả khi hệ thống hỏi lại hoặc dùng phương án dự phòng. Các màn hình so sánh và phối bộ độc lập nằm ngoài báo cáo.
- **Có gợi ý** đếm các câu trả lời kèm ít nhất một thẻ sản phẩm đã được ghi nhận. Mỗi câu trả lời chỉ được tính một lần ở từng bước dù có nhiều thẻ hoặc nhiều lần nhấp.
- **Nhấp vào thẻ** ghi nhận khi mở chi tiết thành công hoặc thêm vào giỏ từ thẻ. Thao tác thêm trực tiếp không làm tăng số lượt mở chi tiết. Nếu khách xóa sản phẩm khỏi giỏ, lượt tương tác cũ vẫn được giữ nhưng dòng hàng bị xóa mất liên kết.
- **Đặt hàng** chỉ tính khi khách đặt đúng sản phẩm trong vòng 7 × 24 giờ kể từ lúc gợi ý. Nếu thêm cùng sản phẩm từ nhiều thẻ, lần thêm từ thẻ gần nhất quyết định lượt được ghi nhận. Máy chủ đối chiếu mã lượt với sản phẩm đã gợi ý. Dòng hàng thông thường không kèm mã lượt sẽ không được gán cho chatbot.
- **Tỷ lệ chuyển đổi** tính bằng số lượt có ít nhất một đơn hợp lệ chia cho số lượt có gợi ý, nhân 100%. Nếu chưa có lượt gợi ý, tỷ lệ chưa xác định. Đơn hợp lệ bao gồm cả đơn chờ, loại đơn đã hủy hoặc đã hoàn tiền. Đơn hoàn tất được đếm riêng.

Ví dụ, hai lượt tư vấn khác nhau dẫn đến hai món trong cùng một đơn thì có hai lượt chuyển đổi và một đơn. Khi phân nhóm, một đơn có thể xuất hiện trong nhiều dòng. Không cộng số đơn theo nguồn hoặc theo sản phẩm để tính tổng.

Thao tác xem và thêm giỏ do trình duyệt gửi nên có thể thiếu nếu mất mạng. Khi có đơn hợp lệ mang mã lượt, máy chủ cũng ghi nhận bước thêm giỏ nếu yêu cầu từ trình duyệt đến muộn. Báo cáo cho biết đơn liên quan đến gợi ý theo quy tắc này. Dữ liệu chưa đủ để kết luận khách mua hàng chỉ nhờ chatbot.

## Trợ lý tư vấn

```mermaid
flowchart TD
    A[Câu hỏi và ngữ cảnh] --> B[Đọc danh mục hiện hành]
    B --> C{Có đủ yêu cầu và sản phẩm phù hợp?}
    C -->|Thiếu| D[Hỏi thêm hoặc báo giới hạn]
    C -->|Có| E[Lọc ứng viên theo dữ liệu kho]
    E --> F[Gemini]
    F -->|Lỗi| G[Tư vấn dự phòng từ danh mục]
    F -->|Thành công| H[Kiểm tra ID và dữ liệu thẻ]
    G --> H
    H --> I[Ghi nguồn, độ trễ và nhận phản hồi]
    D --> I
```

Danh sách yêu thích, 12 sản phẩm vừa xem, thông báo có hàng và 40 tin nhắn gần nhất lưu theo tài khoản trên trình duyệt. Khách chưa đăng nhập dùng danh sách khách và hội thoại tạm thời. Nút làm mới hội thoại xóa lịch sử hiện hành. Khi trang đang mở, danh sách chờ hàng được kiểm tra mỗi phút, khi mở lại hoặc quay về cửa sổ. Gợi ý mua kèm dựa trên nhóm, nhu cầu và thông tin cổng kết nối. Khách cần đối chiếu thông số cụ thể với thiết bị đang dùng.
