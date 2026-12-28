"""Shared catalog labels and data conversions."""
import json
from typing import Any, List

CATEGORIES = [
    {"code": "ban-phim-co", "slug": "ban-phim-co", "name": "Bàn phím cơ"},
    {"code": "chuot-lot-chuot", "slug": "chuot-lot-chuot", "name": "Chuột & Lót chuột"},
    {"code": "am-thanh", "slug": "am-thanh", "name": "Âm thanh"},
    {"code": "sac-nhanh-cap", "slug": "sac-nhanh-cap", "name": "Sạc nhanh & Cáp"},
    {"code": "phu-kien-setup", "slug": "phu-kien-setup", "name": "Phụ kiện Setup"},
    {"code": "mobile-gaming", "slug": "mobile-gaming", "name": "Mobile Gaming"},
    {"code": "combo-setup", "slug": "combo-setup", "name": "Combo & Setup AI"},
]
CATEGORY_MAP = {c["code"]: c["name"] for c in CATEGORIES}

def parse_json_list(value: Any) -> List[str]:
    if isinstance(value, list):
        return [str(v) for v in value if v is not None]
    if isinstance(value, str):
        text = value.strip()
        if not text:
            return []
        try:
            parsed = json.loads(text)
            if isinstance(parsed, list):
                return [str(v) for v in parsed if v is not None]
        except Exception:
            return [s.strip() for s in text.split("|") if s.strip()]
    return []


def _format_vnd_dot(amount: int) -> str:
    return f"{int(amount):,}".replace(",", ".")
