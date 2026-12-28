window.installChatAnalytics = function (api, escape) {
  const panel = document.getElementById("tab-advice");
  const report = document.getElementById("adviceReport");
  const buttons = panel.querySelectorAll("[data-period]");
  const number = new Intl.NumberFormat("vi-VN");
  const pct = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 });
  const percent = value => value == null ? "—" : pct.format(value) + "%";
  const sources = { gemini: "Gemini", fallback: "Dự phòng", rules: "Quy tắc", error: "Lỗi", catalog: "Danh mục" };
  let period = "30d";
  let request = 0;

  function metric(icon, title, count, note) {
    return `<div class="advice-metric"><span><i data-lucide="${icon}" aria-hidden="true"></i>${title}</span>
      <strong>${number.format(count)}</strong><small>${note}</small></div>`;
  }

  function stage(label, count, total) {
    const rate = total ? 100 * count / total : 0;
    return `<div class="advice-stage">
      <span>${label}</span><b>${number.format(count)}</b><small>${total ? percent(rate) : "—"}</small>
      <div aria-hidden="true"><i style="width:${rate}%"></i></div>
    </div>`;
  }

  function breakdown(title, rows, byProduct) {
    const heading = byProduct ? "Sản phẩm" : "Nguồn";
    return `<section class="advice-card">
      <h2>${title}</h2>
      <div class="advice-table"><table aria-label="${title}">
        <thead><tr><th>${heading}</th><th>Gợi ý</th><th>Nhấp</th><th>Thêm giỏ</th><th>Đơn</th><th>Chuyển đổi</th></tr></thead>
        <tbody>${rows.map(row => `<tr>
          <th scope="row">${escape(byProduct ? row.product_name : sources[row.source] || row.source)}</th>
          <td>${number.format(row.suggested)}</td><td>${number.format(row.clicked)}</td>
          <td>${number.format(row.added)}</td><td>${number.format(row.orders)}</td>
          <td>${percent(row.conversion_rate)}</td>
        </tr>`).join("")}</tbody>
      </table></div>
    </section>`;
  }

  function render(data) {
    const s = data.summary;
    const n = s.suggested;
    const cardNote = n ? number.format(n) + " lượt có thẻ sản phẩm" : "Chưa có thẻ sản phẩm";
    report.innerHTML = `
      <div class="advice-metrics">
        ${metric("message-circle", "Lượt tư vấn", s.chats, cardNote)}
        ${metric("mouse-pointer-click", "Mở chi tiết", s.viewed, "Từ thẻ gợi ý")}
        ${metric("shopping-cart", "Thêm vào giỏ", s.added, "Gồm cả Mua ngay")}
        ${metric("package-check", "Đơn từ tư vấn", s.orders, number.format(s.completed) + " đơn hoàn tất")}
      </div>
      <section class="advice-card">
        <h2>Từ gợi ý đến đặt hàng</h2>
        ${n ? `<div class="advice-funnel">
          <div class="advice-result">
            <span>Tỷ lệ chuyển đổi</span>
            <strong id="adviceRate">${percent(s.conversion_rate)}</strong>
            <small>${number.format(s.converted)} / ${number.format(n)} lượt có đơn</small>
          </div>
          <div class="advice-stages">
            ${stage("Có gợi ý", n, n)}
            ${stage("Nhấp vào thẻ", s.clicked, n)}
            ${stage("Thêm vào giỏ", s.added, n)}
            ${stage("Đặt hàng", s.converted, n)}
          </div>
        </div>` : `<div class="advice-empty"><strong>Chưa có lượt gợi ý trong kỳ này</strong>
          <p>Số liệu sẽ xuất hiện khi chatbot trả lời bằng thẻ sản phẩm. Lượt chat cũ chưa lưu thẻ được bỏ qua khi tính tỷ lệ.</p></div>`}
        <p class="advice-explainer">Mỗi câu trả lời có thẻ được tính một lần ở mỗi bước. Chọn “Xem chi tiết” hoặc “+ Giỏ” đều được tính là nhấp.</p>
      </section>
      ${n ? breakdown("Theo nguồn tư vấn", data.sources.filter(row => row.suggested), false) : ""}
      ${n ? breakdown("Sản phẩm nổi bật từ tư vấn", data.products, true) : ""}
      <details class="advice-method">
        <summary>Cách tính và phạm vi dữ liệu</summary>
        <p>Kỳ báo cáo tính theo thời điểm chatbot trả lời, theo giờ Việt Nam. Chỉ đo các thẻ trong cửa sổ chat kể từ khi bật tính năng.</p>
        <p>Tỷ lệ chuyển đổi bằng số lượt có đơn chia cho số lượt có gợi ý. Đơn được ghi nhận trong ${number.format(data.window_days)} ngày sau tư vấn khi khách thêm đúng sản phẩm từ thẻ hoặc trang chi tiết mở qua thẻ.</p>
        <p>Mỗi sản phẩm trong giỏ gắn với lượt gợi ý gần nhất đã thêm món đó. Đơn đã hủy hoặc hoàn tiền được loại ra. Một đơn có thể gắn với nhiều lượt tư vấn, nhưng tổng số đơn chỉ tính một lần.</p>
        <p>Bảng sản phẩm hiển thị tối đa 5 mẫu, ưu tiên số đơn, sau đó đến số lượt thêm giỏ và số lượt nhấp.</p>
      </details>`;
  }

  async function refresh() {
    const id = ++request;
    report.setAttribute("aria-busy", "true");
    report.textContent = "Đang tải số liệu tư vấn…";
    try {
      const data = await api("/api/admin/chat-conversion?period=" + period);
      if (request === id) render(data);
    } catch (error) {
      if (request !== id) return;
      report.textContent = error.message || "Chưa tải được báo cáo.";
      const retry = document.createElement("button");
      retry.className = "btn btn-secondary btn-sm";
      retry.textContent = "Thử lại";
      retry.onclick = refresh;
      report.append(retry);
    } finally {
      if (request === id) report.removeAttribute("aria-busy");
    }
  }

  for (const button of buttons) {
    button.onclick = () => {
      if (period === button.dataset.period) return;
      period = button.dataset.period;
      for (const other of buttons) other.setAttribute("aria-pressed", String(button === other));
      refresh();
    };
  }
  return refresh;
};
