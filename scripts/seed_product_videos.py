"""Đồng bộ video_id YouTube cho các sản phẩm chưa có video trên DB."""

PRODUCT_VIDEOS = {
    'Bàn phím cơ có dây DareU EK87 v2': 'oT14X-BEElQ',
    'Bàn phím cơ không dây E-DRA EK368L Alpha': 'QMF9vHSBWkk',
    'Bàn phím cơ không dây Aula F75': 'SOP_DQiS5ac',
    'Bàn phím cơ nhôm CNC Xinmeng M71': '9195iWNtDy4',
    'Bàn phím cơ không dây Akko 5075B Plus': 'IqtyuNaHLPg',
    'Bàn phím cơ nhôm CNC WOBKEY Rainy 75 Standard': 'I7KeAw07zNE',
    'Bàn phím cơ không dây Keychron K2 Pro': 'A5G9fOCA894',
    'Bàn phím cơ Rapid Trigger Razer Huntsman V3 Pro TKL': 'vKLQXaHVcTE',
    'Lót chuột cỡ lớn HyperWork Fable Deskmat 90x40cm': 't6ycE56uN-w',
    'Lót chuột gaming Razer Gigantus V2 Large': 'CTJQPDZ7u7k',
    'Chuột gaming có dây Logitech G102 Lightsync Gen 2': 'Ku--eyK2OoQ',
    'Chuột gaming không dây Logitech G304 Lightspeed': '6UJoFTxJw4M',
    'Chuột gaming không dây VXE R1 Pro Max': 'lOUWT5PzKk0',
    'Chuột gaming có dây Razer DeathAdder V3': 'czBG2-cQJ9o',
    'Chuột công thái học không dây Logitech MX Master 3S': 'E0A3a333vTI',
    'Chuột gaming không dây Logitech G Pro X Superlight 2': 'eTLKsJup3Fs',
    'Tai nghe gaming nhét tai ASUS ROG Cetra II Core': '7LX3lrPhQjM',
    'Tai nghe gaming nhét tai HyperX Cloud Earbuds II': 'do1G0kRsbwg',
    'Tai nghe chụp tai gaming Razer BlackShark V2 X': 'Kh-odPbWt1E',
    'Tai nghe chụp tai không dây Logitech G435 Lightspeed': 'V6DJ_Q54L9U',
    'Tai nghe chụp tai gaming HyperX Cloud III': 'Q5aa6JlTx7k',
    'Tai nghe chụp tai không dây Logitech G Pro X 2 Lightspeed': 'NqT6nXuLwaU',
    'Micro thu âm USB/XLR Fifine AM8': '3iFwmza_xpk',
    'Loa kiểm âm để bàn Edifier MR4': '6yXodazXhYE',
    'Cáp sạc nhanh Baseus Crystal Shine USB-C to C 100W': 'hAyvring8wo',
    'Cáp sạc nhanh Anker 322 USB-C to C 60W': '1Irn8eWWPws',
    'Củ sạc nhanh Anker 511 Nano 3 30W': 'G2r_PFg2YsM',
    'Củ sạc nhanh Baseus GaN5 Pro 65W 3 Cổng': 'lkugg8W32yY',
    'Củ sạc nhanh Ugreen Nexode 65W GaN 3 Cổng': 'bJmudE7hw1o',
    'Củ sạc nhanh Anker Prime 100W GaN 3 Cổng': 'lKqNEUpxnsA',
    'Sạc dự phòng Anker Zolo 10.000mAh 30W': 'C0Aq1434-8Y',
    'Sạc dự phòng Ugreen Nexode 20.000mAh 100W': 't9By4bu2wUE',
    'Giá đỡ laptop gấp gọn Ugreen LP451': '8ftSm72eZkk',
    'Đế dựng dọc laptop nhôm Ugreen LP258': 'TQJsqA-O3B4',
    'Hub chuyển đổi Ugreen Revodok 105 5-in-1': 'm8liPNbf_5M',
    'Giá treo màn hình Human Motion T6 Pro': '5YJJ_0R5Bug',
    'Đèn treo màn hình Xiaomi Mi Computer Monitor Light Bar': 'ZQmwZ1cnnbY',
    'Kệ màn hình gỗ HyperWork Desk Shelf': 'gc83rNQsTRw',
    'Giá treo màn hình cao cấp Human Motion T9 Pro II': 'hpYEL_YcYLQ',
    'Webcam Full HD Logitech C922 Pro Stream': '4gl2s5EbYTo',
    'Bao tay chơi game sợi bạc Flydigi P1 Lite': 'QnEups3KtGk',
    'Quạt tản nhiệt sò lạnh Memo DL05': 'HsePBRJ1AcI',
    'Quạt tản nhiệt sò lạnh từ tính Memo CX07': 'O2_skFTx8eA',
    'Cáp chuyển 2-in-1 Ugreen USB-C sang 3.5mm & Sạc PD 60W': 'CMrOZNMUUHU',
    'Quạt tản nhiệt sò lạnh Flydigi B7X': 'Pue6kOKACfM',
    'Quạt tản nhiệt sò lạnh Black Shark FunCooler 4 Pro': 'dCTUz6cbHKU',
    'Tay cầm chơi game đa nền tảng Flydigi Vader 4 Pro': 'xPaEYuEuvJs',
    'Tay cầm kẹp điện thoại GameSir G8 Galileo': 'lVeYgLgP0gw',
}


def seed(cur) -> int:
    updated = 0
    for name, video_id in PRODUCT_VIDEOS.items():
        cur.execute(
            "UPDATE products SET video_id = %s WHERE name = %s AND COALESCE(video_id, '') = ''",
            (video_id, name),
        )
        updated += cur.rowcount
    return updated
