"""Đối chiếu thêm từng phản hồi ngoại tuyến, không gọi ứng dụng hoặc dịch vụ."""
import csv
import json
import re
import sys
from collections import Counter
from pathlib import Path
from statistics import median

HERE = Path(__file__).resolve().parent


def load(file):
    with file.open(encoding="utf-8-sig", newline="") as f:
        return list(csv.reader(f))[1:]


def vnd(n):
    return f"{n:,}".replace(",", ".") + "đ"


def check(row, catalog):
    n = int(row[0])
    ids = json.loads(row[7])
    answer = json.loads(row[8])
    items = [catalog[i] for i in ids]
    if n <= 10:
        found = re.findall(r"^- \*\*(.+?)\*\* — \*\*(.+?)\*\* \(Sẵn kho: (\d+)\) — (.+)$", answer, re.M)
        expected = [(p["name"], vnd(p["price"]), str(p["stock"]), ", ".join(p["highlights"])) for p in items]
        return bool(items) and found == expected, "Tên, giá, tồn và thông số nổi bật theo thứ tự thẻ"
    if n <= 16:
        prices = [p["price"] for p in items]
        gap = vnd(max(prices) - min(prices))
        reasons = {r["product_id"] for r in answer["recommendations"] if any(s.strip() for s in r["reasons"])}
        missing = [p["sku"] for p in items if p["id"] not in reasons]
        matches = gap in re.findall(r"\d[\d.]*đ", answer["difference"])
        return ids == json.loads(row[3]) and matches and set(ids) == reasons, (
            f"Chênh lệch {gap}, khớp giá {matches}. Thiếu lý do cho {', '.join(missing) or '∅'}")
    if n <= 22:
        names = [s.split(" — ")[0] for s in answer.partition(". ")[2].split(" · ")]
        return bool(items) and names == [p["name"] for p in items], "Tên và thứ tự các món trong lời giải thích"
    if n <= 26:
        return not ids and "?" in answer and ("ngân sách" in answer or "chi tối đa" in answer), "Hỏi mức chi, không gửi thẻ"
    return not ids and "Không có" in answer and "nới" in answer, "Báo thiếu lựa chọn và gợi ý nới điều kiện, không gửi thẻ"


def summarize(folder):
    cat = {p["id"]: p for p in json.loads((HERE / "danh-muc.json").read_text(encoding="utf-8"))}
    rows = load(folder / "tu-van.csv")
    baseline = {(r[0], r[1]): json.loads(r[7]) for r in load(HERE.parents[1] / "ai-offline.csv")}
    assert len(rows) == len(baseline) == 90 and {(r[0], r[1]) for r in rows} == set(baseline)
    extra = []
    for r in rows:
        previous = baseline[r[0], r[1]]
        ok, note = check(r, cat) if r[4] != "error" else (False, "Không có phản hồi")
        ids = json.loads(r[7])
        extra.append([*r[:3], int(ok), note, int(set(ids) == set(previous)), int(ids == previous)])
    for group in dict.fromkeys(r[2] for r in rows):
        times = [float(r[5]) for r in rows if r[2] == group]
        print(group, median(times), Counter(r[3] for r in extra if r[2] == group))
    print("Cùng tập mã, cùng thứ tự", sum(r[5] for r in extra), sum(r[6] for r in extra))
    with (folder / "noi-dung.csv").open("x", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f)
        w.writerow(["Ca", "Lần", "Nhóm", "Đạt tiêu chí bổ sung", "Nội dung đối chiếu",
                    "Cùng tập ID với nhật ký cục bộ gốc", "Cùng dãy ID với nhật ký cục bộ gốc"])
        w.writerows(extra)


if __name__ == "__main__":
    summarize(Path(sys.argv[1]) if len(sys.argv) > 1 else HERE)
