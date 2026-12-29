"""Thử riêng 4 ví dụ của đề cương với bản trích, không tính vào 90 lượt."""
from doi_chieu import HERE, Snapshot, shop
import io
import json
import sys
import time
from pathlib import Path
from datetime import datetime
from contextlib import redirect_stdout
from unittest.mock import patch

CASES = {
    "TV01": ["Tìm chuột dưới 500 nghìn.", "Chỉ lấy loại Bluetooth."],
    "TV02": ["So sánh DAT-01 và DAT-02 về kết nối và giá."],
    "TV03": ["Chọn bàn phím và chuột để học, tổng cộng tối đa 2 triệu."],
    "TV04": ["Tìm giúp mình cáp sạc phù hợp."],
}


def run(file):
    rows = json.loads((HERE / "danh-muc.json").read_text(encoding="utf-8"))
    catalog = {p["id"]: shop.format_product(p) for p in rows}
    results = []
    with patch.object(shop, "get_db", return_value=Snapshot(rows)), \
         patch.object(shop, "_get_chat_product", side_effect=catalog.get), \
         patch.object(shop, "call_gemini_json", side_effect=RuntimeError("offline")), \
         patch.object(shop, "get_gemini_client", side_effect=RuntimeError("offline")):
        for case, messages in CASES.items():
            for repeat in (1, 2, 3):
                shop.invalidate_ai_caches()
                history = []
                for message in messages:
                    request = shop.ChatRequest(message=message, history=history)
                    stamp = datetime.now().astimezone().isoformat(timespec="milliseconds")
                    start = time.perf_counter()
                    with redirect_stdout(io.StringIO()):
                        reply = shop._answer_chat(request, start)
                    duration = round((time.perf_counter() - start) * 1000, 2)
                    ids = [p["id"] for p in reply.get("recommended_products", [])]
                    results.append(dict(case=case, repeat=repeat, time=stamp, message=message,
                                        history=list(history), source=reply["source"], ms=duration,
                                        ids=ids, reply=reply["reply"]))
                    history.extend([dict(role="user", content=message), dict(role="assistant", content=reply["reply"])])
                    if repeat == 1:
                        print(case, ids, reply["reply"][:700])
    with file.open("x", encoding="utf-8") as f:
        json.dump(results, f, ensure_ascii=False, indent=2)


if __name__ == "__main__":
    run(Path(sys.argv[1]) / "de-cuong.json")
