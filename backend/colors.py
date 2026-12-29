"""Color options share the product price. Lock the product before changing any balance."""
from uuid import uuid4

from fastapi import HTTPException
from psycopg2.extras import Json

from backend.product_images import available_image_url


def prepare(payload, cur=None, current=None):
    previous = current["colors"] if current else []
    if payload.colors is None:
        if previous and "stock" in payload.model_fields_set and payload.stock != current["stock"]:
            raise HTTPException(409, "Sản phẩm có màu. Hãy chỉnh tồn kho theo từng màu.")
        return previous
    if current:
        if current["component_ids"] is not None:
            raise HTTPException(409, "Hãy chỉnh màu của từng sản phẩm lẻ trong combo.")
        if payload.color_revision != current["color_revision"] or payload.expected_stock != current["stock"]:
            raise HTTPException(409, "Màu hoặc số lượng đã thay đổi. Hãy mở lại sản phẩm để kiểm tra.")
    unused = {c["id"]: c for c in previous}
    result = []
    names = set()
    for entry in payload.colors:
        name = " ".join(entry.name.split())
        if not name or name.casefold() in names:
            raise HTTPException(400, "Mỗi màu cần một tên riêng.")
        names.add(name.casefold())
        if entry.id and not unused.pop(entry.id, None):
            raise HTTPException(409, "Mã màu bị trùng hoặc không thuộc sản phẩm.")
        images = list(dict.fromkeys(available_image_url(url) for url in entry.images))
        if not all(images) or any(len(url) > 500 for url in images):
            raise HTTPException(400, f"Hãy kiểm tra lại ảnh của màu {name}.")
        result.append(dict(id=entry.id or uuid4().hex, name=name, stock=entry.stock, images=images))
    total = sum(c["stock"] for c in result)
    if total > 2147483647 or (result and "stock" in payload.model_fields_set and payload.stock != total):
        raise HTTPException(400, "Tổng kho phải bằng tổng số lượng từng màu.")
    if current and (current["pending_color_stock"] or (result and not previous)):
        expected = current["stock"] + current["pending_color_stock"]
        if not result or total != expected:
            raise HTTPException(400, f"Hãy chia đủ {expected} sản phẩm cho các màu.")
    for color in unused.values():
        # Orders may still be cancelled or returned. Their original color must survive.
        match = Json([{"id": color["id"]}])
        cur.execute("""SELECT EXISTS(
            SELECT 1 FROM order_items oi JOIN orders o ON oi.order_id=o.id
             WHERE oi.color_items @> %s AND o.status <> 'cancelled' AND NOT o.refunded
            UNION ALL SELECT 1 FROM showroom_reservations
             WHERE color_items @> %s AND status='Đang giữ 24h') AS used""", (match, match))
        if cur.fetchone()["used"]:
            raise HTTPException(409, f"Màu {color['name']} đang gắn với đơn hoặc phiếu giữ. Hãy để tồn bằng 0 để ngừng bán.")
    return result


def resolve(product, color_id):
    options = product["colors"]
    if not options and color_id is None:
        return None
    if color_id is None and len(options) == 1:
        return options[0]
    for color in options:
        if color["id"] == color_id:
            return color
    raise HTTPException(409, f"Hãy chọn lại màu cho {product['name']}.")


def label(product_id, items):
    return " · ".join(
        c["name"] if product_id == c["product_id"] else f"{c['product_name']} – {c['name']}"
        for c in items
    )


def change(cur, product, deltas):
    """Apply the aggregated delta once per locked product, including all kit parts."""
    options = product["colors"]
    # A return from before color tracking must not create sellable stock of an arbitrary color.
    pending = 0
    if len(options) > 1 and deltas.get(None, 0) > 0:
        pending = deltas.pop(None)
    if options:
        by_id = {c["id"]: c for c in options}
        for cid, delta in deltas.items():
            color = options[0] if cid is None and len(options) == 1 and delta > 0 else by_id.get(cid)
            if color is None:
                raise HTTPException(409, "Màu đã thay đổi. Vui lòng chọn lại.")
            if color["stock"] + delta < 0:
                raise HTTPException(409, f"{product['name']} màu {color['name']} chỉ còn {color['stock']} sản phẩm.")
            color["stock"] += delta
    stock = product["stock"] + sum(deltas.values())
    if stock > 2147483647:
        raise HTTPException(400, "Số lượng vượt giới hạn tồn kho.")
    if stock < 0 or (options and sum(c["stock"] for c in options) != stock):
        raise HTTPException(409, f"Hãy kiểm tra tồn kho của {product['name']}.")
    if options:
        cur.execute("""UPDATE products SET stock=%s, colors=%s, color_revision=color_revision+1,
                       pending_color_stock=pending_color_stock+%s WHERE id=%s""",
                    (stock, Json(options), pending, product["id"]))
    else:
        cur.execute("UPDATE products SET stock=%s WHERE id=%s", (stock, product["id"]))
    product["stock"] = stock
    return stock

