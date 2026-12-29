window.renderProfit = (box, {covered=0, missing=0, revenue=0, cost=0}) => {
  const profit = revenue-cost;
  const amount = n => covered ? Number(n).toLocaleString('vi-VN')+'₫' : '—';
  const margin = revenue ? (profit/revenue).toLocaleString('vi-VN',{style:'percent',minimumFractionDigits:2}) : '—';
  box.className='profit-grid';
  box.innerHTML=`<div><small>Doanh thu hàng hóa</small><strong>${amount(revenue)}</strong></div>
    <div><small>Giá vốn ước tính</small><strong>${amount(cost)}</strong></div>
    <div><small>Lãi gộp ước tính</small><strong style="color:var(--${profit<0?'accent':'emerald'})">${amount(profit)}</strong></div>
    <div><small>Biên lãi gộp</small><strong>${margin}</strong></div>
    <p>${Number(covered)} đơn hoàn tất đủ giá vốn · ${Number(missing)} đơn thiếu giá vốn · Đã loại đơn hoàn tiền và phí vận chuyển.</p>`;
};

// Phiếu nhập và cảnh báo cùng dùng tồn bán được của từng màu, không nhập trực tiếp combo ghép.
window.stockOptions = product => {
  if (product.component_ids?.length) return [];
  if (!product.colors?.length) return [product];
  return product.colors.map(c => ({
    id:product.id, sku:product.sku, name:product.name, color_id:c.id, color_name:c.name, stock:c.stock,
  }));
};
window.isLowStock = item => Number(item.stock) < 5;

window.installRetail = async (api, esc, money, date, notify, products, reload, admin, confirmReceipt) => {
  const panel = document.getElementById('tab-retail');
  const find = selector => panel.querySelector(selector);
  const num = value => Number(value).toLocaleString('vi-VN');
  const icon = name => `<i data-lucide="${name}" aria-hidden="true"></i>`;
  panel.refreshProfit = null;
  const day = new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh'}).format(new Date());
  const ref = 'PN-'+day.replaceAll('-','')+'-'+crypto.getRandomValues(new Uint32Array(1))[0].toString(36).toUpperCase().padStart(6,'0');
  const normalize = text => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('đ','d');
  const sku = p => p.sku || 'SP-'+p.id;
  const label = p => sku(p)+' · '+p.name+(p.color_name?' · '+p.color_name:'');
  let productList = products.flatMap(window.stockOptions);
  const options = new Map(productList.map(p=>[label(p),p]));
  const metric = (symbol, title, key, hint) => `<div class="stock-metric">
    <span>${icon(symbol)}</span><div><small>${title}</small><strong id="${key}">—</strong><small id="${key}Hint">${hint}</small></div></div>`;
  panel.innerHTML = `
    <div class="stock-metrics">
      ${metric('clipboard-list','Phiếu nhập','receiptCount','100 phiếu gần nhất')}
      ${metric('package-plus','Số lượng nhập','receivedQty','Đơn vị sản phẩm')}
      ${metric('wallet','Giá trị nhập','receivedTotal','Theo danh sách bên dưới')}
    </div>
    <details class="stock-card stock-alerts" id="stockAlerts">
      <summary>
        <strong>${icon('triangle-alert')} Sắp hết hàng</strong>
        <span id="stockAlertCount"></span>${icon('chevron-down')}
      </summary>
      <div class="stock-heading">
        <small>Các màu hoặc mã hàng còn dưới 5 chiếc, xếp từ ít đến nhiều.</small>
        <input type="search" id="findStockAlert" aria-label="Tìm hàng sắp hết" placeholder="Tìm mã, tên hoặc màu…">
      </div>
      <div id="stockAlertList"></div>
    </details>
    <form id="receiptForm" class="stock-card">
      <div class="stock-heading"><h2>${icon('clipboard-plus')} Tạo phiếu nhập</h2><span class="stock-date">Ngày ${day.split('-').reverse().join('/')}</span></div>
      <div class="stock-fields">
        <label>Mã phiếu<input name="ref" required maxlength="60" value="${ref}" autocomplete="off"></label>
        <label>Nhà cung cấp<input name="supplier" required maxlength="150" list="vendors" placeholder="Nhập tên hoặc chọn nhà cung cấp" autocomplete="off"></label>
      </div>
      <datalist id="vendors"></datalist>
      <datalist id="stockProducts">${Array.from(options.keys(), text=>`<option value="${esc(text)}"></option>`).join('')}</datalist>
      <div class="stock-lines"></div>
      <button type="button" class="btn btn-secondary btn-sm" id="addStockLine">${icon('plus')} Thêm sản phẩm</button>
      <div class="stock-submit">
        <div><small id="stockCount"></small><strong id="stockAmount" aria-live="polite"></strong></div>
        <button type="submit" class="btn btn-primary">${icon('check')} Ghi phiếu và cộng tồn</button>
      </div>
    </form>
    <section class="stock-card">
      <div class="stock-heading">
        <h2>${icon('history')} Lịch sử nhập kho</h2>
        <input type="search" id="findReceipt" aria-label="Tìm phiếu nhập" placeholder="Tìm mã phiếu, nhà cung cấp, sản phẩm…">
      </div>
      <div id="receiptList">Đang tải phiếu nhập…</div>
    </section>
    ${admin?`<section class="stock-card" id="stockProfit"><h2>${icon('chart-no-axes-combined')} Lãi gộp ước tính</h2>
      <div id="profitNumbers">Đang tính…</div>
      <small>Giá vốn theo lần nhập gần nhất của từng màu khi đặt hàng. Các đơn cũ được bổ sung từ phiếu đầu kỳ dùng giá mẫu. Lãi chưa trừ chi phí vận hành.</small>
      <details id="comboCosts"></details>
    </section>`:''}`;
  const form = find('#receiptForm');
  const lines = () => Array.from(form.querySelectorAll('.stock-line'));
  const getProduct = line => options.get(line.querySelector('.stock-name').value.trim());
  const latest = new Map();
  const costKey = (id,color) => id + '/' + (color || '');
  const alerts = find('#stockAlerts');
  const search = find('#findStockAlert');
  const alertList = find('#stockAlertList');
  let lowItems = [];
  function showDraftItems(used){
    for (const button of alertList.querySelectorAll('[data-stock-add]')) {
      const item = lowItems[Number(button.dataset.stockAdd)];
      const included = used.has(label(item));
      if (button.dataset.included === String(included)) continue;
      button.dataset.included = String(included);
      button.textContent = included ? 'Xem dòng đã thêm' : 'Thêm vào phiếu';
      button.setAttribute('aria-label', button.textContent+' · '+label(item));
    }
  }
  function renderAlerts(){
    const query = normalize(search.value.trim());
    alertList.innerHTML = lowItems.map((p,i) => {
      if (!normalize(label(p)).includes(query)) return '';
      return `<div class="stock-alert-row">
        <div><b>${esc(p.name)}</b><small>${esc(sku(p))}</small></div>
        <span class="stock-alert-color">${esc(p.color_name || 'Chưa chia màu')}</span>
        <strong class="${p.stock===0?'stock-empty-balance':''}">${p.stock===0?'Hết hàng':'Còn '+num(p.stock)}</strong>
        <button type="button" class="btn btn-secondary btn-sm" data-stock-add="${i}"></button>
      </div>`;
    }).join('') || `<p class="stock-empty">${query?'Không tìm thấy mặt hàng phù hợp.':'Không có mặt hàng nào dưới 5 chiếc.'}</p>`;
    alertList.scrollTop = 0;
    showDraftItems(new Set(lines().map(getProduct).filter(Boolean).map(label)));
  }
  function refreshAlerts(){
    lowItems = productList.filter(window.isLowStock).sort((a,b) =>
      a.stock-b.stock || sku(a).localeCompare(sku(b),'vi') || label(a).localeCompare(label(b),'vi'));
    const codes = new Set(lowItems.map(p=>p.id)).size;
    const colors = lowItems.filter(p=>p.color_id).length;
    const empty = lowItems.filter(p=>p.stock===0).length;
    find('#stockAlertCount').textContent = [num(codes)+' mã hàng', colors && num(colors)+' màu',
      empty && num(empty)+' hết hàng'].filter(Boolean).join(' · ');
    alerts.classList.toggle('has-alert', lowItems.length>0);
    renderAlerts();
  }
  search.oninput = renderAlerts;
  panel.openLowStock = productId => {
    const selected = lowItems.find(p=>p.id===productId);
    search.value = selected ? sku(selected) : '';
    alerts.open = true;
    renderAlerts();
    alerts.querySelector('summary').focus({preventScroll:true});
    alerts.scrollIntoView({block:'nearest'});
  };
  refreshAlerts();
  function update(){
    let qty=0, total=0;
    const used = new Set();
    const rows = lines();
    rows.forEach(line=>{
      const p = getProduct(line);
      const name = line.querySelector('.stock-name');
      name.setCustomValidity(!p?'Chọn sản phẩm trong danh sách.':used.has(label(p))?'Sản phẩm đã có trong phiếu. Hãy sửa số lượng ở dòng trước.':'');
      if(p) used.add(label(p));
      const count=Number(line.querySelector('.stock-qty').value);
      const cost=Number(line.querySelector('.stock-cost').value);
      const hint=line.querySelector('.stock-balance');
      const previous = p && latest.get(costKey(p.id,p.color_id));
      hint.textContent=p ? `${p.color_name?p.color_name+' · ':''}Tồn ${num(p.stock)} → ${num(Number(p.stock)+count)} · ${previous?'Lần nhập trước '+money(previous):'Chưa có giá nhập'}` : 'Chọn sản phẩm để xem tồn kho';
      line.querySelector('.stock-value').textContent=money(count*cost);
      line.querySelector('.stock-remove').disabled=rows.length===1;
      if(p){ qty+=count; total+=count*cost; }
    });
    showDraftItems(used);
    find('#stockCount').textContent=`${used.size} mặt hàng · ${num(qty)} sản phẩm`;
    find('#stockAmount').textContent='Tổng nhập '+money(total);
    find('#addStockLine').disabled=rows.length>=Math.min(productList.length,100);
    return {qty,total};
  }
  panel.syncProducts = nextProducts => {
    productList = nextProducts.flatMap(window.stockOptions);
    options.clear();
    for (const p of productList) options.set(label(p), p);
    const datalist = find('#stockProducts');
    if (datalist) {
      datalist.innerHTML = Array.from(options.keys(), text => `<option value="${esc(text)}"></option>`).join('');
    }
    refreshAlerts();
    update();
  };
  function addLine(){
    const line=document.createElement('div');
    line.className='stock-line';
    line.innerHTML=`
      <label class="stock-product">Sản phẩm
        <input type="search" class="stock-name" list="stockProducts" placeholder="Tìm theo mã hoặc tên" required autocomplete="off">
        <small class="stock-balance"></small>
      </label>
      <label>Số lượng<input type="number" class="stock-qty" inputmode="numeric" min="1" max="100000" required value="1"></label>
      <label>Giá nhập (đ)<input type="number" class="stock-cost" inputmode="numeric" min="1" max="2000000000" required placeholder="0"></label>
      <div class="stock-amount">Thành tiền<strong class="stock-value"></strong></div>
      <button class="stock-remove" type="button" aria-label="Xóa dòng">${icon('trash-2')}</button>`;
    line.querySelector('.stock-remove').onclick=()=>{line.remove();update();};
    line.querySelector('.stock-name').onfocus=e=>e.target.select();
    find('.stock-lines').append(line);
    update();
    return line;
  }
  addLine();
  alertList.onclick = event => {
    const button = event.target.closest('[data-stock-add]');
    if (!button) return;
    const item = lowItems[Number(button.dataset.stockAdd)];
    const rows = lines();
    // Reuse the exact product/color or a pristine line. Never overwrite a draft.
    let line = rows.find(row=>getProduct(row)===item);
    if (!line) {
      line = rows.find(row=>!row.querySelector('.stock-name').value && !row.querySelector('.stock-cost').value
        && row.querySelector('.stock-qty').value==='1');
      if (!line && rows.length>=100) return notify('Mỗi phiếu nhập có tối đa 100 dòng.','error');
      if (!line) line = addLine();
      line.querySelector('.stock-name').value = label(item);
      update();
    }
    const qty = line.querySelector('.stock-qty');
    line.scrollIntoView({block:'center'});
    qty.focus({preventScroll:true});
    qty.select();
  };
  find('#addStockLine').onclick=()=>addLine().querySelector('.stock-name').focus();
  form.oninput=update;
  form.onsubmit=async e=>{
    e.preventDefault();
    const {total,qty}=update();
    if(!form.reportValidity()) return;
    const data={
      ref:form.elements.ref.value.trim().toUpperCase(), supplier:form.elements.supplier.value.trim(),
      items:lines().map(line=>({product_id:getProduct(line).id,color_id:getProduct(line).color_id,quantity:Number(line.querySelector('.stock-qty').value),cost:Number(line.querySelector('.stock-cost').value)}))
    };
    if(!data.ref || !data.supplier) return notify('Vui lòng nhập mã phiếu và nhà cung cấp.','error');
    const button=form.querySelector('[type=submit]');
    button.disabled=true;
    try {
      if(!await confirmReceipt({title:'Xác nhận nhập kho',message:`Phiếu ${data.ref} · ${data.supplier}. Nhập ${num(qty)} sản phẩm, tổng ${money(total)}. Tồn kho sẽ tăng ngay khi ghi phiếu.`,okText:'Ghi phiếu'})) return;
      await api('/api/admin/receipts',{method:'POST',body:JSON.stringify(data)});
      notify('Đã ghi phiếu '+data.ref+' và cập nhật tồn kho.','success');
      await reload();
    } catch(err){notify(err.message,'error');}
    finally{button.disabled=false;}
  };
  const [history,costs] = await Promise.all([api('/api/admin/receipts'),api('/api/admin/latest-costs')]);
  if (!form.isConnected) return;
  for (const item of costs) latest.set(costKey(item.product_id,item.color_id),item.cost);
  update();
  find('#vendors').innerHTML=Array.from(new Set(history.map(r=>r.supplier)),s=>`<option value="${esc(s)}"></option>`).join('');
  function renderHistory(){
    const query=normalize(find('#findReceipt').value.trim());
    const rows=history.filter(r=>normalize([r.ref,r.supplier,r.full_name,...r.items.map(i=>i.product_name)].join(' ')).includes(query));
    find('#receiptCount').textContent=num(rows.length);
    find('#receiptCountHint').textContent=query?'Phiếu khớp tìm kiếm':'Tối đa 100 phiếu gần nhất';
    find('#receivedQty').textContent=num(rows.reduce((n,r)=>n+Number(r.quantity),0));
    find('#receivedTotal').textContent=money(rows.reduce((n,r)=>n+Number(r.total),0));
    find('#receiptList').innerHTML=rows.map(r=>`<details class="stock-entry">
      <summary><div><b>${esc(r.ref)}</b><small>${date(r.created_at,'Asia/Ho_Chi_Minh')}</small></div>
        <div>${esc(r.supplier)}<small>${esc(r.full_name||'')}</small></div>
        <small>${r.items.length} mặt hàng · ${num(r.quantity)} sp</small><strong>${money(r.total)}</strong>${icon('chevron-down')}</summary>
      ${r.items.map(i=>`<div class="stock-detail"><span>${esc(i.product_name)}</span><small>${num(i.quantity)} × ${money(i.cost)}</small><b>${money(i.quantity*i.cost)}</b></div>`).join('')}
    </details>`).join('')||`<p class="stock-empty">${query?'Không tìm thấy phiếu phù hợp.':'Chưa có phiếu nhập kho.'}</p>`;
  }
  find('#findReceipt').oninput=renderHistory;
  renderHistory();
  if(!admin) return;
  const box=find('#profitNumbers');
  let requestId=0;
  panel.refreshProfit=async () => {
    const id=++requestId;
    try {
      const [result, combos]=await Promise.all([api('/api/admin/stock-profit'),api('/api/admin/combo-costs')]);
      if(id!==requestId) return;
      window.renderProfit(box,result);
      const list=find('#comboCosts');
      const range = (from,to) => from===to ? money(from) : money(from)+' – '+money(to);
      list.innerHTML=combos.length ? `<summary>Giá vốn và lãi dự kiến của ${combos.length} combo</summary>
        <p>Khoảng giá vốn và lãi theo các màu của từng món, trước giảm giá. Dấu — cho biết còn thiếu giá nhập.</p>
        ${combos.map(p=>`<div class="stock-detail"><span>${esc(p.sku)} · ${esc(p.name.split(' (')[0])}</span>
          <small>Vốn ${p.cost==null?'—':range(p.cost,p.max_cost??p.cost)}</small><b>Lãi ${p.cost==null?'—':range(p.price-(p.max_cost??p.cost),p.price-p.cost)}</b></div>`).join('')}` : '';
    } catch {if(id===requestId) box.textContent='Chưa tải được số liệu lãi gộp.';}
  };
  if(!panel.hidden) await panel.refreshProfit();
};

