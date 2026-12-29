"""Match the charging input on a device to the power source in the catalog."""
import re

from backend.advice import plain


def _requested_watts(text):
    """Prefer the original adapter's rating over a rating in the product name."""
    label = re.search(r"(?:sac (?:goc|zin|theo may)|may (?:can|yeu cau)|toi thieu|output)\b", text)
    if label:
        text = text[label.end():]
    watts = re.search(r"(?<!\d)(\d{1,3}(?:[.,]\d+)?)\s*(?:w|watt)\b", text)
    if watts:
        return float(watts[1].replace(",", "."))
    rating = re.search(r"\b(\d+(?:[.,]\d+)?)\s*v\s*[/x×*-]?\s*(\d+(?:[.,]\d+)?)\s*a\b", text)
    if rating:
        return round(float(rating[1].replace(",", ".")) * float(rating[2].replace(",", ".")), 1)
    return None


def check_power_source(product, device, profile):
    text = " ".join(plain(device).split())
    fields = {}
    for spec in product.get("specs") or []:
        key, _, value = plain(str(spec)).partition(":")
        fields[key.strip()] = value.strip()
    # Input wattage on a power bank is not the power it can supply.
    limit = _requested_watts(fields.get("cong suat") or plain(product.get("name", "")))
    specs = plain(" ".join(product.get("specs") or []))
    ports = fields.get("cong", specs)
    pd = bool(re.search(r"\b(?:pd|power delivery)\b", fields.get("chuan sac", specs)))
    usb_c = bool(re.search(r"usb[ -]?c", ports))
    shared = "chia cong suat" in fields or bool(re.search(r"\b[2-9]\s*usb|usb[ -]?a.*usb[ -]?c|usb[ -]?c.*usb[ -]?a", ports))
    source = "Pin dự phòng" if "du phong" in plain(product["name"]) else "Củ sạc"
    if not usb_c or not limit:
        return "need_more_info", "Cần xác nhận cổng ra và công suất trên nhãn bộ sạc trước khi ghép với máy của bạn."

    power = f"{limit:g} W"
    computer = re.search(r"\b(?:may (?:vi )?tinh(?! bang)|computer|mtinh)\b", text)
    laptop = re.search(
        r"\b(?:lap(?: ?top)?|notebook|xach tay|mac\s*book|thinkpad|legion|ideapad|vivobook|zenbook|"
        r"surface|xps|victus|nitro|loq|tuf|dell|lenovo|acer|asus|msi|hp)\b", text)
    desktop = re.search(r"\b(?:may (?:tinh )?(?:de )?ban|desktop|pc|cay may tinh)\b", text)
    mini_pc = re.search(r"\b(?:mini ?pc|pc mini)\b", text)
    if mini_pc:
        computer = True
    elif desktop and (not laptop or "ban" in desktop[0]):
        return "incompatible", (
            f"{source} USB-C {power} không thay được bộ nguồn của máy bàn thông thường. "
            "Nếu bạn dùng mini PC, hãy kiểm tra máy có nhận nguồn USB-C PD và yêu cầu bao nhiêu W."
        )
    mobile = profile["os"] in {"iOS", "iPadOS", "Android"} or re.search(r"\b(?:dien thoai|may tinh bang|tablet|smartphone)\b", text)
    if "Lightning" in profile["ports"] and not (laptop or computer):
        return "compatible", (
            "Sạc được bằng cáp USB-C sang Lightning. Cắm đầu USB-C vào bộ sạc và đầu Lightning vào máy. "
            f"{power} là mức tối đa của bộ sạc, công suất thực tế do thiết bị nhận."
        )
    if mobile and not (laptop or computer):
        if "USB-C" not in profile["ports"]:
            return "need_more_info", "Bạn dùng mẫu điện thoại hoặc máy tính bảng nào? Mình cần biết cổng sạc của máy để chọn đúng cáp."
        return "compatible", (
            "Bạn có thể sạc bằng cáp USB-C hai đầu. "
            f"{power} là mức tối đa của bộ sạc, tốc độ thực tế còn tùy chuẩn sạc của máy và cáp."
        )

    no_pd = re.search(
        r"\b(?:khong|ko|k|chua)\s+(?:co |ho tro |nhan |sac |duoc |qua |cong |chuan )*(?:usb[ -]?c|type[ -]?c|pd|power delivery)\b"
        r"|(?:usb[ -]?c|type[ -]?c).{0,18}(?:chi (?:truyen|dung (?:de )?truyen) du lieu|(?:khong|ko|k) (?:nhan |ho tro )?sac)"
        r"|chi (?:co |dung |nhan )*(?:sac |cong |jack |chan )*(?:tron|dau tron|usb[ -]?a)\b", text)
    if re.search(r"\b(?:qua|bang|tu) (?:cong )?usb[ -]?a\b", text):
        return "incompatible", f"Cổng USB-A không dùng để sạc laptop qua Power Delivery. Muốn dùng {source.lower()} {power} này, máy cần có cổng USB-C nhận sạc PD."
    if no_pd or "USB-C" in profile["missing_ports"]:
        return "incompatible", f"Máy cần nhận sạc qua USB-C PD để dùng trực tiếp {source.lower()} {power} này. Với đầu vào bạn mô tả, hãy dùng sạc gốc của máy."
    if not pd:
        return "need_more_info", f"Thông số chỉ ghi tối đa {power}. Cần xác nhận bộ sạc có hỗ trợ USB-C Power Delivery (PD) cho laptop."

    # In “củ 65W có sạc được laptop 100W không?”, 100W belongs to the device.
    target = laptop or computer
    required = _requested_watts(text[target.end():]) if target and not mini_pc else None
    if not required and not re.search(r"\b(?:cu|bo sac|nexode|sac nay)\b.{0,20}\d+\s*w\b", text):
        required = _requested_watts(text)
    accepts_pd = re.search(r"\b(?:pd(?=\d|\b)|power delivery\b)", text) and not re.search(
        r"(?:pd|power delivery)\s+(?:khong|ko|k)\b|(?:cu sac|bo sac|sac nay).{0,15}\bpd\b", text)
    mac = profile["os"] == "macOS" and re.search(r"\bm[1-9]\b", text)
    if not (computer or laptop or accepts_pd or required or re.search(r"\b(?:gaming|windows|sac goc|sac zin)\b", text)):
        return "need_more_info", f"{source} hỗ trợ USB-C PD tối đa {power}. Bạn muốn sạc điện thoại hay laptop, và máy của bạn là mẫu nào?"

    if shared and (mobile or re.search(r"cung luc|dong thoi|cam them|nhieu cong", text)):
        question = "Bạn muốn sạc thêm thiết bị nào?" if required else "Sạc gốc của laptop ghi bao nhiêu W?"
        if required and required >= limit:
            return "incompatible", (
                f"Không thể vừa cấp đủ {required:g} W cho laptop vừa sạc thiết bị khác. "
                f"{power} là tổng công suất và sẽ chia giữa các cổng khi dùng đồng thời."
            )
        return "need_more_info", (
            f"{power} là mức tối đa của cả bộ sạc. Khi cắm thêm thiết bị, công suất sẽ chia giữa các cổng. "
            f"Nếu laptop cần đủ {power}, hãy sạc riêng qua USB-C PD. {question}"
        )
    if required and required > limit:
        shortfall = (
            f"{source} này cấp tối đa {power}, thấp hơn mức {required:g} W bạn nêu. "
            "Nếu laptop chấp nhận mức thấp hơn qua USB-C PD, máy có thể sạc chậm hoặc tụt pin khi chạy nặng. "
            "Nên dùng sạc gốc khi cần đủ công suất."
        )
        if re.search(r"\b(?:toi thieu|bat buoc|it nhat)\b", text):
            return "incompatible", f"Máy yêu cầu tối thiểu {required:g} W, vượt mức {power} của bộ sạc này."
        return "need_more_info", shortfall + f" Máy có nhận sạc USB-C PD ở {power} không?"
    usage = "Dùng cáp USB-C hỗ trợ mức công suất này."
    if shared:
        usage += " Nên sạc riêng laptop vì cắm thêm thiết bị sẽ chia công suất."
    if accepts_pd and required:
        return "compatible", f"Sạc được qua USB-C PD. {source} cấp tối đa {power}, đáp ứng mức {required:g} W bạn cần. {usage}"
    if accepts_pd or mac:
        return "need_more_info", (
            f"Máy có thể nhận sạc qua USB-C PD. {source} này cấp tối đa {power}. "
            "Nếu máy cần công suất cao hơn, sạc có thể chậm khi chạy nặng. Sạc gốc của máy ghi bao nhiêu W?"
        )
    if required:
        return "need_more_info", (
            f"Về công suất thì đủ. {source} hỗ trợ tối đa {power}, máy của bạn cần {required:g} W. "
            "Máy có nhận sạc qua USB-C Power Delivery (PD) hay chỉ dùng đầu sạc riêng?"
        )
    answer = "Sạc được nếu laptop nhận nguồn qua USB-C Power Delivery (PD)."
    if computer and not laptop and not mini_pc:
        answer += " Máy bàn thông thường cần bộ nguồn riêng."
    elif "USB-C" in profile["explicit_ports"]:
        answer += " Cổng USB-C chỉ truyền dữ liệu thì không sạc được."
    peak = " khi sạc riêng một thiết bị" if shared else ""
    question = "Sạc gốc của máy ghi bao nhiêu W và máy có nhận sạc qua USB-C PD không?" if laptop and laptop[0] not in {"lap", "laptop", "lap top"} else "Bạn dùng mẫu máy nào, hoặc sạc gốc ghi bao nhiêu W?"
    return "need_more_info", (
        f"{answer}\n{source} này cấp tối đa {power}{peak}. Nếu máy cần nhiều hơn, máy có thể sạc chậm hoặc tụt pin khi chạy nặng.\n"
        f"{question}"
    )
