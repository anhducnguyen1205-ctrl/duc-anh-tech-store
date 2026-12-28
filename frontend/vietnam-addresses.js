/* ==========================================================================
   DỮ LIỆU ĐỊA CHỈ HÀNH CHÍNH VIỆT NAM — ĐỨC ANH TECH
   - Sau sáp nhập: 34 tỉnh/thành (2 cấp: Tỉnh/TP -> Phường/Xã)
     Ưu tiên API https://provinces.open-api.vn/api/v2/?depth=2 (có cache & fallback)
   - Trước sáp nhập: 63 tỉnh/thành (3 cấp: Tỉnh/TP -> Quận/Huyện -> Phường/Xã)
     Ưu tiên API https://provinces.open-api.vn/api/v1/ (lazy-load p/{code}, d/{code}, có cache & fallback)
   ========================================================================== */

(function (global) {
  "use strict";

  const API_V2_URL = "https://provinces.open-api.vn/api/v2/?depth=2";
  const API_V1_BASE = "https://provinces.open-api.vn/api/v1";
  const FETCH_TIMEOUT_MS = 4500;

  // ==========================================================================
  // TIỆN ÍCH CHUẨN HÓA TIẾNG VIỆT KHÔNG DẤU
  // ==========================================================================
  function normalizeVi(str) {
    return String(str || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[đĐ]/g, "d")
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function stripAdminPrefix(str) {
    return normalizeVi(str)
      .replace(/^(thanh pho|tp|tinh)\s+/i, "")
      .trim();
  }

  function isHCMCProvince(provinceName) {
    const core = stripAdminPrefix(provinceName);
    return core === "ho chi minh" || core.includes("ho chi minh");
  }

  async function fetchJsonWithTimeout(url, timeoutMs = FETCH_TIMEOUT_MS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  // ==========================================================================
  // 1. SAU SÁP NHẬP — ĐÚNG 34 TỈNH / THÀNH PHỐ
  // ==========================================================================
  const POST_MERGER_PROVINCES = [
    { code: 79, name: "TP. Hồ Chí Minh" },
    { code: 1, name: "TP. Hà Nội" },
    { code: 48, name: "TP. Đà Nẵng" },
    { code: 31, name: "TP. Hải Phòng" },
    { code: 46, name: "TP. Huế" },
    { code: 92, name: "TP. Cần Thơ" },
    { code: 4, name: "Cao Bằng" },
    { code: 8, name: "Tuyên Quang" },
    { code: 11, name: "Điện Biên" },
    { code: 12, name: "Lai Châu" },
    { code: 14, name: "Sơn La" },
    { code: 15, name: "Lào Cai" },
    { code: 19, name: "Thái Nguyên" },
    { code: 20, name: "Lạng Sơn" },
    { code: 22, name: "Quảng Ninh" },
    { code: 24, name: "Bắc Ninh" },
    { code: 25, name: "Phú Thọ" },
    { code: 33, name: "Hưng Yên" },
    { code: 37, name: "Ninh Bình" },
    { code: 38, name: "Thanh Hóa" },
    { code: 40, name: "Nghệ An" },
    { code: 42, name: "Hà Tĩnh" },
    { code: 44, name: "Quảng Trị" },
    { code: 51, name: "Quảng Ngãi" },
    { code: 52, name: "Gia Lai" },
    { code: 56, name: "Khánh Hòa" },
    { code: 66, name: "Đắk Lắk" },
    { code: 68, name: "Lâm Đồng" },
    { code: 75, name: "Đồng Nai" },
    { code: 80, name: "Tây Ninh" },
    { code: 82, name: "Đồng Tháp" },
    { code: 86, name: "Vĩnh Long" },
    { code: 91, name: "An Giang" },
    { code: 96, name: "Cà Mau" },
  ];

  // Dữ liệu Phường/Xã dự phòng cho chế độ Sau sáp nhập (luôn hoạt động kể cả khi mất mạng)
  const POST_MERGER_FALLBACK_WARDS = {
    "ho chi minh": [
      "Phường Sài Gòn",
      "Phường Tân Định",
      "Phường Bến Thành",
      "Phường Cầu Ông Lãnh",
      "Phường Bàn Cờ",
      "Phường Xuân Hòa",
      "Phường Nhiêu Lộc",
      "Phường Xóm Chiếu",
      "Phường Khánh Hội",
      "Phường Vĩnh Hội",
      "Phường Chợ Quán",
      "Phường An Đông",
      "Phường Chợ Lớn",
      "Phường Bình Tây",
      "Phường Bình Tiên",
      "Phường Bình Phú",
      "Phường Phú Lâm",
      "Phường Tân Thuận",
      "Phường Phú Thuận",
      "Phường Tân Mỹ",
      "Phường Tân Hưng",
      "Phường Chánh Hưng",
      "Phường Phú Định",
      "Phường Bình Đông",
      "Phường Diên Hồng",
      "Phường Vườn Lài",
      "Phường Hòa Hưng",
      "Phường Minh Phụng",
      "Phường Bình Thới",
      "Phường Hòa Bình",
      "Phường Phú Thọ",
      "Phường Đông Hưng Thuận",
      "Phường Trung Mỹ Tây",
      "Phường Tân Thới Hiệp",
      "Phường Thới An",
      "Phường An Phú Đông",
      "Phường An Lạc",
      "Phường Bình Tân",
      "Phường Tân Tạo",
      "Phường Bình Trị Đông",
      "Phường Bình Hưng Hòa",
      "Phường Gia Định",
      "Phường Bình Thạnh",
      "Phường Bình Lợi Trung",
      "Phường Thạnh Mỹ Tây",
      "Phường Bình Quới",
      "Phường Hạnh Thông",
      "Phường An Nhơn",
      "Phường Gò Vấp",
      "Phường An Hội Đông",
      "Phường Thông Tây Hội",
      "Phường An Hội Tây",
      "Phường Đức Nhuận",
      "Phường Cầu Kiệu",
      "Phường Phú Nhuận",
      "Phường Tân Sơn Hòa",
      "Phường Tân Sơn Nhất",
      "Phường Tân Hòa",
      "Phường Bảy Hiền",
      "Phường Tân Bình",
      "Phường Tân Sơn",
      "Phường Tây Thạnh",
      "Phường Tân Sơn Nhì",
      "Phường Phú Thọ Hòa",
      "Phường Tân Phú",
      "Phường Phú Thạnh",
      "Phường Thủ Đức",
      "Phường Linh Xuân",
      "Phường Tam Bình",
      "Phường Hiệp Bình",
      "Phường Tăng Nhơn Phú",
      "Phường Long Bình",
      "Phường Long Phước",
      "Phường Long Trường",
      "Phường Cát Lái",
      "Phường Bình Trưng",
      "Phường Phước Long",
      "Phường An Khánh",
      "Phường Dĩ An",
      "Phường Tân Đông Hiệp",
      "Phường Đông Hòa",
      "Phường Thuận An",
      "Phường Lái Thiêu",
      "Phường An Phú",
      "Phường Thủ Dầu Một",
      "Phường Phú Lợi",
      "Phường Bình Dương",
      "Phường Vũng Tàu",
      "Phường Tam Thắng",
      "Phường Rạch Dừa",
      "Phường Bà Rịa",
      "Xã Bình Chánh",
      "Xã Vĩnh Lộc",
      "Xã Hóc Môn",
      "Xã Củ Chi",
      "Xã Nhà Bè",
      "Xã Cần Giờ",
    ],
    "ha noi": [
      "Phường Hoàn Kiếm",
      "Phường Cửa Nam",
      "Phường Ba Đình",
      "Phường Ngọc Hà",
      "Phường Giảng Võ",
      "Phường Hai Bà Trưng",
      "Phường Vĩnh Tuy",
      "Phường Bạch Mai",
      "Phường Đống Đa",
      "Phường Kim Liên",
      "Phường Văn Miếu - Quốc Tử Giám",
      "Phường Láng",
      "Phường Ô Chợ Dừa",
      "Phường Hồng Hà",
      "Phường Lĩnh Nam",
      "Phường Hoàng Mai",
      "Phường Vĩnh Hưng",
      "Phường Tương Mai",
      "Phường Định Công",
      "Phường Hoàng Liệt",
      "Phường Yên Sở",
      "Phường Thanh Xuân",
      "Phường Khương Đình",
      "Phường Phương Liệt",
      "Phường Cầu Giấy",
      "Phường Nghĩa Đô",
      "Phường Yên Hòa",
      "Phường Tây Hồ",
      "Phường Phú Thượng",
      "Phường Long Biên",
      "Phường Bồ Đề",
      "Phường Việt Hưng",
      "Phường Phúc Lợi",
      "Phường Hà Đông",
      "Phường Dương Nội",
      "Phường Yên Nghĩa",
      "Phường Phú Lương",
      "Phường Kiến Hưng",
      "Phường Từ Liêm",
      "Phường Xuân Phương",
      "Phường Tây Mỗ",
      "Phường Đại Mỗ",
      "Phường Thượng Cát",
      "Phường Đông Ngạc",
      "Phường Xuân Đỉnh",
      "Phường Tây Tựu",
      "Phường Phú Diễn",
      "Xã Đông Anh",
      "Xã Gia Lâm",
      "Xã Thanh Trì",
      "Xã Sóc Sơn",
      "Xã Hoài Đức",
      "Xã Đan Phượng",
    ],
    "da nang": [
      "Phường Hải Châu",
      "Phường Hòa Cường",
      "Phường Thanh Khê",
      "Phường An Khê",
      "Phường An Hải",
      "Phường Sơn Trà",
      "Phường Ngũ Hành Sơn",
      "Phường Hòa Khánh",
      "Phường Hải Vân",
      "Phường Liên Chiểu",
      "Phường Cẩm Lệ",
      "Phường Hòa Xuân",
      "Phường Tam Kỳ",
      "Phường Quảng Phú",
      "Phường Hương Trà",
      "Phường Bàn Thạch",
      "Phường Điện Bàn",
      "Phường Hội An",
      "Phường Hội An Đông",
      "Phường Hội An Tây",
      "Xã Hòa Vang",
      "Xã Hòa Tiến",
      "Xã Bà Nà",
      "Xã Núi Thành",
      "Xã Thăng Bình",
      "Xã Duy Xuyên",
    ],
    "hai phong": [
      "Phường Hồng Bàng",
      "Phường Hồng An",
      "Phường Ngô Quyền",
      "Phường Gia Viên",
      "Phường Lê Chân",
      "Phường An Biên",
      "Phường Hải An",
      "Phường Đông Hải",
      "Phường Kiến An",
      "Phường Phù Liễn",
      "Phường Đồ Sơn",
      "Phường Dương Kinh",
      "Phường Thủy Nguyên",
      "Phường An Dương",
      "Phường Hải Dương",
      "Phường Lê Thanh Nghị",
      "Phường Thành Đông",
      "Phường Chí Linh",
      "Xã An Lão",
      "Xã Kiến Thụy",
      "Xã Tiên Lãng",
      "Xã Vĩnh Bảo",
      "Xã Cát Hải",
    ],
    "hue": [
      "Phường Phú Xuân",
      "Phường Thuận Hóa",
      "Phường Hương An",
      "Phường Kim Long",
      "Phường Mỹ Thượng",
      "Phường Vỹ Dạ",
      "Phường An Cựu",
      "Phường Thủy Xuân",
      "Phường Hương Trà",
      "Phường Hương Thủy",
      "Phường Phong Điền",
      "Xã Phú Vang",
      "Xã Phú Lộc",
      "Xã Quảng Điền",
      "Xã A Lưới",
    ],
    "can tho": [
      "Phường Ninh Kiều",
      "Phường Cái Khế",
      "Phường Tân An",
      "Phường An Bình",
      "Phường Thới An Đông",
      "Phường Bình Thủy",
      "Phường Long Tuyền",
      "Phường Cái Răng",
      "Phường Hưng Phú",
      "Phường Ô Môn",
      "Phường Thốt Nốt",
      "Phường Vị Thanh",
      "Phường Ngã Bảy",
      "Phường Sóc Trăng",
      "Phường Phú Lợi",
      "Phường Vĩnh Châu",
      "Xã Phong Điền",
      "Xã Cờ Đỏ",
      "Xã Thới Lai",
      "Xã Vĩnh Thạnh",
    ],
    "dong nai": [
      "Phường Biên Hòa",
      "Phường Trấn Biên",
      "Phường Tam Hiệp",
      "Phường Long Bình",
      "Phường Trảng Dài",
      "Phường Hố Nai",
      "Phường Long Hưng",
      "Phường Phước Tân",
      "Phường Tam Phước",
      "Phường Long Khánh",
      "Phường Bình Lộc",
      "Phường Bảo Vinh",
      "Phường Xuân Lập",
      "Phường Đồng Xoài",
      "Phường Bình Phước",
      "Phường Chơn Thành",
      "Phường Phước Long",
      "Xã Long Thành",
      "Xã Nhơn Trạch",
      "Xã Trảng Bom",
      "Xã Vĩnh Cửu",
      "Xã Xuân Lộc",
      "Xã Định Quán",
    ],
    "quang ngai": [
      "Phường Cẩm Thành",
      "Phường Nghĩa Lộ",
      "Phường Trương Quang Trọng",
      "Phường Đức Phổ",
      "Phường Trà Câu",
      "Phường Sa Huỳnh",
      "Phường Kon Tum",
      "Phường Đăk Cấm",
      "Phường Đăk Bla",
      "Xã Bình Sơn",
      "Xã Sơn Tịnh",
      "Xã Tư Nghĩa",
      "Xã Mộ Đức",
      "Xã Nghĩa Hành",
      "Xã Ba Tơ",
      "Xã Lý Sơn",
      "Xã Đăk Hà",
      "Xã Ngọc Hồi",
      "Xã Măng Đen",
    ],
    "gia lai": [
      "Phường Pleiku",
      "Phường Hội Phú",
      "Phường Thống Nhất",
      "Phường Diên Hồng",
      "Phường An Phú",
      "Phường An Khê",
      "Phường Ayun Pa",
      "Phường Quy Nhơn",
      "Phường Quy Nhơn Đông",
      "Phường Quy Nhơn Tây",
      "Phường Quy Nhơn Nam",
      "Phường Quy Nhơn Bắc",
      "Phường An Nhơn",
      "Phường Hoài Nhơn",
      "Xã Chư Sê",
      "Xã Đak Đoa",
      "Xã Ia Grai",
      "Xã Tuy Phước",
      "Xã Phù Cát",
      "Xã Tây Sơn",
    ],
    "dak lak": [
      "Phường Buôn Ma Thuột",
      "Phường Tân An",
      "Phường Tân Lập",
      "Phường Thành Nhất",
      "Phường Ea Kao",
      "Phường Buôn Hồ",
      "Phường Tuy Hòa",
      "Phường Phú Yên",
      "Phường Bình Kiến",
      "Phường Sông Cầu",
      "Phường Đông Hòa",
      "Xã Cư M'gar",
      "Xã Krông Pắc",
      "Xã Ea Kar",
      "Xã Krông Búk",
      "Xã Tuy An",
      "Xã Tây Hòa",
    ],
    "lam dong": [
      "Phường Xuân Hương - Đà Lạt",
      "Phường Cam Ly - Đà Lạt",
      "Phường Lâm Viên - Đà Lạt",
      "Phường Xuân Trường - Đà Lạt",
      "Phường Lang Biang - Đà Lạt",
      "Phường Bảo Lộc 1",
      "Phường Bảo Lộc 2",
      "Phường Phan Thiết",
      "Phường Phú Thủy",
      "Phường Mũi Né",
      "Phường Tiến Thành",
      "Phường La Gi",
      "Phường Bắc Gia Nghĩa",
      "Phường Nam Gia Nghĩa",
      "Phường Đông Gia Nghĩa",
      "Xã Đức Trọng",
      "Xã Di Linh",
      "Xã Đơn Dương",
      "Xã Lâm Hà",
      "Xã Đắk Mil",
    ],
    "khanh hoa": [
      "Phường Nha Trang",
      "Phường Bắc Nha Trang",
      "Phường Tây Nha Trang",
      "Phường Nam Nha Trang",
      "Phường Cam Ranh",
      "Phường Bắc Cam Ranh",
      "Phường Ninh Hòa",
      "Phường Phan Rang",
      "Phường Đông Hải",
      "Phường Bảo An",
      "Xã Diên Khánh",
      "Xã Cam Lâm",
      "Xã Vạn Ninh",
      "Xã Ninh Phước",
      "Xã Ninh Hải",
    ],
    "tay ninh": [
      "Phường Tân Ninh",
      "Phường Bình Minh",
      "Phường Ninh Thạnh",
      "Phường Hòa Thành",
      "Phường Trảng Bàng",
      "Phường Gò Dầu",
      "Phường Long An",
      "Phường Tân An",
      "Phường Khánh Hậu",
      "Phường Kiến Tường",
      "Xã Đức Hòa",
      "Xã Bến Lức",
      "Xã Cần Giuộc",
      "Xã Cần Đước",
      "Xã Châu Thành",
    ],
    "dong thap": [
      "Phường Cao Lãnh",
      "Phường Mỹ Ngãi",
      "Phường Mỹ Trà",
      "Phường Sa Đéc",
      "Phường Hồng Ngự",
      "Phường Mỹ Tho",
      "Phường Đạo Thạnh",
      "Phường Trung An",
      "Phường Gò Công",
      "Phường Cai Lậy",
      "Xã Lấp Vò",
      "Xã Lai Vung",
      "Xã Châu Thành",
      "Xã Chợ Gạo",
    ],
    "vinh long": [
      "Phường Long Châu",
      "Phường Phước Hậu",
      "Phường Tân Hạnh",
      "Phường Thanh Đức",
      "Phường Bình Minh",
      "Phường Bến Tre",
      "Phường An Hội",
      "Phường Phú Khương",
      "Phường Trà Vinh",
      "Phường Nguyệt Hóa",
      "Phường Duyên Hải",
      "Xã Long Hồ",
      "Xã Tam Bình",
      "Xã Châu Thành",
      "Xã Ba Tri",
    ],
    "an giang": [
      "Phường Long Xuyên",
      "Phường Bình Đức",
      "Phường Mỹ Thới",
      "Phường Châu Đốc",
      "Phường Tân Châu",
      "Phường Rạch Giá",
      "Phường Vĩnh Thông",
      "Phường Hà Tiên",
      "Đặc khu Phú Quốc",
      "Xã Chợ Mới",
      "Xã Thoại Sơn",
      "Xã Châu Thành",
      "Xã Kiên Lương",
    ],
    "ca mau": [
      "Phường An Xuyên",
      "Phường Lý Văn Lâm",
      "Phường Tân Thành",
      "Phường Hòa Thành",
      "Phường Bạc Liêu",
      "Phường Vĩnh Trạch",
      "Phường Hiệp Thành",
      "Phường Giá Rai",
      "Xã Năm Căn",
      "Xã Đầm Dơi",
      "Xã Cái Nước",
      "Xã Thới Bình",
      "Xã Trần Văn Thời",
      "Xã Hòa Bình",
    ],
    "bac ninh": [
      "Phường Kinh Bắc",
      "Phường Võ Cường",
      "Phường Vũ Ninh",
      "Phường Từ Sơn",
      "Phường Đồng Nguyên",
      "Phường Quế Võ",
      "Phường Thuận Thành",
      "Phường Bắc Giang",
      "Phường Đa Mai",
      "Phường Tiền Phong",
      "Phường Việt Yên",
      "Xã Yên Phong",
      "Xã Tiên Du",
      "Xã Hiệp Hòa",
      "Xã Lạng Giang",
    ],
    "quang ninh": [
      "Phường Hạ Long",
      "Phường Hồng Gai",
      "Phường Bãi Cháy",
      "Phường Cao Xanh",
      "Phường Hà Tu",
      "Phường Cẩm Phả",
      "Phường Quang Hanh",
      "Phường Uông Bí",
      "Phường Móng Cái 1",
      "Phường Đông Triều",
      "Phường Quảng Yên",
      "Xã Vân Đồn",
      "Xã Hải Hà",
      "Xã Tiên Yên",
    ],
    "thanh hoa": [
      "Phường Hạc Thành",
      "Phường Quảng Phú",
      "Phường Đông Quang",
      "Phường Đông Sơn",
      "Phường Hàm Rồng",
      "Phường Sầm Sơn",
      "Phường Bỉm Sơn",
      "Phường Nghi Sơn",
      "Xã Hoằng Hóa",
      "Xã Quảng Xương",
      "Xã Thọ Xuân",
      "Xã Triệu Sơn",
    ],
    "nghe an": [
      "Phường Trường Vinh",
      "Phường Thành Vinh",
      "Phường Vinh Hưng",
      "Phường Vinh Phú",
      "Phường Vinh Lộc",
      "Phường Cửa Lò",
      "Phường Thái Hòa",
      "Phường Hoàng Mai",
      "Xã Diễn Châu",
      "Xã Quỳnh Lưu",
      "Xã Nam Đàn",
      "Xã Đô Lương",
    ],
    "ha tinh": [
      "Phường Thành Sen",
      "Phường Trần Phú",
      "Phường Hà Huy Tập",
      "Phường Bắc Hồng Lĩnh",
      "Phường Nam Hồng Lĩnh",
      "Phường Sông Trí",
      "Phường Vũng Áng",
      "Xã Thạch Hà",
      "Xã Cẩm Xuyên",
      "Xã Can Lộc",
      "Xã Nghi Xuân",
    ],
    "quang tri": [
      "Phường Đông Hà",
      "Phường Nam Đông Hà",
      "Phường Quảng Trị",
      "Phường Đồng Hới",
      "Phường Đồng Thuận",
      "Phường Đồng Sơn",
      "Phường Ba Đồn",
      "Xã Gio Linh",
      "Xã Vĩnh Linh",
      "Xã Lệ Thủy",
      "Xã Bố Trạch",
    ],
    "hung yen": [
      "Phường Phố Hiến",
      "Phường Sơn Nam",
      "Phường Hồng Châu",
      "Phường Mỹ Hào",
      "Phường Thái Bình",
      "Phường Trần Lãm",
      "Phường Trần Hưng Đạo",
      "Xã Văn Giang",
      "Xã Văn Lâm",
      "Xã Yên Mỹ",
      "Xã Khoái Châu",
      "Xã Đông Hưng",
    ],
    "ninh binh": [
      "Phường Hoa Lư",
      "Phường Tây Hoa Lư",
      "Phường Nam Hoa Lư",
      "Phường Tam Điệp",
      "Phường Nam Định",
      "Phường Thiên Trường",
      "Phường Phủ Lý",
      "Phường Duy Tiên",
      "Xã Gia Viễn",
      "Xã Yên Khánh",
      "Xã Kim Sơn",
      "Xã Hải Hậu",
    ],
    "phu tho": [
      "Phường Việt Trì",
      "Phường Nông Trang",
      "Phường Thanh Miếu",
      "Phường Vân Phú",
      "Phường Phú Thọ",
      "Phường Vĩnh Yên",
      "Phường Vĩnh Phúc",
      "Phường Phúc Yên",
      "Phường Hòa Bình",
      "Phường Kỳ Sơn",
      "Xã Lâm Thao",
      "Xã Thanh Ba",
      "Xã Lương Sơn",
    ],
    "thai nguyen": [
      "Phường Phan Đình Phùng",
      "Phường Linh Sơn",
      "Phường Tích Lương",
      "Phường Gia Sàng",
      "Phường Sông Công",
      "Phường Phổ Yên",
      "Phường Bắc Kạn",
      "Phường Đức Xuân",
      "Xã Đại Từ",
      "Xã Phú Bình",
      "Xã Đồng Hỷ",
    ],
    "lang son": [
      "Phường Đông Kinh",
      "Phường Lương Văn Tri",
      "Phường Tam Thanh",
      "Phường Kỳ Lừa",
      "Xã Cao Lộc",
      "Xã Hữu Lũng",
      "Xã Chi Lăng",
      "Xã Lộc Bình",
    ],
    "cao bang": [
      "Phường Thục Phán",
      "Phường Nùng Trí Cao",
      "Phường Tân Giang",
      "Xã Hòa An",
      "Xã Quảng Hòa",
      "Xã Trùng Khánh",
      "Xã Bảo Lạc",
    ],
    "tuyen quang": [
      "Phường Minh Xuân",
      "Phường Nông Tiến",
      "Phường An Tường",
      "Phường Hà Giang 1",
      "Phường Hà Giang 2",
      "Xã Sơn Dương",
      "Xã Yên Sơn",
      "Xã Hàm Yên",
      "Xã Bắc Quang",
    ],
    "lao cai": [
      "Phường Lào Cai",
      "Phường Cam Đường",
      "Phường Sa Pa",
      "Phường Yên Bái",
      "Phường Văn Phú",
      "Phường Nam Cường",
      "Phường Nghĩa Lộ",
      "Xã Bảo Thắng",
      "Xã Bát Xát",
      "Xã Văn Yên",
    ],
    "dien bien": [
      "Phường Điện Biên Phủ",
      "Phường Mường Thanh",
      "Phường Mường Lay",
      "Xã Tuần Giáo",
      "Xã Mường Ảng",
      "Xã Điện Biên",
    ],
    "lai chau": [
      "Phường Tân Phong",
      "Phường Đoàn Kết",
      "Xã Tam Đường",
      "Xã Phong Thổ",
      "Xã Than Uyên",
      "Xã Tân Uyên",
    ],
    "son la": [
      "Phường Tô Hiệu",
      "Phường Chiềng An",
      "Phường Chiềng Cơi",
      "Phường Chiềng Sinh",
      "Phường Mộc Châu",
      "Phường Mộc Sơn",
      "Xã Mai Sơn",
      "Xã Thuận Châu",
      "Xã Sông Mã",
    ],
  };

  // ==========================================================================
  // 2. TRƯỚC SÁP NHẬP — ĐÚNG 63 TỈNH / THÀNH PHỐ
  // ==========================================================================
  const PRE_MERGER_PROVINCES = [
    { code: 79, name: "TP. Hồ Chí Minh" },
    { code: 1, name: "TP. Hà Nội" },
    { code: 48, name: "TP. Đà Nẵng" },
    { code: 31, name: "TP. Hải Phòng" },
    { code: 92, name: "TP. Cần Thơ" },
    { code: 89, name: "An Giang" },
    { code: 77, name: "Bà Rịa - Vũng Tàu" },
    { code: 24, name: "Bắc Giang" },
    { code: 6, name: "Bắc Kạn" },
    { code: 95, name: "Bạc Liêu" },
    { code: 27, name: "Bắc Ninh" },
    { code: 83, name: "Bến Tre" },
    { code: 52, name: "Bình Định" },
    { code: 74, name: "Bình Dương" },
    { code: 70, name: "Bình Phước" },
    { code: 60, name: "Bình Thuận" },
    { code: 96, name: "Cà Mau" },
    { code: 4, name: "Cao Bằng" },
    { code: 66, name: "Đắk Lắk" },
    { code: 67, name: "Đắk Nông" },
    { code: 11, name: "Điện Biên" },
    { code: 75, name: "Đồng Nai" },
    { code: 87, name: "Đồng Tháp" },
    { code: 64, name: "Gia Lai" },
    { code: 2, name: "Hà Giang" },
    { code: 35, name: "Hà Nam" },
    { code: 42, name: "Hà Tĩnh" },
    { code: 30, name: "Hải Dương" },
    { code: 93, name: "Hậu Giang" },
    { code: 17, name: "Hòa Bình" },
    { code: 33, name: "Hưng Yên" },
    { code: 56, name: "Khánh Hòa" },
    { code: 91, name: "Kiên Giang" },
    { code: 62, name: "Kon Tum" },
    { code: 12, name: "Lai Châu" },
    { code: 68, name: "Lâm Đồng" },
    { code: 20, name: "Lạng Sơn" },
    { code: 10, name: "Lào Cai" },
    { code: 80, name: "Long An" },
    { code: 36, name: "Nam Định" },
    { code: 40, name: "Nghệ An" },
    { code: 37, name: "Ninh Bình" },
    { code: 58, name: "Ninh Thuận" },
    { code: 25, name: "Phú Thọ" },
    { code: 54, name: "Phú Yên" },
    { code: 44, name: "Quảng Bình" },
    { code: 49, name: "Quảng Nam" },
    { code: 51, name: "Quảng Ngãi" },
    { code: 22, name: "Quảng Ninh" },
    { code: 45, name: "Quảng Trị" },
    { code: 94, name: "Sóc Trăng" },
    { code: 14, name: "Sơn La" },
    { code: 72, name: "Tây Ninh" },
    { code: 34, name: "Thái Bình" },
    { code: 19, name: "Thái Nguyên" },
    { code: 38, name: "Thanh Hóa" },
    { code: 46, name: "Thừa Thiên Huế" },
    { code: 82, name: "Tiền Giang" },
    { code: 84, name: "Trà Vinh" },
    { code: 8, name: "Tuyên Quang" },
    { code: 86, name: "Vĩnh Long" },
    { code: 26, name: "Vĩnh Phúc" },
    { code: 15, name: "Yên Bái" },
  ];

  // Fallback Quận/Huyện -> Phường/Xã cho các tỉnh/thành trọng điểm (Trước sáp nhập)
  const PRE_MERGER_FALLBACK_TREE = {
    79: {
      "TP. Thủ Đức": [
        "Phường Bình Thọ",
        "Phường Linh Chiểu",
        "Phường Linh Trung",
        "Phường Linh Đông",
        "Phường Linh Tây",
        "Phường Linh Xuân",
        "Phường Hiệp Bình Chánh",
        "Phường Hiệp Bình Phước",
        "Phường Trường Thọ",
        "Phường Tam Bình",
        "Phường Tam Phú",
        "Phường Hiệp Phú",
        "Phường Tăng Nhơn Phú A",
        "Phường Tăng Nhơn Phú B",
        "Phường Phước Long A",
        "Phường Phước Long B",
        "Phường Thảo Điền",
        "Phường An Phú",
        "Phường Bình Trưng Tây",
        "Phường Cát Lái",
        "Phường Long Thạnh Mỹ",
        "Phường Long Bình",
      ],
      "Quận 1": [
        "Phường Bến Nghé",
        "Phường Bến Thành",
        "Phường Đa Kao",
        "Phường Tân Định",
        "Phường Nguyễn Thái Bình",
        "Phường Phạm Ngũ Lão",
        "Phường Cầu Ông Lãnh",
        "Phường Cô Giang",
        "Phường Cầu Kho",
        "Phường Nguyễn Cư Trinh",
      ],
      "Quận 3": [
        "Phường Võ Thị Sáu",
        "Phường 1",
        "Phường 2",
        "Phường 3",
        "Phường 4",
        "Phường 5",
        "Phường 9",
        "Phường 10",
        "Phường 11",
        "Phường 12",
        "Phường 14",
      ],
      "Quận 4": ["Phường 1", "Phường 2", "Phường 4", "Phường 6", "Phường 8", "Phường 9", "Phường 13", "Phường 14", "Phường 15", "Phường 18"],
      "Quận 5": ["Phường 1", "Phường 2", "Phường 4", "Phường 5", "Phường 7", "Phường 8", "Phường 9", "Phường 11", "Phường 12", "Phường 14"],
      "Quận 6": ["Phường 1", "Phường 2", "Phường 6", "Phường 7", "Phường 8", "Phường 10", "Phường 11", "Phường 12", "Phường 13", "Phường 14"],
      "Quận 7": [
        "Phường Tân Phong",
        "Phường Tân Phú",
        "Phường Tân Kiểng",
        "Phường Tân Hưng",
        "Phường Tân Quy",
        "Phường Tân Thuận Đông",
        "Phường Tân Thuận Tây",
        "Phường Bình Thuận",
        "Phường Phú Mỹ",
        "Phường Phú Thuận",
      ],
      "Quận 8": ["Phường 1", "Phường 2", "Phường 4", "Phường 5", "Phường 6", "Phường 7", "Phường 14", "Phường 15", "Phường 16"],
      "Quận 10": ["Phường 1", "Phường 2", "Phường 4", "Phường 6", "Phường 8", "Phường 10", "Phường 12", "Phường 13", "Phường 14", "Phường 15"],
      "Quận 11": ["Phường 1", "Phường 3", "Phường 5", "Phường 7", "Phường 8", "Phường 10", "Phường 11", "Phường 14", "Phường 15", "Phường 16"],
      "Quận 12": [
        "Phường Thạnh Xuân",
        "Phường Thạnh Lộc",
        "Phường Hiệp Thành",
        "Phường Thới An",
        "Phường Tân Chánh Hiệp",
        "Phường An Phú Đông",
        "Phường Tân Thới Hiệp",
        "Phường Trung Mỹ Tây",
        "Phường Tân Hưng Thuận",
        "Phường Đông Hưng Thuận",
        "Phường Tân Thới Nhất",
      ],
      "Quận Bình Thạnh": [
        "Phường 1",
        "Phường 2",
        "Phường 3",
        "Phường 5",
        "Phường 7",
        "Phường 11",
        "Phường 12",
        "Phường 13",
        "Phường 14",
        "Phường 17",
        "Phường 19",
        "Phường 22",
        "Phường 25",
        "Phường 26",
        "Phường 27",
        "Phường 28",
      ],
      "Quận Gò Vấp": [
        "Phường 1",
        "Phường 3",
        "Phường 4",
        "Phường 5",
        "Phường 6",
        "Phường 7",
        "Phường 8",
        "Phường 9",
        "Phường 10",
        "Phường 11",
        "Phường 12",
        "Phường 14",
        "Phường 15",
        "Phường 16",
        "Phường 17",
      ],
      "Quận Phú Nhuận": ["Phường 1", "Phường 2", "Phường 3", "Phường 4", "Phường 5", "Phường 7", "Phường 8", "Phường 9", "Phường 10", "Phường 11", "Phường 15", "Phường 17"],
      "Quận Tân Bình": [
        "Phường 1",
        "Phường 2",
        "Phường 4",
        "Phường 6",
        "Phường 7",
        "Phường 10",
        "Phường 11",
        "Phường 12",
        "Phường 13",
        "Phường 14",
        "Phường 15",
      ],
      "Quận Tân Phú": [
        "Phường Tân Sơn Nhì",
        "Phường Tây Thạnh",
        "Phường Sơn Kỳ",
        "Phường Tân Quý",
        "Phường Tân Thành",
        "Phường Phú Thọ Hòa",
        "Phường Phú Thạnh",
        "Phường Phú Trung",
        "Phường Hòa Thạnh",
        "Phường Hiệp Tân",
        "Phường Tân Thới Hòa",
      ],
      "Quận Bình Tân": [
        "Phường Bình Hưng Hòa",
        "Phường Bình Hưng Hòa A",
        "Phường Bình Hưng Hòa B",
        "Phường Bình Trị Đông",
        "Phường Bình Trị Đông A",
        "Phường Bình Trị Đông B",
        "Phường Tân Tạo",
        "Phường Tân Tạo A",
        "Phường An Lạc",
        "Phường An Lạc A",
      ],
      "Huyện Bình Chánh": ["Thị trấn Tân Túc", "Xã Vĩnh Lộc A", "Xã Vĩnh Lộc B", "Xã Bình Hưng", "Xã Phong Phú", "Xã Tân Kiên", "Xã Bình Chánh"],
      "Huyện Hóc Môn": ["Thị trấn Hóc Môn", "Xã Bà Điểm", "Xã Đông Thạnh", "Xã Thới Tam Thôn", "Xã Trung Chánh", "Xã Xuân Thới Thượng"],
      "Huyện Nhà Bè": ["Thị trấn Nhà Bè", "Xã Phước Kiển", "Xã Nhơn Đức", "Xã Phú Xuân", "Xã Hiệp Phước"],
      "Huyện Củ Chi": ["Thị trấn Củ Chi", "Xã Tân Thông Hội", "Xã Tân Phú Trung", "Xã Phước Vĩnh An", "Xã Hòa Phú"],
      "Huyện Cần Giờ": ["Thị trấn Cần Thạnh", "Xã Bình Khánh", "Xã An Thới Đông", "Xã Long Hòa"],
    },
    74: {
      "TP. Dĩ An": ["Phường Dĩ An", "Phường Đông Hòa", "Phường Tân Đông Hiệp", "Phường An Bình", "Phường Bình An", "Phường Bình Thắng", "Phường Tân Bình"],
      "TP. Thuận An": ["Phường Lái Thiêu", "Phường An Phú", "Phường Bình Chuẩn", "Phường Bình Hòa", "Phường Thuận Giao", "Phường Vĩnh Phú", "Phường Hưng Định"],
      "TP. Thủ Dầu Một": ["Phường Phú Cường", "Phường Phú Hòa", "Phường Phú Lợi", "Phường Phú Thọ", "Phường Hiệp Thành", "Phường Chánh Nghĩa", "Phường Hòa Phú"],
      "TP. Tân Uyên": ["Phường Uyên Hưng", "Phường Tân Phước Khánh", "Phường Thái Hòa", "Phường Khánh Bình", "Phường Hội Nghĩa"],
      "TP. Bến Cát": ["Phường Mỹ Phước", "Phường Thới Hòa", "Phường Hòa Lợi", "Phường Tân Định", "Phường Chánh Phú Hòa"],
      "Huyện Bàu Bàng": ["Thị trấn Lai Uyên", "Xã Trừ Văn Thố", "Xã Cây Trường II", "Xã Long Nguyên"],
    },
    75: {
      "TP. Biên Hòa": [
        "Phường Tân Hiệp",
        "Phường Tân Phong",
        "Phường Trảng Dài",
        "Phường Hố Nai",
        "Phường Long Bình",
        "Phường Long Bình Tân",
        "Phường Tam Hiệp",
        "Phường Tam Hòa",
        "Phường Thống Nhất",
        "Phường Trung Dũng",
        "Phường Bửu Long",
        "Phường Phước Tân",
      ],
      "TP. Long Khánh": ["Phường Xuân An", "Phường Xuân Bình", "Phường Xuân Hòa", "Phường Xuân Trung", "Phường Phú Bình", "Phường Suối Tre"],
      "Huyện Long Thành": ["Thị trấn Long Thành", "Xã An Phước", "Xã Tam An", "Xã Long Đức", "Xã Lộc An", "Xã Bình Sơn"],
      "Huyện Nhơn Trạch": ["Thị trấn Hiệp Phước", "Xã Đại Phước", "Xã Phú Hữu", "Xã Phước Thiền", "Xã Long Tân"],
      "Huyện Trảng Bom": ["Thị trấn Trảng Bom", "Xã Hố Nai 3", "Xã Bắc Sơn", "Xã Bình Minh", "Xã Giang Điền"],
      "Huyện Vĩnh Cửu": ["Thị trấn Vĩnh An", "Xã Thạnh Phú", "Xã Tân Bình", "Xã Bình Lợi"],
    },
    1: {
      "Quận Hoàn Kiếm": ["Phường Hàng Bạc", "Phường Hàng Bông", "Phường Hàng Gai", "Phường Tràng Tiền", "Phường Lý Thái Tổ", "Phường Phan Chu Trinh", "Phường Cửa Nam"],
      "Quận Ba Đình": ["Phường Điện Biên", "Phường Đội Cấn", "Phường Giảng Võ", "Phường Kim Mã", "Phường Liễu Giai", "Phường Ngọc Hà", "Phường Quán Thánh"],
      "Quận Đống Đa": ["Phường Láng Hạ", "Phường Láng Thượng", "Phường Ô Chợ Dừa", "Phường Quang Trung", "Phường Trung Liệt", "Phường Khâm Thiên", "Phường Kim Liên"],
      "Quận Hai Bà Trưng": ["Phường Bách Khoa", "Phường Bạch Mai", "Phường Lê Đại Hành", "Phường Minh Khai", "Phường Vĩnh Tuy", "Phường Thanh Nhàn"],
      "Quận Cầu Giấy": ["Phường Dịch Vọng", "Phường Dịch Vọng Hậu", "Phường Mai Dịch", "Phường Nghĩa Đô", "Phường Nghĩa Tân", "Phường Quan Hoa", "Phường Trung Hòa", "Phường Yên Hòa"],
      "Quận Thanh Xuân": ["Phường Hạ Đình", "Phường Khương Đình", "Phường Khương Mai", "Phường Khương Trung", "Phường Nhân Chính", "Phường Thanh Xuân Bắc", "Phường Thanh Xuân Trung"],
      "Quận Hoàng Mai": ["Phường Đại Kim", "Phường Định Công", "Phường Giáp Bát", "Phường Hoàng Liệt", "Phường Hoàng Văn Thụ", "Phường Mai Động", "Phường Tân Mai"],
      "Quận Tây Hồ": ["Phường Bưởi", "Phường Nhật Tân", "Phường Phú Thượng", "Phường Quảng An", "Phường Thụy Khuê", "Phường Xuân La"],
      "Quận Long Biên": ["Phường Bồ Đề", "Phường Gia Thụy", "Phường Long Biên", "Phường Ngọc Lâm", "Phường Ngọc Thụy", "Phường Việt Hưng"],
      "Quận Nam Từ Liêm": ["Phường Mỹ Đình 1", "Phường Mỹ Đình 2", "Phường Mễ Trì", "Phường Phú Đô", "Phường Tây Mỗ", "Phường Đại Mỗ", "Phường Trung Văn"],
      "Quận Bắc Từ Liêm": ["Phường Cổ Nhuế 1", "Phường Cổ Nhuế 2", "Phường Đức Thắng", "Phường Đông Ngạc", "Phường Phú Diễn", "Phường Xuân Đỉnh"],
      "Quận Hà Đông": ["Phường Mộ Lao", "Phường Văn Quán", "Phường Vạn Phúc", "Phường Quang Trung", "Phường Hà Cầu", "Phường La Khê", "Phường Dương Nội"],
      "Huyện Đông Anh": ["Thị trấn Đông Anh", "Xã Hải Bối", "Xã Kim Chung", "Xã Vĩnh Ngọc", "Xã Cổ Loa"],
      "Huyện Gia Lâm": ["Thị trấn Trâu Quỳ", "Xã Đa Tốn", "Xã Kiêu Kỵ", "Xã Dương Xá", "Xã Ninh Hiệp"],
    },
    48: {
      "Quận Hải Châu": ["Phường Hải Châu", "Phường Thạch Thang", "Phường Thanh Bình", "Phường Thuận Phước", "Phường Hòa Thuận Tây", "Phường Hòa Cường Bắc", "Phường Hòa Cường Nam"],
      "Quận Thanh Khê": ["Phường Vĩnh Trung", "Phường Tân Chính", "Phường Thạc Gián", "Phường Chính Gián", "Phường An Khê", "Phường Xuân Hà"],
      "Quận Sơn Trà": ["Phường An Hải Bắc", "Phường An Hải Nam", "Phường Mân Thái", "Phường Nại Hiên Đông", "Phường Phước Mỹ", "Phường Thọ Quang"],
      "Quận Ngũ Hành Sơn": ["Phường Mỹ An", "Phường Khuê Mỹ", "Phường Hòa Hải", "Phường Hòa Quý"],
      "Quận Liên Chiểu": ["Phường Hòa Khánh Bắc", "Phường Hòa Khánh Nam", "Phường Hòa Minh", "Phường Hòa Hiệp Bắc", "Phường Hòa Hiệp Nam"],
      "Quận Cẩm Lệ": ["Phường Khuê Trung", "Phường Hòa Thọ Đông", "Phường Hòa Thọ Tây", "Phường Hòa An", "Phường Hòa Phát", "Phường Hòa Xuân"],
      "Huyện Hòa Vang": ["Xã Hòa Châu", "Xã Hòa Tiến", "Xã Hòa Phước", "Xã Hòa Nhơn", "Xã Hòa Phong", "Xã Hòa Ninh"],
    },
    62: {
      "TP. Kon Tum": ["Phường Quang Trung", "Phường Quyết Thắng", "Phường Thắng Lợi", "Phường Duy Tân", "Phường Trường Chinh", "Phường Thống Nhất", "Phường Lê Lợi", "Phường Nguyễn Trãi"],
      "Huyện Đăk Hà": ["Thị trấn Đăk Hà", "Xã Đăk Mar", "Xã Hà Mòn", "Xã Ngọk Wang", "Xã Đăk La"],
      "Huyện Ngọc Hồi": ["Thị trấn Plei Kần", "Xã Đăk Xú", "Xã Pờ Y", "Xã Đăk Nông"],
      "Huyện Kon Plông": ["Thị trấn Măng Đen", "Xã Măng Cành", "Xã Hiếu", "Xã Đăk Long"],
      "Huyện Đăk Tô": ["Thị trấn Đăk Tô", "Xã Tân Cảnh", "Xã Diên Bình", "Xã Pô Kô"],
      "Huyện Sa Thầy": ["Thị trấn Sa Thầy", "Xã Sa Nghĩa", "Xã Sa Nhơn", "Xã Ya Ly"],
    },
    92: {
      "Quận Ninh Kiều": ["Phường Tân An", "Phường Cái Khế", "Phường An Hòa", "Phường Thới Bình", "Phường Xuân Khánh", "Phường Hưng Lợi", "Phường An Khánh"],
      "Quận Bình Thủy": ["Phường Bình Thủy", "Phường Trà An", "Phường Trà Nóc", "Phường Thới An Đông", "Phường An Thới", "Phường Long Tuyền"],
      "Quận Cái Răng": ["Phường Lê Bình", "Phường Hưng Phú", "Phường Hưng Thạnh", "Phường Ba Láng", "Phường Thường Thạnh"],
      "Quận Ô Môn": ["Phường Châu Văn Liêm", "Phường Thới Hòa", "Phường Phước Thới", "Phường Trường Lạc"],
      "Quận Thốt Nốt": ["Phường Thốt Nốt", "Phường Thới Thuận", "Phường Thuận An", "Phường Trung Kiên"],
    },
    77: {
      "TP. Vũng Tàu": ["Phường 1", "Phường 2", "Phường 3", "Phường 4", "Phường 7", "Phường 8", "Phường Thắng Tam", "Phường Thắng Nhất", "Phường Rạch Dừa", "Phường Nguyễn An Ninh"],
      "TP. Bà Rịa": ["Phường Phước Trung", "Phường Phước Hiệp", "Phường Phước Nguyên", "Phường Long Toàn", "Phường Long Tâm", "Phường Long Hương"],
      "TX. Phú Mỹ": ["Phường Phú Mỹ", "Phường Mỹ Xuân", "Phường Phước Hòa", "Phường Tân Phước", "Phường Hắc Dịch"],
      "Huyện Long Đất": ["Thị trấn Long Điền", "Thị trấn Long Hải", "Thị trấn Đất Đỏ", "Thị trấn Phước Hải"],
    },
    31: {
      "Quận Hồng Bàng": ["Phường Hoàng Văn Thụ", "Phường Minh Khai", "Phường Phan Bội Châu", "Phường Thượng Lý", "Phường Sở Dầu"],
      "Quận Ngô Quyền": ["Phường Máy Chai", "Phường Máy Tơ", "Phường Lạc Viên", "Phường Cầu Tre", "Phường Đằng Giang", "Phường Gia Viên"],
      "Quận Lê Chân": ["Phường An Biên", "Phường An Dương", "Phường Cát Dài", "Phường Đông Hải", "Phường Hàng Kênh", "Phường Kênh Dương"],
      "Quận Hải An": ["Phường Cát Bi", "Phường Đằng Hải", "Phường Đằng Lâm", "Phường Đông Hải 1", "Phường Nam Hải"],
      "Quận Kiến An": ["Phường Bắc Sơn", "Phường Lãm Hà", "Phường Ngọc Sơn", "Phường Quán Trữ", "Phường Trần Thành Ngọ"],
      "TP. Thủy Nguyên": ["Phường Thủy Đường", "Phường Dương Quan", "Phường Hoa Động", "Phường Núi Đèo"],
    },
    80: {
      "TP. Tân An": ["Phường 1", "Phường 2", "Phường 3", "Phường 4", "Phường 6", "Phường Khánh Hậu", "Phường Tân Khánh"],
      "Huyện Đức Hòa": ["Thị trấn Hậu Nghĩa", "Thị trấn Đức Hòa", "Xã Đức Hòa Hạ", "Xã Mỹ Hạnh Nam", "Xã Mỹ Hạnh Bắc"],
      "Huyện Bến Lức": ["Thị trấn Bến Lức", "Xã Mỹ Yên", "Xã Long Hiệp", "Xã Phước Lợi", "Xã An Thạnh"],
      "Huyện Cần Giuộc": ["Thị trấn Cần Giuộc", "Xã Long Hậu", "Xã Mỹ Lộc", "Xã Phước Lý", "Xã Tân Kim"],
    },
    70: {
      "TP. Đồng Xoài": ["Phường Tân Bình", "Phường Tân Đồng", "Phường Tân Phú", "Phường Tân Thiện", "Phường Tân Xuân", "Phường Tiến Thành"],
      "TX. Chơn Thành": ["Phường Hưng Long", "Phường Minh Hưng", "Phường Minh Long", "Phường Minh Thành", "Phường Thành Tâm"],
      "TX. Phước Long": ["Phường Long Thủy", "Phường Thác Mơ", "Phường Sơn Giang", "Phường Phước Bình"],
      "TX. Bình Long": ["Phường An Lộc", "Phường Hưng Chiến", "Phường Phú Đức", "Phường Phú Thịnh"],
    },
    56: {
      "TP. Nha Trang": ["Phường Lộc Thọ", "Phường Tân Tiến", "Phường Vĩnh Hải", "Phường Vĩnh Hòa", "Phường Vĩnh Nguyên", "Phường Vĩnh Phước", "Phường Phước Long"],
      "TP. Cam Ranh": ["Phường Cam Lộc", "Phường Cam Lợi", "Phường Cam Nghĩa", "Phường Cam Phú", "Phường Ba Ngòi"],
      "TX. Ninh Hòa": ["Phường Ninh Hiệp", "Phường Ninh Đa", "Phường Ninh Diêm", "Phường Ninh Hải"],
      "Huyện Diên Khánh": ["Thị trấn Diên Khánh", "Xã Diên An", "Xã Diên Toàn", "Xã Suối Hiệp"],
    },
    68: {
      "TP. Đà Lạt": ["Phường 1", "Phường 2", "Phường 3", "Phường 4", "Phường 5", "Phường 6", "Phường 7", "Phường 8", "Phường 9", "Phường 10"],
      "TP. Bảo Lộc": ["Phường 1", "Phường 2", "Phường B'Lao", "Phường Lộc Phát", "Phường Lộc Sơn", "Phường Lộc Tiến"],
      "Huyện Đức Trọng": ["Thị trấn Liên Nghĩa", "Xã Hiệp Thạnh", "Xã Phú Hội", "Xã Ninh Gia"],
      "Huyện Di Linh": ["Thị trấn Di Linh", "Xã Bảo Thuận", "Xã Gung Ré", "Xã Tân Châu"],
    },
  };

  // ==========================================================================
  // BỘ NHỚ CACHE TRONG RAM
  // ==========================================================================
  const cache = {
    v2Promise: null,
    v2ByNormName: null, // Map<strippedNormName, Array<{code, name}>>
    v1DistrictsByProvinceCode: new Map(), // provinceCode -> Array<{code, name, isFallback?}>
    v1WardsByDistrictKey: new Map(), // key -> Array<{code, name}>
  };

  async function ensureV2Loaded() {
    if (cache.v2ByNormName) return cache.v2ByNormName;
    if (!cache.v2Promise) {
      cache.v2Promise = fetchJsonWithTimeout(API_V2_URL)
        .then((data) => {
          const map = new Map();
          if (Array.isArray(data)) {
            data.forEach((prov) => {
              const key = stripAdminPrefix(prov.name);
              const wards = Array.isArray(prov.wards)
                ? prov.wards
                    .filter((w) => w && w.name)
                    .map((w) => ({ code: w.code, name: w.name }))
                : [];
              if (key && wards.length) {
                map.set(key, wards);
              }
            });
          }
          cache.v2ByNormName = map;
          return map;
        })
        .catch(() => {
          cache.v2Promise = null;
          return null;
        });
    }
    return cache.v2Promise;
  }

  function getPostMergerProvinces() {
    return POST_MERGER_PROVINCES.slice();
  }

  async function getPostMergerWards(province) {
    if (!province) return [];
    const key = stripAdminPrefix(province.name || province);

    // 1. Ưu tiên API v2 (có cache)
    const v2Map = await ensureV2Loaded();
    if (v2Map && v2Map.has(key)) {
      return v2Map.get(key);
    }

    // 2. Fallback cục bộ chuẩn
    const fallbackList = POST_MERGER_FALLBACK_WARDS[key];
    if (Array.isArray(fallbackList) && fallbackList.length) {
      return fallbackList.map((name, idx) => ({ code: `fb-${key}-${idx}`, name }));
    }

    // 3. Fallback mặc định nếu tỉnh không có trong bảng cục bộ
    return [
      { code: `fb-${key}-1`, name: "Phường Trung tâm" },
      { code: `fb-${key}-2`, name: "Phường Tân Thành" },
      { code: `fb-${key}-3`, name: "Xã Hòa Bình" },
    ];
  }

  function getPreMergerProvinces() {
    return PRE_MERGER_PROVINCES.slice();
  }

  async function getPreMergerDistricts(province) {
    if (!province) return [];
    const code = Number(province.code);
    if (cache.v1DistrictsByProvinceCode.has(code)) {
      return cache.v1DistrictsByProvinceCode.get(code);
    }

    // 1. Ưu tiên lazy-load API v1: p/{code}?depth=2
    if (Number.isFinite(code) && code > 0) {
      try {
        const data = await fetchJsonWithTimeout(`${API_V1_BASE}/p/${code}?depth=2`);
        if (data && Array.isArray(data.districts) && data.districts.length) {
          const list = data.districts.map((d) => ({
            code: d.code,
            name: d.name,
            fromApi: true,
          }));
          cache.v1DistrictsByProvinceCode.set(code, list);
          return list;
        }
      } catch (_) {
        // Rơi xuống fallback cục bộ
      }
    }

    // 2. Fallback cục bộ
    const tree = PRE_MERGER_FALLBACK_TREE[code];
    if (tree) {
      const list = Object.keys(tree).map((dName, idx) => ({
        code: `fb-d-${code}-${idx}`,
        name: dName,
        fromApi: false,
      }));
      cache.v1DistrictsByProvinceCode.set(code, list);
      return list;
    }

    const baseName = stripAdminPrefix(province.name || "");
    const titleName = String(province.name || "").replace(/^(TP\.|Tỉnh)\s+/i, "").trim();
    const generic = [
      { code: `fb-d-${code}-0`, name: `TP. ${titleName}`, fromApi: false },
      { code: `fb-d-${code}-1`, name: `Huyện Châu Thành`, fromApi: false },
      { code: `fb-d-${code}-2`, name: `Huyện Tân Phú`, fromApi: false },
    ];
    cache.v1DistrictsByProvinceCode.set(code, generic);
    return generic;
  }

  async function getPreMergerWards(province, district) {
    if (!province || !district) return [];
    const provCode = Number(province.code);
    const cacheKey = `${provCode}:${district.code || district.name}`;
    if (cache.v1WardsByDistrictKey.has(cacheKey)) {
      return cache.v1WardsByDistrictKey.get(cacheKey);
    }

    // 1. Ưu tiên lazy-load API v1: d/{code}?depth=2
    if (district.fromApi && Number.isFinite(Number(district.code))) {
      try {
        const data = await fetchJsonWithTimeout(`${API_V1_BASE}/d/${district.code}?depth=2`);
        if (data && Array.isArray(data.wards) && data.wards.length) {
          const list = data.wards.map((w) => ({
            code: w.code,
            name: w.name,
          }));
          cache.v1WardsByDistrictKey.set(cacheKey, list);
          return list;
        }
      } catch (_) {
        // Rơi xuống fallback cục bộ
      }
    }

    // 2. Fallback cục bộ
    const tree = PRE_MERGER_FALLBACK_TREE[provCode];
    if (tree) {
      const targetNorm = normalizeVi(district.name);
      const matchedKey = Object.keys(tree).find(
        (k) => normalizeVi(k) === targetNorm || normalizeVi(k).includes(targetNorm) || targetNorm.includes(normalizeVi(k))
      );
      if (matchedKey && Array.isArray(tree[matchedKey])) {
        const list = tree[matchedKey].map((wName, idx) => ({
          code: `fb-w-${provCode}-${idx}`,
          name: wName,
        }));
        cache.v1WardsByDistrictKey.set(cacheKey, list);
        return list;
      }
    }

    const generic = [
      { code: `fb-w-${provCode}-0`, name: "Phường 1" },
      { code: `fb-w-${provCode}-1`, name: "Phường 2" },
      { code: `fb-w-${provCode}-2`, name: "Thị trấn Trung tâm" },
    ];
    cache.v1WardsByDistrictKey.set(cacheKey, generic);
    return generic;
  }

  // Export global API
  global.VietnamAddresses = {
    normalizeVi,
    stripAdminPrefix,
    isHCMCProvince,
    getPostMergerProvinces,
    getPostMergerWards,
    getPreMergerProvinces,
    getPreMergerDistricts,
    getPreMergerWards,
    preloadPostMerger: ensureV2Loaded,
  };
})(window);
