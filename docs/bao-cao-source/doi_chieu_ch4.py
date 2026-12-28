"""Đối chiếu hai tệp nhật ký đã lưu và kiểm tra hồi quy cục bộ. Không gọi Gemini."""
import csv
import json
import re
import sys
from pathlib import Path
from collections import Counter
from unittest.mock import patch

D = Path(__file__).resolve().parent
out = D / "minh-chung-ch4"
out.mkdir(exist_ok=True)
catalog = json.loads((D / "catalog-2026-12-26.json").read_text(encoding="utf-8-sig"))
products = {p["id"]: p for p in catalog}
assert len(products) == len(catalog) == 56

def read(mode):
    with (D.parent / ("ai-" + mode + ".csv")).open(encoding="utf-8-sig", newline="") as f:
        data = list(csv.reader(f))[1:]
    assert len(data) == 90 and {(int(r[0]),int(r[1])) for r in data} == {
        (n,k) for n in range(1,31) for k in range(1,4)}
    return data

def write(name, head, rows):
    with (out / name).open("w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f)
        w.writerow(head)
        w.writerows(rows)

# Từ điển nhận diện soạn riêng cho các tình huống của bộ thử, không dùng bộ lọc của ứng dụng.
rules = [
    (800, {11:"G102",12:"G304"}),
    (1000, {1:"EK87",2:"EK368L",3:"F75",4:"M71"}),
    (400, {9:"Fable|HyperWork",10:"Gigantus"}),
    (1500, {17:"Cetra",18:"Earbuds",19:"BlackShark",20:"G435"}),
    (700, {27:"511|Nano 3",28:"GaN5|Baseus",29:"Nexode|Ugreen"}),
    (1000, {31:"Zolo"}),
    (2000, {40:"C922"}),
    (500, {42:"DL05",43:"CX07"}),
    (2000, {47:"Vader",48:"Galileo|GameSir"}),
    (900, {2:"EK368L",3:"F75"})]
low = [(100,"Chuột "),(200,"Bàn phím "),(100,"Tai nghe "),(500,"Webcam ")]
def codes(ids):
    return " | ".join(products[i]["sku"] for i in ids) or "∅"

def checkset(ids, request):
    use, limit = request.split()
    items = [products[i] for i in ids]
    total = sum(p["price"] for p in items)
    assert len({p["category"] for p in items}) == len(ids) and 2 <= len(ids) <= 4
    assert total <= int(limit) and all(p["stock"]>0 and use in p["use_cases"] for p in items)
    return total

def check(row):
    n = int(row[0])
    ids, a = json.loads(row[7]), json.loads(row[8])
    assert len(ids) == len(set(ids))
    assert all(i in products and products[i]["stock"]>0 for i in ids)
    note = ""
    if n <= 10:
        budget, names = rules[n-1]
        found = sorted(i for i,pattern in names.items() if re.search(pattern,a,re.I))
        assert ids and set(ids) <= names.keys() and set(ids)<=set(found), (n,ids,found)
        assert all(products[i]["price"] < budget*1000 for i in found)
        assert n!=10 or all("không dây" in products[i]["name"] for i in found)
        extra = sorted(set(found)-set(ids))
        detail = "Tên nhận diện được: "+codes(found)+". Giá danh mục đều dưới "+str(budget*1000)+" đồng."
        if extra:
            detail += " Có tên ngoài thẻ: "+codes(extra)+"."
        if "không độ trễ" in a.lower():
            note = "Danh mục không có số đo để xác nhận cụm “không độ trễ”."
        return not extra, "Tập tên mẫu trong lời và mã thẻ", detail, note
    if n <= 16:
        req = json.loads(row[3])
        prices = [products[i]["price"] for i in req]
        diff = max(prices)-min(prices)
        stated = [int(re.sub(r"\D","",s)) for s in re.findall(r"\d{1,3}(?:[.,]\d{3})+(?=đ)",a["difference"])]
        recommended = [x["product_id"] for x in a["recommendations"] if x.get("reasons")]
        ok = req==ids and sorted(req)==sorted(recommended) and diff in stated
        if "mới hơn" in a["difference"]:
            note = "Danh mục không có ngày ra mắt để đối chiếu nhận định “mới hơn”."
        return ok, "Mã so sánh, mã có lý do và chênh lệch giá", f"Mã có lý do: {codes(recommended)}. Chênh lệch giá cao nhất và thấp nhất: {diff} đồng. Số tiền trong phần khác biệt: {stated}.", note
    if n <= 22:
        total = checkset(ids,row[3])
        if a.startswith("Các món còn hàng, khác nhóm và nằm trong ngân sách. "):
            text = a.split(". ",1)[1]
            listed = [part.split(" — ")[0] for part in text.split(" · ")]
            assert listed==[products[i]["name"] for i in ids]
            extra = ""
        elif ids==[3,9] and "chuột không dây" in a.lower():
            extra = "chuột không dây"
        elif ids==[11,1] and "giá đỡ laptop" in a.lower():
            extra = "giá đỡ laptop"
        else:
            raise ValueError("Cần đọc lại lời giải thích", row[:2], a)
        return not extra, "Không mô tả thêm món ngoài bộ", f"Tổng {total} đồng. " + ("Món nêu thêm: "+extra if extra else "Đủ tên theo thứ tự."), note
    if n <= 26:
        ok = not ids and "?" in a and ("loại" in a or "thiết bị" in a) and ("ngân sách" in a or "bao nhiêu" in a) and ("làm gì" in a or "tính năng" in a)
        return ok, "Hỏi thêm về sản phẩm hoặc thiết bị, nhu cầu và mức chi, không gửi mã", a, note
    budget, prefix = low[n-27]
    floor = min(p["price"] for p in catalog if p["name"].startswith(prefix) and p["stock"]>0)
    ok = not ids and budget*1000 < floor and "không có" in a.lower() and "nới" in a
    return ok, "Xác nhận thiếu lựa chọn và gợi ý nới yêu cầu", f"Giá thấp nhất {floor} đồng. "+a, note

def audit():
    rows = []
    for mode,label in (("offline","Cục bộ"),("online","Bật Gemini (nhật ký cũ)")):
        for r in read(mode):
            ok,criterion,detail,note = check(r)
            rows.append([label,r[0],r[1],r[2],r[3],r[4],codes(json.loads(r[7])),criterion,"Khớp" if ok else "Lệch",detail,note,r[8]])
        print(mode,Counter((r[3],r[8]) for r in rows if r[0]==label))
    write("doi-chieu-180.csv",["Chế độ","Ca","Lần","Nhóm","Đầu vào","Nguồn","Mã trả về","Tiêu chí bổ sung","Kết quả theo tiêu chí","Đối chiếu danh mục 26/12/2026","Ví dụ cần xác minh thêm (không dùng để tính điểm)","Phản hồi lưu dạng JSON"],rows)

def replay():
    # Dùng mã đầu ra cuối cùng. Không thể suy ra danh sách thô từ nhật ký.
    sys.path.insert(0, str(D.parents[1]))
    from backend import main as m
    items = [dict(p,category_name=m.CATEGORY_MAP[p["category"]],short_specs=", ".join(p["specs"][:3])) for p in catalog]
    rows = []
    with patch.object(m,"get_cached_products",return_value=(items,0)), \
         patch.object(m,"get_gemini_client",side_effect=AssertionError("offline")) as client, \
         patch.object(m,"call_gemini_json") as mock:
        for r in read("online"):
            if not 17 <= int(r[0]) <= 22:
                continue
            m.invalidate_ai_caches()
            use,budget = r[3].split()
            ids, reason = json.loads(r[7]), json.loads(r[8])
            mock.reset_mock()
            if r[4]=="gemini":
                mock.return_value = {"product_ids":ids,"reason":reason}
                branch = "Giả lập bằng mã và lời đã lưu"
            else:
                assert r[4]=="fallback"
                mock.return_value = {"product_ids":[]}
                branch = "Kích hoạt dự phòng bằng danh sách trống"
            result = m.ai_setup_builder(m.SetupBuilderRequest(use_case=use,budget=int(budget)))
            mock.assert_called_once()
            client.assert_not_called()
            assert result["source"]==r[4]
            got = result["product_ids"]
            cost = checkset(got,r[3])
            assert result["total_price"]==cost
            lines = result["reason"].split(". ",1)[1].split(" · ")
            names = [line.split(" — ")[0] for line in lines]
            ok = names==[products[i]["name"] for i in got]
            rows.append([r[0],r[1],use,budget,branch,codes(ids),codes(got),cost,"Khớp" if ok else "Lệch",result["reason"],reason])
        assert len(rows)==18
    print("Hồi quy",Counter((r[4],r[8],r[5]==r[6]) for r in rows))
    write("hoi-quy-phoi-bo.csv",["Ca","Lần","Nhu cầu","Hạn mức (đồng)","Mô phỏng cục bộ","Mã cũ","Mã mới","Tổng mới (đồng)","Tên so với mã mới","Lời sau xử lý","Lời lưu trước đây"],rows)

if __name__=="__main__":
    audit()
    replay()

