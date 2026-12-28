"""Local image review server. Open http://127.0.0.1:8765."""
import base64
import json
import mimetypes
import secrets
import shutil
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import unquote, urlsplit

import requests

from fetch_product_images import (
    ROOT, CANDIDATES, MAX_BYTES, apply_image, candidate_path, download,
    fetch_candidates, main_path, products, review_keys, search_query, verified_candidate,
    candidate_metadata, read_json, verified_main, model_keyword, slot_path, change_gallery,
    collage, combo_components,
)
from trim_product_images import normalize_product_image_bytes

HOST = "127.0.0.1"
PORT = 8765
TOKEN = secrets.token_urlsafe(32)

PAGE = """<!doctype html>
<html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Duyệt ảnh | Đức Anh Tech</title>
<style>
*{box-sizing:border-box}body{font:15px system-ui,sans-serif;background:#f3f5f8;color:#182432;margin:0}
header{position:sticky;top:0;z-index:2;background:#fff;border-bottom:1px solid #dce2ea;padding:18px 4%;display:flex;align-items:center;gap:16px;flex-wrap:wrap}
h1{font-size:23px;margin:0}#summary{color:#526173;margin-right:auto}main{max-width:1450px;margin:24px auto;padding:0 22px;display:grid;gap:16px}
article{background:white;border:1px solid #dce2ea;border-radius:14px;padding:18px;display:grid;grid-template-columns:minmax(210px,1fr) minmax(360px,2fr);gap:18px}
h2{font-size:17px;margin:8px 0 14px;line-height:1.5}.sku{font-weight:700;color:#1166a9}.reviewed{color:#167149;font-weight:600}
.photos{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.photo{display:flex;flex-direction:column;gap:7px;text-align:center;color:#42536a;font-size:13px;position:relative}
.frame{width:100%;aspect-ratio:1;background:#f3f5f8;border:1px solid #dce2ea;border-radius:8px;display:grid;place-items:center;overflow:hidden}
.frame img{width:100%;height:100%;object-fit:contain;background:white}.frame span{padding:8px}.photo.active .frame{border:3px solid #e11d48;box-shadow:0 0 0 2px #ffe4e6}.photo.active .slot-label{color:#b42318;font-weight:700}
button,input{font:inherit;border:1px solid #cbd5e1;border-radius:7px;padding:9px 11px}button{background:white;cursor:pointer;font-weight:600;color:#155582}button:hover{background:#ecf5ff}button:disabled{opacity:.5;cursor:wait}
.photo button{border:0;padding:0;background:transparent}.photo button:hover .frame{outline:2px solid #1677c5}
.photo .remove-slot{position:absolute;right:6px;top:6px;z-index:1;background:#fff;color:#b42318;border:1px solid #fecdd3;width:26px;height:26px;border-radius:50%;font-size:20px;line-height:1}.photo .promote-slot{border:1px solid #cbd5e1;padding:6px;background:#fff;font-size:12px}.progress{display:inline-block;margin-left:10px;background:#eef4fa;padding:4px 9px;border-radius:8px;color:#526173;font-weight:700}.progress.complete{background:#dcfce7;color:#167149}.suggestions{margin-top:12px}.suggestions>span{font-size:13px;color:#526173}.suggestion-row{display:flex;gap:8px;margin-top:6px}.suggestion-row .photo{width:86px;flex:none}
.actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}.actions form{display:flex;gap:6px;flex:1;min-width:0}.actions input{min-width:0;flex:1}.status{min-height:20px;color:#526173;font-size:13px;margin:10px 0 0}.error{color:#b42318}.danger{color:#b42318}
.search-links{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}.search-links a{display:inline-block;padding:7px 10px;border:1px solid #cbd5e1;border-radius:7px;color:#155582;text-decoration:none;font-size:13px;font-weight:600}.search-links a:hover{background:#ecf5ff}
.paste-zone{display:block;width:100%;margin-top:12px;padding:16px 12px;border:2px dashed #8caac8;background:#f2f7ff;color:#155582;text-align:center;line-height:1.5}.paste-zone:hover,.paste-zone:focus,.paste-zone.dragging{outline:2px solid #1677c5;outline-offset:2px;background:#e5f1ff}.paste-zone small{display:block;font-weight:400;color:#526173}.success{color:#167149;font-weight:600}#notice{min-height:20px;font-size:13px}
@media(max-width:850px){article{grid-template-columns:1fr}}
</style></head><body><header><h1>Đức Anh Tech · Duyệt ảnh</h1><span id="summary">Đang tải…</span><input id="filter" placeholder="Tìm SKU / sản phẩm" aria-label="Tìm sản phẩm"><select id="galleryFilter" aria-label="Lọc tiến độ ảnh"><option value="all">Tất cả</option><option value="empty">Chưa có ảnh nào (0/3)</option><option value="incomplete">Chưa đủ 3 ảnh (&lt; 3/3)</option><option value="complete">Đã đủ 3/3</option></select><label><input type="checkbox" id="autoHide" checked> Tự ẩn món đủ 3/3</label><button id="combineAll">Tự ghép ảnh 8 Combo</button><button class="danger" id="cleanup">Dọn ảnh tạm</button><span id="notice" class="success" role="status" aria-live="polite"></span></header><main id="grid"></main>
<script>
const token = "__TOKEN__";
const grid = document.querySelector("#grid");
const summary = document.querySelector("#summary");
let rows = [];
const saved = new Map();
const selectedSlots = new Map();
const autoFill = new Set();
const notice = document.querySelector("#notice");
async function api(path, payload) {
  const options = payload === undefined ? {} : {method:"POST",headers:{"Content-Type":"application/json","X-Review-Token":token},body:JSON.stringify(payload)};
  const res = await fetch(path,options);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Thao tác thất bại");
  return data;
}
function node(tag, text, cls) {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (cls) el.className = cls;
  return el;
}
function photo(url, label, onClick, source) {
  const box = node("div",undefined,"photo" + (onClick ? "" : " current"));
  const frame = node("div",undefined,"frame");
  if (url) {
    const img = node("img"); img.alt = label; img.loading = "lazy"; img.referrerPolicy = "no-referrer";
    img.onerror = () => frame.replaceChildren(node("span","Không có ảnh"));
    img.src = url; frame.append(img);
  } else frame.append(node("span","Chưa có ảnh"));
  if (onClick && url) {
    const btn = node("button"); btn.type = "button"; btn.title = source?.title || "Áp dụng " + label;
    btn.append(frame); btn.onclick = onClick; box.append(btn);
  } else box.append(frame);
  box.append(node("span",label)); if (source) box.append(node("span",source.source === "collage" ? "Ảnh ghép" : source.source)); return box;
}
function render() {
  const filter = document.querySelector("#filter").value.toLocaleLowerCase();
  const galleryFilter = document.querySelector("#galleryFilter").value;
  const autoHide = document.querySelector("#autoHide").checked;
  const total = rows.reduce((sum,r)=>sum+r.count,0);
  summary.textContent = rows.length + " sản phẩm · " + total + "/" + rows.length*3 + " ảnh · " + rows.filter(r=>r.count===3).length + " đủ 3/3";
  grid.replaceChildren();
  function matchesFilter(row) {
    if (galleryFilter === "all") return true;
    if (galleryFilter === "complete") return row.count === 3;
    if (!autoHide && saved.has(row.sku)) return true;
    if (galleryFilter === "empty") return row.count === 0 || (autoFill.has(row.sku) && saved.has(row.sku) && row.count < 3);
    return row.count < 3;
  }
  for (const row of rows.filter(r=>matchesFilter(r) && (r.sku+" "+r.name).toLocaleLowerCase().includes(filter))) {
    const article = node("article"); article.id = row.sku;
    const info = node("div"); info.append(node("span",row.sku,"sku"),node("span",row.count+"/3","progress"+(row.count===3?" complete":"")),node("h2",row.name));
    const status = node("p",saved.get(row.sku)||"",saved.has(row.sku)?"status success":"status"); status.setAttribute("role","status"); info.append(status);
    const right = node("div"), photos = node("div",undefined,"photos"), actions = node("div",undefined,"actions");
    let busy = false;
    function firstEmpty(product) { const index=product.slots.findIndex(url=>!url); return index<0?null:index+1; }
    let activeSlot=selectedSlots.get(row.sku) || firstEmpty(row) || 1;
    const activeLabel=node("p","","status");
    function selectSlot(slot, automatic=false) {
      activeSlot=slot;selectedSlots.set(row.sku,slot);
      if (automatic) autoFill.add(row.sku); else autoFill.delete(row.sku);
      photos.querySelectorAll(".official-slot").forEach(el=>el.classList.toggle("active",Number(el.dataset.slot)===slot));
      photos.querySelectorAll(".slot-target").forEach(el=>el.setAttribute("aria-pressed",Number(el.dataset.slot)===slot?"true":"false"));
      activeLabel.textContent="Đang chọn: Ảnh "+slot+(automatic?" · Tự điền ô trống tiếp theo":"");
    }
    async function run(action, extra) {
      if (busy) return;
      busy = true; article.querySelectorAll("button,input").forEach(el=>el.disabled=true);
      status.className="status"; status.textContent="Đang xử lý…";
      try {
        const result = await api("/action",{sku:row.sku,action,slot:activeSlot,...extra});
        const nextSku = article.nextElementSibling?.id;
        const index = rows.findIndex(r=>r.sku===row.sku); rows[index]=result.product;
        if (action !== "search") {
          saved.set(row.sku,result.message);
          notice.textContent = row.sku + " · " + result.message;
          if (action === "promote") {autoFill.delete(row.sku);selectedSlots.set(row.sku,1);}
          else if (autoFill.has(row.sku)) selectedSlots.set(row.sku, firstEmpty(result.product) || 1);
        }
        render();
        const updated = document.getElementById(row.sku);
        if (action === "search" && updated) updated.querySelector(".status").textContent = result.message;
        else if (updated && autoFill.has(row.sku)) updated.querySelector(".paste-zone")?.focus({preventScroll:true});
        else if (updated) updated.querySelector(`.slot-target[data-slot="${selectedSlots.get(row.sku)||activeSlot}"]`)?.focus({preventScroll:true});
        else if (nextSku) document.getElementById(nextSku)?.querySelector(".paste-zone")?.focus({preventScroll:true});
      } catch (err) {status.className="status error";status.textContent=err.message;}
      finally {busy=false;article.querySelectorAll("button,input").forEach(el=>el.disabled=false);}
    }
    row.slots.forEach((url,i)=>{
      const slot=i+1, label=slot===1?"Ảnh 1 (Chính)":"Ảnh "+slot;
      const box=node("div",undefined,"photo official-slot");box.dataset.slot=slot;
      const target=node("button",undefined,"slot-target");target.type="button";target.dataset.slot=slot;target.setAttribute("aria-label",label+" · Chọn để dán ảnh");
      const frame=node("div",undefined,"frame");
      if (url) {const img=node("img");img.src=url;img.alt=label;img.loading="lazy";frame.append(img);} else frame.append(node("span","Chưa có ảnh"));
      target.append(frame,node("span",label,"slot-label"));
      target.onclick=()=>{selectSlot(slot);target.focus();};
      target.receiveImage=transfer=>{selectSlot(slot);receiveImage(transfer,slot);};
      target.ondragover=e=>{e.preventDefault();e.dataTransfer.dropEffect="copy";};
      target.ondrop=e=>{e.preventDefault();selectSlot(slot);target.focus();receiveImage(e.dataTransfer,slot);};
      box.append(target);
      if (url) {
        const remove=node("button","×","remove-slot");remove.title="Xóa "+label;remove.setAttribute("aria-label",remove.title);
        remove.onclick=()=>{if(confirm("Xóa riêng "+label+" của "+row.sku+"?"))run("delete",{slot});};box.append(remove);
        if(slot>1){const promote=node("button","Đặt làm chính","promote-slot");promote.onclick=()=>run("promote",{slot});box.append(promote);}
      }
      photos.append(box);
    });
    selectSlot(activeSlot,autoFill.has(row.sku));
    const suggestions=node("div",undefined,"suggestions");
    if(row.candidates.some(Boolean)) {
      suggestions.append(node("span","Ảnh gợi ý có sẵn (bấm để đưa vào ô đang chọn)"));
      const strip=node("div",undefined,"suggestion-row");
      row.candidates.forEach((url,i)=>{if(url)strip.append(photo(url,"#"+(i+1),()=>run("pick",{number:i+1,slot:activeSlot}),row.candidate_info[i]));});suggestions.append(strip);
    }
    const links = node("div",undefined,"search-links");
    const query = encodeURIComponent(row.keyword);
    for (const [label, href] of [
      ["Google Ảnh", "https://www.google.com/search?tbm=isch&q=" + query],
      ["Shopee", "https://shopee.vn/search?keyword=" + query],
      ["GearVN", "https://gearvn.com/search?type=product&q=" + query],
    ]) {
      const link = node("a",label); link.href=href; link.target="_blank"; link.rel="noopener noreferrer"; links.append(link);
    }
    info.append(links);
    function inputError(message) {
      status.className="status error"; status.textContent=message;
    }
    function sendFile(selected, slot=activeSlot) {
      if (busy || !selected) return;
      if (selected.size > 15*1024*1024) return inputError("File vượt quá 15 MB");
      const reader = new FileReader();
      reader.onload=()=>run("upload",{value:reader.result.split(",")[1],slot});
      reader.onerror=()=>inputError("Không đọc được file ảnh");
      reader.readAsDataURL(selected);
    }
    function receiveImage(transfer, slot=activeSlot) {
      if (busy || !transfer) return;
      const clipboardImage = Array.from(transfer.items || []).find(item=>item.kind==="file" && item.type.startsWith("image/"));
      const fileImage = clipboardImage?.getAsFile() || Array.from(transfer.files || []).find(item=>!item.type || item.type.startsWith("image/"));
      if (fileImage) return sendFile(fileImage,slot);
      const uri = transfer.getData("text/uri-list").split(/\\r?\\n/).find(line=>line.trim() && !line.startsWith("#"));
      const value = (uri || transfer.getData("text/plain")).trim();
      if (/^https?:\\/\\//i.test(value)) return run("url",{value,slot});
      const dataImage = value.match(/^data:image\\/[^;,]+;base64,([a-z0-9+/=\\s]+)$/i);
      if (dataImage) return run("upload",{value:dataImage[1].replace(/\\s/g,""),slot});
      inputError("Hãy dán ảnh, URL ảnh trực tiếp hoặc kéo thả file ảnh.");
    }
    const paste = node("button","Click vào đây rồi Ctrl + V để dán ảnh liên tiếp","paste-zone");
    paste.type="button"; paste.append(node("small","Tự điền ô trống theo thứ tự 1 → 2 → 3"));
    function autoReceive(transfer) {const next=firstEmpty(row);if(!next)return inputError("Đã đủ 3 ảnh. Chọn một ô để thay ảnh.");selectSlot(next,true);receiveImage(transfer,next);}
    paste.onclick=()=>{const next=firstEmpty(row);if(next)selectSlot(next,true);paste.focus();};
    paste.receiveImage=autoReceive;
    paste.ondragover=e=>{e.preventDefault(); e.dataTransfer.dropEffect="copy"; paste.classList.add("dragging");};
    paste.ondragleave=()=>paste.classList.remove("dragging");
    paste.ondrop=e=>{e.preventDefault();paste.classList.remove("dragging");paste.focus();autoReceive(e.dataTransfer);};
    function form(placeholder, label, action, initial) {
      const f = node("form"), input = node("input"), btn = node("button",label);
      input.placeholder=placeholder;input.required=true;input.value=initial||"";btn.type="submit";
      f.append(input,btn);f.onsubmit=e=>{e.preventDefault();run(action,{value:input.value.trim()});};return f;
    }
    actions.append(form("Dán URL ảnh","Áp dụng URL","url"));
    const file = node("input");file.type="file";file.accept="image/*";file.hidden=true;
    const upload=node("button","Chọn file ảnh");upload.onclick=()=>file.click();
    file.onchange=()=>sendFile(file.files[0]);
    actions.append(upload,file);
    if (row.category === "combo-setup") {
      const combine = node("button","Ghép ảnh combo"); combine.onclick=()=>run("search",{value:row.sku}); actions.append(combine);
    } else actions.append(form("Từ khóa tùy chỉnh","Tải lại tìm kiếm","search",row.query));
    right.append(photos,activeLabel,paste,actions,suggestions);article.append(info,right);grid.append(article);
  }
}
document.querySelector("#filter").oninput=render;
document.querySelector("#galleryFilter").onchange=render;
document.querySelector("#autoHide").onchange=render;
document.addEventListener("paste",e=>{
  const paste=document.activeElement?.closest(".paste-zone,.slot-target");
  if (paste) {e.preventDefault();paste.receiveImage(e.clipboardData);}
});
document.querySelector("#combineAll").onclick=async()=>{
  const button=document.querySelector("#combineAll");
  button.disabled=true;
  notice.textContent="Đang ghép ảnh combo…";
  try {
    const result=await api("/combine-all",{});
    rows=result.products;
    for(const entry of result.results) if(entry.ok) saved.set(entry.sku,entry.message);
    notice.textContent=result.results.map(entry=>entry.sku+": "+entry.message).join(" | ");
    render();
  } catch(e){notice.textContent=e.message;}
  finally{button.disabled=false;}
};
document.querySelector("#cleanup").onclick=async()=>{
  if(!confirm("Xóa toàn bộ ảnh ứng viên tạm? Ảnh đã áp dụng và đánh dấu duyệt vẫn được giữ."))return;
  try{await api("/cleanup",{});rows=await api("/products");render();}catch(e){alert(e.message);}
};
api("/products").then(data=>{rows=data;render();}).catch(e=>summary.textContent=e.message);
</script></body></html>"""


def save_picked_image(product, data, *, slot=1, canonical=False):
    """Chuẩn hóa và tự động cắt gọn viền trắng thừa trước khi lưu ảnh."""
    if len(data) > MAX_BYTES:
        raise ValueError("Ảnh vượt quá 15 MB")
    trimmed, changed = normalize_product_image_bytes(data)
    payload = trimmed if (changed or not canonical) else data
    return apply_image(product, payload, manual=True, canonical=True, slot=slot)


def local_url(path, product, slot):
    if not path.is_file():
        return None
    return f'/photo/{product["sku"]}/{slot}?t={path.stat().st_mtime_ns}'


def current_path(product):
    value = product["image"] or product["image_url"] or ""
    parsed = urlsplit(value)
    if parsed.scheme or parsed.netloc:
        return None
    root = (ROOT / "frontend").resolve()
    path = (root / unquote(parsed.path).lstrip("/")).resolve()
    if path.is_relative_to(root / "images") and path.is_file():
        return path
    return None


def describe(product):
    path = current_path(product)
    value = product["image"] or product["image_url"] or ""
    current = local_url(path, product, "current") if path else value if urlsplit(value).scheme in ("http", "https") else None
    metadata = read_json(candidate_metadata(product))
    valid = [verified_candidate(product, n, metadata) for n in (1, 2, 3)]
    slots = [local_url(slot_path(product, n), product, f"slot-{n}") for n in (1, 2, 3)]
    return {
        "sku": product["sku"], "name": product["name"], "category": product["category"], "query": search_query(product), "keyword": model_keyword(product),
        "local": path == main_path(product) and verified_main(product),
        "reviewed": product["sku"] in review_keys(),
        "current": current,
        "slots": slots,
        "count": sum(url is not None for url in slots),
        "candidates": [local_url(candidate_path(product, n), product, n) if valid[n - 1] else None for n in (1, 2, 3)],
        "candidate_info": [metadata.get(str(n)) if valid[n - 1] else None for n in (1, 2, 3)],
    }


class Handler(BaseHTTPRequestHandler):
    def respond(self, content, content_type, status=200):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(content)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(content)

    def json(self, data, status=200):
        self.respond(json.dumps(data, ensure_ascii=False).encode("utf-8"), "application/json; charset=utf-8", status)

    def allowed_host(self):
        return self.headers.get("Host") == f"{HOST}:{PORT}"

    def do_GET(self):
        if not self.allowed_host():
            return self.json({"error": "Host không hợp lệ"}, 403)
        try:
            route = urlsplit(self.path).path
            if route == "/":
                return self.respond(PAGE.replace("__TOKEN__", TOKEN).encode("utf-8"), "text/html; charset=utf-8")
            if route == "/products":
                return self.json([describe(p) for p in products()])
            parts = route.split("/")
            if len(parts) == 4 and parts[1] == "photo" and parts[3] in ("current", "1", "2", "3", "slot-1", "slot-2", "slot-3"):
                product = next((p for p in products() if p["sku"] == parts[2]), None)
                if product:
                    if parts[3] == "current":
                        path = current_path(product)
                    elif parts[3].startswith("slot-"):
                        path = slot_path(product, int(parts[3][-1]))
                    else:
                        path = candidate_path(product, int(parts[3]))
                    if path and path.is_file():
                        mime = mimetypes.guess_type(path.name)[0]
                        if mime in ("image/jpeg", "image/png", "image/webp", "image/gif"):
                            return self.respond(path.read_bytes(), mime)
            self.json({"error": "Không tìm thấy"}, 404)
        except Exception as exc:
            self.json({"error": str(exc)}, 500)

    def do_POST(self):
        if not self.allowed_host() or self.headers.get("X-Review-Token") != TOKEN:
            return self.json({"error": "Yêu cầu không hợp lệ"}, 403)
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= MAX_BYTES * 4 // 3 + 4096:
                raise ValueError("Dữ liệu quá lớn hoặc rỗng")
            body = json.loads(self.rfile.read(size))
            if self.path == "/cleanup":
                if CANDIDATES.exists():
                    if CANDIDATES.resolve() != ROOT.resolve() / "scripts" / "image_candidates":
                        raise ValueError("Thư mục ứng viên không hợp lệ")
                    shutil.rmtree(CANDIDATES)
                return self.json({"message": "Đã dọn ảnh tạm"})
            if self.path == "/combine-all":
                rows = products()
                results = []
                for product in rows:
                    if product["category"] != "combo-setup":
                        continue
                    sku = product["sku"]
                    try:
                        _, missing = combo_components(product, rows)
                        if missing:
                            raise ValueError("Thiếu Ảnh 1: " + ", ".join(missing))
                        data = collage(product, rows)
                        save_picked_image(product, data, slot=1)
                        results.append({"sku": sku, "ok": True, "message": "Đã lưu Ảnh 1"})
                    except Exception as exc:
                        results.append({"sku": sku, "ok": False, "message": str(exc)})
                return self.json({"products": [describe(p) for p in products()], "results": results})
            if self.path != "/action":
                return self.json({"error": "Không tìm thấy"}, 404)
            rows = products()
            product = next((p for p in rows if p["sku"] == body.get("sku")), None)
            if not product:
                raise ValueError("SKU không tồn tại")
            action = body.get("action")
            slot = body.get("slot", 1)
            if type(slot) is not int or slot not in (1, 2, 3):
                raise ValueError("Ô ảnh không hợp lệ")
            message = "Đã lưu ảnh"
            with requests.Session() as session:
                if action == "pick" and body.get("number") in (1, 2, 3):
                    if not verified_candidate(product, body["number"]):
                        raise ValueError("Ứng viên chưa có thông tin xác thực model")
                    save_picked_image(product, candidate_path(product, body["number"]).read_bytes(), slot=slot, canonical=True)
                elif action == "url":
                    save_picked_image(product, download(body["value"], session, strict_dimensions=False), slot=slot, canonical=True)
                elif action == "upload":
                    save_picked_image(product, base64.b64decode(body["value"], validate=True), slot=slot)
                elif action == "delete":
                    change_gallery(product, slot, "delete")
                    message = f"Đã xóa Ảnh {slot}"
                elif action == "promote":
                    change_gallery(product, slot, "promote")
                    message = "Đã đặt làm ảnh chính"
                elif action == "search":
                    query = str(body.get("value", "")).strip()
                    if not 0 < len(query) <= 250:
                        raise ValueError("Nhập từ khóa từ 1 đến 250 ký tự")
                    count = fetch_candidates(product, rows, session, query=query, refresh=True)
                    return self.json({"product": describe(product), "message": f"Hiện có {count}/3 ảnh ứng viên; chọn ảnh để áp dụng."})
                else:
                    raise ValueError("Thao tác không hợp lệ")
            self.json({"product": describe(product), "message": message})
        except Exception as exc:
            self.json({"error": str(exc)}, 400)


if __name__ == "__main__":
    print(f"Mở http://{HOST}:{PORT} để duyệt ảnh. Ctrl+C để dừng.", flush=True)
    with HTTPServer((HOST, PORT), Handler) as server:
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
