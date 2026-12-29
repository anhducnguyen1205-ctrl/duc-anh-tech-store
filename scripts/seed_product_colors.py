"""Nhập bảng màu đã đối chiếu ảnh. Mặc định giữ tồn hiện tại ở màu đầu.

Chạy thử bằng py -3 -X utf8 -m scripts.seed_product_colors
Thêm --split-evenly để chia đều kho mẫu, kể cả bảng màu vừa nhập chưa chỉnh.
Hoặc dùng --refresh-galleries để chỉ bổ sung ảnh cho các màu chưa đổi bộ ảnh.
Thêm --apply để ghi. Không chạy tự động khi khởi động cửa hàng.
"""
import argparse
import csv
import json
import time
from collections import defaultdict
from contextlib import closing
from pathlib import Path

from psycopg2.extras import Json

from backend import colors
from backend.catalog import parse_json_list
from backend.database import get_db
from backend.product_images import GALLERY_SLOTS, available_image_url, managed_image_path, managed_image_url
from backend.schemas import ProductPayload


ROOT = Path(__file__).resolve().parents[1]
TABLE = ROOT / "docs" / "mau-san-pham-2026-12-29.csv"


def read_table():
    groups = defaultdict(list)
    with TABLE.open(encoding="utf-8-sig", newline="") as src:
        for row in csv.DictReader(src):
            groups[row["Mã hàng"]].append(row)
    return groups


def row_images(row):
    return [row[key] for key in ("Ảnh 1", "Ảnh 2", "Ảnh 3") if row[key]]


def initial_quantities(stock, count, split_evenly):
    if not split_evenly:
        return [stock] + [0] * (count - 1)
    each, extra = divmod(stock, count)
    return [each + int(i < extra) for i in range(count)]


def split_initial_stock(cur, product, rows):
    """Only redistribute the initial balances, never refill previously sold colors."""
    options = product["colors"]
    total = product["stock"]
    if (len(options) < 2 or len(options) != len(rows) or product["color_revision"] != 1
            or product["pending_color_stock"] or product["component_ids"] is not None
            or product["category"] == "combo-setup"):
        return False
    for option, row in zip(options, rows):
        if (product["name"] != row["Tên sản phẩm"] or option["name"] != row["Màu sắc"]
                or option["images"] != row_images(row)):
            return False
    if [c["stock"] for c in options] != initial_quantities(total, len(options), False):
        return False
    target = initial_quantities(total, len(options), True)
    deltas = {c["id"]: qty - c["stock"] for c, qty in zip(options, target)}
    if not any(deltas.values()):
        return False
    if sum(deltas.values()) != 0:
        raise ValueError(f"Sai tổng tồn của {product['sku']}.")
    colors.change(cur, product, deltas)
    return True


def refresh_gallery(cur, product, rows):
    """Extend matching original galleries, preserving manual edits, color IDs and stock."""
    options = product["colors"]
    if not options or any(row["Tên sản phẩm"] != product["name"] for row in rows):
        return False
    targets = {row["Màu sắc"]: row_images(row) for row in rows}
    gallery = parse_json_list(product["gallery_images"])
    changed = False
    for index, option in enumerate(options):
        target = targets.get(option["name"], [])
        original = [url for url in target if "-gallery-" not in url]
        if not original or target == original or option["images"] != original:
            continue
        if index == 0:
            if (product["image"] != original[0] or product["image_url"] != original[0]
                    or gallery != original[1:]):
                continue
            gallery = target[1:]
        for url in target[len(original):]:
            if not url.startswith(f"images/products/{product['sku']}-gallery-") or not available_image_url(url):
                raise ValueError(f"Ảnh không hợp lệ cho {product['sku']}.")
        option["images"] = target
        changed = True
    if changed:
        cur.execute("""UPDATE products SET colors=%s, color_revision=color_revision+1, gallery_images=%s
                       WHERE id=%s RETURNING stock""", (Json(options), json.dumps(gallery), product["id"]))
        if cur.fetchone()["stock"] != product["stock"]:
            raise ValueError(f"Sai tổng tồn của {product['sku']}.")
    return changed


def seed(cur, *, split_evenly=False, refresh_galleries=False):
    groups = read_table()
    cur.execute("SELECT id FROM products WHERE sku=ANY(%s) ORDER BY id FOR UPDATE", (list(groups),))
    cur.execute("""SELECT id, sku, name, category, price, stock, component_ids, image, image_url,
                          gallery_images, colors, color_revision, pending_color_stock
                   FROM shop_products WHERE sku=ANY(%s) ORDER BY sku""", (list(groups),))
    products = cur.fetchall()
    if [p["sku"] for p in products] != sorted(groups):
        raise ValueError("Thiếu hoặc trùng mã hàng trong danh mục.")
    count = 0
    for p in products:
        sku = p["sku"]
        rows = groups[sku]
        if refresh_galleries:
            count += int(refresh_gallery(cur, p, rows))
            continue
        # An empty list with an advanced revision can mean the shop removed its colors.
        if p["colors"] or p["color_revision"] or p["pending_color_stock"]:
            if split_evenly and split_initial_stock(cur, p, rows):
                count += 1
            continue
        if p["category"] == "combo-setup" or any(r["Tên sản phẩm"] != p["name"] for r in rows):
            raise ValueError(f"{sku} đã thay đổi sản phẩm.")
        original = [managed_image_url(p, i) for i in GALLERY_SLOTS if managed_image_path(p, i).is_file()]
        if (not original or p["image"] != original[0] or p["image_url"] != original[0]
                or parse_json_list(p["gallery_images"]) != original[1:]):
            raise ValueError(f"Ảnh {sku} đã thay đổi. Kiểm tra lại trước khi nhập màu.")

        # The quantities in the report are a historical snapshot, never a stock adjustment.
        choices = []
        quantities = initial_quantities(p["stock"], len(rows), split_evenly)
        for row, quantity in zip(rows, quantities):
            images = row_images(row)
            if not images or any(src not in original and not src.startswith(f"images/products/{sku}-")
                                 for src in images):
                raise ValueError(f"Ảnh không khớp mã {sku}.")
            choices.append(dict(name=row["Màu sắc"], images=images, stock=quantity))
        if choices[0]["images"][0] != p["image"]:
            raise ValueError(f"{sku} không khớp màu ảnh bìa.")
        payload = ProductPayload(name=p["name"], category=p["category"], price=p["price"],
                                 colors=choices, expected_stock=p["stock"], color_revision=p["color_revision"])
        options = colors.prepare(payload, cur, p)
        cur.execute("""UPDATE products SET colors=%s, color_revision=color_revision+1, gallery_images=%s
                       WHERE id=%s RETURNING stock""",
                    (Json(options), json.dumps(options[0]["images"][1:]), p["id"]))
        if cur.fetchone()["stock"] != sum(c["stock"] for c in options):
            raise ValueError(f"Sai tổng tồn của {sku}.")
        count += 1
    return count


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true", help="Ghi vào cơ sở dữ liệu của cửa hàng")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--split-evenly", action="store_true", help="Chia đều tồn ban đầu cho từng màu theo thứ tự trong bảng")
    mode.add_argument("--refresh-galleries", action="store_true", help="Chỉ bổ sung ảnh, giữ nguyên tồn từng màu")
    args = parser.parse_args()
    with closing(get_db()) as conn:
        with conn.cursor() as cur:
            updated = seed(cur, split_evenly=args.split_evenly, refresh_galleries=args.refresh_galleries)
        if args.apply:
            conn.commit()
            if updated:
                (ROOT / "scripts" / ".image_revision").write_text(str(time.time_ns()), encoding="ascii")
            print(f"Đã cập nhật màu cho {updated} sản phẩm.")
        else:
            conn.rollback()
            print(f"Chạy thử thành công cho {updated} sản phẩm. Chưa lưu thay đổi.")
