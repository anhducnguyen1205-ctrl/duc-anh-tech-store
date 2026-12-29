"""Tạo hoặc đồng bộ phiếu tồn đầu kỳ theo từng màu, không thay đổi tồn kho hiện tại.

Chạy từ thư mục dự án: py -3 -X utf8 -m scripts.seed_opening_stock
Giá nhập và nhà cung cấp là dữ liệu mô phỏng. Giá bên dưới tính theo nghìn đồng,
theo thứ tự mã DAT-01 đến DAT-48. Không dùng làm chứng từ mua hàng thực tế.
"""
import csv
from contextlib import closing
from pathlib import Path

from backend.database import get_db


GROUPS = [
    ("ban-phim-co", "Phím Việt", [325, 355, 665, 745, 1220, 1670, 1790, 3930]),
    ("chuot-lot-chuot", "Motion Gear", [175, 225, 285, 565, 660, 1150, 1710, 2610]),
    ("am-thanh", "Thanh Âm Pro", [475, 660, 745, 975, 1460, 3650, 855, 1440]),
    ("sac-nhanh-cap", "Nguồn Nhanh", [78, 95, 215, 405, 485, 1190, 425, 950]),
    ("phu-kien-setup", "Góc Máy Việt", [195, 245, 310, 455, 565, 680, 945, 1530]),
    ("mobile-gaming", "Mobile Gear", [48, 155, 170, 190, 535, 575, 1100, 1270]),
]


def _color_opening_lines(product, total_opening_qty):
    """Distribute opening receipt quantity across product colors preserving current balances."""
    cols = product.get("colors") or []
    if not cols:
        return [("", product["name"], int(total_opening_qty))]

    current_stocks = [max(0, int(c.get("stock") or 0)) for c in cols]
    current_sum = sum(current_stocks)
    extra = int(total_opening_qty) - current_sum

    qtys = list(current_stocks)
    if extra > 0:
        # Spread previously sold/ordered quantity evenly across colors so opening >= current.
        q, r = divmod(extra, len(qtys))
        for i in range(len(qtys)):
            qtys[i] += q + (1 if i < r else 0)
    elif extra < 0:
        # Rare case where manual restock exceeded opening receipt: split total_opening_qty evenly.
        q, r = divmod(int(total_opening_qty), len(qtys))
        qtys = [q + (1 if i < r else 0) for i in range(len(qtys))]

    lines = []
    for c, qty in zip(cols, qtys):
        if qty > 0:
            lines.append((c["id"], f"{product['name']} · {c['name']}", qty))
    return lines or [(cols[0]["id"], f"{product['name']} · {cols[0]['name']}", int(total_opening_qty))]


def seed(cur):
    cur.execute("SELECT id,sku,category,name,stock,price,colors FROM products ORDER BY id FOR UPDATE")
    products = cur.fetchall()
    before = {p["id"]: p["stock"] for p in products}
    singles = {p["sku"]: p for p in products if p["category"] != "combo-setup"}
    refs = [f"PN-DK-{i:02d}" for i in range(1, len(GROUPS) + 1)]

    for group, (category, supplier, costs) in enumerate(GROUPS):
        ref = refs[group]
        cur.execute("SELECT id FROM receipts WHERE ref=%s", (ref,))
        existing_receipt = cur.fetchone()
        if existing_receipt:
            receipt_id = existing_receipt["id"]
            # Upgrade legacy uncolored opening lines (color_id = '') to color-split lines.
            for offset, cost in enumerate(costs, 1):
                sku = f"DAT-{8 * group + offset:02d}"
                p = singles.get(sku)
                if not p or not (p.get("colors") or []):
                    continue
                cur.execute(
                    "SELECT id, quantity, cost FROM receipt_lines WHERE receipt_id=%s AND product_id=%s AND color_id=''",
                    (receipt_id, p["id"]),
                )
                legacy = cur.fetchone()
                if not legacy:
                    continue
                cur.execute("DELETE FROM receipt_lines WHERE id=%s", (legacy["id"],))
                for cid, cname, qty in _color_opening_lines(p, legacy["quantity"]):
                    cur.execute(
                        """INSERT INTO receipt_lines(receipt_id,product_id,product_name,quantity,cost,color_id)
                           VALUES (%s,%s,%s,%s,%s,%s)""",
                        (receipt_id, p["id"], cname, qty, legacy["cost"], cid),
                    )
            continue

        # Actor 0 denotes a system import, not an employee action.
        cur.execute(
            "INSERT INTO receipts(ref,supplier,actor) VALUES(%s,%s,0) RETURNING id",
            (ref, f"Mẫu · {supplier}"),
        )
        receipt_id = cur.fetchone()["id"]
        for offset, cost in enumerate(costs, 1):
            sku = f"DAT-{8 * group + offset:02d}"
            p = singles.get(sku)
            if not p or p["category"] != category or p["stock"] <= 0 or cost * 1000 >= p["price"]:
                raise ValueError(f"Kiểm tra danh mục, tồn và giá của {sku}")
            cur.execute("SELECT 1 FROM receipt_lines WHERE product_id=%s", (p["id"],))
            if cur.fetchone():
                raise ValueError(f"{sku} đã có phiếu nhập, không ghi đè giá vốn.")
            for cid, cname, qty in _color_opening_lines(p, p["stock"]):
                cur.execute(
                    """INSERT INTO receipt_lines(receipt_id,product_id,product_name,quantity,cost,color_id)
                       VALUES (%s,%s,%s,%s,%s,%s)""",
                    (receipt_id, p["id"], cname, qty, cost * 1000, cid),
                )

    cur.execute(
        """SELECT r.ref, r.supplier, p.sku, l.product_name, l.quantity, l.cost,
                  l.quantity::bigint*l.cost AS amount
           FROM receipts r JOIN receipt_lines l ON l.receipt_id=r.id
           JOIN products p ON p.id=l.product_id
           WHERE r.ref=ANY(%s) AND r.actor=0 AND p.category<>'combo-setup'
           ORDER BY r.ref, p.sku, l.id""",
        (refs,),
    )
    rows = cur.fetchall()
    distinct_skus = sorted({r["sku"] for r in rows})
    if distinct_skus != [f"DAT-{i:02d}" for i in range(1, 49)]:
        raise ValueError("Phiếu đầu kỳ chưa khớp 48 mã sản phẩm đơn.")
    cur.execute("SELECT id,stock FROM products")
    if before != {p["id"]: p["stock"] for p in cur.fetchall()}:
        raise ValueError("Tồn kho thay đổi trong lúc nhập dữ liệu.")
    return rows


if __name__ == "__main__":
    with closing(get_db()) as conn, conn, conn.cursor() as cur:
        rows = seed(cur)
    path = Path(__file__).resolve().parents[1] / "docs" / "ton-dau-ky.csv"
    with path.open("w", encoding="utf-8-sig", newline="") as out:
        writer = csv.writer(out)
        writer.writerow(["Phiếu", "Nhà cung cấp mẫu", "SKU", "Sản phẩm", "Số lượng",
                         "Giá nhập mẫu (đ)", "Thành tiền (đ)"])
        writer.writerows(row.values() for row in rows)
    print(len(rows), "dòng màu /", len({r["sku"] for r in rows}), "SKU,",
          sum(r["quantity"] for r in rows), "sản phẩm,",
          f"{sum(r['amount'] for r in rows):,}", "đồng")
