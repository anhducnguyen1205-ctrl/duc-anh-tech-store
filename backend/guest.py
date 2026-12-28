"""Email verification and single-order access for shoppers without accounts."""
import hashlib
import hmac
import re
import secrets
from contextlib import closing

from fastapi import HTTPException
from pydantic import BaseModel, Field

MAX_PENDING = 3
EXPIRED = "Phiên xác minh đã hết hạn. Vui lòng nhận mã mới qua email."


class RequestCode(BaseModel):
    email: str = Field(max_length=255)
    phone: str = Field(default="", max_length=30)
    order_code: str = Field(default="", max_length=32)


class VerifyCode(BaseModel):
    challenge: str = Field(min_length=16, max_length=80)
    code: str = Field(pattern=r"^[0-9]{6}$")


def _otp(secret, challenge, code):
    return hmac.new(secret.encode(), f"guest:{challenge}:{code}".encode(), "sha256").hexdigest()


def _digest(token):
    if not token or len(token) > 128:
        raise HTTPException(401, EXPIRED)
    return hashlib.sha256(token.encode()).hexdigest()


def _lock(cur, key):
    cur.execute("SELECT pg_advisory_xact_lock(hashtextextended(%s, 0))", ("guest:" + key,))


def request_code(payload, get_db, send, normalize_phone, secret):
    email = payload.email.strip().lower()
    order_code = payload.order_code.strip().upper() or None
    phone = None if order_code else normalize_phone(payload.phone)
    if not re.fullmatch(r"[a-z0-9._%+'-]+@[a-z0-9.-]+\.[a-z]{2,}", email):
        raise HTTPException(400, "Vui lòng nhập địa chỉ email hợp lệ.")
    if order_code and not re.fullmatch(r"DA[0-9]{4,12}", order_code):
        raise HTTPException(400, "Nhập mã đơn trên email xác nhận, ví dụ DA1024.")
    if not order_code and not re.fullmatch(r"0[35789][0-9]{8}", phone):
        raise HTTPException(400, "Nhập số di động Việt Nam gồm 10 chữ số hoặc bắt đầu bằng +84.")
    challenge = secrets.token_urlsafe(24)
    code = f"{secrets.randbelow(1000000):06d}"
    with closing(get_db()) as db, db, db.cursor() as cur:
        _lock(cur, email)
        cur.execute("DELETE FROM guest_access WHERE expires_at < now()-interval '15 minutes'")
        cur.execute("""SELECT count(*) AS sent, bool_or(created_at > now()-interval '60 seconds'
                       AND (lookup_code IS NOT NULL)=%s) AS recent
                       FROM guest_access WHERE email=%s AND created_at > now()-interval '15 minutes'""",
                    (bool(order_code), email))
        rate = cur.fetchone()
        if rate["recent"] or rate["sent"] >= 5:
            raise HTTPException(429, "Vui lòng đợi 60 giây giữa hai lần gửi, tối đa 5 mã trong 15 phút.")
        cur.execute("""UPDATE guest_access SET otp_digest=NULL WHERE email=%s
                       AND (lookup_code IS NOT NULL)=%s AND otp_digest IS NOT NULL""", (email, bool(order_code)))
        cur.execute("""INSERT INTO guest_access(challenge,email,phone,lookup_code,otp_digest)
                       VALUES (%s,%s,%s,%s,%s)""",
                    (challenge,email,phone,order_code,_otp(secret,challenge,code)))
    # Resolve the order only after proving mailbox ownership. The send response
    # must not reveal whether a code exists or belongs to this address.
    purpose = f"tra cứu đơn {order_code}" if order_code else f"đặt hàng với số điện thoại kết thúc bằng {phone[-3:]}"
    text = (f"Mã xác minh {purpose} tại Đức Anh Tech là {code}. "
            "Mã chỉ dùng một lần trong 5 phút. Không chia sẻ mã này. "
            "Nếu bạn không yêu cầu, hãy bỏ qua thư này.")
    if not send(email, "Đức Anh Tech – Xác minh đơn hàng", f"<p>{text}</p>", text):
        with closing(get_db()) as db, db, db.cursor() as cur:
            cur.execute("DELETE FROM guest_access WHERE challenge=%s", (challenge,))
        raise HTTPException(503, "Chưa gửi được mã. Vui lòng thử lại hoặc đăng nhập để tiếp tục.")
    return {"challenge": challenge}


def verify(payload, get_db, secret):
    with closing(get_db()) as db, db, db.cursor() as cur:
        cur.execute("""SELECT * FROM guest_access WHERE challenge=%s AND otp_digest IS NOT NULL
                       AND attempts<5 AND expires_at>now() FOR UPDATE""", (payload.challenge,))
        row = cur.fetchone()
        if not row:
            raise HTTPException(400, "Mã hết hạn hoặc đã dùng. Vui lòng nhận mã mới.")
        if not hmac.compare_digest(row["otp_digest"], _otp(secret, payload.challenge, payload.code)):
            cur.execute("UPDATE guest_access SET attempts=attempts+1 WHERE challenge=%s", (payload.challenge,))
            error = "Mã không đúng." if row["attempts"] < 4 else "Đã nhập sai 5 lần. Hãy nhận mã mới."
        else:
            order_id = None
            if row["lookup_code"]:
                cur.execute("""SELECT id FROM orders WHERE guest_checkout AND user_id IS NULL
                               AND order_code=%s AND customer_email=%s""", (row["lookup_code"],row["email"]))
                order = cur.fetchone()
                order_id = order["id"] if order else None
            if row["lookup_code"] and not order_id:
                cur.execute("UPDATE guest_access SET otp_digest=NULL WHERE challenge=%s", (payload.challenge,))
                error = "Không tìm thấy đơn khách với mã và email này. Nếu đã lưu đơn vào tài khoản, hãy đăng nhập."
            else:
                token = secrets.token_urlsafe(32)
                cur.execute("""UPDATE guest_access SET token_digest=%s, otp_digest=NULL,
                               expires_at=now()+interval '30 minutes', order_id=%s WHERE challenge=%s""",
                            (_digest(token),order_id,payload.challenge))
                return {"token": token, "order_id": order_id}
    # Commit the failed attempt before responding.
    raise HTTPException(400, error)


def checkout(cur, token, email, phone):
    cur.execute("""SELECT challenge FROM guest_access WHERE token_digest=%s AND expires_at>now()
                   AND email=%s AND phone=%s AND order_id IS NULL AND lookup_code IS NULL FOR UPDATE""",
                (_digest(token),email,phone))
    row = cur.fetchone()
    if not row:
        raise HTTPException(401, EXPIRED)
    _lock(cur, email)
    _lock(cur, phone)
    cur.execute("""SELECT count(*) FILTER (WHERE customer_phone=%s) AS by_phone,
                       count(*) FILTER (WHERE customer_email=%s) AS by_email
                   FROM orders WHERE guest_checkout AND (customer_phone=%s OR customer_email=%s)
                   AND status IN ('pending','confirmed') AND payment_status<>'paid'""",
                (phone,email,phone,email))
    totals = cur.fetchone()
    if max(totals["by_phone"],totals["by_email"]) >= MAX_PENDING:
        raise HTTPException(429, "Bạn đã có 3 đơn khách chưa thanh toán đang chờ xử lý. Hãy kiểm tra đơn trước hoặc liên hệ shop.")
    return row["challenge"]


def actor(get_db, token, order_id=None):
    with closing(get_db()) as db, db.cursor() as cur:
        cur.execute("""SELECT o.id FROM guest_access g JOIN orders o ON o.id=g.order_id
                       WHERE g.token_digest=%s AND g.expires_at>now() AND o.guest_checkout
                       AND o.user_id IS NULL AND o.customer_email=g.email""", (_digest(token),))
        row = cur.fetchone()
        if not row:
            raise HTTPException(401, EXPIRED)
        if order_id is not None and row["id"] != order_id:
            raise HTTPException(403, "Phiên xác minh không áp dụng cho đơn này.")
        return {"role":"guest", "id":None, "guest_order_id":row["id"]}


def owns(order, actor):
    if actor["role"] == "guest":
        return order["user_id"] is None and actor["guest_order_id"] == order["id"]
    return order["user_id"] is not None and order["user_id"] == actor["id"]


def claim(get_db, token, user):
    with closing(get_db()) as db, db, db.cursor() as cur:
        cur.execute("""UPDATE orders o SET user_id=%s FROM guest_access g
                       WHERE g.token_digest=%s AND g.expires_at>now() AND g.order_id=o.id
                       AND o.guest_checkout AND o.user_id IS NULL AND o.customer_email=g.email
                       AND g.email=lower(%s) RETURNING o.id""", (user["id"],_digest(token),user["email"]))
        row = cur.fetchone()
        if not row:
            raise HTTPException(403, "Cần phiên xác minh còn hiệu lực và tài khoản có cùng email đặt hàng.")
        cur.execute("UPDATE guest_access SET token_digest=NULL WHERE order_id=%s", (row["id"],))
        return {"ok":True}
