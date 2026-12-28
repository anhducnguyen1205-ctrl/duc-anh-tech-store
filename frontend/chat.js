/* ==========================================================================
   ĐỨC ANH TECH AI — TRỢ LÝ THƯƠNG MẠI ĐIỆN TỬ (CHẶNG 3)
   Đồng bộ 100% Light / Dark Mode qua CSS Variables trong styles.css
   ========================================================================== */

(function () {
  "use strict";

  const ZALO_PHONE = "0385133564";
  const HOTLINE_DISPLAY = "0385 133 564";
  const AI_AVATAR_SRC = "./images/ai-avatar.jpg";
  const WELCOME_TEXT =
    "Xin chào! Mình là Đức Anh Tech AI. Mình có thể giúp bạn chọn bàn phím cơ, chuột gaming, sò lạnh tản nhiệt hoặc tra cứu đơn hàng — chọn nhanh gợi ý bên dưới hoặc nhắn trực tiếp nhé!";

  const QUICK_CHIPS = [
    { text: "Tư vấn combo Gaming dưới 1.5Tr", icon: "sparkles" },
    { text: "Sò lạnh tản nhiệt nào tốt?", icon: "snowflake" },
    { text: "Chính sách giao 2H & Nhận tại cửa hàng", icon: "truck" },
    { text: "Hướng dẫn tra cứu đơn hàng", icon: "package-search" },
  ];

  function getChatApiUrl() {
    return `${window.API_BASE}/api/chat`;
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatVND(amount) {
    return (Number(amount) || 0).toLocaleString("vi-VN") + "đ";
  }

  function normalizeChatPrices(text) {
    return text
      .replace(/(?<![\p{L}\p{N}.,])(\d{1,3}(?:[.,]\d{3})+|\d+)\s*(?:₫|đồng|vnđ|vnd|đ)(?!\p{L})/giu,
        (_, amount) => amount.replace(/[.,]/g, "").replace(/\B(?=(\d{3})+(?!\d))/g, ".") + "đ"
      )
      .replace(/(?<![\p{L}\p{N}.,])[1-9]\d{0,2}(?:,\d{3})+(?![\p{L}\p{N}]|[.,]\d)/gu,
        (amount) => amount.replace(/,/g, ".")
      );
  }

  function formatInlineMarkdown(escaped) {
    return escaped
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, "$1<em>$2</em>");
  }

  function renderMarkdown(rawText) {
    const normalized = normalizeChatPrices(String(rawText ?? "")).replace(/\r\n/g, "\n").trim();
    if (!normalized) return "";
    const lines = normalized.split("\n");
    let html = "";
    let inList = false;

    for (const [index, line] of lines.entries()) {
      const trimmed = line.trim();
      const listMatch = trimmed.match(/^(?:[-*•])\s+(.*)$/);
      const isLead = index === 0 && listMatch &&
        (/^(?:mình|chào bạn|xin chào|hiện|để)\s/i.test(listMatch[1]) || /:\s*$/.test(listMatch[1]));
      if (listMatch && !isLead) {
        if (!inList) {
          html += "<ul>";
          inList = true;
        }
        html += `<li>${formatInlineMarkdown(escapeHtml(listMatch[1]))}</li>`;
      } else {
        if (inList) {
          html += "</ul>";
          inList = false;
        }
        if (trimmed) {
          html += `<p>${formatInlineMarkdown(escapeHtml(isLead ? listMatch[1] : trimmed))}</p>`;
        }
      }
    }
    if (inList) html += "</ul>";
    return html || `<p>${escapeHtml(normalized)}</p>`;
  }

  function getFallbackThumb(name, category) {
    if (typeof window.getProductFallbackImg === "function") {
      return window.getProductFallbackImg(name, category);
    }
    return "";
  }

  document.addEventListener("DOMContentLoaded", () => {
    const markup = `
      <!-- Cụm nút hỗ trợ nổi xếp dọc góc dưới phải -->
      <div class="floating-actions" id="floatingActions">
        <!-- Nút Trợ lý AI (nằm trên) -->
        <div class="dat-chat-fab-wrap" id="datChatFabWrap">
          <div class="dat-chat-greet-wrap" id="datChatGreetWrap">
            <div class="dat-chat-greet-pill" id="datChatGreetPill" role="button" tabindex="0">
              Bạn cần hỗ trợ gì?
            </div>
            <button type="button" class="dat-chat-greet-close" id="datChatGreetClose" title="Đóng lời chào" aria-label="Đóng lời chào">&times;</button>
          </div>

          <button type="button" class="dat-chat-fab" id="datChatToggleBtn" title="Bạn cần hỗ trợ gì? — Đức Anh Tech AI" aria-label="Mở trợ lý Đức Anh Tech AI">
            <img src="${AI_AVATAR_SRC}" alt="Đức Anh Tech AI" class="dat-chat-fab-avatar" />
            <span class="dat-chat-fab-dot" aria-hidden="true"></span>
          </button>
        </div>

        <!-- Nút Kết nối Zalo (nằm ngay bên dưới nút AI) -->
        <a
          href="https://zalo.me/${ZALO_PHONE}"
          target="_blank"
          rel="noopener noreferrer"
          class="floating-zalo-btn"
          aria-label="Kết nối Zalo Đức Anh Tech"
        >
          <span class="floating-zalo-tooltip" aria-hidden="true">Chat Zalo ngay</span>
          <svg class="floating-zalo-svg" width="30" height="30" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <path d="M24 5C12.95 5 4 12.78 4 22.38C4 27.69 6.74 32.44 11.06 35.63C11.41 35.89 11.61 36.31 11.55 36.75L10.72 42.3C10.61 43.02 11.34 43.57 12.01 43.27L18.14 40.53C18.46 40.39 18.82 40.35 19.16 40.42C20.72 40.74 22.34 40.91 24 40.91C35.05 40.91 44 33.13 44 23.53C44 13.93 35.05 5 24 5Z" fill="#FFFFFF"/>
            <text x="24" y="27.5" text-anchor="middle" fill="#0068FF" font-family="'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif" font-size="13.5" font-weight="800" letter-spacing="-0.4">Zalo</text>
          </svg>
        </a>
      </div>

      <!-- Khung Chat Đức Anh Tech AI -->
      <section class="dat-chat-window" id="datChatWindow" role="dialog" aria-label="Đức Anh Tech AI" tabindex="-1">
        <header class="dat-chat-header">
          <div class="dat-chat-brand">
            <div class="dat-chat-logo">
              <img src="${AI_AVATAR_SRC}" alt="Đức Anh Tech AI" class="dat-chat-logo-img" />
            </div>
            <div>
              <div class="dat-chat-title">Đức Anh Tech AI</div>
              <div class="dat-chat-status">
                <span class="dat-chat-status-dot"></span>
                <span>Trực tuyến • Tư vấn theo kho hàng thật</span>
              </div>
            </div>
          </div>
          <div class="dat-chat-hdr-actions">
            <button type="button" class="dat-chat-hdr-btn" id="datChatRefreshBtn" title="Tạo cuộc trò chuyện mới" aria-label="Tạo cuộc trò chuyện mới">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <polyline points="23 4 23 10 17 10"></polyline>
                <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path>
              </svg>
            </button>
            <button type="button" class="dat-chat-hdr-btn" id="datChatMinimizeBtn" title="Thu gọn" aria-label="Thu gọn">—</button>
          </div>
        </header>

        <div class="dat-chat-body" id="datChatMessages"></div>

        <form class="dat-chat-footer" id="datChatForm" novalidate>
          <div class="dat-chat-input-pill">
            <input
              type="text"
              id="datChatInput"
              class="dat-chat-input"
              placeholder="Hỏi về phím cơ, chuột, sò lạnh, đơn hàng..."
              autocomplete="off"
              required
            />
            <button type="submit" id="datChatSendBtn" class="dat-chat-send" title="Gửi tin nhắn" aria-label="Gửi tin nhắn">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <line x1="22" y1="2" x2="11" y2="13"></line>
                <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
              </svg>
            </button>
          </div>
          <p class="dat-chat-note">Tư vấn dựa trên dữ liệu kho hàng &amp; chính sách Đức Anh Tech</p>
        </form>
      </section>
    `;

    document.body.insertAdjacentHTML("beforeend", markup);

    // Keep the existing controls and their listeners when docking them in the toolbar.
    const detailPage = document.getElementById("productDetailPage");
    const detailTools = detailPage?.querySelector(".detail-page-tools");
    const support = document.getElementById("floatingActions");
    const compactDetail = window.matchMedia("(max-width: 1350px)");
    function positionSupport() {
      if (detailTools && compactDetail.matches && detailPage.classList.contains("open")) {
        detailTools.prepend(support);
      } else if (support.parentElement !== document.body) {
        document.body.insertBefore(support, document.getElementById("datChatWindow"));
      }
    }
    detailPage?.addEventListener("detailvisibilitychange", positionSupport);
    compactDetail.addEventListener("change", positionSupport);
    positionSupport();

    const toggleBtn = document.getElementById("datChatToggleBtn");
    const greetWrap = document.getElementById("datChatGreetWrap");
    const greetPill = document.getElementById("datChatGreetPill");
    const greetClose = document.getElementById("datChatGreetClose");
    const chatWin = document.getElementById("datChatWindow");
    const refreshBtn = document.getElementById("datChatRefreshBtn");
    const minimizeBtn = document.getElementById("datChatMinimizeBtn");
    const messagesEl = document.getElementById("datChatMessages");
    const chatForm = document.getElementById("datChatForm");
    const chatInput = document.getElementById("datChatInput");
    const sendBtn = document.getElementById("datChatSendBtn");

    let conversationHistory = [];
    let sessionVersion = 0;
    function historyKey() {
      try {
        const id = JSON.parse(localStorage.getItem("dat_user") || localStorage.getItem("user"))?.id;
        return id ? "dat_chat_" + id : null;
      } catch { return null; }
    }
    let account = historyKey();
    function saveReply(eventId) {
      conversationHistory = conversationHistory.slice(-40);
      if (account) {
        try { localStorage.setItem(account, JSON.stringify(conversationHistory)); } catch {}
      }
      if (!eventId) return;
      const box = document.createElement("div");
      box.className = "chat-vote";
      const label = document.createElement("span");
      label.className = "chat-vote-label";
      label.textContent = "Hữu ích không?";
      box.append(label);

      const icons = {
        1: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 10v12"/><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"/></svg>',
        "-1": '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 14V2"/><path d="M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88Z"/></svg>',
      };
      const checkIcon = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';

      for (const vote of [1, -1]) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = vote === 1 ? "chat-vote-btn is-up" : "chat-vote-btn is-down";
        btn.innerHTML = icons[String(vote)];
        const tip = vote === 1 ? "Hữu ích" : "Chưa hữu ích";
        btn.setAttribute("aria-label", tip);
        btn.title = tip;
        btn.onclick = async () => {
          box.querySelectorAll("button").forEach((b) => { b.disabled = true; });
          try {
            const res = await fetch(getChatApiUrl() + "/" + eventId + "/rating", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ vote }),
            });
            if (!res.ok) throw Error();
            box.classList.add("is-voted");
            box.innerHTML = `${checkIcon}<span>Cảm ơn bạn đã phản hồi!</span>`;
          } catch {
            box.querySelectorAll("button").forEach((b) => { b.disabled = false; });
            btn.title = "Chưa gửi được, vui lòng thử lại";
          }
        };
        box.append(btn);
      }
      messagesEl.append(box);
      scrollToBottom();
    }
    function restoreHistory() {
      renderWelcome();
      if (!account) return;
      try {
        conversationHistory = JSON.parse(localStorage.getItem(account)) || [];
        if (conversationHistory.length) document.getElementById("datChatQuickChips")?.remove();
        for (const entry of conversationHistory) {
          if (entry.role === "user") appendUserMessage(entry.content);
          else appendBotMessage(entry.content);
        }
      } catch { conversationHistory = []; }
    }
    let isSending = false;
    let closeTimer = null;
    const pendingQuestions = [];
    let compareChatTrigger;

    function syncSendButton() {
      sendBtn.classList.toggle("has-content", Boolean(chatInput.value.trim()));
    }

    chatInput.addEventListener("input", syncSendButton);
    syncSendButton();

    function scrollToBottom() {
      messagesEl.scrollTop = messagesEl.scrollHeight;
    }

    // Mobile keyboards can shrink the visual viewport while fixed elements stay put.
    const viewport = window.visualViewport;
    function fitChatToViewport() {
      if (!viewport || !chatWin.classList.contains("visible")) return;
      const bottom = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
      chatWin.style.setProperty("--chat-inset", bottom + "px");
      chatWin.style.setProperty("--chat-height", viewport.height + "px");
    }

    function openChat({ focusInput = true } = {}) {
      clearTimeout(closeTimer);
      greetWrap.classList.add("hidden");
      document.body.classList.add("dat-chat-open");
      if (!chatWin.classList.contains("open")) {
        chatWin.classList.add("open");
        void chatWin.offsetWidth;
      }
      chatWin.classList.add("visible");
      fitChatToViewport();
      viewport?.addEventListener("resize", fitChatToViewport);
      viewport?.addEventListener("scroll", fitChatToViewport);
      if (focusInput) setTimeout(() => chatInput.focus(), 120);
      else chatWin.focus({ preventScroll: true });
    }

    function closeChat() {
      viewport?.removeEventListener("resize", fitChatToViewport);
      viewport?.removeEventListener("scroll", fitChatToViewport);
      chatInput.blur();
      chatWin.classList.remove("visible");
      document.body.classList.remove("dat-chat-open");
      clearTimeout(closeTimer);
      closeTimer = setTimeout(() => {
        if (!chatWin.classList.contains("visible")) {
          chatWin.classList.remove("open");
        }
      }, 220);
      if (compareChatTrigger) {
        const trigger = compareChatTrigger;
        compareChatTrigger = null;
        const comparePage = document.getElementById("aiCompareModal");
        comparePage.inert = false;
        chatWin.removeAttribute("aria-modal");
        if (!comparePage.hidden) trigger.focus({ preventScroll: true });
      }
    }

    function toggleChat() {
      if (chatWin.classList.contains("open") && chatWin.classList.contains("visible")) {
        closeChat();
      } else {
        openChat();
      }
    }

    function createBotRow() {
      const row = document.createElement("div");
      row.className = "dat-msg-row bot";

      const badge = document.createElement("div");
      badge.className = "dat-bot-badge";
      const avatarImg = document.createElement("img");
      avatarImg.src = AI_AVATAR_SRC;
      avatarImg.alt = "Đức Anh Tech AI";
      avatarImg.className = "dat-bot-badge-img";
      badge.appendChild(avatarImg);

      const col = document.createElement("div");
      col.className = "dat-msg-col";

      row.appendChild(badge);
      row.appendChild(col);
      return { row, col };
    }

    function appendUserMessage(text) {
      const row = document.createElement("div");
      row.className = "dat-msg-row user";

      const bubble = document.createElement("div");
      bubble.className = "dat-msg-bubble user";
      bubble.textContent = text;

      row.appendChild(bubble);
      messagesEl.appendChild(row);
      scrollToBottom();
    }

    function buildProductCardsEl(products, eventId) {
      const wrap = document.createElement("div");
      wrap.className = "dat-rec-list";

      products.forEach((prod) => {
        const card = document.createElement("div");
        card.className = "dat-rec-card";

        const img = document.createElement("img");
        img.src = prod.image || getFallbackThumb(prod.name, prod.category);
        img.alt = prod.name || "Sản phẩm";
        img.onerror = function () {
          this.onerror = null;
          this.src = getFallbackThumb(prod.name, prod.category);
        };

        const info = document.createElement("div");
        info.className = "dat-rec-info";

        const nameEl = document.createElement("div");
        nameEl.className = "dat-rec-name";
        nameEl.title = prod.name || "";
        nameEl.textContent = prod.name || "Sản phẩm Đức Anh Tech";

        const priceEl = document.createElement("div");
        priceEl.className = "dat-rec-price";
        priceEl.textContent = formatVND(prod.price);

        const actions = document.createElement("div");
        actions.className = "dat-rec-actions";

        const detailBtn = document.createElement("button");
        detailBtn.type = "button";
        detailBtn.className = "dat-rec-btn";
        detailBtn.textContent = "Xem chi tiết";
        detailBtn.addEventListener("click", () => {
          if (typeof window.openProductDetail === "function") {
            closeChat();
            window.openProductDetail(prod.id, eventId);
          }
        });

        const addBtn = document.createElement("button");
        addBtn.type = "button";
        addBtn.className = "dat-rec-btn primary";
        const outOfStock = Number(prod.stock) <= 0;
        addBtn.textContent = outOfStock ? "Hết hàng" : "+ Giỏ";
        addBtn.disabled = outOfStock;
        addBtn.addEventListener("click", () => {
          if (typeof window.addToCart === "function") {
            window.addToCart(prod, 1, eventId);
          }
        });

        actions.appendChild(detailBtn);
        actions.appendChild(addBtn);

        info.appendChild(nameEl);
        info.appendChild(priceEl);
        info.appendChild(actions);

        card.appendChild(img);
        card.appendChild(info);
        wrap.appendChild(card);
      });

      return wrap;
    }

    function buildHumanSupportEl() {
      const wrap = document.createElement("div");
      wrap.className = "dat-human-actions";
      wrap.innerHTML = `
        <a class="dat-human-btn" href="https://zalo.me/${ZALO_PHONE}" target="_blank" rel="noopener noreferrer">
          Nhắn Zalo Shop
        </a>
        <a class="dat-human-btn" href="tel:${ZALO_PHONE}" title="Hotline ${HOTLINE_DISPLAY}">
          Hotline Showroom Thủ Đức
        </a>
      `;
      return wrap;
    }

    function appendBotMessage(text, recommendedProducts = [], showHumanSupport = false, eventId) {
      const { row, col } = createBotRow();

      const bubble = document.createElement("div");
      bubble.className = "dat-msg-bubble bot";
      bubble.innerHTML = renderMarkdown(text);
      col.appendChild(bubble);

      if (Array.isArray(recommendedProducts) && recommendedProducts.length > 0) {
        col.appendChild(buildProductCardsEl(recommendedProducts, eventId));
      }

      if (showHumanSupport === true) {
        col.appendChild(buildHumanSupportEl());
      }

      messagesEl.appendChild(row);
      scrollToBottom();
    }

    function appendTypingBubble() {
      const { row, col } = createBotRow();
      const bubble = document.createElement("div");
      bubble.className = "dat-msg-bubble bot";
      bubble.innerHTML = `
        <div class="dat-typing-box">
          <div class="dat-typing-dots"><span></span><span></span><span></span></div>
          <span>Đức Anh Tech đang gõ...</span>
        </div>
      `;
      col.appendChild(bubble);
      messagesEl.appendChild(row);
      scrollToBottom();
      return row;
    }

    function renderWelcome() {
      messagesEl.innerHTML = "";
      appendBotMessage(WELCOME_TEXT);

      const chipsWrap = document.createElement("div");
      chipsWrap.className = "dat-quick-chips";
      chipsWrap.id = "datChatQuickChips";

      QUICK_CHIPS.forEach(({ text: chipText, icon }) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "dat-chip-btn";
        btn.innerHTML = `<i data-lucide="${icon}" width="14" height="14" aria-hidden="true"></i><span>${escapeHtml(chipText)}</span>`;
        btn.addEventListener("click", () => {
          if (isSending) return;
          sendMessage(chipText);
        });
        chipsWrap.appendChild(btn);
      });

      messagesEl.appendChild(chipsWrap);
      window.lucide?.createIcons?.();
      scrollToBottom();
    }

    function askQuestion(message, context) {
      openChat({ focusInput: false });
      chatInput.value = "";
      syncSendButton();
      if (isSending) pendingQuestions.push({ message, context });
      else sendMessage(message, context);
    }

    function askAboutComparison(message, compareProductIds, trigger) {
      compareChatTrigger = trigger;
      document.getElementById("aiCompareModal").inert = true;
      chatWin.setAttribute("aria-modal", "true");
      askQuestion(message, { compareProductIds });
    }

    async function sendMessage(rawText, { productId, compareProductIds } = {}) {
      const message = String(rawText ?? "").trim();
      if (!message || isSending) return;

      document.getElementById("datChatQuickChips")?.remove();

      const mySession = sessionVersion;
      isSending = true;
      sendBtn.disabled = true;

      appendUserMessage(message);
      chatInput.value = "";
      syncSendButton();
      const typingRow = appendTypingBubble();

      const historyPayload = conversationHistory.slice(-6);

      try {
        const res = await fetch(getChatApiUrl(), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message,
            history: historyPayload,
            stream: true,
            ...(productId ? { product_id: productId } : {}),
            ...(compareProductIds ? { compare_product_ids: compareProductIds } : {}),
          }),
        });

        if (mySession !== sessionVersion) return;

        if (!res.ok) {
          typingRow.remove();
          let errMsg = "Xin lỗi, trợ lý AI đang gặp sự cố kết nối. Bạn thử lại sau vài giây nhé!";
          try {
            const errData = await res.json();
            if (errData && errData.detail) errMsg = errData.detail;
          } catch (_) {}
          if (mySession === sessionVersion) appendBotMessage(errMsg, [], true);
          return;
        }

        const contentType = (res.headers.get("content-type") || "").toLowerCase();

        // Chế độ Streaming (NDJSON)
        if (res.body && typeof res.body.getReader === "function" && contentType.includes("ndjson")) {
          const reader = res.body.getReader();
          const decoder = new TextDecoder("utf-8");

          let eventId;
          let botRow = null;
          let botCol = null;
          let botBubble = null;
          let fullReply = "";
          let recProducts = [];
          let showHuman = false;
          let lineBuffer = "";

          function ensureBotBubble() {
            if (botBubble) return;
            typingRow.remove();
            const created = createBotRow();
            botRow = created.row;
            botCol = created.col;
            botBubble = document.createElement("div");
            botBubble.className = "dat-msg-bubble bot";
            botCol.appendChild(botBubble);
            messagesEl.appendChild(botRow);
          }

          function handleStreamEvent(line) {
            const trimmed = line.trim();
            if (!trimmed) return;
            let evt;
            try {
              evt = JSON.parse(trimmed);
            } catch (_) {
              return;
            }
            if (evt.type === "delta" && evt.text) {
              ensureBotBubble();
              fullReply += evt.text;
              botBubble.innerHTML = renderMarkdown(fullReply);
              scrollToBottom();
            } else if (evt.type === "done") {
              eventId = evt.event_id;
              if (Array.isArray(evt.recommended_products)) {
                recProducts = evt.recommended_products;
              }
              showHuman = Boolean(evt.show_human_support);
            }
          }

          while (true) {
            const { value, done } = await reader.read();
            if (mySession !== sessionVersion) {
              try {
                reader.cancel();
              } catch (_) {}
              return;
            }
            if (value) {
              lineBuffer += decoder.decode(value, { stream: true });
              const lines = lineBuffer.split("\n");
              lineBuffer = lines.pop() || "";
              for (const line of lines) {
                handleStreamEvent(line);
              }
            }
            if (done) break;
          }

          if (lineBuffer.trim()) {
            handleStreamEvent(lineBuffer);
          }

          if (!botBubble) {
            typingRow.remove();
            fullReply = fullReply.trim() || "Đức Anh Tech đã nhận được câu hỏi của bạn!";
            appendBotMessage(fullReply, recProducts, showHuman, eventId);
          } else {
            if (recProducts.length > 0) {
              botCol.appendChild(buildProductCardsEl(recProducts, eventId));
            }
            if (showHuman) {
              botCol.appendChild(buildHumanSupportEl());
            }
            scrollToBottom();
          }

          conversationHistory.push({ role: "user", content: message });
          conversationHistory.push({ role: "assistant", content: fullReply });
          saveReply(eventId);
          return;
        }

        // Fallback an toàn về JSON chuẩn
        const data = await res.json();
        if (mySession !== sessionVersion) return;

        typingRow.remove();

        const reply = data.reply || "Đức Anh Tech đã nhận được câu hỏi của bạn!";
        const recProducts = Array.isArray(data.recommended_products) ? data.recommended_products : [];
        const showHuman = Boolean(data.show_human_support);

        conversationHistory.push({ role: "user", content: message });
        conversationHistory.push({ role: "assistant", content: reply });

        appendBotMessage(reply, recProducts, showHuman, data.event_id);
        saveReply(data.event_id);
      } catch (_) {
        if (mySession !== sessionVersion) return;
        typingRow.remove();
        appendBotMessage(
          "Không kết nối được máy chủ Đức Anh Tech lúc này. Bạn có thể liên hệ trực tiếp nhân viên qua Zalo hoặc Hotline bên dưới nhé!",
          [],
          true
        );
      } finally {
        if (mySession === sessionVersion) {
          isSending = false;
          sendBtn.disabled = false;
          const nextQuestion = pendingQuestions.shift();
          if (nextQuestion) sendMessage(nextQuestion.message, nextQuestion.context);
          else if (!productId && chatWin.classList.contains("visible")) chatInput.focus();
        }
      }
    }

    // Event listeners
    window.openDatChat = openChat;
    window.closeDatChat = closeChat;
    window.askDatAboutProduct = (message, productId) => askQuestion(message, { productId });
    window.askDatAboutComparison = askAboutComparison;
    chatWin.addEventListener("keydown", (event) => {
      if (!compareChatTrigger) return;
      if (event.key === "Escape") {
        event.stopPropagation();
        closeChat();
      }
      if (event.key === "Tab") {
        const stops = [...chatWin.querySelectorAll("button:not(:disabled), input, a[href]")];
        const first = stops[0];
        const last = stops.at(-1);
        if (document.activeElement === (event.shiftKey ? first : last) || (event.shiftKey && document.activeElement === chatWin)) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        }
      }
    });
    toggleBtn.addEventListener("click", toggleChat);
    greetPill.addEventListener("click", openChat);
    greetPill.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openChat();
      }
    });
    greetClose.addEventListener("click", (e) => {
      e.stopPropagation();
      greetWrap.classList.add("hidden");
    });
    minimizeBtn.addEventListener("click", closeChat);

    refreshBtn.addEventListener("click", () => {
      if (account) localStorage.removeItem(account);
      sessionVersion += 1;
      conversationHistory = [];
      pendingQuestions.length = 0;
      isSending = false;
      sendBtn.disabled = false;
      chatInput.value = "";
      syncSendButton();
      renderWelcome();
      chatInput.focus();
    });

    chatForm.addEventListener("submit", (e) => {
      e.preventDefault();
      sendMessage(chatInput.value);
    });

    function changeAccount() {
      if (historyKey() === account) return;
      sessionVersion++;
      account = historyKey();
      conversationHistory = [];
      pendingQuestions.length = 0;
      isSending = false;
      chatInput.value = "";
      syncSendButton();
      restoreHistory();
    }
    window.addEventListener("dat-account", changeAccount);
    window.addEventListener("storage", changeAccount);
    restoreHistory();
  });
})();
