"""After-sales workflow, audit views and chat measurements."""
import json
import logging
import time
from contextlib import closing
from typing import Literal, Optional
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from psycopg2.extras import Json
from backend import chat_analytics, colors, commerce


class ReturnItem(BaseModel):
    order_item_id: int = Field(gt=0, strict=True)
    quantity: int = Field(gt=0, strict=True)


class ServiceRequest(BaseModel):
    kind: Literal["exchange", "refund"]
    reason: str = Field(min_length=3, max_length=500)
    refund_info: Optional[str] = Field(default=None, max_length=250)
    items: list[ReturnItem] | None = Field(default=None, min_length=1, max_length=100)


def return_selection(cur, order, items):
    """Caller holds the order lock. Compute cumulative discounts in whole đồng."""
    cur.execute("""SELECT id, product_id, product_name, price, quantity, returned_quantity,
                          stock_parts, color_items FROM order_items WHERE order_id=%s ORDER BY id""",
                (order["id"],))
    lines = cur.fetchall()
    remaining = {r["id"]:r["quantity"]-r["returned_quantity"] for r in lines
                 if r["quantity"]>r["returned_quantity"]}
    selected = remaining if items is None else {i.order_item_id:i.quantity for i in items}
    if not selected or (items is not None and len(selected)!=len(items)) or any(
            qty>remaining.get(key,0) for key,qty in selected.items()):
        raise HTTPException(409, "Dòng hàng hoặc số lượng trả không hợp lệ. Vui lòng kiểm tra lại đơn.")
    subtotal = sum(r["price"]*r["quantity"] for r in lines)
    returned = sum(r["price"]*(r["returned_quantity"]+selected.get(r["id"],0)) for r in lines)
    full = selected == remaining
    paid_goods = min(order["total_amount"], max(0,subtotal-(order["discount_amount"] or 0)))
    # Shipping is included only when all items have been returned.
    target = order["total_amount"] if full else paid_goods*returned//max(1,subtotal)
    amount = target-order["refunded_amount"]
    if amount < 0:
        raise HTTPException(409, "Cần đối chiếu số tiền đã hoàn trước đó.")
    picked, snapshot = [], []
    for row in lines:
        if row["id"] not in selected:
            continue
        qty = selected[row["id"]]
        color = colors.label(row["product_id"],row["color_items"])
        snapshot.append(dict(order_item_id=row["id"],quantity=qty,
                             name=row["product_name"]+(" · "+color if color else "")))
        picked.append(dict(row, quantity=qty))
    return picked,snapshot,amount,full


class Resolution(BaseModel):
    status: Literal["rejected", "resolved"]
    restock: bool = False
    note: Optional[str] = Field(default=None, max_length=500)


class Rating(BaseModel):
    vote: Literal[-1, 1]


class FunnelEvent(BaseModel):
    session_id: str = Field(min_length=8, max_length=80)
    event_type: Literal["view_product", "add_to_cart", "begin_checkout", "purchase"]
    product_id: Optional[int] = Field(default=None, gt=0)
    order_id: Optional[int] = Field(default=None, gt=0)


def record_chat(get_db, result, started):
    event = str(uuid4())
    source = result.setdefault("source", "gemini")
    elapsed = round((time.perf_counter() - started) * 1000)
    try:
        with closing(get_db()) as db, db, db.cursor() as cur:
            cur.execute("INSERT INTO chat_metrics(id,source,duration_ms) VALUES (%s,%s,%s)",
                        (event, source, elapsed))
            for product in result.get("recommended_products") or []:
                cur.execute("""INSERT INTO chat_recommendations(event_id,product_id,product_name)
                               VALUES(%s,%s,%s) ON CONFLICT DO NOTHING""",
                            (event, product["id"], product["name"]))
        result["event_id"] = event
    except Exception:
        logging.exception("Không lưu được thống kê tư vấn")
    return result


def measured_stream(get_db, stream, started):
    for line in stream:
        data = json.loads(line)
        if data["type"] == "done":
            line = json.dumps(record_chat(get_db, data, started), ensure_ascii=False) + "\n"
        yield line


def router(get_db, user, admin, invalidate):
    routes = APIRouter(prefix="/api")

    @routes.post("/analytics/funnel")
    def record_funnel_event(payload: FunnelEvent):
        sid = payload.session_id.strip()
        if len(sid) < 8:
            raise HTTPException(400, "Phiên không hợp lệ.")
        with closing(get_db()) as db, db, db.cursor() as cur:
            cur.execute(
                """INSERT INTO store_funnel_events (session_id, event_type, product_id, order_id)
                   VALUES (%s, %s, %s, %s)""",
                (sid, payload.event_type, payload.product_id, payload.order_id),
            )
        return {"ok": True}

    @routes.get("/admin/funnel")
    def admin_funnel(period: Literal["7d", "30d", "all"] = "30d", actor=Depends(admin)):
        where = {
            "7d": "WHERE created_at >= NOW() - INTERVAL '7 days'",
            "30d": "WHERE created_at >= NOW() - INTERVAL '30 days'",
            "all": "",
        }[period]
        with closing(get_db()) as db, db.cursor() as cur:
            cur.execute(
                f"""
                WITH s AS (
                    SELECT session_id,
                           bool_or(event_type = 'view_product') AS viewed,
                           bool_or(event_type = 'add_to_cart') AS added,
                           bool_or(event_type = 'begin_checkout') AS checked_out,
                           bool_or(event_type = 'purchase') AS purchased
                    FROM store_funnel_events
                    {where}
                    GROUP BY session_id
                )
                SELECT
                    COUNT(*) FILTER (WHERE viewed OR added OR checked_out OR purchased) AS view_product,
                    COUNT(*) FILTER (WHERE added OR checked_out OR purchased) AS add_to_cart,
                    COUNT(*) FILTER (WHERE checked_out OR purchased) AS begin_checkout,
                    COUNT(*) FILTER (WHERE purchased) AS purchase,
                    COUNT(*) FILTER (WHERE added AND NOT checked_out AND NOT purchased) AS cart_abandoned,
                    COUNT(*) FILTER (WHERE checked_out AND NOT purchased) AS checkout_abandoned
                FROM s
                """
            )
            row = cur.fetchone()
        views = int(row["view_product"] or 0)
        adds = int(row["add_to_cart"] or 0)
        checkouts = int(row["begin_checkout"] or 0)
        purchases = int(row["purchase"] or 0)
        cart_abandoned = int(row["cart_abandoned"] or 0)
        checkout_abandoned = int(row["checkout_abandoned"] or 0)
        return {
            "period": period,
            "stages": {
                "view_product": views,
                "add_to_cart": adds,
                "begin_checkout": checkouts,
                "purchase": purchases,
            },
            "cart_abandoned": cart_abandoned,
            "checkout_abandoned": checkout_abandoned,
            "cart_abandon_rate": round(cart_abandoned * 100.0 / adds, 1) if adds else 0.0,
            "checkout_abandon_rate": round(checkout_abandoned * 100.0 / checkouts, 1) if checkouts else 0.0,
            "overall_conversion_rate": round(purchases * 100.0 / views, 1) if views else 0.0,
        }

    @routes.post("/chat/{event}/interaction")
    def chat_interaction(event: UUID, payload: chat_analytics.Interaction):
        with closing(get_db()) as db, db, db.cursor() as cur:
            chat_analytics.record_interaction(cur, event, payload)
        return {"ok": True}

    @routes.get("/admin/chat-conversion")
    def chat_conversion(period: Literal["7d", "30d", "all"] = "30d", actor=Depends(admin)):
        with closing(get_db()) as db, db.cursor() as cur:
            return chat_analytics.report(cur, period)

    @routes.post("/chat/{event}/rating")
    def rate(event: UUID, payload: Rating):
        with closing(get_db()) as db, db, db.cursor() as cur:
            cur.execute("UPDATE chat_metrics SET vote=%s WHERE id=%s AND vote IS NULL",
                        (payload.vote, str(event)))
            if not cur.rowcount:
                raise HTTPException(409, "Lượt tư vấn đã được đánh giá hoặc không tồn tại.")
        return {"ok": True}

    @routes.post("/orders/{order_id}/service")
    def request_service(order_id: int, payload: ServiceRequest, actor=Depends(user)):
        if len(payload.reason.strip()) < 3:
            raise HTTPException(400, "Vui lòng nêu lý do cụ thể.")
        refund_info = (payload.refund_info or "").strip() if payload.kind == "refund" else None
        refund_info = refund_info or None
        with closing(get_db()) as db, db, db.cursor() as cur:
            cur.execute("""SELECT id,total_amount,discount_amount,refunded_amount FROM orders
                WHERE id=%s AND status='completed' AND NOT refunded
                AND (user_id=%s OR (guest_checkout AND user_id IS NULL AND id=%s)) FOR UPDATE""",
                        (order_id,actor["id"],actor.get("guest_order_id")))
            order = cur.fetchone()
            if not order:
                raise HTTPException(409, "Không thể xử lý yêu cầu cho đơn này.")
            _,snapshot,amount,_ = return_selection(cur,order,payload.items)
            if payload.kind != "refund":
                amount = None
            cur.execute("""INSERT INTO service_requests(order_id,kind,reason,refund_info,items,refund_amount)
                VALUES(%s,%s,%s,%s,%s,%s) ON CONFLICT DO NOTHING RETURNING id""",
                        (order_id,payload.kind,payload.reason.strip(),refund_info,Json(snapshot),amount))
            request = cur.fetchone()
            if not request:
                raise HTTPException(409, "Đơn đang có yêu cầu chờ xử lý.")
        return {"ok":True, "id":request["id"], "refund_amount":amount}

    @routes.patch("/admin/service/{rid}")
    def resolve(rid: int, payload: Resolution, actor=Depends(admin)):
        note = (payload.note or "").strip() or None
        with closing(get_db(actor)) as db, db, db.cursor() as cur:
            cur.execute("""SELECT o.id,o.status,o.total_amount,o.refunded_amount,o.discount_amount,o.refunded
                FROM orders o JOIN service_requests s ON s.order_id=o.id WHERE s.id=%s FOR UPDATE OF o""",(rid,))
            order = cur.fetchone()
            cur.execute("""UPDATE service_requests SET status=%s, resolution_note=COALESCE(%s, resolution_note)
                           WHERE id=%s AND status='pending' RETURNING kind,items,refund_amount""",
                        (payload.status,note,rid))
            row = cur.fetchone()
            if not row or not order or order["refunded"]:
                raise HTTPException(409, "Yêu cầu không còn chờ xử lý.")
            cancelled = order["status"] == "cancelled"
            if cancelled and payload.status != "resolved":
                raise HTTPException(409, "Cần đối soát và hoàn tiền đơn đã hủy.")
            if payload.status == "resolved" and row["kind"] == "refund":
                if cancelled:
                    amount, full = order["total_amount"], True
                else:
                    if order["status"] != "completed":
                        raise HTTPException(409, "Đơn chưa hoàn tất.")
                    items = [ReturnItem(**i) for i in row["items"]] if row["items"] is not None else None
                    picked,_,amount,full = return_selection(cur,order,items)
                    if row["refund_amount"] is not None and row["refund_amount"] != amount:
                        raise HTTPException(409, "Số tiền hoàn đã thay đổi. Hãy kiểm tra lại.")
                    for item in picked:
                        cur.execute("UPDATE order_items SET returned_quantity=returned_quantity+%s WHERE id=%s",
                                    (item["quantity"],item["id"]))
                    if payload.restock:
                        commerce.restore_stock(cur,picked)
                cur.execute("UPDATE orders SET refunded=%s, refunded_amount=refunded_amount+%s WHERE id=%s",
                            (full,amount,order["id"]))
                cur.execute("UPDATE service_requests SET refund_amount=%s,restocked=%s WHERE id=%s",
                            (amount,payload.restock and not cancelled,rid))
        invalidate()
        return {"ok": True}

    @routes.get("/admin/operations")
    def overview(actor=Depends(admin)):
        with closing(get_db()) as db, db, db.cursor() as cur:
            cur.execute("""SELECT count(*) AS total, count(*) FILTER(WHERE source='fallback') AS fallback,
                count(*) FILTER(WHERE source='error') AS errors,
                count(*) FILTER(WHERE vote=1) AS positive, count(*) FILTER(WHERE vote=-1) AS negative,
                percentile_cont(0.5) WITHIN GROUP (ORDER BY duration_ms) AS median FROM chat_metrics""")
            stats = cur.fetchone()
            cur.execute("""SELECT s.*,o.order_code,o.total_amount,o.status AS order_status FROM service_requests s JOIN orders o
                ON o.id=s.order_id ORDER BY (s.status='pending') DESC,s.id DESC""")
            requests = cur.fetchall()
            cur.execute("""SELECT p.name,p.stock,coalesce(sum(i.quantity-i.returned_quantity) FILTER(WHERE NOT o.refunded AND
                o.status='completed' AND (o.payment_method='cod' OR o.payment_status='paid')),0) sold
                FROM shop_products p LEFT JOIN order_items i ON i.product_id=p.id
                LEFT JOIN orders o ON o.id=i.order_id GROUP BY p.id,p.name,p.stock ORDER BY sold DESC,p.id""")
            sales = cur.fetchall()
            cur.execute("SELECT * FROM activity_log WHERE actor IS NOT NULL ORDER BY id DESC LIMIT 100")
            actions = cur.fetchall()
            cur.execute("""SELECT * FROM activity_log WHERE entity='products'
                           AND before_qty IS DISTINCT FROM after_qty ORDER BY id DESC LIMIT 100""")
            stock = cur.fetchall()
            cur.execute("""SELECT id,product_name,expires_at FROM showroom_reservations
                WHERE status='Đang giữ 24h' AND expires_at BETWEEN now() AND now()+interval '2 hours'
                ORDER BY expires_at""")
            return dict(chat=stats, requests=requests, sales=sales, actions=actions, stock=stock, soon=cur.fetchall())
    return routes
