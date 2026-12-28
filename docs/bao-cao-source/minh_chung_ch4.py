"""Lập mục tra cứu ngoại tuyến từ kết quả thực nghiệm trong minh-chung-ch4."""
from pathlib import Path
from html import escape as h
import json
import csv

D = Path(__file__).resolve().parent / 'minh-chung-ch4'
cases = json.loads((D / 'ket-qua.json').read_text('utf8'))
trace = json.loads((D / 'DA1001.json').read_text('utf8'))

def data(filename):
    with (D / filename).open(encoding='utf-8-sig', newline='') as f:
        return list(csv.reader(f))[1:]

checks, replay = data('doi-chieu-180.csv'), data('hoi-quy-phoi-bo.csv')
assert len(cases) == 20 and all(r['pass'] for r in cases)
assert len(checks)==180 and len(replay)==18 and all(r[8]=='Khớp' for r in replay)
assert trace['http']==200 and trace['after']['order']['stock']==32
assert (D / 'kiem-thu-python.txt').read_text(encoding='utf-8-sig').count(' ... ok')==61

def pre(obj):
    return '<pre>'+h(obj if isinstance(obj,str) else json.dumps(obj,indent=2,ensure_ascii=False))+'</pre>'

def jpg(name, caption):
    assert (D / (name+'.jpg')).is_file()
    return f'<a class="photo" href="{name}.jpg" target="_blank"><img loading="lazy" alt="{h(caption)}" src="{name}.jpg"><span>{h(caption)} &#8599;</span></a>'

parts = ['''<!doctype html>
<html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Minh chứng Chương 4 | Đức Anh Tech</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#f3f6f7;color:#112c3b;font:16px/1.55 "Segoe UI",sans-serif}
header{background:#112e40;color:#fff;padding:40px 0 24px} main,.wrap{width:min(1090px,92%);margin:auto}
h1,h2,h3{line-height:1.3}h1{letter-spacing:-.03em;margin:.25em 0}h2{margin:0 0 .4em}
header p{max-width:780px;color:#d7e5ec}header small{letter-spacing:.12em;font-weight:700;color:#77ddc6}
nav,.files{display:flex;gap:12px 22px;flex-wrap:wrap}
a{color:#076657;text-underline-offset:3px;font-weight:600}nav a{color:#fff}
section{margin:30px 0;background:white;padding:clamp(14px,3vw,30px);border:1px solid #dbe3e5;border-radius:14px}
section p{max-width:890px}summary{cursor:pointer;padding:13px 2px;line-height:1.45}
summary:hover{background:#f3fcfa}details{border-top:1px solid #d7e4e6}
.grid,.grid2{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin:16px 0}
.grid2{grid-template-columns:repeat(2,minmax(0,1fr))}
img{display:block;width:100%;aspect-ratio:1.6;object-fit:contain;border:1px solid #dae1e6;border-radius:5px}
.photo span{display:block;margin-top:5px;font-size:14px}.tag{font-weight:600;color:#006551;background:#e2f6ed;display:inline-block;padding:2px 8px;margin:0 8px 0 2px;border-radius:6px}
.bad{background:#fff0dc;color:#84420e}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:14px/1.55 Consolas,monospace;background:#eff4f8;padding:16px;border-radius:8px;margin:6px 0 20px}
aside{border-left:4px solid #268171;padding:10px 18px;background:#edf7f5;margin:20px 0}
input,select{border:1px solid #8ca5b2;background:#fff;padding:9px;color:inherit;font:inherit;border-radius:6px;max-width:100%}
label{display:inline-block;margin:4px 14px 8px 0}#count{font-weight:600}.files{margin:18px 0}
footer{margin:20px 0 50px}a:focus-visible,summary:focus-visible{outline:3px solid #169e8e}
@media(max-width:710px){.grid,.grid2{grid-template-columns:1fr}h1{font-size:1.75rem}h2{font-size:1.3rem}section{margin:15px 0}body{font-size:15px}}
</style></head>
<body id="top"><header><div class="wrap"><small>TIỂU LUẬN TỐT NGHIỆP &nbsp; / &nbsp; ĐỨC ANH TECH</small>
<h1>Minh chứng Chương 4</h1>
<p>Phiên kiểm thử ngày 27/12/2026 và kết quả đối chiếu hai nhật ký tư vấn đã lưu. Mở từng ca để xem ảnh gốc và dữ liệu dùng để kiểm tra.</p>
<nav><a href="#order">Đơn DA1001</a><a href="#web">20 ca chức năng</a><a href="#local">18 lượt hồi quy</a><a href="#ai">180 phản hồi</a></nav></div></header>
<main><section id="order"><h2>Đơn DA1001 từ thẻ tư vấn đến khi hủy</h2>
<p>Khách hỏi mua chuột dưới 500.000 đồng. Trợ lý cục bộ gợi ý DAT-11 với giá 390.000 đồng. Sáu ảnh sau được chụp trong cùng phiên thử, theo thứ tự thao tác.</p><div class="grid">''']
add=parts.append
for name,caption in [('chat','1. Gợi ý từ trợ lý'),('detail','2. Xem chi tiết DAT-11'),('checkout','3. Chọn nhận tại quầy'),('orders','4. Đơn chờ xác nhận'),('before','5. Trước khi hủy'),('after','6. Sau khi hủy')]:
    add(jpg(name,caption))
add('''</div><aside>Tồn kho thay đổi từ 32 xuống 31 rồi trở về 32 chiếc. Đơn chưa hoàn tất. Sau khi hủy, lượt mở thẻ và thêm vào giỏ vẫn được ghi nhận.</aside>
<details><summary>Đối chiếu trạng thái đơn, tồn kho và chỉ số tư vấn</summary>
<div class="grid2"><div>Trước khi hủy'''+pre(trace['before'])+'</div><div>Sau khi hủy'+pre(trace['after'])+'</div></div></details>')
add('''<a href="DA1001.json">Xem bản ghi DA1001</a></section>
<section id="web"><h2>20 ca trên Chrome và PostgreSQL</h2>
<p>Phụ lục 5 ghi lại các ca chạy tuần tự qua FastAPI trên dữ liệu thử. DA1004 và DA1005 được tạo qua API. CN10 và CN17 thay đổi dữ liệu để mô phỏng thiếu hàng và hết hạn. Giao dịch thanh toán, hoàn tiền đều là mô phỏng.</p>
<div class="files"><a href="ket-qua.json">Dữ liệu 20 ca</a><a href="kiem-thu-python.txt">Kết quả 61 bài Python</a><a href="../kiem_thu_giao_dien.py">Mã kiểm thử giao diện</a></div>''')
extras = {'CN09':[('CN09-gio','Giỏ hai chiếc')], 'CN11':[('CN11-giao','Giao tại Hà Nội'),('CN11-quay','Nhận tại quầy')], 'CN17':[('CN17-tao','Tạo phiếu')], 'CN19':[('CN19-cho','Chờ xử lý')]}
for r in cases:
    code=r['case']
    add(f'<details><summary><span class="tag">{code} · Đạt</span>{h(r["action"])}</summary>')
    add('<p><b>Kỳ vọng</b> &nbsp;'+h(r['expected'])+'</p><small>'+h(r['time'])+'</small><div class="grid">')
    for name,label in extras.get(code,[])+[(code,'Ảnh kết quả '+code)]:
        add(jpg(name,label))
    add('</div><div class="grid2"><div><b>Giao diện</b>'+pre(r['ui'])+'</div><div><b>Truy vấn dữ liệu</b>'+pre(r['db'])+'</div></div></details>')
add('''</section><section id="local"><h2>18 lượt kiểm tra hồi quy cục bộ</h2>
<p>Bảng 4.11 dùng sáu lượt mô phỏng từ mã và lời cũ, cùng 12 lượt kích hoạt dự phòng bằng danh sách trống. Danh mục đối chiếu được trích ngày 26/12/2026. Phép thử không gọi Gemini.</p>
<div class="files"><a href="hoi-quy-phoi-bo.csv">Tải bảng hồi quy CSV</a><a href="../catalog-2026-12-26.json">Danh mục 56 mã</a><a href="../doi_chieu_ch4.py">Mã đối chiếu</a></div>''')
for r in replay:
    add(f'<details><summary><span class="tag">Ca {r[0]} · Lần {r[1]}</span>{r[4]} · {int(r[7]):,} đ</summary>'.replace(',','.'))
    add('<p>Mã cũ &nbsp;'+h(r[5])+'<br>Mã mới &nbsp;'+h(r[6])+'</p><b>Lời trong nhật ký</b>'+pre(r[10])+'<b>Lời sau xử lý cục bộ</b>'+pre(r[9])+'</details>')
add('''</section><section id="ai"><h2>Đối chiếu 180 phản hồi đã lưu</h2>
<p>Bảng 4.12 xét từng nhóm theo tiêu chí riêng. Dấu “Lệch” bao gồm trường hợp thiếu lý do cho từng mẫu, tên ngoài thẻ và mô tả thừa món trong bộ phụ kiện. Kết quả không thay thế việc thẩm định từng nhận định kỹ thuật.</p>
<div class="files"><a href="doi-chieu-180.csv">Tải bảng đối chiếu CSV</a><a href="../../ai-offline.csv">Nhật ký cục bộ</a><a href="../../ai-online.csv">Nhật ký bật Gemini</a></div>
<label>Kết quả <select id="status"><option value="">Tất cả</option><option>Lệch</option><option>Khớp</option></select></label>
<label>Tìm trong phản hồi <input type="search" id="q" placeholder="Ca 02, DAT-11, so sánh…"></label> <span id="count" aria-live="polite"></span>
<div id="answers">''')
for r in checks:
    tag = 'tag bad' if r[8]=='Lệch' else 'tag'
    add(f'<details data-status="{r[8]}"><summary><span class="{tag}">{r[8]}</span>Ca {int(r[1]):02} · Lần {r[2]} · {h(r[0])} · {h(r[3])}</summary>')
    add('<p><b>'+h(r[4])+'</b> &nbsp; '+h(r[6])+'<br>Nguồn phản hồi &nbsp; '+h(r[5])+'</p><p>'+h(r[7])+'</p><aside>'+h(r[9])+'</aside>')
    if r[10]:add('<p>'+h(r[10])+'</p>')
    add(pre(json.loads(r[11]))+'</details>')
add('''</div></section><footer><a href="#top">Về đầu trang ↑</a></footer></main>
<script>
const result=document.getElementById('status'), q=document.getElementById('q'), rows=[...document.querySelectorAll('#answers details')];
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').replace(/đ/g,'d');
const values=rows.map(r=>norm(r.textContent));
function apply(){
 let count=0;
 rows.forEach((r,i)=>{r.hidden=(result.value!==''&&r.dataset.status!==result.value)||!values[i].includes(norm(q.value.trim()));if(!r.hidden)count++});
 document.getElementById('count').textContent=count+' / '+rows.length+' lượt';
}
q.addEventListener('input',apply);result.addEventListener('change',apply);apply();
</script></body></html>''')
(D/'index.html').write_text('\n'.join(parts),encoding='utf8')

