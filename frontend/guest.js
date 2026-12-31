// A checkout verification can be retried on validation errors, but can buy only once.
window.installGuestOtp = function (root, email, contact, {lookup = false, readMobile} = {}) {
  const id = root.id + "Code";
  root.innerHTML = `
    <div class="guest-otp-row">
      <label for="${id}">Xác minh email</label>
      <button type="button" class="btn-outline">Gửi mã OTP</button>
    </div>
    <input id="${id}" class="form-input" placeholder="Mã OTP gồm 6 chữ số"
      inputmode="numeric" autocomplete="one-time-code" maxlength="6" hidden>
    <small role="status" aria-live="polite"></small>`;
  const send = root.querySelector("button");
  const code = root.querySelector("input");
  const hint = root.querySelector("small");
  let version = 0, timer, challenge, token, contactKey, orderId;

  function reset() {
    version++;
    clearInterval(timer);
    challenge = token = contactKey = "";
    send.disabled = false;
    send.textContent = "Gửi mã OTP";
    code.value = "";
    code.hidden = true;
    hint.classList.remove("is-error");
    hint.textContent = lookup ? "Nhận mã qua email đã dùng khi đặt hàng." :
      "Nhận mã qua email trước khi xác nhận đặt hàng.";
  }

  function details() {
    return { email: email.value.trim().toLowerCase(),
      [lookup ? "order_code" : "phone"]: contact.value.trim() };
  }

  async function post(path, data) {
    const res = await fetch(window.API_BASE + "/api/guest/" + path, {
      method: "POST", headers: {"Content-Type": "application/json"},
      body: JSON.stringify(data), cache: "no-store",
    });
    const result = await res.json();
    if (!res.ok) throw Error(typeof result.detail === "string" ? result.detail : "Vui lòng kiểm tra thông tin xác minh.");
    return result;
  }

  async function request() {
    if (send.disabled) return;
    if (!contact.value.trim()) {
      contact.focus();
      hint.textContent = lookup ? "Hãy nhập mã đơn hàng." : "Hãy nhập số điện thoại nhận hàng.";
      return;
    }
    if (!lookup && !readMobile(contact, message => {
      hint.classList.add("is-error");
      hint.textContent = message;
    })) return;
    if (!email.value.trim() || !email.reportValidity()) {
      email.focus();
      hint.textContent = "Hãy nhập email nhận mã.";
      return;
    }
    const active = ++version;
    const data = details();
    send.disabled = true;
    send.textContent = "Đang gửi…";
    hint.classList.remove("is-error");
    try {
      const result = await post("otp",data);
      if (active !== version) return;
      contactKey = JSON.stringify(data);
      challenge = result.challenge;
      token = "";
      code.value = "";
      code.hidden = false;
      code.focus();
      hint.textContent = "Mã có hiệu lực 5 phút. Kiểm tra cả thư rác nếu bạn chưa nhận được.";
      const until = Date.now() + 60000;
      const tick = () => {
        const left = Math.ceil((until - Date.now()) / 1000);
        send.disabled = left > 0;
        send.textContent = left > 0 ? `Gửi lại sau ${left}s` : "Gửi lại mã";
        if (left <= 0) clearInterval(timer);
      };
      timer = setInterval(tick,1000);
      tick();
    } catch (err) {
      if (active !== version) return;
      send.disabled = false;
      send.textContent = "Gửi lại mã";
      hint.classList.add("is-error");
      hint.textContent = err.message;
    }
  }

  async function verify() {
    if (contactKey && contactKey !== JSON.stringify(details())) reset();
    if (token) return token;
    if (!challenge) {
      send.focus();
      throw Error("Hãy gửi mã OTP và nhập mã từ email để tiếp tục.");
    }
    if (!/^[0-9]{6}$/.test(code.value)) {
      code.focus();
      throw Error("Vui lòng nhập đủ 6 chữ số trong email.");
    }
    const active = version;
    const result = await post("verify",{challenge,code:code.value});
    if (version !== active || JSON.stringify(details()) !== contactKey) {
      throw Error("Thông tin đã thay đổi. Vui lòng xác minh lại.");
    }
    orderId = result.order_id;
    token = result.token;
    clearInterval(timer);
    code.value = "";
    code.hidden = true;
    send.disabled = true;
    send.textContent = "Đã xác minh";
    hint.textContent = "Email đã xác minh cho đơn này.";
    return token;
  }
  send.addEventListener("click",request);
  email.addEventListener("input",reset);
  contact.addEventListener("input",reset);
  reset();
  return {reset, verify, get orderId() { return orderId; }};
};
