"""Update the existing catalog in place, preserving product IDs and related rows."""
import json
import sys
import time
from collections import Counter
from contextlib import closing
from datetime import datetime
from pathlib import Path

from psycopg2.extras import Json

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from backend.main import get_db
from backend.seed import PRODUCTS_DATA, UNCHANGED_LEGACY_SKUS
from backend.product_images import product_sku, managed_image_path, managed_image_url, GALLERY_SLOTS


def update_catalog(allow_empty=False):
    expected = {item["sku"]: item for item in PRODUCTS_DATA}
    assert len(expected) == 56
    assert set(Counter(item["category"] for item in expected.values()).values()) == {8}
    assert sum(item["is_featured"] for item in expected.values()) == 20
    assert all(len(item["specs"]) >= 6 and all(": " in spec for spec in item["specs"])
               and len(item["highlights"]) == 3 for item in expected.values())
    archive = ROOT / "scripts" / "catalog_image_archive" / datetime.now().strftime("%Y%m%d-%H%M%S-%f")
    moved = []
    metadata_originals = {}
    changed = set()
    with closing(get_db()) as conn, conn.cursor() as cur:
        try:
            cur.execute("SELECT pg_advisory_xact_lock(8765)")
            cur.execute("LOCK TABLE products IN SHARE ROW EXCLUSIVE MODE")
            for column, definition in (
                ("sku", "VARCHAR(80)"),
                ("brand", "VARCHAR(255)"),
                ("highlights", "JSONB NOT NULL DEFAULT '[]'::jsonb"),
                ("tags", "JSONB NOT NULL DEFAULT '[]'::jsonb"),
                ("warranty_months", "SMALLINT CHECK (warranty_months >= 0)"),
                ("warranty_test_days", "SMALLINT CHECK (warranty_test_days IS NULL OR (warranty_test_days > 0 AND warranty_months IS NULL))"),
            ):
                cur.execute(f"ALTER TABLE products ADD COLUMN IF NOT EXISTS {column} {definition}")
            cur.execute("SELECT * FROM products ORDER BY id FOR UPDATE")
            rows = {product_sku(row): row for row in cur.fetchall()}
            if set(rows) != set(expected) and not (allow_empty and not rows):
                raise ValueError("Existing SKUs do not match DAT-01 to DAT-56; no records changed.")
            for sku, item in expected.items():
                row = rows.get(sku)
                values = (item["name"], item["category"], item["brand"], item["price"], item["original_price"],
                          Json(item["specs"]), Json(item["highlights"]), Json(item["tags"]),
                          Json(item["use_cases"]), item["description"], item["is_featured"])
                warranty = (item.get("warranty_months"), item.get("warranty_test_days"))
                if row is None:
                    cur.execute("""INSERT INTO products (sku, name, category, brand, price, original_price,
                        specs, highlights, tags, use_cases, description, is_featured, stock, image,
                        warranty_months, warranty_test_days)
                        VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,'',%s,%s)""",
                        (sku, *values, item["stock"], *warranty))
                    continue
                same_model = row["name"] in (item["name"], UNCHANGED_LEGACY_SKUS.get(sku))
                if same_model:
                    warranty = (row["warranty_months"], row["warranty_test_days"])
                    image = row["image"] or row["image_url"] or ""
                    if not image and managed_image_path(row).is_file():
                        image = managed_image_url(row)
                    gallery = row["gallery_images"] or "[]"
                else:
                    changed.add(sku)
                    image, gallery = "", "[]"
                    paths = [managed_image_path(row, slot) for slot in GALLERY_SLOTS]
                    paths.append(ROOT / "scripts" / "image_candidates" / sku)
                    for path in paths:
                        if path.exists():
                            target = archive / path.relative_to(ROOT)
                            target.parent.mkdir(parents=True, exist_ok=True)
                            path.rename(target)
                            moved.append((path, target))
                cur.execute("""UPDATE products SET sku=%s, name=%s, category=%s, brand=%s, price=%s,
                    original_price=%s, specs=%s, highlights=%s, tags=%s, use_cases=%s, description=%s,
                    is_featured=%s, image=%s, image_url=%s, gallery_images=%s, warranty_months=%s,
                    warranty_test_days=%s WHERE id=%s""",
                    (sku, *values, image, image, gallery, *warranty, row["id"]))
            for filename in ("image_reviews.json", "image_verified.json"):
                path = ROOT / "scripts" / filename
                if not changed or not path.exists():
                    continue
                before = path.read_bytes()
                content = json.loads(before)
                if isinstance(content, list):
                    updated = [key for key in content if key not in changed]
                else:
                    keys = {managed_image_path({"sku": sku}, slot).stem
                            for sku in changed for slot in GALLERY_SLOTS}
                    updated = {key: val for key, val in content.items() if key not in keys}
                if updated != content:
                    target = archive / "scripts" / filename
                    target.parent.mkdir(parents=True, exist_ok=True)
                    target.write_bytes(before)
                    metadata_originals[path] = before
                    path.write_text(json.dumps(updated, indent=2), encoding="utf-8")
            conn.commit()
        except Exception:
            conn.rollback()
            for path, before in metadata_originals.items():
                path.write_bytes(before)
            for path, target in reversed(moved):
                target.rename(path)
            raise
    (ROOT / "scripts" / ".image_revision").write_text(str(time.time_ns()), encoding="ascii")
    print(f"Updated {len(expected)} products; {len(changed)} changed models; 20 featured.")
    if archive.exists():
        print(f"Archived old images and candidates: {archive}")


if __name__ == "__main__":
    update_catalog()
