"""Dynamic e-warranty status and expiration calculator for order items.

Computes warranty status, start date, expiration date, and remaining days
strictly at runtime from existing `orders`, `order_items`, and `products` data
without adding tables or modifying database schema.
"""

from __future__ import annotations

import calendar
import json
import re
import unicodedata
from datetime import date, datetime, timedelta, timezone
from typing import Any, Dict, Optional

VN_TZ = timezone(timedelta(hours=7))

VOID_ORDER_STATUSES = {
    "cancelled",
    "canceled",
    "failed",
    "delivery_failed",
    "returned",
    "đã hủy",
    "hủy",
    "giao thất bại",
}

COMPLETED_ORDER_STATUSES = {
    "completed",
    "delivered",
    "done",
    "hoàn tất",
    "đã giao",
}

_WARRANTY_KEY_TOKENS = (
    "bao hanh",
    "bao_hanh",
    "baohanh",
    "warranty",
)

_YEAR_RE = re.compile(
    r"(?<!\d)(\d+(?:[.,]\d+)?)\s*(?:năm|nam|years?|yrs?)\b",
    re.IGNORECASE,
)
_MONTH_RE = re.compile(
    r"(?<!\d)(\d+)\s*(?:tháng|thang|months?|mos?)\b",
    re.IGNORECASE,
)
_DESC_WARRANTY_RE = re.compile(
    r"(?:bảo\s*hành|bao\s*hanh|warranty)[^.,;\n]{0,40}?"
    r"(\d+(?:[.,]\d+)?)\s*(tháng|thang|months?|năm|nam|years?)\b",
    re.IGNORECASE,
)


def _normalize_text(text: Any) -> str:
    raw = str(text or "").strip().lower()
    raw = raw.replace("đ", "d")
    decomposed = unicodedata.normalize("NFD", raw)
    stripped = "".join(ch for ch in decomposed if unicodedata.category(ch) != "Mn")
    return re.sub(r"\s+", " ", stripped).strip()


def _is_warranty_key(key: Any) -> bool:
    norm = _normalize_text(key)
    if not norm:
        return False
    return any(tok in norm for tok in _WARRANTY_KEY_TOKENS)


def _parse_months_from_text(text: Any) -> Optional[int]:
    if text is None:
        return None
    raw = str(text).strip()
    if not raw:
        return None
    norm = _normalize_text(raw)
    if "khong bao hanh" in norm or "no warranty" in norm:
        return None

    m_month = _MONTH_RE.search(raw)
    if m_month:
        val = int(m_month.group(1))
        return val if val > 0 else None

    m_year = _YEAR_RE.search(raw)
    if m_year:
        num = float(m_year.group(1).replace(",", "."))
        months = int(round(num * 12))
        return months if months > 0 else None

    return None


def _extract_from_specs(specs: Any) -> Optional[int]:
    if specs is None:
        return None

    if isinstance(specs, str):
        stripped = specs.strip()
        if not stripped:
            return None
        if stripped[0] in ("{", "["):
            try:
                parsed = json.loads(stripped)
                return _extract_from_specs(parsed)
            except (ValueError, TypeError):
                pass
        if _is_warranty_key(stripped):
            return _parse_months_from_text(stripped)
        return None

    if isinstance(specs, dict):
        for k, v in specs.items():
            if not _is_warranty_key(k):
                continue
            key_norm = _normalize_text(k)
            if isinstance(v, (int, float)) and not isinstance(v, bool):
                val = int(round(v * 12)) if ("nam" in key_norm or "year" in key_norm) else int(round(v))
                return val if val > 0 else None
            if isinstance(v, str):
                parsed = _parse_months_from_text(v)
                if parsed is not None:
                    return parsed
                v_clean = v.strip()
                if v_clean.isdigit() and ("month" in key_norm or "thang" in key_norm):
                    val = int(v_clean)
                    return val if val > 0 else None
        return None

    if isinstance(specs, (list, tuple)):
        for entry in specs:
            if isinstance(entry, dict):
                found = _extract_from_specs(entry)
                if found is not None:
                    return found
            elif isinstance(entry, str):
                if ":" in entry:
                    k, v = entry.split(":", 1)
                    if _is_warranty_key(k):
                        found = _parse_months_from_text(v)
                        if found is not None:
                            return found
                elif _is_warranty_key(entry):
                    found = _parse_months_from_text(entry)
                    if found is not None:
                        return found
        return None

    return None


def extract_warranty_months(
    specs: Any = None,
    *,
    warranty_months: Optional[int] = None,
    warranty_snapshot: Optional[str] = None,
    description: Optional[str] = None,
) -> Optional[int]:
    """Extract warranty duration in months without guessing when unclear.

    Priority:
    1. Order-time `warranty_snapshot` (single-line only; multi-line combos or
       explicit no-warranty / test-day snapshots return None).
    2. Structured `products.warranty_months` column if set (0 means explicit
       no warranty -> None).
    3. `products.specs` JSONB (dict or list of 'Key: Value' strings supporting
       'Bảo hành', 'bao_hanh', 'warranty', '6 tháng', '12 tháng', '1 năm', etc.).
    4. Explicit warranty mention in `description`.
    """
    if warranty_snapshot is not None:
        snap = str(warranty_snapshot).strip()
        if snap:
            if "\n" in snap:
                return None
            norm_snap = _normalize_text(snap)
            if "khong bao hanh" in norm_snap or "bao test" in norm_snap:
                return None
            snap_months = _parse_months_from_text(snap)
            if snap_months is not None:
                return snap_months

    if warranty_months is not None and not isinstance(warranty_months, bool):
        try:
            wm = int(warranty_months)
            return wm if wm > 0 else None
        except (TypeError, ValueError):
            pass

    from_specs = _extract_from_specs(specs)
    if from_specs is not None:
        return from_specs

    if description:
        m_desc = _DESC_WARRANTY_RE.search(str(description))
        if m_desc:
            num = float(m_desc.group(1).replace(",", "."))
            unit = _normalize_text(m_desc.group(2))
            months = int(round(num * 12)) if ("nam" in unit or "year" in unit) else int(round(num))
            if months > 0:
                return months

    return None


def add_calendar_months(start_date: date, months: int) -> date:
    """Add exact calendar months, clamping day to the target month's last day."""
    total_months = (start_date.year * 12 + (start_date.month - 1)) + int(months)
    year = total_months // 12
    month = (total_months % 12) + 1
    last_day = calendar.monthrange(year, month)[1]
    return date(year, month, min(start_date.day, last_day))


def _to_vn_date(value: Any) -> Optional[date]:
    if value is None:
        return None
    if isinstance(value, datetime):
        if value.tzinfo is not None:
            return value.astimezone(VN_TZ).date()
        return value.date()
    if isinstance(value, date):
        return value
    if isinstance(value, str):
        raw = value.strip()
        if not raw:
            return None
        try:
            iso = raw.replace("Z", "+00:00")
            dt = datetime.fromisoformat(iso)
            if dt.tzinfo is not None:
                return dt.astimezone(VN_TZ).date()
            return dt.date()
        except ValueError:
            try:
                return date.fromisoformat(raw[:10])
            except ValueError:
                return None
    return None


def compute_item_warranty(
    order: Dict[str, Any],
    *,
    specs: Any = None,
    warranty_months: Optional[int] = None,
    warranty_snapshot: Optional[str] = None,
    description: Optional[str] = None,
    today: Optional[date] = None,
) -> Dict[str, Any]:
    """Build the structured `warranty` object for a single order item."""
    months = extract_warranty_months(
        specs,
        warranty_months=warranty_months,
        warranty_snapshot=warranty_snapshot,
        description=description,
    )
    order_status = str(order.get("status") or "").strip().lower()

    if order_status in VOID_ORDER_STATUSES:
        return {
            "months": months,
            "start_date": None,
            "expires_at": None,
            "status": "void",
            "remaining_days": None,
            "label": "Không áp dụng bảo hành (đơn đã hủy)",
        }

    if months is None:
        return {
            "months": None,
            "start_date": None,
            "expires_at": None,
            "status": "policy",
            "remaining_days": None,
            "label": "Bảo hành theo chính sách cửa hàng",
        }

    if order_status in COMPLETED_ORDER_STATUSES:
        today_date = today or datetime.now(VN_TZ).date()
        start_raw = (
            order.get("completed_at")
            or order.get("delivered_at")
            or order.get("updated_at")
            or order.get("created_at")
        )
        start_date = _to_vn_date(start_raw) or today_date
        expires_date = add_calendar_months(start_date, months)
        diff_days = (expires_date - today_date).days
        expires_vn = expires_date.strftime("%d/%m/%Y")

        if diff_days >= 0:
            return {
                "months": months,
                "start_date": start_date.isoformat(),
                "expires_at": expires_date.isoformat(),
                "status": "active",
                "remaining_days": diff_days,
                "label": f"Bảo hành {months} tháng · Còn hạn đến {expires_vn} (còn {diff_days} ngày)",
            }

        return {
            "months": months,
            "start_date": start_date.isoformat(),
            "expires_at": expires_date.isoformat(),
            "status": "expired",
            "remaining_days": 0,
            "label": f"Hết hạn bảo hành từ {expires_vn}",
        }

    return {
        "months": months,
        "start_date": None,
        "expires_at": None,
        "status": "pending",
        "remaining_days": None,
        "label": f"Bảo hành {months} tháng · Tự kích hoạt khi nhận hàng",
    }
