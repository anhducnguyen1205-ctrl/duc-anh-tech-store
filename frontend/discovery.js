window.bindDeviceCheck = (base, productId) => {
  const form = document.getElementById('deviceForm');
  const input = form.elements.device;
  const output = form.querySelector('output');
  const specs = form.querySelector('.device-specs');
  const submit = form.querySelector('button');
  let request;
  const resetResult = () => {
    request?.abort();
    submit.disabled = false;
    output.removeAttribute('data-status');
    output.replaceChildren();
    specs.hidden = true;
    specs.open = false;
  };
  input.oninput = resetResult;
  form.onsubmit = async event => {
    event.preventDefault();
    resetResult();
    const device = input.value.trim();
    if (device.length < 2) {
      output.textContent = 'Nhập tên máy hoặc câu hỏi của bạn.';
      input.focus();
      return;
    }
    request = new AbortController();
    const {signal} = request;
    submit.disabled = true;
    output.textContent = 'AI đang đối chiếu thiết bị…';
    try {
      const res = await fetch(base + '/api/ai/compatibility', {
        method: 'POST', signal,
        headers: {'Content-Type':'application/json'},
        body: JSON.stringify({product_id:productId, device, online:true})
      });
      const result = await res.json();
      if (signal.aborted) return;
      if (!res.ok) throw Error(typeof result.detail === 'string' ? result.detail : 'Vui lòng kiểm tra dữ liệu.');
      const heading = document.createElement('strong');
      const [firstLine, ...details] = result.answer.trim().split('\n');
      const conditional = result.status === 'need_more_info' && details.length > 0;
      heading.textContent = conditional ? firstLine : (result.status_label || 'Kết quả kiểm tra');
      const source = document.createElement('small');
      source.textContent = result.source === 'gemini' ? 'Gemini AI' : 'Theo thông số sản phẩm';
      if (result.status) output.dataset.status = result.status;
      output.replaceChildren(heading, conditional ? details.join('\n').trim() : result.answer, source);
      if (result.specs) {
        specs.querySelector('ul').replaceChildren(...result.specs.split(' • ').map(text => {
          const item = document.createElement('li');
          item.textContent = text;
          return item;
        }));
        specs.hidden = false;
      }
    } catch (error) {
      if (!signal.aborted) output.textContent = error.message;
    } finally {
      if (!signal.aborted) submit.disabled = false;
    }
  };
};
