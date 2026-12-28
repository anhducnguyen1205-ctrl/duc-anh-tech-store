"""Build a self-contained review page from measured CSV files."""
import csv
import json
import hashlib
from pathlib import Path
from statistics import median
from collections import Counter

from backend import main as m

docs = Path("docs")


def read(mode):
    with (docs/f"ai-{mode}.csv").open(encoding="utf-8-sig") as f:
        return list(csv.reader(f))[1:]


def main():
    baseline, live = map(read, ("offline", "online"))
    products = {p["id"]: [p["name"],p["price"],p["specs"]] for p in m.get_cached_products(fresh=True)[0]}
    body = json.dumps([baseline,live,products],ensure_ascii=False).replace("<",r"\u003c")
    counts = Counter(row[4] for row in live)
    stats = ""
    for label,rows in [("Cục bộ",baseline),("Bật Gemini",live)]:
        times = [float(r[5]) for r in rows if r[4]!="error"]
        ms = round(median(times)) if times else 0
        stats += f'<article>{label}<h2>{sum(int(r[6]) for r in rows)}/{len(rows)} đạt tự động</h2>Trung vị {ms} ms</article>'
    (docs/"bao-cao-ai.html").write_text('''<!doctype html><html lang="vi"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Đức Anh Tech · Đánh giá AI</title>
<style>
body{max-width:1080px;margin:4vw auto;padding:0 20px;background:#f3f5f8;color:#132340;font:16px/1.6 system-ui}
header,section{display:flex;flex-wrap:wrap;gap:12px;margin:18px 0}
article,main{flex:1;min-width:210px;background:white;border-radius:16px;padding:20px}
h1,h2{margin:0}h2{font-size:1.3rem}small{color:#485e77}button,select{font:inherit;padding:7px 14px;border:1px solid #cbd5e1;border-radius:9px;background:white;color:inherit}
button{background:#173c79;color:white;cursor:pointer}pre{white-space:pre-wrap;font:inherit;overflow-wrap:anywhere}
summary{cursor:pointer}meter{display:block;width:100%;height:20px}details{padding:8px 0}
</style><small>ĐỨC ANH TECH / THỰC NGHIỆM</small><h1>Chất lượng tư vấn</h1>
<header>'''+stats+'''</header>
<p>Khi bật Gemini, mô hình trả lời '''+str(counts["gemini"])+''' lượt, hệ thống dự phòng xử lý '''+str(counts["fallback"]+counts["catalog"])+''' lượt và quy tắc xử lý '''+str(counts["rules"])+''' lượt. Kiểm tra tự động chưa xác nhận toàn bộ nội dung tư vấn.</p>
<main><h2>Đối chiếu từng lượt</h2>
<p>Kiểm tra ngân sách, tên, thông số và mức phù hợp của từng món. Thông số tham chiếu lấy tại thời điểm dựng báo cáo. Điểm người chấm lưu trên trình duyệt này.</p>
<section><select id="mode" aria-label="Chế độ"><option value="1">Bật Gemini</option><option value="0">Cục bộ</option></select>
<select id="caseId" aria-label="Ca và lần thử"></select><button id="next">Tiếp theo</button></section>
<small id="source"></small><h2 id="question"></h2><pre id="answer"></pre><div id="refs"></div>
<section><select id="vote" aria-label="Thẩm định"><option value="">Chưa chấm</option><option>Đạt</option><option>Không đạt</option></select><button id="download">Tải điểm CSV</button></section>
<meter id="progress" min="0"></meter><span id="summary"></span></main>
<p><a href="kiem-thu.md">Phương pháp</a> · <a href="ai-online.csv">Dữ liệu trực tuyến</a> · <a href="ai-offline.csv">Dữ liệu cục bộ</a></p>
<script>
const data='''+body+''';
const $=id=>document.getElementById(id);
const key="review-'''+hashlib.sha256(body.encode()).hexdigest()[:16]+'''";
const scores=JSON.parse(localStorage.getItem(key)||"{}");
const rows=()=>data[$("mode").value];
const marks=()=>rows().map((r,i)=>scores[$("mode").value+"-"+i]||r[9]);
function render(){
 const i=$("caseId").selectedIndex,r=rows()[i],s=marks();
 $("question").textContent=r[3];
 $("source").textContent=r[2]+" · "+r[4]+" · "+r[5]+" ms · "+(r[6]==="1"?"Đạt tự động":"Cần xem lại");
 const answer=JSON.parse(r[8]);
 $("answer").textContent=typeof answer==="string"?answer:JSON.stringify(answer,null,2);
 $("refs").replaceChildren();
 for(const id of JSON.parse(r[7])){
   const p=data[2][id];if(!p)continue;
   const d=document.createElement("details"),title=document.createElement("summary");
   title.textContent="#"+id+" · "+p[0]+" · "+p[1].toLocaleString("vi-VN")+" đ";
   d.append(title,p[2].join(" • "));$("refs").append(d);
 }
 $("vote").value=s[i];$("progress").max=s.length;$("progress").value=s.filter(Boolean).length;
 $("summary").textContent="Đã chấm "+s.filter(Boolean).length+"/"+s.length+" lượt · Đạt "+s.filter(v=>v==="Đạt").length+" lượt";
}
function reset(){$("caseId").replaceChildren(...rows().map(r=>new Option("Ca "+r[0]+" · Lần "+r[1])));render()}
$("caseId").onchange=render;$("mode").onchange=reset;
$("next").onclick=()=>{$("caseId").selectedIndex=($("caseId").selectedIndex+1)%rows().length;render()};
$("vote").onchange=()=>{scores[$("mode").value+"-"+$("caseId").selectedIndex]=$("vote").value;localStorage.setItem(key,JSON.stringify(scores));render()};
$("download").onclick=()=>{
 const csv=["Ca,Lần,Nguồn,Thẩm định thủ công",...marks().map((v,i)=>[rows()[i][0],rows()[i][1],rows()[i][4],v].join(","))];
 const a=document.createElement("a");a.href=URL.createObjectURL(new Blob(["\\ufeff"+csv.join("\\r\\n")],{type:"text/csv"}));a.download="tham-dinh-"+$("mode").value+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};reset();
</script></html>''',encoding="utf8")


if __name__ == "__main__":
    main()
