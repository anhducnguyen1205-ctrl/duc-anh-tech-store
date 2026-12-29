"""Compare like products using structured facts and catalog scoring."""
import re
import unicodedata
from typing import Any, Dict

from backend.catalog import CATEGORY_MAP, parse_json_list, _format_vnd_dot


COMPARE_GROUP_CRITERIA: Dict[str, str] = {
    "keyboard": "switch, cảm giác gõ, chất liệu case/keycap, kết nối 3 mode, pin và cấu trúc gasket",
    "keycap": "chất liệu PBT/ABS, profile, độ dày nhựa, công nghệ in ký tự và độ tương thích layout",
    "switch": "loại switch (linear/tactile/clicky), lực nhấn, độ mượt pre-lubed và âm gõ",
    "wrist_rest": "chất liệu, độ dốc công thái học, độ êm và kích thước tương thích layout phím",
    "mouse": "cảm biến (sensor), trọng lượng, polling rate, switch chuột, kết nối không dây và form cầm",
    "mousepad": "bề mặt (speed/control), độ dày đế chống trượt, kích thước và độ bền viền may",
    "headset": "chất âm, âm trường, micro đàm thoại, độ êm đệm tai, trọng lượng và kết nối",
    "microphone": "chất lượng thu âm, khả năng lọc ồn, hướng thu, phụ kiện đi kèm và kết nối",
    "webcam": "độ phân giải, tốc độ khung hình (fps), khả năng cân bằng sáng và micro tích hợp",
    "speaker": "công suất, chất âm bass/treble, kết nối và kích thước đặt bàn",
    "charger": "công suất sạc nhanh (W), công nghệ GaN/PD, số cổng sạc và độ an toàn nhiệt",
    "powerbank": "dung lượng pin (mAh), công suất xả tối đa (W), số cổng sạc, trọng lượng và khả năng sạc laptop",
    "cable": "công suất truyền tải (W), độ bền bọc dù/đầu cắm, chiều dài và tốc độ truyền dữ liệu",
    "cooler": "khả năng hạ nhiệt (sò lạnh bán dẫn), độ ồn quạt, cơ chế gắn từ tính/kẹp và công suất",
    "gamepad": "độ nhạy joystick/trigger, độ trễ kết nối, độ bám tay và khả năng tương thích thiết bị",
    "finger_sleeve": "chất liệu sợi dẫn điện, độ mỏng thoáng khí, khả năng chống mồ hôi và độ bền",
    "lighting": "độ sáng, chỉ số hoàn màu CRI, chống chói màn hình và cách điều chỉnh màu/độ sáng",
    "mount": "tải trọng chịu lực, độ linh hoạt khớp xoay/nấc chỉnh, chất liệu và độ chắc chắn",
    "hub": "số cổng mở rộng, băng thông truyền dữ liệu, hỗ trợ xuất hình và sạc PD",
    "bag": "chất liệu chống sốc/chống nước, ngăn chứa và kích thước tương thích",
    "case": "chất liệu bảo vệ, độ mỏng nhẹ, khả năng chống sốc và độ bám tay",
    "screen_protector": "độ cứng, độ trong suốt, lớp phủ chống bám vân tay và độ nhạy cảm ứng",
    "combo": "độ đồng bộ thiết bị trong combo, hiệu năng thực tế và mức tiết kiệm chi phí",
}


def _normalize_compare_text(value: Any) -> str:
    return unicodedata.normalize("NFC", str(value or "")).strip().lower()


def get_product_compare_group(product: Dict[str, Any]) -> Dict[str, str]:
    if not product:
        return {"key": "other", "label": "Sản phẩm"}
    cat = _normalize_compare_text(product.get("category"))
    cat_name = str(product.get("category_name") or CATEGORY_MAP.get(cat, cat) or "").strip()
    cat_name_lower = _normalize_compare_text(cat_name)
    name = _normalize_compare_text(product.get("name"))

    def has_any(keywords: tuple[str, ...]) -> bool:
        return any(kw in name for kw in keywords)

    # 1. Combo & Setup
    if (
        cat == "combo-setup"
        or "combo" in cat_name_lower
        or re.match(r"(?:combo|bộ|bo|set)\s", name)
    ):
        return {"key": "combo", "label": "Combo & Setup"}

    # 2. Bao ngón tay chơi game
    if has_any(("bao ngón", "bao ngon", "bao tay", "găng tay", "gang tay", "túi thấm mồ hôi", "tui tham mo hoi")):
        return {"key": "finger_sleeve", "label": "Bao ngón tay chơi game"}

    # 3. Sò lạnh tản nhiệt
    if has_any(("sò lạnh", "so lanh", "quạt tản nhiệt", "quat tan nhiet", "tản nhiệt điện thoại", "tan nhiet dien thoai", "funcooler")):
        return {"key": "cooler", "label": "Sò lạnh tản nhiệt"}

    # 4. Tay cầm & Nút bắn (tránh nhầm "Rapid Trigger" của bàn phím cơ)
    is_keyboard_name = has_any(("bàn phím", "ban phim", "keyboard"))
    if (
        has_any(("tay cầm", "tay cam", "gamepad", "nút bắn", "nut ban"))
        or (not is_keyboard_name and "trigger" in name)
    ):
        return {"key": "gamepad", "label": "Tay cầm & Nút bắn"}

    # 5. Pin dự phòng (ưu tiên trước Cáp sạc vì có mẫu tích hợp cáp)
    if has_any(("pin dự phòng", "pin du phong", "sạc dự phòng", "sac du phong", "powerbank", "power bank")):
        return {"key": "powerbank", "label": "Pin dự phòng"}

    # 6. Cáp sạc (tách riêng khỏi củ sạc và Mobile Gaming)
    if has_any(("cáp", "cap sac", "dây sạc", "day sac", "cable")):
        return {"key": "cable", "label": "Cáp sạc"}

    # 7. Củ sạc nhanh
    if has_any(("củ sạc", "cu sac", "trạm sạc", "tram sac", "sạc nhanh", "sac nhanh", "adapter")) or re.search(r"\bgan\d*\b", name):
        return {"key": "charger", "label": "Củ sạc nhanh"}

    # 8. Lót chuột
    if has_any(("lót chuột", "lot chuot", "pad chuột", "pad chuot", "mousepad", "deskmat")):
        return {"key": "mousepad", "label": "Lót chuột"}

    # 9. Chuột gaming
    if has_any(("chuột", "chuot", "mouse")):
        return {"key": "mouse", "label": "Chuột gaming"}

    # 10. Kê tay bàn phím (tránh nhầm với bàn phím cơ)
    if has_any(("kê tay", "ke tay", "wrist rest")):
        return {"key": "wrist_rest", "label": "Kê tay bàn phím"}

    # 11. Bàn phím cơ / Keycap / Switch
    if is_keyboard_name:
        return {"key": "keyboard", "label": "Bàn phím cơ"}
    if "keycap" in name:
        return {"key": "keycap", "label": "Keycap"}
    if "switch" in name:
        return {"key": "switch", "label": "Switch phím cơ"}

    # 12. Tai nghe
    if has_any(("tai nghe", "headset", "earbuds", "in-ear", "iem", "buds")):
        return {"key": "headset", "label": "Tai nghe"}

    # 13. Webcam (ưu tiên trước Micro vì Webcam có thể ghi "Dual Mic")
    if has_any(("webcam", "camera livestream")):
        return {"key": "webcam", "label": "Webcam"}

    # 14. Micro thu âm
    if has_any(("micro", "mic ")) or name.endswith(" mic"):
        return {"key": "microphone", "label": "Micro thu âm"}

    # 15. Loa
    if has_any(("loa", "speaker")):
        return {"key": "speaker", "label": "Loa"}

    # 16. Đèn Setup
    if has_any(("đèn", "den ", "light bar", "lightbar")):
        return {"key": "lighting", "label": "Đèn Setup"}

    # 17. Arm & Giá đỡ
    if has_any(("arm", "tay nâng", "tay nang", "giá đỡ", "gia do", "giá treo", "đế dựng", "kệ màn hình", "ke man hinh", "kệ đặt màn hình", "ke dat man hinh", "desk shelf", "stand")):
        return {"key": "mount", "label": "Arm & Giá đỡ"}

    # 18. Hub & Cổng chuyển
    if has_any(("hub", "dock", "chuyển đổi", "chuyen doi", "đầu chuyển", "dau chuyen")):
        return {"key": "hub", "label": "Hub & Cổng chuyển"}

    # 19. Túi đựng / Ốp / Miếng dán / Kính cường lực
    if has_any(("túi đựng", "tui dung", "túi chống sốc", "tui chong soc")):
        return {"key": "bag", "label": "Túi đựng phụ kiện"}
    if has_any(("ốp lưng", "op lung", "ốp ", "op ")):
        return {"key": "case", "label": "Ốp bảo vệ"}
    if has_any(("miếng dán", "mieng dan", "kính cường lực", "kinh cuong luc")):
        return {"key": "screen_protector", "label": "Miếng dán & Cường lực"}

    # Fallback theo category nếu không khớp từ khóa nào
    if cat == "ban-phim-co" or "bàn phím" in cat_name_lower:
        return {"key": "keyboard", "label": "Bàn phím cơ"}
    if cat == "chuot-lot-chuot" or "chuột" in cat_name_lower:
        return {"key": "mouse", "label": "Chuột gaming"}
    if cat == "am-thanh" or "âm thanh" in cat_name_lower:
        return {"key": "headset", "label": "Tai nghe"}
    if cat == "sac-nhanh-cap" or "sạc" in cat_name_lower:
        return {"key": "charger", "label": "Củ sạc nhanh"}

    return {"key": cat or "other", "label": cat_name or cat or "Sản phẩm"}


COMPARE_SPEC_RULES = {
    "connection": ("Kết nối", r"kết nối|connection|connectivity", (
        r"\b[234]\s*(?:modes?|chế độ(?: kết nối| không dây)?)\b",
        r"\bBluetooth(?:\s+\d+(?:\.\d+)?)?\b", r"\b(?:Wireless\s+)?2[.,]4\s*G(?:Hz)?\b|\bLightspeed\b",
        r"\b(?:không dây|có dây)\b", r"\bjack\s+3[.,]5\s*mm\b|USB\s*/\s*XLR",
    )),
    "sensor": ("Cảm biến / DPI", r"cảm biến(?:\s*/\s*dpi)?|mắt đọc|sensor|dpi|độ nhạy", (
        r"\b(?:PAW\s*\d{4}|HERO(?:\s+2)?|Focus Pro\s+\d+K)\b", r"\b\d[\d.,]*\s*DPI\b",
    )),
    "weight": ("Trọng lượng", r"trọng lượng|khối lượng|weight", (
        r"(?<![\w.,-])\d+(?:[.,]\d+)?\s*(?:kg|g)\b",
    )),
    "polling": ("Tần số quét", r"tần số quét|polling[ _-]?rate", (r"\b\d[\d.,]*\s*Hz\b",)),
    "battery": ("Pin", r"pin|dung lượng pin|thời lượng pin|battery(?:[ _-]?(?:capacity|life))?", (
        r"\b\d[\d.,]*\s*mAh\b", r"\b(?:pin\s+)?\d+(?:[.,]\d+)?\s*(?:giờ|h)\b", r"\bpin\s+AA\b",
    )),
    "led": ("LED", r"led|đèn led|lighting", (r"\bLED(?:\s+(?:RGB|Rainbow|đơn sắc))?\b", r"\bRGB\b")),
    "housing": ("Cấu trúc / Vỏ", r"cấu trúc(?:\s*/\s*vỏ)?|vỏ|chất liệu vỏ|case|mount", (
        r"\b(?:gasket|tray|top)\s+mount\b", r"\b(?:vỏ\s+)?nhôm CNC(?:\s+\d{4})?\b",
        r"\bvỏ\s+(?:nhựa(?:\s+ABS)?|hợp kim(?:\s+đúc)?)\b", r"\bfoam\s+\d+\s+lớp\b",
    )),
    "switch": ("Switch / Hotswap", r"switch(?:\s*/\s*hotswap)?|switch[ _-]?type|hot[ -]?swap", (
        r"\bhot[ -]?swap(?:\s+(?:3\s*/\s*5|[35])\s*pin)?\b",
        r"\b[\w-]+\s+switch\b", r"\b(?:Hall Effect|Rapid Trigger)\b",
    )),
    "layout": ("Bố cục", r"bố cục|layout|số phím", (r"\b(?:40|60|65|68|70|75|80|96|98|100)\s*%", r"\b\d{2,3}\s+phím\b", r"\bTKL\b")),
    "keyboard_controls": ("Điều khiển & Tùy biến", r"phần mềm|tùy biến|điều khiển", (
        r"\bQMK(?:\s*/\s*VIA)?\b|\bVIA\b", r"\bnúm xoay(?: kim loại)?\b",
    )),
    "power": ("Công suất", r"công suất(?: sạc)?|power|wattage", (r"\b\d+(?:[.,]\d+)?\s*W(?:\s+RMS)?\b",)),
    "ports": ("Cổng / Chuẩn sạc", r"cổng(?: sạc)?|chuẩn sạc|ports", (
        r"\b\d+\s*cổng(?:\s+(?:Type-C|USB-[AC]))?\b", r"\b(?:USB-[AC]|Type-C|PPS|PD|GaN(?:\s+II)?)\b",
    )),
    "size": ("Kích thước", r"kích thước|dimensions|size", (r"\b\d+\s*[x×]\s*\d+\s*(?:cm|mm)\b",)),
    "surface": ("Bề mặt / Đế", r"bề mặt(?:\s*/\s*đế)?|đế|surface", (
        r"\bbề mặt\s+(?:vải mịn|speed|control)\b", r"\bđế\s+cao su(?:\s+chống trượt)?\b",
    )),
    "audio": ("Âm thanh / Chống ồn", r"âm thanh|chống ồn|audio|driver", (
        r"\b(?:DTS:X|ANC|Auracast)\b", r"\bdriver\s+\d+\s*mm\b",
    )),
    "warranty": ("Bảo hành", r"bảo hành|warranty(?:[ _-]?months)?", (
        r"\bbảo hành\s+(?:chính hãng\s+)?\d+(?:\s*[-–]\s*\d+)?\s*(?:tháng|năm)(?:\s+(?:chính hãng|theo nhóm))?\b",
        r"\bbảo hành\s+1\s*đổi\s*1\b",
    )),
}

COMPARE_GROUP_ROWS = {
    "mouse": ("connection", "sensor", "weight", "polling", "battery", "led"),
    "keyboard": ("connection", "housing", "switch", "led", "layout", "keyboard_controls", "battery", "polling"),
    "mousepad": ("size", "surface"),
    "headset": ("connection", "audio", "battery", "weight"),
    "speaker": ("connection", "power", "audio", "battery"),
    "microphone": ("connection",),
    "gamepad": ("connection", "battery", "polling"),
    "charger": ("power", "ports"),
    "powerbank": ("battery", "power", "ports", "weight"),
    "cable": ("power", "ports"),
    "hub": ("connection", "ports", "power"),
    "cooler": ("power", "ports", "size", "weight", "led"),
    "lighting": ("power", "led"),
    "webcam": ("connection",),
    "mount": ("size", "weight"),
    "finger_sleeve": ("size",),
}


def _compare_names(products):
    names = []
    for product in products:
        name = product["name"].strip()
        short = re.sub(
            r"^(?:bàn phím(?: cơ)?|chuột|tai nghe|loa|củ sạc nhanh|trạm sạc nhanh|cáp sạc nhanh|"
            r"pin sạc dự phòng|lót chuột|micro thu âm|webcam|tay cầm chơi game|"
            r"quạt tản nhiệt sò lạnh)\s+", "", name, flags=re.I,
        )
        short = re.sub(
            r"^(?:(?:gaming|esports|custom|không dây|có dây|từ tính|(?:vỏ )?nhôm CNC(?: \d{4})?|"
            r"[234] modes?|chụp tai|kiểm âm|in-ear|IEM|TWS|Bluetooth|di động|chống (?:ồn|nước)|"
            r"mini|vi tính|bookshelf|vỏ gỗ|GaN(?: II)?|\d+ cổng|Type-C(?: to C)?|"
            r"dung lượng lớn|sạc laptop|cỡ lớn|Dynamic|chuyên nghiệp|livestream|full HD|"
            r"kẹp điện thoại|điện thoại|chữ L)\s+)+", "", short, flags=re.I,
        )
        short = re.split(
            r"\s+(?=[234] modes?\b|LED\b|RGB\b|Hot[ -]?swap\b|[\w-]+ Switch\b|"
            r"Layout\b|TKL\b|Gasket Mount\b|Bluetooth\b|Siêu\b|Mắt đọc\b|Cảm biến\b|"
            r"HERO\b|\d+\s*(?:DPI|mAh|W|Hz)\b|QMK/VIA\b|Rapid Trigger\b|"
            r"Vỏ\b|Âm thanh\b|Khổ\b|Bề mặt\b|Jack\b|Driver\b|Chuẩn\b|Chip\b|"
            r"Pin\b|Công suất\b|Kết nối\b|Cổng\b|Cần\b|Dongle\b|Đóng băng\b|\()",
            short, maxsplit=1, flags=re.I,
        )[0]
        names.append(short or name)
    return [
        product["name"] if sum(name.casefold() == other.casefold() for other in names) > 1 else name
        for product, name in zip(products, names)
    ]


def _compare_display_value(value):
    value = value.strip()
    return value[:1].upper() + value[1:]


def _compare_connection_value(matches):
    joined = " · ".join(matches)
    mode = re.search(r"\b([234])\s*(?:modes?|chế độ(?: kết nối| không dây)?)\b", joined, re.I)
    if not mode:
        return joined
    bluetooth = re.search(r"\bBluetooth(?:\s+\d+(?:\.\d+)?)?\b", joined, re.I)
    radio = re.search(r"\b2[.,]4\s*G(?:Hz)?\b", joined, re.I)
    usb = re.search(r"\b(?:USB-C|Type-C)\b", joined, re.I)
    if mode[1] == "3" and bluetooth and radio and usb:
        return f"3 Mode ({_compare_display_value(bluetooth[0])} / 2.4G / Type-C)"
    if mode[1] == "2" and bluetooth and radio:
        return f"2 Mode ({_compare_display_value(bluetooth[0])} / 2.4G)"
    return f"{mode[1]} chế độ kết nối"


def _compare_spec_values(product, group_key):
    tags = list(dict.fromkeys(
        text.strip()
        for field in ("specs", "tags")
        for text in parse_json_list(product.get(field))
        if isinstance(text, str) and text.strip()
    ))
    labeled = []
    for tag in tags:
        label, separator, value = tag.partition(":")
        if separator and value.strip():
            labeled.append((_normalize_compare_text(label), value.strip()))
    facts = [*tags, product["name"], product.get("description") or ""]
    fields = {"warranty", *COMPARE_GROUP_ROWS.get(group_key, ())}
    values = {}
    for key, (_, aliases, patterns) in COMPARE_SPEC_RULES.items():
        if key not in fields:
            continue
        explicit = [value for label, value in labeled if re.fullmatch(aliases, label)]
        if key == "warranty" and product.get("warranty"):
            explicit = [str(product["warranty"])]
        matches = explicit or ([] if labeled else [
            match.group(0)
            for pattern in patterns for fact in facts
            for match in re.finditer(pattern, fact, re.IGNORECASE)
            if not re.search(r"(?:không\s+(?:hỗ trợ|có|tích hợp)|without|no)\s+(?:\w+\s+){0,2}$",
                             fact[:match.start()], re.I)
            and not (key == "layout" and match[0].endswith("%")
                     and re.search(r"(?:giảm(?: giá)?|sale|chiết khấu|tiết kiệm|off)\s*$", fact[:match.start()], re.I))
        ])
        if key == "weight" and not explicit:
            matches = [re.sub(r"\s+", "", match).replace(",", ".").lower() for match in matches]
        unique = {}
        for match in matches:
            normalized = _normalize_compare_text(match)
            unique.setdefault(normalized, match)
        cleaned = [
            _compare_display_value(match) for normalized, match in unique.items()
            if explicit or not any(
                normalized != other and re.search(rf"(?<!\w){re.escape(normalized)}(?!\w)", other)
                for other in unique
            )
        ]
        value = _compare_connection_value(cleaned) if key == "connection" else " · ".join(cleaned)
        if key == "switch":
            value = re.sub(r"\b(\d)\s+pin\b", r"\1 pin", value, flags=re.I)
        if key == "warranty":
            value = re.sub(r"\b12\s*[-–]\s*24\s+tháng theo nhóm\b", "12–24 tháng chính hãng", value, flags=re.I)
        values[key] = value or None
    featured_tags = parse_json_list(product.get("highlights")) or (tags if group_key not in {"mouse", "keyboard"} else [])
    values["features"] = " · ".join(
        _compare_display_value(tag) for tag in featured_tags
        if not any(_normalize_compare_text(tag) in _normalize_compare_text(value) for value in values.values())
    ) or None
    return values


def _compare_weight_grams(value):
    if not value:
        return None
    match = re.fullmatch(r"(\d+(?:[.,]\d+)?)\s*(kg|g)", value, re.IGNORECASE)
    if not match:
        return None
    number, unit = match.groups()
    return round(float(number.replace(",", ".")) * (1000 if unit.lower() == "kg" else 1), 3)


def _compare_score_number(pattern, value):
    normalized = re.sub(r"(?<=\d)[.,](?=\d{3}\b)", "", value or "")
    numbers = re.findall(pattern, normalized, re.I)
    return max((float(number.replace(",", ".")) for number in numbers), default=None)


def _compare_feature_score(value, bonuses, base=5):
    if not value:
        return None
    return min(10, base + sum(points for pattern, points in bonuses if re.search(pattern, value, re.I)))


def _compare_mean(*scores):
    known = [score for score in scores if score is not None]
    return sum(known) / len(known) if known else None


COMPARE_SCORE_FIELDS = {
    "headset": (("Âm thanh & Chống ồn", ("audio",)), ("Kết nối", ("connection",)), ("Thời lượng pin", ("battery",))),
    "speaker": (("Âm thanh", ("audio",)), ("Công suất", ("power",)), ("Pin & Kết nối", ("battery", "connection"))),
    "charger": (("Công suất sạc", ("power",)), ("Cổng & Chuẩn sạc", ("ports",)), ("Bảo hành", ("warranty",))),
    "cable": (("Công suất sạc", ("power",)), ("Cổng & Chuẩn sạc", ("ports",)), ("Bảo hành", ("warranty",))),
    "powerbank": (("Dung lượng pin", ("battery",)), ("Công suất & Chuẩn sạc", ("power", "ports")), ("Trọng lượng", ("weight",))),
    "gamepad": (("Kết nối", ("connection",)), ("Thời lượng pin", ("battery",)), ("Bảo hành", ("warranty",))),
    "mousepad": (("Bề mặt & Đế", ("surface",)), ("Diện tích sử dụng", ("size",)), ("Hoàn thiện & Bảo vệ", ("features",))),
    "hub": (("Cổng & Chuẩn kết nối", ("ports",)), ("Tính năng", ("features",)), ("Bảo hành", ("warranty",))),
    "microphone": (("Kết nối", ("connection",)), ("Tính năng thu âm", ("features",)), ("Bảo hành", ("warranty",))),
}


def _build_compare_scores(products, group_key, specs):
    if group_key == "keyboard":
        labels = ("Độ hoàn thiện & Vỏ", "Kết nối & Tiện ích", "Khả năng tùy biến")
    elif group_key == "mouse":
        labels = ("Cảm biến", "Trọng lượng", "Pin & Kết nối")
    else:
        criteria = COMPARE_SCORE_FIELDS.get(group_key, (
            ("Thông số kỹ thuật", COMPARE_GROUP_ROWS.get(group_key, ())),
            ("Tính năng", ("features",)), ("Bảo hành", ("warranty",)),
        ))
        labels = tuple(label for label, _ in criteria)
        if not criteria[0][1]:
            labels = ("Đánh giá người mua", *labels[1:])

    min_price = min((p["price"] for p in products if p["price"] > 0), default=0)
    scores = [{"label": label, "scores": []} for label in ("Hiệu năng / Giá", *labels)]
    for product, spec in zip(products, specs):
        get = spec.get
        connection = _compare_feature_score(get("connection"), (
            (r"Bluetooth|không dây|Lightspeed|2[.,]4\s*G|\b[234]\s+(?:mode|chế độ)", 2),
            (r"\b[234]\s+(?:mode|chế độ)", 1),
            (r"\b[34]\s+(?:mode|chế độ)", 1),
        ))
        weight = _compare_weight_grams(get("weight"))
        grams_score = max(1, min(10, 10 - (weight - 40) / 10)) if weight else None
        hours = _compare_score_number(r"\b(\d+(?:[.,]\d+)?)\s*(?:h|giờ)\b", get("battery"))
        capacity = _compare_score_number(r"\b(\d+)\s*mAh\b", get("battery"))
        battery = (
            min(10, 5 + hours / 50) if hours else
            min(10, 5 + capacity / (2000 if group_key == "powerbank" else 150)) if capacity else None
        )
        if group_key == "keyboard":
            housing = _compare_feature_score(get("housing"), (
                (r"nhôm CNC", 3), (r"gasket mount", 2), (r"foam|PBT", 1),
            ))
            customization = " · ".join(filter(None, (get("switch"), get("keyboard_controls"))))
            options = _compare_feature_score(customization, (
                (r"hot[ -]?swap", 2.5), (r"hot[ -]?swap\s+(?:3\s*/\s*)?5\s+pin", 1),
                (r"Hall Effect|Rapid Trigger", 1.5), (r"QMK|\bVIA\b", 2.5),
            ))
            utilities = " · ".join(filter(None, (get("led"), get("keyboard_controls"))))
            controls = _compare_feature_score(utilities, ((r"\bRGB\b", 3), (r"Rainbow", 1), (r"núm xoay", 1)))
            subscores = (housing, _compare_mean(connection, controls, battery), options)
        elif group_key == "mouse":
            sensor = get("sensor") or ""
            dpi = _compare_score_number(r"(?<![\d.,])(\d+)\s*DPI\b", sensor)
            # DPI chỉ là một phần của điểm cảm biến bên cạnh mức nhận diện model.
            sensor_score = _compare_feature_score(sensor, (
                (r"PAW\s*(?:3395|3950)|Focus Pro|HERO\s+2", 3),
                (r"\bHERO\b(?!\s+2)", 1.5),
            ), base=6)
            if sensor_score is not None and dpi:
                sensor_score = min(10, sensor_score + min(2, dpi / 12000))
            wired = re.search(r"\bcó dây\b", get("connection") or "", re.I) and connection == 5
            subscores = (sensor_score, grams_score, _compare_mean(connection, battery) if not wired else connection)
        else:
            power = _compare_score_number(r"\b(\d+(?:[.,]\d+)?)\s*W\b", get("power"))
            months = _compare_score_number(r"\b(\d+)\s*tháng\b", get("warranty"))
            size = re.search(r"(\d+)\s*[x×]\s*(\d+)\s*(cm|mm)\b", get("size") or "", re.I)
            area = int(size[1]) * int(size[2]) / (100 if size[3].lower() == "mm" else 1) if size else None
            metrics = {
                "connection": connection, "battery": battery, "weight": grams_score,
                "power": min(10, 4 + power / (12 if group_key == "speaker" else 20)) if power else None,
                "warranty": min(10, 4 + months / 4) if months else None,
                "size": min(10, 5 + area / 720) if area else None,
                "ports": _compare_feature_score(get("ports"), ((r"\bPD\b", 2), (r"\bPPS\b", 1), (r"USB-C|Type-C", 1), (r"\b[3-9]\s*cổng\b", 1))),
                "audio": _compare_feature_score(get("audio"), ((r"\bANC\b", 2), (r"DTS:X|Auracast", 2))),
                "surface": _compare_feature_score(get("surface"), ((r"cao su", 2), (r"control|speed|vải mịn", 1))),
                "features": _compare_feature_score(get("features"), ((r"bo viền|chống sờn", 2), (r"chống nước|kháng nước", 2), (r"chống trượt|lọc ồn", 1))),
                "led": _compare_feature_score(get("led"), ((r"\bRGB\b", 3),)),
            }
            subscores = tuple(_compare_mean(*(metrics.get(key) for key in fields)) for _, fields in criteria)
            if not criteria[0][1] and product.get("review_count", 0) > 0:
                subscores = (min(10, 2 * product["rating_avg"]), *subscores[1:])

        technical = _compare_mean(*subscores)
        price = product["price"]
        value = (0.6 * technical + 4 * min_price / price) if technical is not None and price > 0 else None
        for row, score in zip(scores, (value, *subscores)):
            row["scores"].append({"product_id": product["id"], "value": round(score, 1) if score is not None else None})
    return scores


def _compare_price(amount):
    return f"{_format_vnd_dot(amount)}đ"


def _build_compare_rows(products, group_key, specs=None):
    if specs is None:
        specs = [_compare_spec_values(product, group_key) for product in products]
    prices = [product["price"] for product in products]
    stocks = [product["stock"] for product in products]
    rows = []

    def add_row(key, label, values, advantages=None):
        rows.append({
            "key": key,
            "label": label,
            "cells": [
                {"value": value, "advantage": (advantages or {}).get(index)}
                for index, value in enumerate(values)
            ],
        })

    price_advantages = {}
    if prices.count(min(prices)) == 1:
        price_advantages[prices.index(min(prices))] = (
            f"Rẻ hơn {_compare_price(abs(prices[0] - prices[1]))}" if len(products) == 2 else "Giá thấp nhất"
        )
    add_row("price", "Giá bán", [_compare_price(price) for price in prices], price_advantages)
    technical_fields = (*COMPARE_GROUP_ROWS.get(group_key, ()), "features")
    for key in technical_fields:
        values = [product_specs.get(key) for product_specs in specs]
        if not any(values):
            continue
        advantages = {}
        if key == "weight" and group_key == "mouse":
            weights = [_compare_weight_grams(value) for value in values]
            if all(weight is not None for weight in weights) and weights.count(min(weights)) == 1:
                gap = f"{abs(weights[0] - weights[1]):.3f}".rstrip("0").rstrip(".").replace(".", ",")
                advantages[weights.index(min(weights))] = f"Nhẹ hơn {gap}g" if len(products) == 2 else "Nhẹ nhất"
        if key == "connection":
            wireless = [
                bool(re.search(r"không dây|Bluetooth|2[.,]4\s*G(?:Hz)?|Lightspeed|\bwireless\b|\b[234] (?:mode|chế độ)\b", value or "", re.I))
                and not re.search(r"không\s+(?:hỗ trợ|có|tích hợp)|\b(?:without|no)\b", value or "", re.I)
                for value in values
            ]
            wired_only = [bool(re.search(r"có dây|jack\s+3[.,]5\s*mm", value or "", re.I)) and not has_wireless
                          for value, has_wireless in zip(values, wireless)]
            if any(wired_only):
                advantages = {index: "Không dây" for index, has_wireless in enumerate(wireless) if has_wireless}
        label = "Đặc điểm kỹ thuật" if key == "features" else COMPARE_SPEC_RULES[key][0]
        add_row(key, label, values, advantages)
    extra_specs = []
    standard_keys = {*COMPARE_GROUP_ROWS.get(group_key, ()), "warranty"}
    for product in products:
        entries = {}
        for spec in parse_json_list(product.get("specs")):
            label, separator, value = spec.partition(":")
            if not separator or not value.strip():
                continue
            normalized = _normalize_compare_text(label)
            if any(re.fullmatch(COMPARE_SPEC_RULES[key][1], normalized) for key in standard_keys):
                continue
            entries[normalized] = (label.strip(), value.strip())
        extra_specs.append(entries)
    for key in dict.fromkeys(key for entries in extra_specs for key in entries):
        label = next(entries[key][0] for entries in extra_specs if key in entries)
        values = [entries[key][1] if key in entries else None for entries in extra_specs]
        add_row("spec_" + key, label, values)
    stock_advantages = {stocks.index(max(stocks)): "Có sẵn"} if sum(stock > 0 for stock in stocks) == 1 else {}
    add_row("stock", "Tồn kho", [f"Còn {stock}" if stock > 0 else "Hết hàng" for stock in stocks], stock_advantages)
    add_row("warranty", "Bảo hành", [product_specs.get("warranty") for product_specs in specs])
    return rows


def _compare_price_summary(products):
    cheaper = min(products, key=lambda product: product["price"])
    pricier = max(products, key=lambda product: product["price"])
    gap = pricier["price"] - cheaper["price"]
    return f"{cheaper['compare_name']} rẻ hơn {pricier['compare_name']} {_compare_price(gap)}." if gap else ""


def _compare_spec_key(key, value):
    text = re.sub(r"\s+", " ", _normalize_compare_text(value))
    if key == "connection":
        mode = re.match(r"([234]) (?:mode|chế độ)\b", text)
        if mode:
            return f"{mode[1]} mode"
        text = re.sub(r"\b(?:wireless )?2[.,]4\s*g(?:hz)?\b", "2.4g", text)
        return re.sub(r"\bwireless\b", "không dây", text)
    if key == "housing":
        return re.sub(r"^vỏ\s+", "", text)
    if key == "switch":
        return re.sub(r"hot[ -]?swap", "hotswap", text)
    if key == "weight":
        grams = _compare_weight_grams(value)
        return grams if grams is not None else text
    return text


def _compare_differences(rows):
    differences = []
    for row in rows:
        key = row["key"]
        if key in {"price", "stock", "warranty"}:
            continue
        facts = [
            {_compare_spec_key(key, part): part for part in cell["value"].split(" · ")}
            if cell["value"] else {}
            for cell in row["cells"]
        ]
        known = [set(values) for values in facts if values]
        if len(known) < 2 or all(values == known[0] for values in known):
            continue
        common = set.intersection(*known)
        differences.append({
            "key": key,
            "label": row["label"],
            "values": [
                " · ".join(value for normalized, value in values.items() if normalized not in common) or None
                for values in facts
            ],
            "advantages": [cell["advantage"] for cell in row["cells"]],
        })
    priority = {"weight": 0, "switch": 1, "housing": 2, "sensor": 3, "connection": 4}
    return sorted(differences, key=lambda row: priority.get(row["key"], 5))


def _compare_upgrade(row, index):
    value = row["values"][index]
    if not value:
        return None
    key = row["key"]
    if key == "weight" and row["advantages"][index]:
        return f"trọng lượng {value} để rê và nhấc chuột nhẹ tay hơn"
    if key == "connection" and row["advantages"][index]:
        return "kết nối không dây để bớt vướng cáp trên bàn"
    if key == "switch":
        if re.search(r"hot[ -]?swap", value, re.I):
            return f"thay switch tương thích mà không cần hàn nhờ {value}"
        if re.search(r"Rapid Trigger", value, re.I):
            return "nhấn lại phím theo hành trình nhả với Rapid Trigger"
        if re.search(r"Hall Effect", value, re.I):
            return "dùng phím với switch từ tính Hall Effect"
        return f"trải nghiệm gõ với {value}"
    topics = {
        "housing": "chất liệu", "led": "kiểu chiếu sáng", "sensor": "thông số cảm biến",
        "layout": "bố cục phím", "battery": "thông số pin", "ports": "cổng hoặc chuẩn sạc",
    }
    if key in topics:
        return f"{topics[key]} {value}"
    return None


def _fallback_compare_analysis(products, differences):
    names = [product["compare_name"] for product in products]
    prices = [product["price"] for product in products]
    available = [index for index, product in enumerate(products) if product["stock"] > 0]
    cheapest = min(available, key=prices.__getitem__) if available else None
    highest_available_price = max((prices[index] for index in available), default=0)
    difference = ""
    for row in differences:
        groups = {}
        for name, value in zip(names, row["values"]):
            if value:
                groups.setdefault(value, []).append(name)
        if len(groups) > 1:
            facts = [f"{' và '.join(models)} có {value}" for value, models in groups.items()]
            difference = f"Về {row['label'].lower()}, " + ", ".join(facts[:-1]) + f", còn {facts[-1]}."
            break

    recommendations = []
    for index, product in enumerate(products):
        reasons = []
        if index == cheapest and prices[index] < highest_available_price:
            gap = highest_available_price - prices[index]
            highest = next(i for i in available if prices[i] == highest_available_price)
            reasons.append(f"Tiết kiệm {_compare_price(gap)} so với {names[highest]}.")
        for row in differences:
            value = row["values"][index]
            if not value or len(reasons) == 3:
                continue
            advantage = row["advantages"][index]
            key = row["key"]
            if key == "weight" and advantage:
                reasons.append(f"Ở mức {value}, chuột nhẹ tay hơn khi rê nhanh hoặc nhấc lên để đổi vị trí.")
            elif key == "connection" and advantage:
                reasons.append("Kết nối không dây giúp bớt vướng cáp trên bàn.")
            elif key == "switch" and re.search(r"hot[ -]?swap", value, re.I):
                reasons.append(f"Có thể thay switch tương thích mà không cần hàn nhờ {value}.")
            elif key == "switch" and re.search(r"Rapid Trigger", value, re.I):
                reasons.append("Rapid Trigger cho phép nhấn lại phím theo hành trình nhả, hữu ích khi đổi hướng nhanh trong game.")
            elif key == "switch" and re.search(r"Hall Effect", value, re.I):
                reasons.append("Dùng switch từ tính Hall Effect để ghi nhận hành trình phím.")
            elif key == "switch":
                reasons.append(f"Bạn có thể thử cảm giác gõ của {value} ngay khi mở hộp.")
            elif key == "housing" and re.search(r"nhôm CNC", value, re.I):
                if index == cheapest and prices[index] < highest_available_price:
                    reasons.append(f"Ở mức {_compare_price(prices[index])}, bạn vẫn có {value[:1].lower() + value[1:]}.")
                else:
                    reasons.append(f"{value} cho cảm giác đầm tay khi gõ.")
            elif key == "led":
                reasons.append(f"Có {value} để tạo điểm nhấn cho góc máy.")
            elif key == "layout":
                reasons.append(f"Bố cục {value} là điểm cần cân nhắc nếu bạn muốn giữ cách bố trí phím quen thuộc.")
        if not reasons:
            fact = next((f"{r['label']}: {r['values'][index]}" for r in differences
                         if r["values"][index] and r["key"] not in {"price","stock"}), None)
            details = product.get("highlights") or product.get("specs") or []
            if fact or details:
                reasons.append(fact or details[0])
            else:
                reasons.append(f"Giá {_compare_price(prices[index])}, còn {product['stock']} sản phẩm.")
        if product["stock"] <= 0 and available:
            reasons = ["Cần chờ sản phẩm về hàng.", *reasons[:2]]
        recommendations.append({"product_id": product["id"], "reasons": reasons})

    if cheapest is None:
        purchase_tip = "Chờ hàng về trước khi đặt mua."
    elif len(available) == 1:
        purchase_tip = f"Nếu cần mua ngay, chọn {names[cheapest]}, đang có hàng."
    elif prices[cheapest] < highest_available_price:
        upgrade = next((
            (index, detail)
            for row in differences
            for index in available
            if prices[index] > prices[cheapest]
            and row["values"][index] != row["values"][cheapest]
            and (detail := _compare_upgrade(row, index))
        ), None)
        if upgrade:
            index, detail = upgrade
            purchase_tip = f"Chọn {names[cheapest]} nếu ưu tiên ngân sách. Trả thêm cho {names[index]} nếu bạn muốn {detail}."
        else:
            purchase_tip = f"Nếu ưu tiên ngân sách, chọn {names[cheapest]}. Bạn có thể thử các mẫu tại cửa hàng trước khi quyết định có nên trả thêm."
    else:
        tradeoffs = []
        for index in available:
            detail = next((need for row in differences if (need := _compare_upgrade(row, index))), None)
            if detail:
                tradeoffs.append(f"{names[index]} nếu bạn muốn {detail}")
        purchase_tip = (
            "Cùng tầm giá, chọn " + " hoặc ".join(tradeoffs[:2]) + "."
            if tradeoffs else "Các lựa chọn còn hàng có cùng giá. Hãy thử trực tiếp nếu cần phân biệt trải nghiệm."
        )

    return {"difference": difference, "recommendations": recommendations, "purchase_tip": purchase_tip}


def _validate_compare_analysis(result, products, differences):
    def read_text(value, limit):
        if not isinstance(value, str) or not 0 < len(value.strip()) <= limit:
            raise ValueError("Invalid comparison text")
        normalized = " ".join(_normalize_compare_text(value).split())
        if re.search(r"phù hợp (?:với )?nhu cầu của bạn|\b(?:mẫu|sản phẩm)\s+[abc]\b", normalized):
            raise ValueError("Generic comparison wording")
        return re.sub(r"\b(\d{1,3}(?:,\d{3})+)\s*(?:đ|₫|VNĐ|VND)(?!\w)",
                      lambda match: match[1].replace(",", ".") + "đ", value.strip(), flags=re.I)

    recommendations = result.get("recommendations")
    if not isinstance(recommendations, list) or len(recommendations) != len(products):
        raise ValueError("Invalid comparison recommendations")
    reasons_by_id = {}
    expected_ids = {product["id"] for product in products}
    for item in recommendations:
        if not isinstance(item, dict):
            raise ValueError("Invalid recommendation")
        pid, reasons = item.get("product_id"), item.get("reasons")
        if type(pid) is not int or pid not in expected_ids or pid in reasons_by_id or not isinstance(reasons, list) or len(reasons) > 3:
            raise ValueError("Invalid recommendation reasons")
        clean = [read_text(reason, 220) for reason in reasons]
        if len({_normalize_compare_text(reason) for reason in clean}) != len(clean):
            raise ValueError("Duplicate recommendation reasons")
        if not clean:
            raise ValueError("Missing comparison reason")
        reasons_by_id[pid] = clean

    purchase_tip = read_text(result.get("purchase_tip"), 320)
    available = sorted((product for product in products if product["stock"] > 0), key=lambda product: product["price"])
    if available and (len(available) == 1 or available[0]["price"] < available[-1]["price"]):
        if _normalize_compare_text(available[0]["compare_name"]) not in _normalize_compare_text(purchase_tip):
            raise ValueError("Missing product name in purchase tip")
    return {
        "difference": read_text(result.get("difference"), 360) if differences else "",
        "recommendations": [{"product_id": product["id"], "reasons": reasons_by_id[product["id"]]} for product in products],
        "purchase_tip": purchase_tip,
    }
