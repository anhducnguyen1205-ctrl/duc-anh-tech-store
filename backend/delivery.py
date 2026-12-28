"""Distance-based express delivery eligibility for checkout and order validation.

Calculates road distance from the configured store coordinates (defaults to
128 Võ Văn Ngân, P. Bình Thọ, TP. Thủ Đức) using a two-layer strategy:
  1. Optional live road routing via Goong Maps when GOONG_API_KEY is configured.
  2. Deterministic offline fallback using ward/district centroids + Haversine
     multiplied by an urban road factor (1.28x).
"""
from __future__ import annotations

import math
import os
import re
import time
from datetime import datetime, timedelta
from typing import Dict, Optional, Tuple

import requests

from backend.advice import plain
from backend.commerce import VN

DEFAULT_STORE_LAT = 10.8505
DEFAULT_STORE_LNG = 106.7628
DEFAULT_EXPRESS_MAX_RADIUS_KM = 15.0
ROAD_DISTANCE_FACTOR = 1.28
_ROUTE_CACHE_TTL_SECONDS = 3600 * 12
_ROUTE_CACHE: Dict[Tuple[str, float, float], Tuple[float, Optional[float]]] = {}

# Provinces whose wards/districts are covered by the offline centroid table.
SUPPORTED_PROVINCES = {
    "thanhphohochiminh", "tphochiminh", "hochiminh", "tphcm", "hcm", "hcmc",
    "binhduong", "tinhbinhduong",
    "dongnai", "tinhdongnai",
}

# Approximate centroids (lat, lng) for TP.HCM post-merger wards (matching
# frontend/vietnam-addresses.js) and nearby areas.
WARD_COORDS: Dict[str, Tuple[float, float]] = {
    # TP. Thủ Đức
    "thu duc": (10.8505, 106.7628),
    "binh tho": (10.8505, 106.7628),
    "linh chieu": (10.8530, 106.7610),
    "linh tay": (10.8580, 106.7550),
    "linh dong": (10.8480, 106.7460),
    "linh trung": (10.8690, 106.7790),
    "linh xuan": (10.8810, 106.7740),
    "truong tho": (10.8350, 106.7620),
    "tam binh": (10.8685, 106.7375),
    "hiep binh": (10.8430, 106.7230),
    "hiep binh chanh": (10.8330, 106.7270),
    "hiep binh phuoc": (10.8550, 106.7180),
    "tang nhon phu": (10.8430, 106.7940),
    "phuoc long": (10.8220, 106.7720),
    "long binh": (10.8665, 106.8270),
    "long phuoc": (10.8150, 106.8540),
    "long truong": (10.8040, 106.8170),
    "cat lai": (10.7680, 106.7830),
    "binh trung": (10.7870, 106.7640),
    "an khanh": (10.7930, 106.7350),
    "thao dien": (10.8045, 106.7365),
    # Bình Thạnh & Phú Nhuận & Gò Vấp
    "binh quoi": (10.8210, 106.7350),
    "thanh my tay": (10.7960, 106.7160),
    "binh thanh": (10.8080, 106.7100),
    "gia dinh": (10.8020, 106.6970),
    "binh loi trung": (10.8240, 106.7010),
    "cau kieu": (10.7950, 106.6860),
    "duc nhuan": (10.8040, 106.6810),
    "phu nhuan": (10.7985, 106.6780),
    "hanh thong": (10.8240, 106.6800),
    "an nhon": (10.8360, 106.6780),
    "go vap": (10.8380, 106.6650),
    "an hoi dong": (10.8440, 106.6600),
    "thong tay hoi": (10.8420, 106.6520),
    "an hoi tay": (10.8470, 106.6430),
    # Quận 1, 3, 4
    "tan dinh": (10.7910, 106.6910),
    "sai gon": (10.7769, 106.7009),
    "ben thanh": (10.7720, 106.6960),
    "cau ong lanh": (10.7640, 106.6930),
    "xuan hoa": (10.7810, 106.6860),
    "nhieu loc": (10.7860, 106.6780),
    "ban co": (10.7720, 106.6810),
    "xom chieu": (10.7600, 106.7060),
    "khanh hoi": (10.7580, 106.6980),
    "vinh hoi": (10.7590, 106.6900),
    # Quận 5, 6, 7, 8, 10, 11
    "cho quan": (10.7560, 106.6780),
    "an dong": (10.7560, 106.6710),
    "cho lon": (10.7520, 106.6600),
    "binh tay": (10.7460, 106.6460),
    "binh tien": (10.7450, 106.6400),
    "binh phu": (10.7440, 106.6300),
    "phu lam": (10.7510, 106.6250),
    "tan thuan": (10.7480, 106.7330),
    "phu thuan": (10.7280, 106.7430),
    "tan my": (10.7290, 106.7210),
    "tan hung": (10.7410, 106.7010),
    "chanh hung": (10.7370, 106.6760),
    "phu dinh": (10.7230, 106.6280),
    "binh dong": (10.7310, 106.6520),
    "dien hong": (10.7720, 106.6680),
    "vuon lai": (10.7660, 106.6740),
    "hoa hung": (10.7800, 106.6690),
    "minh phung": (10.7610, 106.6450),
    "binh thoi": (10.7650, 106.6490),
    "hoa binh": (10.7680, 106.6390),
    "phu tho": (10.7680, 106.6570),
    # Tân Bình & Tân Phú
    "tan son hoa": (10.8020, 106.6640),
    "tan son nhat": (10.8120, 106.6600),
    "tan hoa": (10.7850, 106.6540),
    "bay hien": (10.7930, 106.6510),
    "tan binh": (10.8010, 106.6470),
    "tan son": (10.8220, 106.6400),
    "tay thanh": (10.8110, 106.6260),
    "tan son nhi": (10.7990, 106.6330),
    "phu tho hoa": (10.7850, 106.6300),
    "tan phu": (10.7900, 106.6220),
    "phu thanh": (10.7770, 106.6250),
    # Quận 12 & Bình Tân
    "an phu dong": (10.8620, 106.6950),
    "thoi an": (10.8750, 106.6580),
    "tan thoi hiep": (10.8650, 106.6380),
    "trung my tay": (10.8580, 106.6170),
    "dong hung thuan": (10.8400, 106.6260),
    "binh hung hoa": (10.8020, 106.6040),
    "binh tri dong": (10.7650, 106.6050),
    "binh tan": (10.7650, 106.6030),
    "an lac": (10.7420, 106.6120),
    "tan tao": (10.7520, 106.5880),
    # Bình Dương & Đồng Nai giáp ranh (cả sau sáp nhập TP.HCM lẫn địa chỉ cũ)
    "dong hoa": (10.8860, 106.7885),
    "di an": (10.9068, 106.7695),
    "tan dong hiep": (10.9200, 106.7590),
    "lai thieu": (10.9080, 106.7010),
    "thuan an": (10.9220, 106.7160),
    "an phu": (10.9520, 106.7390),
    "thu dau mot": (10.9804, 106.6519),
    "phu loi": (10.9850, 106.6780),
    "binh duong": (11.0520, 106.6820),
    "bien hoa": (10.9460, 106.8230),
    # Ngoại thành TP.HCM & Bà Rịa - Vũng Tàu
    "binh chanh": (10.6880, 106.5910),
    "vinh loc": (10.8160, 106.5670),
    "hoc mon": (10.8890, 106.5950),
    "cu chi": (11.0060, 106.5140),
    "nha be": (10.6950, 106.7360),
    "can gio": (10.4114, 106.9547),
    "vung tau": (10.3460, 107.0843),
    "tam thang": (10.3600, 107.0920),
    "rach dua": (10.3880, 107.1100),
    "ba ria": (10.4960, 107.1680),
}

# Approximate centroids (lat, lng) for legacy 3-level districts.
DISTRICT_COORDS: Dict[str, Tuple[float, float]] = {
    "thu duc": (10.8505, 106.7628),
    "binh thanh": (10.8080, 106.7100),
    "phu nhuan": (10.7985, 106.6780),
    "go vap": (10.8380, 106.6650),
    "tan binh": (10.8010, 106.6520),
    "tan phu": (10.7900, 106.6280),
    "binh tan": (10.7650, 106.6030),
    "quan 1": (10.7769, 106.7009),
    "quan 2": (10.7870, 106.7490),
    "quan 3": (10.7840, 106.6840),
    "quan 4": (10.7580, 106.7040),
    "quan 5": (10.7540, 106.6630),
    "quan 6": (10.7480, 106.6350),
    "quan 7": (10.7340, 106.7220),
    "quan 8": (10.7240, 106.6280),
    "quan 9": (10.8420, 106.8090),
    "quan 10": (10.7745, 106.6675),
    "quan 11": (10.7620, 106.6500),
    "quan 12": (10.8670, 106.6410),
    "di an": (10.9068, 106.7695),
    "thuan an": (10.9220, 106.7160),
    "thu dau mot": (10.9804, 106.6519),
    "bien hoa": (10.9460, 106.8230),
    "binh chanh": (10.6880, 106.5910),
    "hoc mon": (10.8890, 106.5950),
    "cu chi": (11.0060, 106.5140),
    "nha be": (10.6950, 106.7360),
    "can gio": (10.4114, 106.9547),
}


def store_coords() -> Tuple[float, float]:
    try:
        lat = float(os.getenv("STORE_LAT", str(DEFAULT_STORE_LAT)))
        lng = float(os.getenv("STORE_LNG", str(DEFAULT_STORE_LNG)))
        return lat, lng
    except ValueError:
        return DEFAULT_STORE_LAT, DEFAULT_STORE_LNG


def max_radius_km() -> float:
    try:
        val = float(os.getenv("EXPRESS_MAX_RADIUS_KM", str(DEFAULT_EXPRESS_MAX_RADIUS_KM)))
        return val if val > 0 else DEFAULT_EXPRESS_MAX_RADIUS_KM
    except ValueError:
        return DEFAULT_EXPRESS_MAX_RADIUS_KM


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(min(1.0, math.sqrt(a)))


def _normalize_area(raw: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", plain(raw)).strip()


def _lookup_offline_coords(address: str) -> Optional[Tuple[float, float]]:
    cleaned = re.sub(r"\s+\([^()]*\)\s*$", "", address or "").strip()
    parts = [_normalize_area(p) for p in cleaned.split(",") if _normalize_area(p)]
    if len(parts) < 2:
        return None
    province_key = parts[-1].replace(" ", "")
    if province_key not in SUPPORTED_PROVINCES:
        return None

    # Prefer the most specific administrative segment (ward before district).
    for segment in parts[:-1]:
        ward_key = re.sub(r"^(?:phuong|xa|thi tran|p|x)\s+", "", segment).strip()
        if ward_key in WARD_COORDS:
            return WARD_COORDS[ward_key]

    area = parts[-2]
    num_district = re.fullmatch(r"(?:quan|q)\s*0?([1-9]|1[0-2])", area)
    if num_district:
        return DISTRICT_COORDS.get(f"quan {num_district.group(1)}")

    district_key = re.sub(r"^(?:quan|huyen|thi xa|thanh pho|tp|q|h)\s+", "", area).strip()
    if district_key in DISTRICT_COORDS:
        return DISTRICT_COORDS[district_key]
    ward_key = re.sub(r"^(?:phuong|xa|thi tran|p|x)\s+", "", area).strip()
    return WARD_COORDS.get(ward_key)


def _live_goong_distance_km(address: str, origin: Tuple[float, float]) -> Optional[float]:
    api_key = os.getenv("GOONG_API_KEY", "").strip()
    if not api_key or not address.strip():
        return None
    cache_key = (_normalize_area(address), round(origin[0], 5), round(origin[1], 5))
    cached = _ROUTE_CACHE.get(cache_key)
    now_ts = time.time()
    if cached and cached[0] > now_ts:
        return cached[1]

    try:
        geo = requests.get(
            "https://rsapi.goong.io/geocode",
            params={"address": address, "api_key": api_key},
            timeout=3.0,
        )
        geo.raise_for_status()
        results = geo.json().get("results") or []
        if not results:
            _ROUTE_CACHE[cache_key] = (now_ts + 300, None)
            return None
        loc = results[0]["geometry"]["location"]
        dest = f"{loc['lat']},{loc['lng']}"

        matrix = requests.get(
            "https://rsapi.goong.io/DistanceMatrix",
            params={
                "origins": f"{origin[0]},{origin[1]}",
                "destinations": dest,
                "vehicle": "bike",
                "api_key": api_key,
            },
            timeout=3.0,
        )
        matrix.raise_for_status()
        elem = matrix.json()["rows"][0]["elements"][0]
        if elem.get("status") != "OK":
            _ROUTE_CACHE[cache_key] = (now_ts + 300, None)
            return None
        km = round(float(elem["distance"]["value"]) / 1000.0, 1)
        _ROUTE_CACHE[cache_key] = (now_ts + _ROUTE_CACHE_TTL_SECONDS, km)
        return km
    except Exception:
        return None


def estimate_distance(address: str) -> Tuple[Optional[float], Optional[str]]:
    """Return (road_distance_km, source) from store_coords() to address."""
    cleaned = re.sub(r"\s+\([^()]*\)\s*$", "", address or "").strip()
    if not cleaned:
        return None, None
    origin = store_coords()

    live_km = _live_goong_distance_km(cleaned, origin)
    if live_km is not None:
        return live_km, "route"

    coords = _lookup_offline_coords(cleaned)
    if coords is None:
        return None, None
    straight = haversine_km(origin[0], origin[1], coords[0], coords[1])
    road_km = round(straight * ROAD_DISTANCE_FACTOR, 1)
    return road_km, "ward_estimate"


def in_zone(address: str) -> bool:
    distance_km, _ = estimate_distance(address)
    return distance_km is not None and distance_km <= max_radius_km()


FAST_TYPES = {"express_2h", "express_morning"}


def express(address: str, now=None):
    current = (now or datetime.now(VN)).astimezone(VN)
    limit_km = max_radius_km()
    distance_km, distance_source = estimate_distance(address)
    supported = distance_km is not None and distance_km <= limit_km

    opening = current.replace(hour=8, minute=0, second=0, microsecond=0)
    cutoff = opening.replace(hour=19, minute=30)
    tomorrow = opening.replace(hour=0) + timedelta(days=1)
    next_change = tomorrow
    service = deadline = label = None
    reason = ""
    if not supported:
        if distance_km is not None:
            reason = (
                f"Địa chỉ cách cửa hàng khoảng {distance_km:.1f} km "
                f"(vượt bán kính giao nhanh {limit_km:g} km). Bạn vẫn có thể chọn giao tiêu chuẩn."
            )
        else:
            reason = "Địa chỉ nằm ngoài vùng giao nhanh. Bạn vẫn có thể chọn giao tiêu chuẩn."
    elif opening <= current < cutoff:
        service = "express_2h"
        label = "Hỏa tốc 2H"
        deadline = current + timedelta(hours=2)
        next_change = cutoff
    else:
        # At midnight the label changes, but the promised deadline stays the same.
        early = current < opening
        service = "express_morning"
        label = "Giao nhanh sáng nay" if early else "Giao nhanh sáng mai"
        deadline = (opening if early else tomorrow).replace(hour=11)
        next_change = opening if early else tomorrow
        reason = "Giao 2H nhận đơn từ 08:00 đến trước 19:30 (giờ Việt Nam)."

    return {
        # Keep these two fields specific to immediate 2H for older clients.
        "available": service == "express_2h",
        "express_by": deadline.isoformat() if service == "express_2h" else None,
        "reason": reason,
        "in_zone": supported,
        "distance_km": distance_km,
        "max_radius_km": limit_km,
        "distance_source": distance_source,
        "fast_type": service,
        "fast_label": label,
        "delivery_by": deadline.isoformat() if deadline else None,
        "refresh_after_ms": max(1, int((next_change - current).total_seconds() * 1000) + 1),
        "standard_from": (current.date() + timedelta(days=2)).isoformat(),
        "standard_to": (current.date() + timedelta(days=4)).isoformat(),
    }


def fast_order_label(shipping_type, deadline):
    if shipping_type not in FAST_TYPES:
        return None
    service = "Hỏa tốc 2H" if shipping_type == "express_2h" else "Giao nhanh buổi sáng"
    if not deadline:
        return service
    return f"{service} · Dự kiến trước {deadline.astimezone(VN):%H:%M ngày %d/%m/%Y}"
