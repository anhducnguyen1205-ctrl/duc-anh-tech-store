"""Measure recommendations by reply, product and order without storing chat text."""
import logging
from typing import Literal
from uuid import UUID

from fastapi import HTTPException
from pydantic import BaseModel, Field


WINDOW_DAYS = 7


class Interaction(BaseModel):
    action: Literal["view", "cart"]
    product_id: int = Field(gt=0, le=2147483647)


def record_interaction(cur, event: UUID, payload: Interaction):
    # A direct cart click is not a product detail view.
    field = "viewed_at" if payload.action == "view" else "added_at"
    cur.execute(f"""UPDATE chat_recommendations r SET {field}=coalesce(r.{field}, now())
                    FROM chat_metrics m WHERE m.id=r.event_id AND r.event_id=%s AND r.product_id=%s
                      AND m.created_at > now() - %s * interval '24 hours'""",
                (str(event), payload.product_id, WINDOW_DAYS))
    if not cur.rowcount:
        raise HTTPException(404, "Gợi ý không tồn tại hoặc đã hết hạn.")


def link_order(cur, order_id, items):
    """Attribute at most one reply per purchased product, inside the order transaction."""
    references = {}
    for item in items:
        if item.chat_event_id:
            try:
                references[item.product_id] = str(UUID(item.chat_event_id))
            except ValueError:
                continue
    if not references:
        return
    # Analytics failures must not roll back a valid checkout. The cart callback
    # may arrive after checkout, so a verified order also establishes a cart add.
    cur.execute("SAVEPOINT chat_attribution")
    try:
        for pid, event in sorted(references.items()):
            cur.execute("""WITH matched AS (
                UPDATE chat_recommendations r SET added_at=coalesce(r.added_at, now())
                FROM chat_metrics m WHERE m.id=r.event_id AND r.event_id=%s AND r.product_id=%s
                  AND m.created_at > now() - %s * interval '24 hours'
                RETURNING r.event_id,r.product_id
            )
            INSERT INTO chat_conversions(order_id,product_id,event_id)
            SELECT %s,product_id,event_id FROM matched ON CONFLICT DO NOTHING""",
                        (event, pid, WINDOW_DAYS, order_id))
    except Exception:
        cur.execute("ROLLBACK TO SAVEPOINT chat_attribution")
        logging.exception("Không ghi được thống kê chuyển đổi tư vấn")
    finally:
        cur.execute("RELEASE SAVEPOINT chat_attribution")


def report(cur, period):
    days = {"7d": 7, "30d": 30, "all": None}[period]
    # Count distinct replies at each stage. Two recommendations can share one
    # order, or one reply can contribute to multiple orders.
    cur.execute("""
        SELECT m.source, r.product_id, max(r.product_name) AS product_name,
            grouping(m.source) AS all_sources, grouping(r.product_id) AS all_products,
            count(DISTINCT m.id) AS chats,
            count(DISTINCT r.event_id) AS suggested,
            count(DISTINCT r.event_id) FILTER (WHERE r.viewed_at IS NOT NULL) AS viewed,
            count(DISTINCT r.event_id) FILTER (WHERE r.viewed_at IS NOT NULL OR r.added_at IS NOT NULL) AS clicked,
            count(DISTINCT r.event_id) FILTER (WHERE r.added_at IS NOT NULL) AS added,
            count(DISTINCT r.event_id) FILTER (WHERE o.id IS NOT NULL) AS converted,
            count(DISTINCT o.id) AS orders,
            count(DISTINCT o.id) FILTER (WHERE o.status='completed') AS completed
        FROM chat_metrics m
        LEFT JOIN chat_recommendations r ON r.event_id=m.id
        LEFT JOIN chat_conversions c ON c.event_id=r.event_id AND c.product_id=r.product_id
        LEFT JOIN orders o ON o.id=c.order_id AND o.status NOT IN ('cancelled','Đã hủy') AND NOT o.refunded
            AND EXISTS (SELECT 1 FROM order_items oi WHERE oi.order_id=o.id
                        AND oi.product_id=c.product_id AND oi.quantity>oi.returned_quantity)
        WHERE %s::int IS NULL OR m.created_at >=
            (((now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date - (%s::int - 1))::timestamp
                AT TIME ZONE 'Asia/Ho_Chi_Minh')
        GROUP BY GROUPING SETS ((), (m.source), (r.product_id))
        ORDER BY orders DESC, added DESC, clicked DESC, suggested DESC, r.product_id, m.source
    """, (days, days))
    result = {"period": period, "window_days": WINDOW_DAYS, "sources": [], "products": []}
    for row in cur.fetchall():
        all_sources = row.pop("all_sources")
        all_products = row.pop("all_products")
        row["conversion_rate"] = round(100 * row["converted"] / row["suggested"], 2) if row["suggested"] else None
        if all_products:
            del row["product_id"], row["product_name"]
            if all_sources:
                del row["source"]
                result["summary"] = row
            else:
                result["sources"].append(row)
        elif row["product_id"] is not None and len(result["products"]) < 5:
            del row["source"], row["chats"]
            result["products"].append(row)
    return result
