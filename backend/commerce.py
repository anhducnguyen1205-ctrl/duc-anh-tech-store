"""Order and showroom invariants. All inventory changes use the caller's transaction."""
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException

from backend import colors

VN = timezone(timedelta(hours=7))
ACTIVE = "Đang giữ 24h"
EXPIRED = "Hết hạn"


def check_transition(order, target):
    moves = {
        "pending": {"confirmed", "cancelled"},
        "confirmed": {"completed" if order["delivery_method"] == "pickup" else "shipping", "cancelled"},
        "shipping": {"completed", "cancelled"},
    }
    if target not in moves.get(order["status"], set()):
        raise HTTPException(409, "Không thể chuyển trạng thái đơn theo trình tự này.")
    if target in {"shipping", "completed"} and order["payment_method"] == "vietqr" and order["payment_status"] != "paid":
        raise HTTPException(409, "Cần xác nhận đã nhận tiền VietQR trước khi giao hoặc hoàn tất.")


def take_stock(cur, lines, *, hold=False):
    """Lock retail and kit products in one order. Each line is keyed by product and selections."""
    totals = Counter()
    for (pid, _), qty in lines.items():
        totals[pid] += qty
    ids = list(totals)
    cur.execute("""SELECT id, name, stock, colors FROM products
        WHERE id=ANY(%s) OR id IN (
            SELECT unnest(component_ids) FROM shop_products WHERE id=ANY(%s)
        ) ORDER BY id FOR UPDATE""", (ids, ids))
    locked = {row["id"]: row for row in cur.fetchall()}
    cur.execute("""SELECT id,name,price,stock,component_ids,warranty_months,warranty_test_days,warranty_parts
                   FROM shop_products WHERE id=ANY(%s)""", (ids,))
    products = {row["id"]: row for row in cur.fetchall()}
    required = defaultdict(Counter)
    result = {}
    for key, qty in lines.items():
        pid, entries = key
        selected = dict(entries)
        row = products.get(pid)
        if not row:
            raise HTTPException(409 if hold else 404, "Sản phẩm không còn trong danh mục.")
        if totals[pid] > row["stock"]:
            raise HTTPException(409 if hold else 400, f"'{row['name']}' chỉ còn {row['stock']} sản phẩm trong kho.")
        snapshots = []
        for part in row["component_ids"] or [pid]:
            if part not in locked:
                raise HTTPException(409, "Thành phần combo vừa thay đổi. Vui lòng kiểm tra lại.")
            product = locked[part]
            color = colors.resolve(product, selected.pop(part, None))
            if color:
                snapshots.append(dict(product_id=part, product_name=product["name"],
                                      id=color["id"], name=color["name"], image=color["images"][0]))
            required[part][color["id"] if color else None] -= qty
        if selected:
            raise HTTPException(409, "Lựa chọn màu không khớp sản phẩm.")
        label = colors.label(pid, snapshots)
        result[key] = dict(row, color_items=snapshots, display_name=row["name"] + (f" · {label}" if label else ""))
    for pid, changes in sorted(required.items()):
        if -sum(changes.values()) > locked[pid]["stock"]:
            raise HTTPException(409, f"Không đủ {locked[pid]['name']} cho cả combo và các món khác trong giỏ.")
        colors.change(cur, locked[pid], changes)
    return result


def restore_stock(cur, rows):
    quantities = defaultdict(Counter)
    for row in rows:
        selected = {c["product_id"]: c["id"] for c in row.get("color_items") or []}
        for pid in row["stock_parts"] or [row["product_id"]]:
            if pid is not None:
                quantities[pid][selected.get(pid)] += row.get("quantity", 1)
    if quantities:
        cur.execute("SELECT id,name,stock,colors FROM products WHERE id=ANY(%s) ORDER BY id FOR UPDATE",
                    (list(quantities),))
        for product in cur.fetchall():
            colors.change(cur, product, quantities[product["id"]])


def order_lines(cur, ids):
    cur.execute("SELECT product_id,quantity,stock_parts,color_items FROM order_items WHERE order_id=ANY(%s)", (ids,))
    return cur.fetchall()


def return_vouchers(cur, codes):
    for code, count in sorted(Counter(c for c in codes if c).items()):
        cur.execute("UPDATE vouchers SET used_count=GREATEST(0,used_count-%s) WHERE code=%s", (count,code))


def release_order(cur, order):
    restore_stock(cur, order_lines(cur, [order["id"]]))
    return_vouchers(cur, [order.get("voucher_code")])


def reserve(cur, product_id, visit_date, slot, color_ids=None):
    now = datetime.now(VN)
    if visit_date:
        windows = {"08:00 – 12:00": (8, 12), "13:00 – 17:00": (13, 17), "17:00 – 21:00": (17, 21)}
        if slot and slot not in windows:
            raise HTTPException(400, "Khung giờ không hợp lệ.")
        start, end = windows.get(slot, (8, 21))
        day = datetime.strptime(visit_date, "%Y-%m-%d").replace(tzinfo=VN)
        if day.replace(hour=end) <= now or day.replace(hour=start) >= now + timedelta(hours=24):
            raise HTTPException(400, "Chọn khung giờ còn hiệu lực trong 24 giờ tới.")
    key = (product_id, tuple(sorted((color_ids or {}).items())))
    return take_stock(cur, {key: 1}, hold=True)[key]


def expire(get_db, invalidate):
    conn = get_db()
    try:
        with conn, conn.cursor() as cur:
            cur.execute("""UPDATE showroom_reservations SET status='Hết hạn'
                WHERE status='Đang giữ 24h' AND expires_at <= now()
                RETURNING product_id,stock_parts,color_items""")
            holds = cur.fetchall()
            cur.execute("""UPDATE orders SET status='cancelled'
                WHERE delivery_method='pickup' AND status IN ('pending','confirmed')
                  AND payment_status='unpaid' AND pickup_expires_at <= now()
                RETURNING id,voucher_code""")
            orders = cur.fetchall()
            lines = order_lines(cur, [o["id"] for o in orders]) if orders else []
            restore_stock(cur, holds + lines)
            return_vouchers(cur, [o["voucher_code"] for o in orders])
        if holds or orders:
            invalidate()
    finally:
        conn.close()


def close_hold(cur, rid, status):
    cur.execute("SELECT * FROM showroom_reservations WHERE id=%s FOR UPDATE", (rid,))
    hold = cur.fetchone()
    if not hold:
        raise HTTPException(404, "Không tìm thấy phiếu giữ hàng.")
    if hold["status"] != ACTIVE or status == ACTIVE:
        raise HTTPException(409, "Phiếu đã đóng hoặc trạng thái không thay đổi.")
    # A visit releases the demo unit. Only an actual order records a sale.
    restore_stock(cur, [hold])
    cur.execute("""UPDATE showroom_reservations SET status=%s WHERE id=%s RETURNING *""", (status, rid))
    return cur.fetchone()


def queue_refund(cur, order_id):
    cur.execute("""INSERT INTO service_requests (order_id,kind,reason)
        SELECT id,'refund','Đơn đã hủy sau khi nhận tiền. Kho đã được cộng lại.'
        FROM orders WHERE id=%s AND status='cancelled' AND payment_status='paid' AND NOT refunded
        ON CONFLICT DO NOTHING""", (order_id,))
