window.installOperations = function (api, escape, date, money, reload) {
  const dialog = document.createElement("dialog");
  dialog.id = "opsDialog";
  dialog.innerHTML = '<form method="dialog"><button class="btn btn-secondary">Đóng</button><h2>Vận hành cửa hàng</h2></form><div id="opsContent"></div>';
  document.body.append(dialog);
  const content = dialog.querySelector("#opsContent");
  const table = (title, heads, rows, expanded = false) =>
    '<details '+(expanded ? 'open' : '')+'><summary>'+title+'</summary><div><table><thead><tr>'+
    heads.map(h => '<th>'+h+'</th>').join("") + '</tr></thead><tbody>' +
    rows.map(row => '<tr>'+row.map(v => '<td>'+escape(String(v ?? "—"))+'</td>').join("")+'</tr>').join("")+
    '</tbody></table>'+(rows.length ? "" : "<p>Chưa có dữ liệu.</p>")+'</div></details>';
  const status = {pending:"Chờ xử lý",resolved:"Đã xử lý",rejected:"Từ chối"};
  const verbs = {INSERT:"Thêm",UPDATE:"Sửa",DELETE:"Xóa"};
  const entities = {orders:"Đơn",products:"Sản phẩm",users:"Tài khoản",reviews:"Đánh giá",
    showroom_reservations:"Phiếu giữ",service_requests:"Đổi trả",vouchers:"Mã ưu đãi"};

  const opsBtn = document.getElementById("operationsBtn");
  function setOpsBadge(pendingCount) {
    if (!opsBtn) return;
    const count = Number(pendingCount) || 0;
    opsBtn.innerHTML = count > 0
      ? `Vận hành <span class="ops-badge" aria-label="${count} yêu cầu chờ xử lý">${count}</span>`
      : "Vận hành";
  }

  async function refreshBadge() {
    if (!opsBtn || opsBtn.style.display === "none") return;
    try {
      const d = await api("/api/admin/operations");
      setOpsBadge((d.requests || []).filter(r => r.status === "pending").length);
    } catch { /* ignore */ }
  }

  async function render() {
    content.textContent = "Đang tải…";
    try {
      const d = await api("/api/admin/operations");
      setOpsBadge((d.requests || []).filter(r => r.status === "pending").length);
      const c = d.chat;
      content.innerHTML = '<h3>Tư vấn AI · '+Number(c.total)+' lượt</h3><p>Trung vị '+Math.round(c.median || 0)+
        ' ms · Dự phòng '+Number(c.fallback)+' ('+Math.round(c.fallback*100/(c.total||1))+
        '%) · Lỗi '+Number(c.errors)+' · 👍 '+Number(c.positive)+' · 👎 '+Number(c.negative)+'</p>'+
        table("Hết hạn trong 2 giờ",["Phiếu","Sản phẩm","Hạn giữ"],d.soon.map(r=>[r.id,r.product_name,date(r.expires_at)]),!!d.soon.length)+
        '<h3>Đổi hàng và hoàn tiền</h3><div id="serviceQueue"></div>'+
        table("Bán chạy và bán chậm · Đơn hoàn tất",["Sản phẩm","Đã bán","Tồn khả dụng"],d.sales.map(p=>[p.name,p.sold,p.stock]))+
        table("Nhập xuất kho · 100 thay đổi gần nhất",["Thời điểm","Sản phẩm","Trước","Sau","Chênh lệch","Admin"],d.stock.map(a=>[date(a.created_at),a.label,a.before_qty,a.after_qty,(a.after_qty||0)-(a.before_qty||0),a.actor]))+
        table("Nhật ký quản trị · 100 thay đổi gần nhất",["Thời điểm","Admin","Thao tác","Đối tượng","Chi tiết"],d.actions.map(a=>[date(a.created_at),a.actor,verbs[a.action],entities[a.entity]+" #"+a.record_id,a.label]));
      const queue = content.querySelector("#serviceQueue");
      if (!d.requests.length) queue.textContent = "Chưa có yêu cầu.";
      for (const r of d.requests) {
        const item = document.createElement("article");
        item.className = "ops-service-card is-" + r.status;
        const refund = r.kind === "refund";
        item.innerHTML =
          '<div class="ops-service-top">' +
            '<div><strong>' + escape(r.order_code) + '</strong> · ' +
            '<span class="order-service-tag is-' + escape(r.status) + '">' + (refund ? "Hoàn " + escape(money(r.refund_amount ?? r.total_amount)) : "Đổi hàng") + '</span> ' +
            '<span class="ops-service-status">' + escape(status[r.status] || r.status) + '</span></div>' +
          '</div>' +
          (r.items||[]).map(i=>'<div class="ops-service-reason">'+escape(i.name)+' × '+Number(i.quantity)+'</div>').join('') +
          '<div class="ops-service-reason">Lý do: ' + escape(r.reason || "—") + '</div>' +
          (r.refund_info ? '<div class="ops-service-reason">Nhận hoàn tiền: <strong>' + escape(r.refund_info) + '</strong></div>' : '') +
          (r.resolution_note ? '<div class="ops-service-reason">Ghi chú xử lý: ' + escape(r.resolution_note) + '</div>' : '');
        if (r.status === "pending") {
          const actions = document.createElement("div");
          actions.className = "ops-service-actions";
          const cancelled = r.order_status === "cancelled";
          for (const result of (cancelled ? ["resolved"] : ["resolved","rejected"])) {
            const button = document.createElement("button");
            button.className = result === "resolved" ? "btn btn-confirm-pay btn-sm" : "btn btn-secondary btn-sm";
            button.textContent = result === "rejected" ? "Từ chối" : refund ? "Xác nhận đã hoàn tiền" : "Xác nhận đã đổi hàng";
            button.onclick = async () => {
              let note = "";
              if (result === "rejected") {
                const input = prompt("Nhập lý do từ chối yêu cầu cho đơn " + r.order_code + " (hiển thị cho khách):", "");
                if (input === null) return;
                note = input.trim();
              } else {
                const question = cancelled ? "Đã hoàn tiền toàn bộ cho khách bên ngoài hệ thống? Đơn đã hủy nên doanh thu và tồn kho giữ nguyên."
                  : refund ? "Đã hoàn "+money(r.refund_amount ?? r.total_amount)+" cho khách bên ngoài hệ thống? Thao tác này sẽ trừ doanh thu."
                  : button.textContent+" · "+r.order_code+"?";
                if (!confirm(question)) return;
              }
              const restock = !cancelled && result === "resolved" && refund && confirm("Đã nhận lại đúng số lượng và màu trong yêu cầu, đủ điều kiện bán lại? Chọn OK để cộng lại kho, Hủy để giữ nguyên kho.");
              button.disabled = true;
              try {
                await api("/api/admin/service/"+r.id,{method:"PATCH",body:JSON.stringify({status:result,restock,note:note||undefined})});
                await render();
                await reload();
              } catch (err) { alert(err.message); button.disabled = false; }
            };
            actions.append(button);
          }
          item.append(actions);
        }
        queue.append(item);
      }
    } catch (err) { content.textContent = err.message; }
  }
  const openOps = () => { dialog.showModal(); render(); };
  window.openOperationsDialog = openOps;
  window.refreshOperationsBadge = refreshBadge;
  if (opsBtn) opsBtn.onclick = openOps;
  refreshBadge();
};
