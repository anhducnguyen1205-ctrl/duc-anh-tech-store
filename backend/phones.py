"""Vietnamese mobile numbers used for accounts, orders and guest verification."""
import re

from fastapi import HTTPException


def normalize_phone(phone: str) -> str:
    cleaned = re.sub(r"[\s.()\-]+", "", phone or "")
    return re.sub(r"^\+?840?", "0", cleaned)


def require_mobile(phone: str) -> str:
    number = normalize_phone(phone)
    if not re.fullmatch(r"0[35789][0-9]{8}", number):
        raise HTTPException(400, "Nhập số di động Việt Nam hợp lệ, ví dụ 0912 345 678 hoặc +84 912 345 678.")
    return number


# Match existing formatted numbers without rewriting old accounts.
USER_PHONE_SQL = """regexp_replace(regexp_replace(phone, '[[:space:].()-]+', '', 'g'), '^[+]?840?', '0')"""


def check_phone_available(cur, phone: str, user_id=None):
    # Serialize registration and profile changes for the same normalized number.
    cur.execute("SELECT pg_advisory_xact_lock(hashtextextended(%s, 0))", ("user-phone:" + phone,))
    cur.execute(f"SELECT 1 FROM users WHERE {USER_PHONE_SQL} = %s AND id IS DISTINCT FROM %s LIMIT 1",
                (phone, user_id))
    if cur.fetchone():
        raise HTTPException(400, "Số điện thoại này đã được đăng ký!")
