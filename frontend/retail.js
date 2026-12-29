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

window.installRetail = async (api, esc, money, date, notify, products, reload, admin, confirmReceipt) => {
  const panel = document.getElementById('tab-retail');
  const find = selector => panel.querySelector(selector);
  const num = value => Number(value).toLocaleString('vi-VN');
  const icon = name => `<i data-lucide="${name}" aria-hidden="true"></i>`;
  panel.refreshProfit = null;
  const day = new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh'}).format(new Date());
  const ref = 'PN-'+day.replaceAll('-','')+'-'+crypto.getRandomValues(new Uint32Array(1))[0].toString(36).toUpperCase().padStart(6,'0');
  const label = p => (p.sku || 'SP-'+p.id)+' · '+p.name;
  const receivable = list => Array.isArray(list) ? list.filter(p => !p.component_ids?.length)
    .flatMap(p => p.colors?.length ? p.colors.map(c => ({
      ...p, name:p.name+' · '+c.name, stock:c.stock, color_id:c.id,
    })) : [p]) : [];
  let productList = receivable(products);
  const options = new Map(productList.map(p=>[label(p),p]));
  const metric = (symbol, title, key, hint) => `<div class="stock-metric">
    <span>${icon(symbol)}</span><div><small>${title}</small><strong id="${key}">—</strong><small id="${key}Hint">${hint}</small></div></div>`;
  panel.innerHTML = `
    <div class="stock-metrics">
      ${metric('clipboard-list','Phiếu nhập','receiptCount','100 phiếu gần nhất')}
      ${metric('package-plus','Số lượng nhập','receivedQty','Đơn vị sản phẩm')}
      ${metric('wallet','Giá trị nhập','receivedTotal','Theo danh sách bên dưới')}
    </div>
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
      <small>Giá vốn lấy theo lần nhập gần nhất khi đặt hàng. Các đơn cũ được bổ sung từ phiếu đầu kỳ dùng giá mẫu. Lãi chưa trừ chi phí vận hành.</small>
      <details id="comboCosts"></details>
    </section>`:''}`;
  const form = find('#receiptForm');
  const lines = () => Array.from(form.querySelectorAll('.stock-line'));
  const getProduct = line => options.get(line.querySelector('.stock-name').value.trim());
  const latest = new Map();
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
      hint.textContent=p ? `Tồn ${num(p.stock)} → ${num(Number(p.stock)+count)}${latest.has(p.id)?' · Lần nhập trước '+money(latest.get(p.id)):''}` : 'Chọn sản phẩm để xem tồn kho';
      line.querySelector('.stock-value').textContent=money(count*cost);
      line.querySelector('.stock-remove').disabled=rows.length===1;
      if(p){ qty+=count; total+=count*cost; }
    });
    find('#stockCount').textContent=`${used.size} mặt hàng · ${num(qty)} sản phẩm`;
    find('#stockAmount').textContent='Tổng nhập '+money(total);
    find('#addStockLine').disabled=rows.length>=Math.min(productList.length,100);
    return {qty,total};
  }
  panel.syncProducts = nextProducts => {
    productList = receivable(nextProducts);
    options.clear();
    for (const p of productList) options.set(label(p), p);
    const datalist = find('#stockProducts');
    if (datalist) {
      datalist.innerHTML = Array.from(options.keys(), text => `<option value="${esc(text)}"></option>`).join('');
    }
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
  const history = await api('/api/admin/receipts');
  if (!form.isConnected) return;
  for (const row of history) for(const item of row.items){
    if(!latest.has(item.product_id)) latest.set(item.product_id,item.cost);
  }
  update();
  find('#vendors').innerHTML=Array.from(new Set(history.map(r=>r.supplier)),s=>`<option value="${esc(s)}"></option>`).join('');
  const normalize = text => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('đ','d');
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
      list.innerHTML=combos.length ? `<summary>Giá vốn và lãi dự kiến của ${combos.length} combo</summary>
        <p>Giá bán hiện tại trừ giá nhập gần nhất của các món trong combo, trước giảm giá.</p>
        ${combos.map(p=>`<div class="stock-detail"><span>${esc(p.sku)} · ${esc(p.name.split(' (')[0])}</span>
          <small>Vốn ${p.cost==null?'—':money(p.cost)}</small><b>Lãi ${p.cost==null?'—':money(p.price-p.cost)}</b></div>`).join('')}` : '';
    } catch {if(id===requestId) box.textContent='Chưa tải được số liệu lãi gộp.';}
  };
  if(!panel.hidden) await panel.refreshProfit();
};

