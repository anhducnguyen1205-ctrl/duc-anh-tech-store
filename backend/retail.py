"""Phiếu nhập kho và ước tính lãi gộp."""
from contextlib import closing

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, model_validator

from backend import colors


def low_stock_products(cur):
    """Only independently receivable stock counts. Uncolored products use their own balance."""
    cur.execute("""
        SELECT p.id, p.sku, p.name, p.category, p.price, p.stock,
               c->>'id' AS color_id, c->>'name' AS color_name,
               COALESCE((c->>'stock')::int, p.stock) AS balance
        FROM shop_products p
        LEFT JOIN LATERAL jsonb_array_elements(p.colors) c ON true
        WHERE p.component_ids IS NULL AND COALESCE((c->>'stock')::int, p.stock) < 5
        ORDER BY balance, p.id, color_name
    """)
    products = {}
    for row in cur.fetchall():
        if row["id"] not in products:
            product = {key: row[key] for key in ("id", "sku", "name", "category", "price", "stock")}
            products[row["id"]] = dict(product, low_stock_colors=[])
        if row["color_id"] is not None:
            products[row["id"]]["low_stock_colors"].append({
                "id": row["color_id"], "name": row["color_name"], "stock": row["balance"]
            })
    return list(products.values())


def latest_costs(cur, ids=None):
    """The latest receipt for each exact variant, including receipts outside the history page."""
    cur.execute("""SELECT DISTINCT ON (product_id,color_id) product_id,color_id,cost
        FROM receipt_lines WHERE product_id IS NOT NULL AND (%s::int[] IS NULL OR product_id=ANY(%s))
        ORDER BY product_id,color_id,receipt_id DESC,id DESC""", (ids,ids))
    return {(r["product_id"],r["color_id"]):r["cost"] for r in cur.fetchall()}


def order_costs(cur, items):
    keys = []
    for item in items:
        chosen = {c["product_id"]:c["id"] for c in item["color_items"]}
        parts = item["stock_parts"] or [item["product_id"]]
        keys.append([(pid,chosen.get(pid,"")) for pid in parts])
    costs = latest_costs(cur, sorted({pid for group in keys for pid,_ in group}))
    return [sum(costs[key] for key in group) if all(key in costs for key in group) else None
            for group in keys]


def combo_ranges(cur):
    cur.execute("""SELECT id,sku,name,price,component_ids FROM shop_products
                   WHERE category='combo-setup' ORDER BY sku""")
    combos = cur.fetchall()
    ids = sorted({pid for row in combos for pid in row["component_ids"] or [row["id"]] if pid})
    costs = latest_costs(cur, ids)
    cur.execute("SELECT id,colors FROM products WHERE id=ANY(%s)", (ids,))
    variants = {r["id"]:[c["id"] for c in r["colors"]] or [""] for r in cur.fetchall()}
    for row in combos:
        parts = row.pop("component_ids") or [row["id"]]
        groups = [[costs.get((pid,cid)) for cid in variants.get(pid, [""])] for pid in parts]
        known = all(None not in group for group in groups)
        row["cost"] = sum(map(min,groups)) if known else None
        row["max_cost"] = sum(map(max,groups)) if known else None
    return combos


class ReceiptLine(BaseModel):
    color_id: str | None = None
    product_id: int = Field(gt=0)
    quantity: int = Field(gt=0, le=100000)
    cost: int = Field(gt=0, le=2000000000)


class Receipt(BaseModel):
    ref: str = Field(min_length=1, max_length=60)
    supplier: str = Field(min_length=1, max_length=150)
    items: list[ReceiptLine] = Field(min_length=1, max_length=100)

    @model_validator(mode="before")
    @classmethod
    def single_line(cls, data):
        # Older clients submit the product directly on the receipt.
        if isinstance(data, dict) and "items" not in data and "product_id" in data:
            return {**data, "items": [data]}
        return data


class FavoritesSync(BaseModel):
    product_ids: list[int] = Field(default_factory=list, max_length=200)


def profit_report(cur, period=None, timeline=None):
    """Use the same creation-time buckets as the revenue chart."""
    bucket = {
        "1d": "date_trunc('day',local_time) + floor(extract(hour from local_time)/2)*interval '2 hours'",
        "1y": "date_trunc('month',created_at)",
        "7d": "created_at::date",
        "30d": "created_at::date",
    }.get(period, "NULL::date")
    cur.execute(f"""WITH sales AS (
        SELECT o.id,o.created_at,
            (o.created_at AT TIME ZONE current_setting('TIMEZONE')) AT TIME ZONE 'Asia/Ho_Chi_Minh' AS local_time,
            bool_and(i.estimated_unit_cost IS NOT NULL OR i.quantity=i.returned_quantity) AS known,
            greatest(0,sum(i.price::bigint*i.quantity)-coalesce(o.discount_amount,0))-o.refunded_amount AS revenue,
            sum(i.estimated_unit_cost::bigint*(i.quantity-i.returned_quantity)) AS cost
        FROM orders o LEFT JOIN order_items i ON i.order_id=o.id
        WHERE o.status='completed' AND NOT o.refunded
        GROUP BY o.id
    )
    SELECT {bucket} AS stamp, count(*) FILTER (WHERE known) AS covered,
        count(*) FILTER (WHERE NOT known) AS missing,
        coalesce(sum(revenue) FILTER (WHERE known),0)::bigint AS revenue,
        coalesce(sum(cost) FILTER (WHERE known),0)::bigint AS cost
    FROM sales GROUP BY stamp""")
    total = dict(covered=0, missing=0, revenue=0, cost=0)
    points = {}
    fmt = {"1d":"%Y-%m-%d %H:%M","1y":"%Y-%m"}.get(period,"%Y-%m-%d")
    for row in cur.fetchall():
        for key in total:
            total[key] += row[key]
        if row["stamp"]:
            points[row["stamp"].strftime(fmt)] = row
    for point in timeline or []:
        row = points.get(point["date"])
        point["profit"] = (row["revenue"]-row["cost"] if row["covered"] else None) if row else 0
        point["missing_cost"] = row["missing"] if row else 0
    return total


def router(db, current, invalidate):
    api = APIRouter()

    def warehouse(user=Depends(current)):
        if user["role"] not in ("warehouse", "admin"):
            raise HTTPException(403, "Cần quyền thủ kho.")
        return user

    @api.get("/api/admin/receipts")
    def receipts(user=Depends(warehouse)):
        with closing(db()) as conn, conn.cursor() as cur:
            cur.execute("""SELECT r.id,r.ref,r.supplier,r.actor,r.created_at,
                    CASE WHEN r.actor=0 THEN 'Tồn đầu kỳ' ELSE u.full_name END AS full_name,
                    sum(l.quantity) AS quantity, sum(l.quantity::bigint*l.cost)::bigint AS total,
                    json_agg(json_build_object('product_id',l.product_id,'product_name',l.product_name,
                        'color_id',l.color_id,'quantity',l.quantity,'cost',l.cost) ORDER BY l.id) AS items
                FROM (SELECT * FROM receipts ORDER BY id DESC LIMIT 100) r
                JOIN receipt_lines l ON l.receipt_id=r.id LEFT JOIN users u ON u.id=r.actor
                GROUP BY r.id,r.ref,r.supplier,r.actor,r.created_at,u.full_name ORDER BY r.id DESC""")
            return cur.fetchall()

    @api.get("/api/admin/stock-profit")
    def stock_profit(user=Depends(current)):
        if user["role"] != "admin":
            raise HTTPException(403, "Cần quyền quản trị.")
        with closing(db()) as conn, conn.cursor() as cur:
            return profit_report(cur)

    @api.get("/api/admin/combo-costs")
    def combo_costs(user=Depends(current)):
        if user["role"] != "admin":
            raise HTTPException(403, "Cần quyền quản trị.")
        with closing(db()) as conn, conn.cursor() as cur:
            return combo_ranges(cur)

    @api.get("/api/admin/latest-costs")
    def receipt_costs(user=Depends(warehouse)):
        with closing(db()) as conn, conn.cursor() as cur:
            return [dict(product_id=pid,color_id=cid,cost=value)
                    for (pid,cid),value in latest_costs(cur).items()]

    @api.post("/api/admin/receipts")
    def receive(data: Receipt, user=Depends(warehouse)):
        ref, supplier = data.ref.strip().upper(), data.supplier.strip()
        if not ref or not supplier:
            raise HTTPException(400, "Thiếu mã phiếu hoặc nhà cung cấp.")
        ids = sorted({item.product_id for item in data.items})
        if len({(item.product_id, item.color_id) for item in data.items}) != len(data.items):
            raise HTTPException(400, "Mỗi sản phẩm và màu chỉ được ghi một dòng.")
        total = sum(item.quantity * item.cost for item in data.items)
        if total > 9007199254740991:
            raise HTTPException(400, "Tổng tiền quá lớn. Hãy tách phiếu.")
        with closing(db(user)) as conn, conn, conn.cursor() as cur:
            cur.execute("SELECT id,name,stock,colors FROM products WHERE id=ANY(%s) ORDER BY id FOR UPDATE", (ids,))
            products = {p["id"]: p for p in cur.fetchall()}
            if len(products) != len(ids):
                raise HTTPException(409, "Sản phẩm không còn trong danh mục. Hãy kiểm tra lại phiếu.")
            cur.execute("SELECT 1 FROM shop_products WHERE id=ANY(%s) AND component_ids IS NOT NULL", (ids,))
            if cur.fetchone():
                raise HTTPException(409, "Chỉ nhập từng món lẻ của combo ghép theo đơn.")
            cur.execute("""INSERT INTO receipts(ref,supplier,actor) VALUES(%s,%s,%s)
                           ON CONFLICT(ref) DO NOTHING RETURNING id""", (ref,supplier,user["id"]))
            row = cur.fetchone()
            if not row:
                raise HTTPException(409, "Mã phiếu đã dùng. Hãy kiểm tra lịch sử nhập kho.")
            stocks = {}
            used = set()
            for item in data.items:
                product = products[item.product_id]
                color = colors.resolve(product, item.color_id)
                cid = color["id"] if color else None
                key = (product["id"], cid)
                if key in used:
                    raise HTTPException(400, "Mỗi sản phẩm và màu chỉ được ghi một dòng.")
                used.add(key)
                name = product["name"] + (" · " + color["name"] if color else "")
                cur.execute("""INSERT INTO receipt_lines(receipt_id,product_id,product_name,quantity,cost,color_id)
                               VALUES(%s,%s,%s,%s,%s,%s)""",
                            (row["id"],item.product_id,name,item.quantity,item.cost,cid or ""))
                stocks[item.product_id] = colors.change(cur, product, {cid: item.quantity})
        invalidate()
        return {"id":row["id"],"ref":ref,"total":total,"stocks":stocks,
                "stock":stocks[ids[0]] if len(ids)==1 else None}

    def _list_favorites(cur, user_id: int) -> list[int]:
        cur.execute(
            "SELECT product_id FROM user_favorites WHERE user_id=%s ORDER BY created_at DESC, product_id ASC",
            (user_id,),
        )
        return [int(r["product_id"]) for r in cur.fetchall()]

    @api.get("/api/favorites")
    def get_favorites(user=Depends(current)):
        with closing(db(user)) as conn, conn.cursor() as cur:
            return {"product_ids": _list_favorites(cur, user["id"])}

    @api.post("/api/favorites/sync")
    def sync_favorites(data: FavoritesSync, user=Depends(current)):
        clean_ids = list(dict.fromkeys(int(pid) for pid in data.product_ids if isinstance(pid, int) and pid > 0))
        with closing(db(user)) as conn, conn, conn.cursor() as cur:
            if clean_ids:
                cur.execute(
                    """INSERT INTO user_favorites (user_id, product_id)
                       SELECT %s, p.id FROM products p WHERE p.id = ANY(%s)
                       ON CONFLICT (user_id, product_id) DO NOTHING""",
                    (user["id"], clean_ids),
                )
            return {"product_ids": _list_favorites(cur, user["id"])}

    @api.post("/api/favorites/{product_id}")
    def add_favorite(product_id: int, user=Depends(current)):
        if product_id <= 0:
            raise HTTPException(400, "Mã sản phẩm không hợp lệ.")
        with closing(db(user)) as conn, conn, conn.cursor() as cur:
            cur.execute("SELECT 1 FROM products WHERE id=%s", (product_id,))
            if not cur.fetchone():
                raise HTTPException(404, "Sản phẩm không tồn tại.")
            cur.execute(
                """INSERT INTO user_favorites (user_id, product_id, created_at)
                   VALUES (%s, %s, NOW())
                   ON CONFLICT (user_id, product_id) DO UPDATE SET created_at = EXCLUDED.created_at""",
                (user["id"], product_id),
            )
            return {"product_ids": _list_favorites(cur, user["id"])}

    @api.delete("/api/favorites/{product_id}")
    def remove_favorite(product_id: int, user=Depends(current)):
        if product_id <= 0:
            raise HTTPException(400, "Mã sản phẩm không hợp lệ.")
        with closing(db(user)) as conn, conn, conn.cursor() as cur:
            cur.execute(
                "DELETE FROM user_favorites WHERE user_id=%s AND product_id=%s",
                (user["id"], product_id),
            )
            return {"product_ids": _list_favorites(cur, user["id"])}

    return api
