"""Đo lại từ bản trích shop_products ngày 29/12. Không cần kết nối PostgreSQL hoặc Gemini.

Từ thư mục gốc, chạy py -3 -B -X utf8 docs/bao-cao-source/minh-chung-2026-12-29/doi_chieu.py thu-lai
Đối số là thư mục mới để bảo toàn nhật ký đã công bố.
"""
import csv
import io
import json
import statistics
import sys
import time
from collections import Counter
from contextlib import redirect_stdout
from pathlib import Path
from unittest.mock import patch

HERE = Path(__file__).resolve().parent
DOCS = HERE.parents[1]
sys.path.insert(0, str(DOCS.parent))
from tests import evaluate_ai as trial
from backend import main as shop


def read_csv(path):
    with path.open(encoding="utf-8-sig", newline="") as f:
        return list(csv.reader(f))[1:]


def save(path, rows):
    with path.open("x", encoding="utf-8-sig", newline="") as f:
        csv.writer(f).writerows(rows)


class Snapshot:
    """Cấp hai thứ tự đọc của khung nhìn shop_products cho các hàm tư vấn."""

    def __init__(self, rows):
        self.rows = rows
        self.featured = sorted(rows, key=lambda p: (
            -int(p["is_featured"]), -p["review_count"], -float(p["rating_avg"]), p["id"]))

    def cursor(self):
        return self

    def execute(self, sql):
        if not " ".join(sql.split()).startswith("SELECT * FROM shop_products ORDER BY "):
            raise ValueError("Truy vấn ngoài phạm vi đo")
        self.data = self.featured if "ORDER BY is_featured" in sql else self.rows

    def fetchall(self):
        return self.data

    def close(self):
        pass


def stock(rows):
    parts = {p["id"]: p for p in rows if not p["component_ids"]}
    kits = [p for p in rows if p["component_ids"]]
    assert len(parts) == 48 and len(kits) == 8
    alloc = {(r[0], r[2]): int(r[4]) for r in read_csv(DOCS / "phan-bo-ton-theo-mau-2026-12-29.csv")}
    found = {(p["sku"], c["name"]): c["stock"] for p in parts.values() for c in p["colors"]}
    assert len(found) == 92 and found == alloc
    for p in parts.values():
        assert p["stock"] == sum(c["stock"] for c in p["colors"])
    for kit in kits:
        assert kit["stock"] == min(parts[i]["stock"] for i in kit["component_ids"])
    print("Tồn từng màu, tổng từng mã và số bộ ghép được đều khớp.", len(found), sum(found.values()))


def benchmark(out):
    rows = json.loads((HERE / "danh-muc.json").read_text(encoding="utf-8"))
    stock(rows)
    db = Snapshot(rows)
    with patch.object(shop, "get_db", return_value=db), \
         patch.object(shop, "call_gemini_json", side_effect=RuntimeError("offline")), \
         patch.object(shop, "get_gemini_client", side_effect=RuntimeError("offline")):
        products = shop.get_cached_products(fresh=True)[0]
        cat = {p["id"]: p for p in products}
        results = [["Nhóm", "Truy vấn", "Số kết quả", "Thứ tự ngày 29/12", "Trùng thứ tự ngày 28/12"]]
        for group, query, *old in read_csv(DOCS / "doi-chieu-tim-kiem-2026-12-28.csv"):
            ids = [p["sku"] for p in shop.search_products(products, query)]
            order = " | ".join(ids)
            results.append([group, query, len(ids), order, int(order == old[-1])])
        save(out / "tim-kiem.csv", results)
        print("Truy vấn, có kết quả, trùng thứ tự", len(results)-1,
              sum(r[2] > 0 for r in results[1:]), sum(r[4] for r in results[1:]))
        raw = [["Ca", "Lần", "Nhóm", "Đầu vào", "Nguồn", "ms", "Đạt kiểm tra tự động", "ID", "Nội dung"]]
        for i in range(30):
            for attempt in range(1, 4):
                shop.invalidate_ai_caches()
                begin = time.perf_counter()
                try:
                    with redirect_stdout(io.StringIO()):
                        group, question, result, ok = trial.run(i, cat)
                    source = result.get("source", "unknown")
                    body = result.get("reply") or result.get("reason") or result.get("analysis")
                    ids = result.get("recommended_product_ids", result.get(
                        "product_ids", [p["id"] for p in result.get("products", [])]))
                except Exception as e:
                    group, question, source, ok, body, ids = "Lỗi", str(i+1), "error", False, str(e), []
                elapsed = round((time.perf_counter() - begin) * 1000, 2)
                raw.append([i+1, attempt, group, question, source, elapsed, int(ok), str(ids),
                            json.dumps(body, ensure_ascii=False)])
    save(out / "tu-van.csv", raw)
    responses = raw[1:]
    print("Số lượt đạt", sum(r[6] for r in responses), Counter(r[4] for r in responses))
    print("Trung vị (ms)", statistics.median(r[5] for r in responses))
    for r in responses:
        if not r[6] and r[1] == 1:
            print("Chưa đạt", r[0], r[8][:100])


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("Cần chỉ định một thư mục kết quả mới.")
    target = Path(sys.argv[1])
    target.mkdir(parents=True, exist_ok=False)
    benchmark(target)

