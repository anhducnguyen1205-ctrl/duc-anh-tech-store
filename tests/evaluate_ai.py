"""Evaluate the offline or online path against a fixed catalog snapshot."""
import argparse
import csv
from contextlib import nullcontext
import json
import statistics
import time
from contextlib import redirect_stdout
from io import StringIO
from pathlib import Path
from unittest.mock import patch

from backend import main as m

CASES = [
    ("mouse", "Chuột gaming dưới 800k"),
    ("keyboard", "Bàn phím cơ dưới 1 triệu"),
    ("mousepad", "Lót chuột dưới 400k"),
    ("headset", "Tai nghe dưới 1.5 triệu"),
    ("charger", "Củ sạc dưới 700k"),
    ("powerbank", "Sạc dự phòng dưới 1 triệu"),
    ("webcam", "Webcam dưới 2 triệu"),
    ("cooler", "Sò lạnh dưới 500k"),
    ("gamepad", "Tay cầm dưới 2 triệu"),
    ("keyboard", "Bàn phím không dây dưới 900k"),
]
PAIRS = [[1,2],[3,4,5],[11,12],[17,18,19],[28,29],[42,43]]
BUILDS = [("gaming-pc",1500000),("hoc-tap",1000000),("stream",3000000),
          ("game-mobile",1500000),("gaming-pc",3000000),("hoc-tap",2000000)]
QUESTIONS = ["Tư vấn giúp mình", "Mình muốn mua chuột", "Tìm bàn phím", "Mua tai nghe"]
NONE = ["Chuột dưới 100k","Bàn phím dưới 200k","Tai nghe dưới 100k","Webcam dưới 500k"]


def run(index, catalog):
    if 10 <= index < 16:
        ids = PAIRS[index-10]
        out = m.ai_compare_products(m.CompareRequest(product_ids=ids))
        ok = ([p["id"] for p in out["products"]] == ids and bool(out["spec_rows"])
              and len({m.get_product_compare_group(catalog[i])["key"] for i in ids}) == 1)
        return "So sánh",str(ids),out,ok
    if 16 <= index < 22:
        use, budget = BUILDS[index-16]
        out = m.ai_setup_builder(m.SetupBuilderRequest(use_case=use,budget=budget))
        ids = out["product_ids"]
        ok = (2 <= len(ids) <= 4 and sum(catalog[i]["price"] for i in ids) == out["total_price"] <= budget
              and all(catalog[i]["stock"] > 0 and use in catalog[i]["use_cases"] for i in ids)
              and len({catalog[i]["category"] for i in ids}) == len(ids))
        return "Phối bộ",f"{use} {budget}",out,ok
    if index < 10:
        group, text = CASES[index]
    else:
        text = (QUESTIONS + NONE)[index-22]
    out = m._answer_chat(m.ChatRequest(message=text),time.perf_counter())
    ids = out.get("recommended_product_ids",[])
    if index < 10:
        ok = bool(ids) and all(m.get_product_compare_group(catalog[i])["key"] == group
            and catalog[i]["price"] < m._extract_budget_hint(text) and catalog[i]["stock"] > 0 for i in ids)
        if "không dây" in text:
            ok = ok and all("không dây" in catalog[i]["name"].lower() for i in ids)
        return "Nhu cầu",text,out,ok
    if index < 26:
        return "Thiếu thông tin",text,out,not ids and "?" in out["reply"]
    return "Không phù hợp",text,out,not ids and "không có" in out["reply"].lower()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--model", help="Run Gemini on the test catalog instead of forcing offline mode")
    args = parser.parse_args()
    mode = "offline"
    offline = patch.object(m,"call_gemini_json",side_effect=RuntimeError("offline"))
    if args.model:
        mode = "online"
        offline = nullcontext()
        m._get_gemini_models_to_try = lambda: [args.model]
    path = Path(f"docs/ai-{mode}.csv")
    if path.exists():
        with path.open(encoding="utf-8-sig") as prev:
            if any(row[9].strip() for row in list(csv.reader(prev))[1:]):
                raise SystemExit("Lưu bản thẩm định trước khi chạy lại.")
    # Materialize both query orders before calling Gemini. Holding a transaction
    # across network calls would block the startup schema migration.
    db = m.get_db()
    try:
        db.set_session(readonly=True,isolation_level="REPEATABLE READ")
        with db.cursor() as cur:
            cur.execute("SELECT * FROM products ORDER BY id")
            normal = cur.fetchall()
            cur.execute("SELECT * FROM products ORDER BY is_featured DESC, review_count DESC, rating_avg DESC, id")
            featured = cur.fetchall()
    finally:
        db.close()

    class Snapshot:
        def cursor(self):
            return Snapshot()
        def execute(self, sql):
            if "FROM products" not in sql or not sql.strip().startswith("SELECT"):
                raise ValueError("Unexpected evaluation query")
            self.data = featured if "ORDER BY is_featured" in sql else normal
        def fetchall(self):
            return self.data
        def close(self):
            pass
    rows = []
    with patch.object(m,"get_db",return_value=Snapshot()), offline:
        catalog = {p["id"]:p for p in m.get_cached_products(fresh=True)[0]}
        for i in range(30):
            for attempt in range(1,4):
                m.invalidate_ai_caches()
                start = time.perf_counter()
                try:
                    with redirect_stdout(StringIO()):
                        group, question, result, ok = run(i,catalog)
                    source = result.get("source","unknown")
                    body = result.get("reply") or result.get("reason") or result.get("analysis")
                    refs = result.get("recommended_product_ids",result.get("product_ids",[p["id"] for p in result.get("products",[])]))
                except Exception as exc:
                    group,question,source,ok,body,refs="Lỗi",str(i+1),"error",False,str(exc),[]
                elapsed = round((time.perf_counter()-start)*1000,2)
                rows.append([i+1,attempt,group,question,source,elapsed,int(ok),str(refs),json.dumps(body,ensure_ascii=False),"",args.model or ""])
    with path.open("w",encoding="utf-8-sig",newline="") as f:
        writer = csv.writer(f)
        writer.writerow(["Ca","Lần","Nhóm","Đầu vào","Nguồn","ms","Đạt kiểm tra tự động","ID","Nội dung","Thẩm định thủ công","Mô hình yêu cầu"])
        writer.writerows(rows)
    for group in dict.fromkeys(r[2] for r in rows):
        subset=[r for r in rows if r[2]==group]
        print(group,sum(r[6] for r in subset),"/",len(subset))
    print("3/3",sum(all(r[6] for r in rows[i:i+3]) for i in range(0,90,3)))
    print("Median ms",statistics.median(r[5] for r in rows if r[4]!="error"))
    print("Failures",[(r[0],r[3],r[7],r[8][:90]) for r in rows if not r[6] and r[1]==1])


if __name__ == "__main__":
    main()
