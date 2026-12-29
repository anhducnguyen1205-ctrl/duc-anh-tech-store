window.bindDeviceCheck = (base, productId) => {
  const form = document.getElementById('deviceForm');
  form.onsubmit = async event => {
    event.preventDefault();
    const output = form.querySelector('output');
    const submit = form.querySelector('button');
    submit.disabled = true;
    output.removeAttribute('data-status');
    output.textContent = 'AI đang đối chiếu thiết bị…';
    try {
      const res = await fetch(base + '/api/ai/compatibility', {
        method: 'POST',
        headers: {'Content-Type':'application/json'},
        body: JSON.stringify({product_id:productId, device:form.elements.device.value, online:true})
      });
      const result = await res.json();
      if (!res.ok) throw Error(typeof result.detail === 'string' ? result.detail : 'Vui lòng kiểm tra dữ liệu.');
      const source = result.source === 'gemini' ? 'Gemini AI' : 'Cục bộ';
      const prefix = result.status_label ? `[${result.status_label}] ${source}` : source;
      if (result.status) output.dataset.status = result.status;
      const specLine = result.specs ? `\nThông số đối chiếu · ${result.specs}` : '';
      output.textContent = `${prefix} · ${result.answer}${specLine}`;
    } catch (error) { output.textContent = error.message; }
    finally { submit.disabled = false; }
  };
};
