// Keep personal lists separate on shared browsers, including guest sessions.
// Logged-in users sync favorites ("likes") with PostgreSQL across devices.
window.installStoreTools = function ({user, open, toast, auth, reloadOrders, money, escape, colorDropdowns}) {
  const key = name => "dat_" + name + "_" + (user()?.id ?? "guest");
  const readRaw = storageKey => {
    try {
      const parsed = JSON.parse(localStorage.getItem(storageKey));
      return Array.isArray(parsed) ? parsed : [];
    } catch { return []; }
  };
  const read = name => readRaw(key(name));
  const save = (name, ids) => localStorage.setItem(key(name), JSON.stringify(ids));
  const buttons = document.getElementById("savedTools");
  const view = document.getElementById("savedItems");
  let current = "";
  let catalog = [];
  const labels = {likes:"♡ Yêu thích", recent:"Đã xem", alerts:"Chờ hàng"};
  const caption = (name, id) => name === "likes"
    ? (read(name).includes(id) ? "♥ Đã thích" : "♡ Yêu thích")
    : (read(name).includes(id) ? "Hủy thông báo" : "Báo khi có hàng");

  function getAuthToken() {
    return localStorage.getItem("dat_token") || "";
  }

  function syncLikeButtonsInDom() {
    const liked = new Set(read("likes"));
    document.querySelectorAll('[data-list-action="likes"]').forEach(btn => {
      const id = Number(btn.dataset.pid);
      const isLiked = liked.has(id);
      btn.textContent = isLiked ? "♥ Đã thích" : "♡ Yêu thích";
      btn.setAttribute("aria-pressed", String(isLiked));
    });
  }

  let syncSeq = 0;
  async function syncFavoritesWithServer() {
    const uid = user()?.id;
    const token = getAuthToken();
    if (!uid || !token) return;
    const seq = ++syncSeq;
    const guestLikes = readRaw("dat_likes_guest").map(Number).filter(n => n > 0);
    const localLikes = read("likes").map(Number).filter(n => n > 0);
    const toMerge = [...new Set([...guestLikes, ...localLikes])];
    try {
      const res = toMerge.length
        ? await fetch(window.API_BASE + "/api/favorites/sync", {
            method: "POST",
            headers: {"Content-Type": "application/json", Authorization: "Bearer " + token},
            body: JSON.stringify({product_ids: toMerge}),
          })
        : await fetch(window.API_BASE + "/api/favorites", {
            headers: {Authorization: "Bearer " + token},
            cache: "no-store",
          });
      if (!res.ok) return;
      const data = await res.json();
      if (seq !== syncSeq || user()?.id !== uid || !Array.isArray(data?.product_ids)) return;
      save("likes", data.product_ids);
      if (guestLikes.length) localStorage.removeItem("dat_likes_guest");
      draw();
      syncLikeButtonsInDom();
    } catch { /* Offline fallback: keep localStorage likes intact */ }
  }

  async function persistFavoriteChange(id, liked) {
    const uid = user()?.id;
    const token = getAuthToken();
    if (!uid || !token) return;
    try {
      const res = await fetch(window.API_BASE + "/api/favorites/" + Number(id), {
        method: liked ? "POST" : "DELETE",
        headers: {Authorization: "Bearer " + token},
      });
      if (!res.ok) return;
      const data = await res.json();
      if (user()?.id === uid && Array.isArray(data?.product_ids)) {
        save("likes", data.product_ids);
        draw();
        syncLikeButtonsInDom();
      }
    } catch { /* Keep optimistic local state when offline */ }
  }

  function draw() {
    buttons.replaceChildren();
    view.replaceChildren();
    for (const [name, title] of Object.entries(labels)) {
      const btn = document.createElement("button");
      btn.textContent = title + " (" + read(name).length + ")";
      btn.setAttribute("aria-expanded", current === name);
      btn.onclick = () => { current = current === name ? "" : name; draw(); };
      buttons.append(btn);
    }
    if (!current) return;
    for (const id of read(current)) {
      const item = catalog.find(p => p.id === id);
      const row = document.createElement("div");
      const link = document.createElement("button");
      link.textContent = item ? item.name + " · " + (item.stock ? money(item.price) : "Hết hàng") : "Không còn trong danh mục";
      link.disabled = !item;
      link.onclick = () => open(id);
      const del = document.createElement("button");
      del.textContent = "Bỏ";
      del.onclick = () => {
        save(current, read(current).filter(v => v !== id));
        draw();
        if (current === "likes") {
          syncLikeButtonsInDom();
          persistFavoriteChange(id, false);
        }
      };
      row.append(link, del);
      view.append(row);
    }
    if (!view.childElementCount) view.textContent = "Chưa có sản phẩm trong danh sách.";
  }

  function checkAlerts() {
    if (!catalog.length) return;
    const ready = catalog.filter(p => p.stock > 0 && read("alerts").includes(p.id));
    if (ready.length) {
      toast("Đã có hàng trở lại · " + ready.map(p => p.name).join(", "), "success");
      save("alerts", read("alerts").filter(id => !ready.some(p => p.id === id)));
    }
  }

  let refreshId = 0;
  const holdPicker = document.getElementById("holdProduct");
  const holdBox = document.getElementById("holdColors");
  const selectedHoldColors = () => Object.fromEntries(Array.from(
    holdBox.querySelectorAll("select[data-color-part]"), el => [el.dataset.colorPart, el.value]
  ).filter(([,id]) => id));
  function holdColors(ids = {}) {
    const product = catalog.find(p => String(p.id) === holdPicker.value);
    holdBox.innerHTML = product ? colorDropdowns(product, ids) : "";
  }
  holdPicker.addEventListener("change", () => holdColors());

  async function refresh() {
    const requestId = ++refreshId;
    try {
      const res = await fetch(window.API_BASE + "/api/products", {cache: "no-store"});
      if (!res.ok) return;
      const list = await res.json();
      if (requestId !== refreshId || !Array.isArray(list)) return false;
      catalog = list;
      const picker = document.getElementById("holdProduct");
      const previous = picker.value;
      picker.replaceChildren(new Option("Chọn sản phẩm còn hàng", ""));
      for (const p of catalog.filter(p => p.stock > 0)) picker.add(new Option(p.name, p.id));
      picker.value = previous;
      holdColors(selectedHoldColors());
      checkAlerts();
      draw();
      return true;
    } catch { toast("Chưa tải được danh mục giữ hàng.", "error"); }
  }

  document.addEventListener("click", e => {
    const btn = e.target.closest("[data-list-action]");
    if (!btn) return;
    const name = btn.dataset.listAction;
    const id = Number(btn.dataset.pid);
    const ids = read(name);
    const nowIncluded = !ids.includes(id);
    save(name, nowIncluded ? [id, ...ids] : ids.filter(v => v !== id));
    btn.textContent = caption(name, id);
    btn.setAttribute("aria-pressed", String(nowIncluded));
    if (name === "alerts" && nowIncluded) toast("Bạn sẽ được báo khi mở lại cửa hàng trên trình duyệt này.", "success");
    if (name === "likes") persistFavoriteChange(id, nowIncluded);
    draw();
  });

  document.addEventListener("change", e => {
    const form = e.target.closest("[data-service]");
    if (!form) return;
    const refundBox = form.querySelector(".refund-fields");
    if (!refundBox) return;
    const isRefund = form.elements.kind?.value === "refund";
    refundBox.hidden = !isRefund;
    const acctInput = form.elements.refund_account;
    const isBank = form.elements.refund_method?.value === "bank";
    if (acctInput) {
      acctInput.hidden = !isBank;
      acctInput.required = isRefund && isBank;
    }
  });

  document.addEventListener("submit", async e => {
    const form = e.target.closest("[data-service]");
    if (!form) return;
    e.preventDefault();
    const submit = form.querySelector("button");
    const fd = Object.fromEntries(new FormData(form));
    const payload = { kind: fd.kind, reason: fd.reason };
    if (fd.kind === "refund") {
      if (fd.refund_method === "store") {
        payload.refund_info = "Nhận tiền mặt tại Cửa hàng Thủ Đức";
      } else {
        const acct = String(fd.refund_account || "").trim();
        if (acct.length < 5) {
          toast("Vui lòng nhập Ngân hàng, Số tài khoản và Tên chủ tài khoản để nhận hoàn tiền.", "error");
          form.elements.refund_account?.focus();
          return;
        }
        payload.refund_info = "Chuyển khoản: " + acct;
      }
    }
    submit.disabled = true;
    try {
      const res = await fetch(window.API_BASE + "/api/orders/" + form.dataset.service + "/service", {
        method:"POST", headers:auth(form.dataset.service, {"Content-Type":"application/json"}),
        body:JSON.stringify(payload)
      });
      if (!res.ok) throw Error((await res.json()).detail);
      toast("Đã gửi yêu cầu hỗ trợ.", "success");
      reloadOrders();
    } catch (err) { toast(err.message, "error"); }
    finally { submit.disabled = false; }
  });

  window.addEventListener("dat-account", () => {
    current = "";
    checkAlerts();
    draw();
    syncFavoritesWithServer();
  });
  window.addEventListener("storage", () => { draw(); syncLikeButtonsInDom(); });
  window.addEventListener("focus", () => {
    if (read("alerts").length) refresh();
    if (user()?.id) syncFavoritesWithServer();
  });
  setInterval(() => {
    if (!document.hidden && read("alerts").length) refresh();
  }, 60000);
  draw();
  refresh();
  syncFavoritesWithServer();
  return {
    refresh, holdColors, selectedHoldColors,
    detail(p, policyTitle) {
      if (!catalog.some(item => item.id === p.id)) catalog.push(p);
      save("recent", [p.id,...read("recent").filter(id => id !== p.id)].slice(0,12));
      draw();
      const actions = p.stock > 0 ? ["likes"] : ["likes","alerts"];
      return '<div class="shop-tools">' + actions.map(name =>
        '<button type="button" data-list-action="'+name+'" data-pid="'+Number(p.id)+'" aria-pressed="'+read(name).includes(p.id)+'">'+caption(name,p.id)+'</button>'
      ).join("") + '<button type="button" data-shop-policy aria-haspopup="dialog" aria-controls="footerPolicyDialog" title="Xem bảo hành và đổi trả">' + escape(policyTitle) + '</button></div>';
    },
    service(ord) {
      if (ord.status !== "completed") return "";
      const statuses = {pending:"Đang xử lý", rejected:"Từ chối", resolved:"Đã xử lý"};
      if (ord.service_status) {
        const head = (ord.service_kind === "refund" ? "Hoàn tiền · " : "Đổi trả · ") + escape(ord.refunded ? "Đã hoàn tiền" : statuses[ord.service_status]);
        const refundLine = ord.service_refund_info
          ? '<br><small>Nhận hoàn tiền: ' + escape(ord.service_refund_info) + '</small>' : "";
        const rejectLine = ord.service_status === "rejected"
          ? '<br><small>Lý do: ' + escape(ord.service_resolution_note || "Chưa đạt điều kiện đổi trả") + '. Cần hỗ trợ thêm vui lòng liên hệ Zalo/Hotline 0385 133 564.</small>'
          : "";
        return "<p>" + head + refundLine + rejectLine + "</p>";
      }
      return '<details><summary>Yêu cầu đổi hàng hoặc hoàn tiền</summary><form class="shop-tools" data-service="'+Number(ord.id)+'">' +
        '<select name="kind" aria-label="Hình thức hỗ trợ"><option value="exchange">Đổi hàng</option><option value="refund">Hoàn toàn bộ đơn</option></select>' +
        '<input name="reason" aria-label="Lý do" placeholder="Nhập lý do" minlength="3" maxlength="500" required>' +
        '<div class="refund-fields" hidden>' +
          '<select name="refund_method" aria-label="Hình thức nhận tiền hoàn"><option value="bank">Chuyển khoản ngân hàng</option><option value="store">Nhận tiền mặt tại Cửa hàng Thủ Đức</option></select>' +
          '<input name="refund_account" aria-label="Tài khoản nhận hoàn tiền" placeholder="Ngân hàng · Số tài khoản · Tên chủ tài khoản" maxlength="200" style="flex:1;min-width:220px;">' +
          '<small style="width:100%;opacity:.8;">Tiền hoàn được chuyển trong 1–3 ngày làm việc sau khi cửa hàng xác nhận nhận lại hàng.</small>' +
        '</div>' +
        '<button>Gửi yêu cầu</button></form></details>';
    }
  };
};
