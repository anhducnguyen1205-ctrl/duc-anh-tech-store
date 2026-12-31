/* ==========================================================================
   ĐỨC ANH TECH — ADMIN DASHBOARD LOGIC (CHẶNG 4)
   ========================================================================== */

(function () {
  "use strict";

  const API_BASE = window.API_BASE;
  const THEME_STORAGE_KEY = "dat_theme";
  const ORDER_PAGE_SIZE = 10;
  const PRODUCT_PAGE_SIZE = 12;
  const ORDER_FILTER_DEFAULTS = {
    delivery: "all",
    status: "all",
    payment: "all",
    time: "all",
    sort: "newest",
    search: "",
  };
  const ORDER_FILTER_CONTROLS = {
    status: "orderStatusFilter",
    payment: "orderPaymentFilter",
    time: "orderTimeFilter",
    sort: "orderSortFilter",
    search: "orderSearchInput",
  };
  const ORDER_PAYMENT_LABELS = {
    paid: "VietQR • Đã thanh toán",
    refunded: "Đã hoàn tiền",
    refund: "VietQR • Cần hoàn tiền",
    pending: "VietQR • Khách báo đã chuyển khoản",
    unpaid: "VietQR • Chưa chuyển khoản",
    cod: "COD",
    counter: "Thanh toán tại quầy",
  };

  const CATEGORY_ICONS = {
    "ban-phim-co": "Keyboard",
    "chuot-lot-chuot": "Mouse",
    "am-thanh": "Headphones",
    "sac-nhanh-cap": "Zap",
    "phu-kien-setup": "Monitor",
    "mobile-gaming": "Smartphone",
    "combo-setup": "Sparkles",
  };

  const roles = {customer:"Khách hàng",sales:"Bán hàng",warehouse:"Thủ kho",admin:"Quản trị viên"};
  const TAB_META = {
    advice: {title:"Hiệu quả AI",subtitle:"Theo dõi hành trình từ gợi ý của chatbot đến đơn hàng"},
    retail: {title:"Nhập kho",subtitle:"Ghi phiếu nhập và theo dõi tồn kho"},
    dashboard: {
      title: "Tổng quan hệ thống",
      subtitle: "Theo dõi doanh thu, đơn hàng O2O và tồn kho theo thời gian thực",
    },
    products: {
      title: "Quản lý Sản phẩm",
      subtitle: "Gạt bật/tắt sản phẩm nổi bật trang chủ và tích hợp Admin AI viết mô tả",
    },
    orders: {
      title: "Quản lý Đơn hàng O2O",
      subtitle: "Phân luồng Giao tận nơi / Giữ hàng tại Cửa hàng và in phiếu đơn hàng",
    },
    customers: {
      title: "Quản lý Tài khoản",
      subtitle: "Danh sách tài khoản, số đơn hàng đã đặt và tổng chi tiêu thực tế",
    },
    reviews: {
      title: "Kiểm duyệt Đánh giá",
      subtitle: "Quản lý nhận xét khách hàng và lọc bình luận rác",
    },
    reservations: {
      title: "Giữ hàng tại Cửa hàng",
      subtitle: "Quản lý khách đăng ký giữ hàng 24h và dùng thử sản phẩm tại Cửa hàng Thủ Đức",
    },
    vouchers: {
      title: "Quản lý Mã giảm giá",
      subtitle: "Tạo mã ưu đãi dịp lễ công khai, mã riêng tư và theo dõi lượt sử dụng theo thời gian thực",
    },
  };

  const state = {
    currentUser: null,
    activeTab: "dashboard",
    dashboard: null,
    categories: [],
    products: [],
    orders: [],
    customers: [],
    reviews: [],
    reservations: [],
    vouchers: [],
    voucherFilters: {
      search: "",
      visibility: "all",
      status: "all",
      usedOnly: false,
    },
    reservationFilters: {
      search: "",
      status: "all",
      quick: "all",
    },
    productFilters: {
      search: "",
      category: "all",
      lowStockOnly: false,
      featuredOnly: false,
      sort: "default",
    },
    productPage: 1,
    orderFilters: { ...ORDER_FILTER_DEFAULTS },
    orderPage: 1,
    updatingOrders: new Set(),
    customerFilters: {
      role: "all",
      search: "",
      sort: "newest",
    },
    reviewFilters: {
      rating: "all",
      search: "",
      sort: "newest",
      sentiment: "all",
    },
    reviewPage: 1,
    charts: {
      revenue: null,
      category: null,
    },
    activeOrderForPrint: null,
    revenueReport: null,
    revenueReportRequest: 0,
    dashboardRange: "7d",
    dashboardRequest: 0,
    productImageSlots: ["", "", ""],
    activeImageSlot: 0,
    imageAutoFill: true,
    imageUploadingSlot: -1,
    editingProductSku: "",
  };

  // ==========================================================================
  // 1. TIỆN ÍCH CHUNG
  // ==========================================================================
  function formatVND(amount, suffix = "₫") {
    const num = Number(amount) || 0;
    return num.toLocaleString("vi-VN") + suffix;
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatDateTimeVN(isoStr, timeZone) {
    if (!isoStr) return "—";
    try {
      const d = new Date(isoStr);
      if (Number.isNaN(d.getTime())) return "—";
      return d.toLocaleString("vi-VN", {
        timeZone,
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch (_) {
      return String(isoStr);
    }
  }

  function formatShortDateVN(dateStr) {
    if (!dateStr) return "";
    const parts = String(dateStr).split("-");
    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}`;
    }
    return dateStr;
  }

  function getProductFallbackImg(name, category) {
    const lucide = window.lucide;
    const iconName = CATEGORY_ICONS[category] || "Zap";
    const iconNode = lucide?.icons?.[iconName];
    const icon = iconNode && typeof lucide.createElement === "function"
      ? lucide.createElement(iconNode, { width: 38, height: 38, "stroke-width": 1.75 }).outerHTML
      : "";
    const safeTitle = String(name || "Đức Anh Tech").slice(0, 18);
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160">
        <defs>
          <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#1e293b"/>
            <stop offset="100%" stop-color="#0f172a"/>
          </linearGradient>
        </defs>
        <rect width="160" height="160" fill="url(#g)"/>
        <g transform="translate(61 46)" color="#e2e8f0">${icon}</g>
        <text x="80" y="114" text-anchor="middle" fill="#e2e8f0" font-family="Inter, Arial, sans-serif" font-size="11" font-weight="700">${escapeHtml(safeTitle)}</text>
      </svg>
    `.trim();
    return "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg);
  }

  function adminIcon(name, className = "") {
    return `<i data-lucide="${name}" class="${className}" aria-hidden="true"></i>`;
  }

  function initAdminIcons() {
    const renderIcons = () => window.lucide?.createIcons({ attrs: { "stroke-width": 1.75 } });
    const selector = "i[data-lucide]";
    const observer = new MutationObserver((mutations) => {
      // SVG nodes generated by Lucide do not trigger another render.
      const hasNewIcons = mutations.some(({ addedNodes }) =>
        Array.from(addedNodes).some((node) => node.matches?.(selector) || node.querySelector?.(selector))
      );
      if (hasNewIcons) renderIcons();
    });
    observer.observe(document.body, { childList: true, subtree: true });
    renderIcons();
  }

  function showToast(message, type = "info") {
    const container = document.getElementById("toastContainer");
    if (!container) return;
    const el = document.createElement("div");
    el.className = `toast-item ${type}`;
    const toastIcons = { success: "circle-check", error: "circle-x", info: "info" };
    el.innerHTML = adminIcon(toastIcons[type] || "info");
    const text = document.createElement("span");
    text.textContent = message;
    el.appendChild(text);
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transform = "translateX(20px)";
      el.style.transition = "all 0.2s ease";
      setTimeout(() => el.remove(), 220);
    }, 3200);
  }

  // ==========================================================================
  // 2. BẢO MẬT PHÂN QUYỀN (RBAC GUARD) & AUTH HELPERS
  // ==========================================================================
  function getAuthToken() {
    return (
      localStorage.getItem("dat_token") ||
      localStorage.getItem("token") ||
      localStorage.getItem("access_token") ||
      ""
    );
  }

  function getStoredUser() {
    const raw = localStorage.getItem("dat_user") || localStorage.getItem("user");
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch (_) {
      return null;
    }
  }

  function saveAuthSession(token, user) {
    if (token) {
      localStorage.setItem("dat_token", token);
      localStorage.setItem("token", token);
    }
    if (user) {
      const serialized = JSON.stringify(user);
      localStorage.setItem("dat_user", serialized);
      localStorage.setItem("user", serialized);
    }
  }

  function clearAuthSession() {
    localStorage.removeItem("dat_token");
    localStorage.removeItem("dat_user");
    localStorage.removeItem("token");
    localStorage.removeItem("access_token");
    localStorage.removeItem("user");
    localStorage.removeItem("ducanh_techstore_user");
  }

  function redirectToStore(clearToken = false) {
    if (clearToken) clearAuthSession();
    window.location.replace("index.html");
  }

  async function adminFetch(path, options = {}) {
    const token = getAuthToken();
    if (!token) {
      redirectToStore(true);
      throw new Error("Chưa đăng nhập");
    }

    const headers = {
      ...(options.headers || {}),
      Authorization: `Bearer ${token}`,
    };

    if (options.body && !(options.body instanceof FormData) && !headers["Content-Type"]) {
      headers["Content-Type"] = "application/json";
    }

    let res;
    try {
      res = await fetch(`${API_BASE}${path}`, { ...options, headers });
    } catch (error) {
      throw new Error("Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối và thử lại.", { cause: error });
    }

    let data = null;
    try {
      data = await res.json();
    } catch (_) {
      data = null;
    }

    if (!res.ok) {
      const accessDenied = res.status === 401 || res.status === 403;
      if (accessDenied) redirectToStore(res.status === 401);
      const detail = data?.detail || data?.message;
      const message = typeof detail === "string" ? detail : Array.isArray(detail)
        ? detail.map((item) => item.msg).filter(Boolean).join("; ")
        : "";
      const fallback = accessDenied ? "Không có quyền truy cập quản trị" : "Máy chủ không thể xử lý yêu cầu";
      const error = new Error(`HTTP ${res.status} – ${message || fallback}`);
      error.status = res.status;
      throw error;
    }

    return data;
  }

  async function verifyAdminAccess() {
    const token = getAuthToken();
    const stored = getStoredUser();
    if (!token || !stored || !["admin","sales","warehouse"].includes(stored.role)) {
      redirectToStore(false);
      return false;
    }

    try {
      const res = await fetch(`${API_BASE}/api/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.status === 401 || res.status === 403 || !res.ok) {
        redirectToStore(res.status === 401);
        return false;
      }

      const data = await res.json();
      const freshUser = data.user || data;
      if (!freshUser || !["admin","sales","warehouse"].includes(freshUser.role)) {
        redirectToStore(false);
        return false;
      }

      state.currentUser = freshUser;
      saveAuthSession(token, freshUser);
      renderAdminProfile(freshUser);

      document.body.classList.remove("admin-auth-pending");
      const overlay = document.getElementById("authGateOverlay");
      if (overlay) overlay.classList.add("hidden");
      return true;
    } catch (_) {
      redirectToStore(false);
      return false;
    }
  }

  function renderAdminProfile(user) {
    const nameEl = document.getElementById("adminUserName");
    const emailEl = document.getElementById("adminUserEmail");
    const avatarEl = document.getElementById("adminAvatar");

    const fullName = user.full_name || "Quản trị viên";
    if (nameEl) nameEl.textContent = fullName;
    if (emailEl) emailEl.textContent = user.email || "";
    if (avatarEl) {
      const initials = fullName
        .normalize("NFC")
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((word) => Array.from(word)[0])
        .join("")
        .toLocaleUpperCase("vi-VN");
      avatarEl.textContent = initials || "AD";
    }
  }

  // ==========================================================================
  // 3. LIGHT / DARK MODE & CHART THEME SYNC
  // ==========================================================================
  function getCurrentTheme() {
    return document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
  }

  function applyTheme(theme) {
    const clean = theme === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", clean);
    localStorage.setItem(THEME_STORAGE_KEY, clean);

    const icon = document.getElementById("themeToggleIcon");
    const label = document.getElementById("themeToggleLabel");
    if (icon) icon.innerHTML = adminIcon(clean === "dark" ? "sun" : "moon");
    if (label) label.textContent = clean === "dark" ? "Chế độ Sáng" : "Chế độ Tối";

    if (state.dashboard) {
      renderDashboardCharts(state.dashboard);
    }
  }

  function initThemeToggle() {
    applyTheme(localStorage.getItem(THEME_STORAGE_KEY) || "light");
    const btn = document.getElementById("themeToggleBtn");
    if (btn) {
      btn.addEventListener("click", () => {
        applyTheme(getCurrentTheme() === "dark" ? "light" : "dark");
      });
    }
  }

  // ==========================================================================
  // 4. MODAL & CONFIRM DIALOG HELPERS
  // ==========================================================================
  const modalStack = [];

  function openModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.add("open");
    el.setAttribute("aria-hidden", "false");
    const idx = modalStack.indexOf(id);
    if (idx !== -1) modalStack.splice(idx, 1);
    modalStack.push(id);
    document.body.style.overflow = "hidden";
  }

  function closeModal(id) {
    if (id === "productModal") resetVideoSearch();
    if (id === "voucherModal" && typeof closeVoucherDateTimePicker === "function") {
      closeVoucherDateTimePicker();
    }
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.remove("open");
    el.setAttribute("aria-hidden", "true");
    const idx = modalStack.indexOf(id);
    if (idx !== -1) modalStack.splice(idx, 1);
    if (!document.querySelector(".modal-backdrop.open")) {
      document.body.style.overflow = "";
    }
  }

  let confirmResolver = null;

  function showConfirmModal({ title = "Xác nhận thao tác", message = "Bạn có chắc chắn?", okText = "Xác nhận" }) {
    return new Promise((resolve) => {
      confirmResolver = resolve;
      document.getElementById("confirmModalTitle").textContent = title;
      document.getElementById("confirmModalMessage").textContent = message;
      document.getElementById("confirmOkBtn").textContent = okText;
      openModal("confirmModal");
    });
  }

  function resolveConfirm(result) {
    closeModal("confirmModal");
    if (confirmResolver) {
      const fn = confirmResolver;
      confirmResolver = null;
      fn(result);
    }
  }

  function initModalListeners() {
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.dataset.closeModal;
        if (target === "confirmModal") {
          resolveConfirm(false);
        } else {
          closeModal(target);
        }
      });
    });

    document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) {
          if (backdrop.id === "confirmModal") {
            resolveConfirm(false);
          } else {
            closeModal(backdrop.id);
          }
        }
      });
    });

    document.getElementById("confirmCancelBtn").addEventListener("click", () => resolveConfirm(false));
    document.getElementById("confirmOkBtn").addEventListener("click", () => resolveConfirm(true));

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (typeof isVoucherDateTimePickerOpen === "function" && isVoucherDateTimePickerOpen()) {
          closeVoucherDateTimePicker();
          return;
        }
        if (document.getElementById("confirmModal").classList.contains("open")) {
          resolveConfirm(false);
          return;
        }
        // Chỉ đóng đúng modal trên cùng theo thứ tự z-index / stack mở
        const openModals = Array.from(document.querySelectorAll(".modal-backdrop.open"));
        if (!openModals.length) return;
        openModals.sort((a, b) => {
          const za = parseInt(getComputedStyle(a).zIndex, 10) || 0;
          const zb = parseInt(getComputedStyle(b).zIndex, 10) || 0;
          if (za !== zb) return za - zb;
          return modalStack.indexOf(a.id) - modalStack.indexOf(b.id);
        });
        const topModal = openModals[openModals.length - 1];
        if (topModal) closeModal(topModal.id);
      }
    });
  }

  // ==========================================================================
  // 5. SIDEBAR & TAB NAVIGATION
  // ==========================================================================
  function closeMobileSidebar() {
    document.getElementById("adminSidebar").classList.remove("open");
    document.getElementById("sidebarBackdrop").classList.remove("open");
  }

  function switchTab(tabName) {
    if (!TAB_META[tabName]) return;
    if (tabName === "advice" && state.currentUser?.role !== "admin") return;
    state.activeTab = tabName;

    document.querySelectorAll(".sidebar-nav .nav-item").forEach((btn) => {
      const isActive = btn.dataset.tab === tabName;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-selected", String(isActive));
    });

    document.querySelectorAll(".tab-panel").forEach((panel) => {
      const isActive = panel.id === `tab-${tabName}`;
      panel.classList.toggle("active", isActive);
      panel.hidden = !isActive;
    });

    document.getElementById("pageTitle").textContent = TAB_META[tabName].title;
    document.getElementById("pageSubtitle").textContent = TAB_META[tabName].subtitle;

    closeMobileSidebar();

    if (tabName === "retail") {
      document.getElementById("tab-retail").refreshProfit?.();
    }
    if (tabName === "advice") refreshAdvice();
    if (tabName === "dashboard" && state.dashboard) {
      renderDashboardCharts(state.dashboard);
    }
  }

  function openStockAlerts(productId) {
    const panel = document.getElementById("tab-retail");
    if (!panel.openLowStock) return showToast("Danh sách nhập kho chưa sẵn sàng. Vui lòng thử lại.");
    switchTab("retail");
    panel.openLowStock(productId);
  }

  function initNavigation() {
    document.querySelectorAll(".sidebar-nav .nav-item").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    document.querySelectorAll("[data-dashboard-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        switchTab(btn.dataset.dashboardTab);
        window.scrollTo(0, 0);
      });
    });
    document.getElementById("recentOrdersBody").addEventListener("click", (event) => {
      const row = event.target.closest("tr[data-order-id]");
      if (!row) return;
      const order = state.orders.find((item) => item.id === Number(row.dataset.orderId));
      if (order) openOrderDetailModal(order);
    });

    document.getElementById("mobileMenuBtn").addEventListener("click", () => {
      document.getElementById("adminSidebar").classList.toggle("open");
      document.getElementById("sidebarBackdrop").classList.toggle("open");
    });

    document.getElementById("sidebarBackdrop").addEventListener("click", closeMobileSidebar);

    document.getElementById("logoutBtn").addEventListener("click", async () => {
      const ok = await showConfirmModal({
        title: "Đăng xuất tài khoản",
        message: "Bạn có muốn đăng xuất khỏi trang Quản trị Đức Anh Tech?",
        okText: "Đăng xuất",
      });
      if (ok) {
        redirectToStore(true);
      }
    });

    document.getElementById("refreshBtn").addEventListener("click", async () => {
      await loadAllData(true);
    });

    // Click Revenue KPI card -> open Revenue Report modal
    const revenueCard = document.getElementById("kpiRevenueCard");
    if (revenueCard) {
      revenueCard.addEventListener("click", () => openRevenueReportModal());
      revenueCard.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openRevenueReportModal();
        }
      });
    }

    // Open the same stock list used by warehouse staff when preparing a receipt.
    const lowStockCard = document.getElementById("kpiLowStockCard");
    lowStockCard.addEventListener("click", () => openStockAlerts());
    lowStockCard.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openStockAlerts();
      }
    });

    // Click Orders KPI card -> jump to Orders tab
    const ordersCard = document.getElementById("kpiOrdersCard");
    if (ordersCard) {
      ordersCard.addEventListener("click", () => switchTab("orders"));
      ordersCard.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          switchTab("orders");
        }
      });
    }

    // Click Customers KPI card -> jump to Customers tab
    const customersCard = document.getElementById("kpiCustomersCard");
    if (customersCard) {
      customersCard.addEventListener("click", () => switchTab("customers"));
      customersCard.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          switchTab("customers");
        }
      });
    }
  }

  // ==========================================================================
  // 6. TAB 1 — TỔNG QUAN (DASHBOARD BENTO + CHART.JS)
  // ==========================================================================
  const DASHBOARD_RANGE_SUBTITLES = {
    "1d": "Biến động doanh thu theo giờ hôm nay",
    "7d": "Biến động doanh thu 7 ngày qua",
    "30d": "Biến động doanh thu 30 ngày qua",
    "1y": "Biến động doanh thu 12 tháng gần nhất",
  };

  function getTodayVNLabel() {
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, "0");
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const yyyy = now.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
  }

  function updateDashboardRangeUI(range, todayLabel) {
    const rng = DASHBOARD_RANGE_SUBTITLES[range] ? range : "7d";
    const subtitleEl = document.getElementById("revenueChartSubtitle");
    if (subtitleEl) {
      if (rng === "1d") {
        const dateStr = todayLabel || getTodayVNLabel();
        subtitleEl.textContent = `Biến động doanh thu theo giờ hôm nay (${dateStr})`;
      } else {
        subtitleEl.textContent = DASHBOARD_RANGE_SUBTITLES[rng];
      }
    }
    const group = document.getElementById("dashboardRangeGroup");
    if (group) {
      group.querySelectorAll(".dashboard-range-btn").forEach((btn) => {
        const active = btn.dataset.range === rng;
        btn.classList.toggle("active", active);
        btn.setAttribute("aria-pressed", String(active));
      });
    }
  }

  async function loadDashboard(range) {
    if (state.currentUser?.role !== "admin") return;
    const rng = range || state.dashboardRange || "7d";
    const request = ++state.dashboardRequest;
    state.dashboardRange = rng;
    updateDashboardRangeUI(rng);
    let data;
    try {
      data = await adminFetch(`/api/admin/dashboard?range=${encodeURIComponent(rng)}`);
    } catch (error) {
      if (request !== state.dashboardRequest) return;
      state.dashboardRange = state.dashboard?.range || "7d";
      updateDashboardRangeUI(state.dashboardRange, state.dashboard?.today_label);
      if (!state.dashboard) {
        document.getElementById("topProductsList").innerHTML = '<li class="table-empty">Không thể tải sản phẩm bán chạy.</li>';
      }
      throw error;
    }
    if (request !== state.dashboardRequest) return;
    state.dashboard = data;
    window.renderProfit(document.getElementById("dashboardProfit"), data.profit || {});
    updateDashboardRangeUI(data.range || rng, data.today_label);
    renderDashboardKPI(data.kpi || {});
    renderTopProducts(data.top_products || []);
    renderDashboardCharts(data);
  }

  function renderDashboardKPI(kpi) {
    const totalRevenue = Number(kpi.total_revenue) || 0;
    const totalOrders = Number(kpi.total_orders) || 0;
    const deliveryOrders = Number(kpi.delivery_orders) || 0;
    const pickupOrders = Number(kpi.pickup_orders) || 0;
    const pendingOrders = Number(kpi.pending_orders) || 0;
    const lowStockCount = Number(kpi.low_stock_count) || 0;
    const lowColorCount = Number(kpi.low_stock_color_count) || 0;
    const totalCustomers = Number(kpi.total_customers) || 0;
    const totalUsers = Number(kpi.total_users) || 0;
    const revenueOrderCount = Number(kpi.revenue_order_count) || 0;

    const deliveryPct = totalOrders > 0 ? Math.round((deliveryOrders / totalOrders) * 100) : 0;
    const pickupPct = totalOrders > 0 ? Math.round((pickupOrders / totalOrders) * 100) : 0;

    document.getElementById("pendingRevenue").textContent = "Chờ thu · " + formatVND(kpi.pending_revenue || 0);
    document.getElementById("kpiRevenue").textContent = formatVND(totalRevenue);
    document.getElementById("kpiAverageOrder").textContent = revenueOrderCount
      ? `TB ${formatVND(Math.round(totalRevenue / revenueOrderCount))} / đơn`
      : "Chưa có doanh thu";
    document.getElementById("kpiOrders").textContent = totalOrders.toLocaleString("vi-VN");
    document.querySelector("#kpiDeliveryBadge > span").textContent = `Giao tận nơi: ${deliveryOrders} (${deliveryPct}%)`;
    document.querySelector("#kpiPickupBadge > span").textContent = `Cửa hàng: ${pickupOrders} (${pickupPct}%)`;

    document.getElementById("kpiLowStock").textContent = lowStockCount.toLocaleString("vi-VN");
    const lowStockCard = document.getElementById("kpiLowStockCard");
    lowStockCard.classList.toggle("has-alert", lowStockCount > 0);
    document.getElementById("kpiStockBadge").textContent = lowColorCount
      ? `${lowColorCount.toLocaleString("vi-VN")} màu dưới 5 chiếc`
      : lowStockCount ? "Cần kiểm tra tồn" : "Tồn kho ổn định";

    document.getElementById("kpiCustomers").textContent = totalCustomers.toLocaleString("vi-VN");
    document.getElementById("kpiCustomerAccounts").textContent = `${totalUsers.toLocaleString("vi-VN")} tài khoản hệ thống`;

    const pendingBadge = document.getElementById("navPendingOrdersBadge");
    if (pendingBadge) {
      pendingBadge.textContent = String(pendingOrders);
      pendingBadge.classList.toggle("nav-pill-accent", pendingOrders > 0);
    }
  }

  function renderRecentOrders() {
    const statusLabels = {
      pending: "Chờ xác nhận",
      confirmed: "Đã xác nhận",
      shipping: "Đang giao",
      completed: "Hoàn tất",
      cancelled: "Đã hủy",
    };
    const rows = state.orders.slice(0, 5).map((order) => {
      const code = escapeHtml(order.order_code || `#${order.id}`);
      const customer = escapeHtml(order.customer_name || "—");
      const pickup = order.delivery_method === "pickup";
      const status = order.status === "Đã hủy" ? "cancelled" : order.status;
      const statusLabel = pickup && status === "shipping" ? "Sẵn sàng nhận" : statusLabels[status];
      return `
        <tr data-order-id="${order.id}">
          <td><button type="button" class="dashboard-order-code" aria-label="Xem đơn ${code}">${code}</button></td>
          <td><span class="dashboard-order-customer" title="${customer}">${customer}</span></td>
          <td><span class="badge-o2o badge-o2o-${pickup ? "pickup" : "delivery"}">${pickup ? "Tại cửa hàng" : "Giao tận nơi"}</span></td>
          <td class="dashboard-order-total text-right">${formatVND(order.total_amount, "đ")}</td>
          <td><span class="dashboard-order-status st-${escapeHtml(status)}">${escapeHtml(statusLabel || status || "—")}</span></td>
        </tr>`;
    });
    document.getElementById("recentOrdersBody").innerHTML = rows.join("") ||
      '<tr><td colspan="5" class="table-empty">Chưa có đơn hàng.</td></tr>';
  }

  function renderTopProducts(products) {
    const leaderUnits = Math.max(1, Number(products[0]?.units_sold) || 0);
    document.getElementById("topProductsList").innerHTML = products.map((product, index) => {
      const name = escapeHtml(product.name);
      const units = Number(product.units_sold) || 0;
      return `
        <li class="dashboard-product-row">
          <span class="dashboard-product-rank">#${index + 1}</span>
          <div class="dashboard-product-info">
            <strong class="dashboard-product-name" title="${name}">${name}</strong>
            <span class="dashboard-product-count">Đã bán ${units.toLocaleString("vi-VN")}</span>
            <progress class="dashboard-product-progress" value="${units}" max="${leaderUnits}" aria-label="Số lượng đã bán so với hạng nhất"></progress>
          </div>
          <strong class="dashboard-product-revenue">${formatVND(product.revenue)}</strong>
        </li>`;
    }).join("") || '<li class="table-empty">Chưa có sản phẩm.</li>';
  }

  function getChartColors() {
    const isDark = getCurrentTheme() === "dark";
    return {
      text: isDark ? "#cbd5e1" : "#475569",
      heading: isDark ? "#f8fafc" : "#0f172a",
      grid: isDark ? "rgba(148, 163, 184, 0.14)" : "rgba(15, 23, 42, 0.08)",
      tooltipBg: isDark ? "#1e293b" : "#0f172a",
      tooltipText: "#f8fafc",
      accent: isDark ? "#f43f5e" : "#e11d48",
      accentFillTop: isDark ? "rgba(244, 63, 94, 0.34)" : "rgba(225, 29, 72, 0.24)",
      accentFillBottom: isDark ? "rgba(244, 63, 94, 0.01)" : "rgba(225, 29, 72, 0.01)",
      cardBg: isDark ? "#131720" : "#ffffff",
      palette: [
        "#e11d48",
        "#2563eb",
        "#16803c",
        "#eab308",
        "#8b5cf6",
        "#06b6d4",
        "#c2410c",
      ],
    };
  }

  function drawCategoryTotal(chart, revenue, colors) {
    const { ctx } = chart;
    const arc = chart.getDatasetMeta(0).data[0];
    if (!arc?.innerRadius) return;
    const { x, y, innerRadius } = arc;
    const total = revenue >= 1000000
      ? `${(revenue / 1000000).toLocaleString("vi-VN", { maximumFractionDigits: 2 })}tr`
      : formatVND(revenue);
    const maxWidth = innerRadius * 1.55;

    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '600 11px Inter, sans-serif';
    ctx.fillStyle = colors.text;
    ctx.fillText("Tổng doanh thu", x, y - 12, maxWidth);
    ctx.font = '800 23px "Plus Jakarta Sans", Inter, sans-serif';
    ctx.fillStyle = colors.heading;
    ctx.fillText(total, x, y + 10, maxWidth);
    ctx.restore();
  }

  function renderDashboardCharts(data) {
    if (typeof Chart === "undefined") return;
    const colors = getChartColors();
    const activeRange = (data && data.range) || state.dashboardRange || "7d";
    const is30d = activeRange === "30d";

    // 1. Revenue Over Time (Smooth Line Chart)
    const revData = Array.isArray(data.revenue_by_day) ? data.revenue_by_day : [];
    const revCanvas = document.getElementById("revenueChart");
    const revEmpty = document.getElementById("revenueChartEmpty");

    if (state.charts.revenue) {
      state.charts.revenue.destroy();
      state.charts.revenue = null;
    }

    if (revData.length === 0) {
      if (revEmpty) {
        revEmpty.hidden = false;
        revEmpty.style.display = "flex";
      }
    } else {
      if (revEmpty) {
        revEmpty.hidden = true;
        revEmpty.style.display = "none";
      }
      const ctx = revCanvas.getContext("2d");
      const gradient = ctx.createLinearGradient(0, 0, 0, 290);
      gradient.addColorStop(0, colors.accentFillTop);
      gradient.addColorStop(1, colors.accentFillBottom);

      state.charts.revenue = new Chart(ctx, {
        type: "line",
        data: {
          labels: revData.map((r) => r.label || formatShortDateVN(r.date)),
          datasets: [
            {
              label: "Doanh thu",
              data: revData.map((r) => Number(r.revenue) || 0),
              borderColor: colors.accent,
              backgroundColor: gradient,
              borderWidth: 2.5,
              fill: true,
              cubicInterpolationMode: "monotone",
              pointRadius: is30d ? 2.5 : 4,
              pointHoverRadius: is30d ? 5 : 6,
              pointBackgroundColor: colors.accent,
              pointBorderColor: colors.cardBg,
              pointBorderWidth: is30d ? 1.5 : 2,
            },
            {
              label: "Lãi gộp ước tính",
              data: revData.map(r => r.profit ?? null),
              borderColor: "#059669",
              backgroundColor: "#059669",
              borderWidth: 2,
              pointRadius: is30d ? 2 : 3,
              fill: false,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: "index", intersect: false },
          plugins: {
            legend: { display: true, labels: { color: colors.text, usePointStyle: true, boxHeight: 7 } },
            tooltip: {
              backgroundColor: colors.tooltipBg,
              titleColor: colors.tooltipText,
              bodyColor: colors.tooltipText,
              padding: 12,
              cornerRadius: 10,
              callbacks: {
                title(items) {
                  const idx = items[0]?.dataIndex ?? 0;
                  if (activeRange === "1d") {
                    const dateStr = (data && data.today_label) || getTodayVNLabel();
                    return `Hôm nay, ${dateStr}`;
                  }
                  return revData[idx]?.tooltip_title || `Ngày ${revData[idx]?.date || ""}`;
                },
                label(ctxItem) {
                  const idx = ctxItem.dataIndex;
                  if (ctxItem.datasetIndex === 1) return " Lãi gộp ước tính: " + formatVND(ctxItem.parsed.y);
                  const count = revData[idx]?.order_count || 0;
                  if (activeRange === "1d") {
                    const slot = revData[idx]?.tooltip_title || revData[idx]?.label || "";
                    return ` ${slot}: ${formatVND(ctxItem.parsed.y)} (${count} đơn)`;
                  }
                  return ` Doanh thu: ${formatVND(ctxItem.parsed.y)} (${count} đơn)`;
                },
              },
            },
          },
          scales: {
            x: {
              offset: true,
              grid: { display: false },
              ticks: {
                color: colors.text,
                font: { size: 11, weight: 600 },
                autoSkip: is30d,
                maxTicksLimit: is30d ? 10 : undefined,
                maxRotation: 0,
              },
            },
            y: {
              beginAtZero: true,
              grace: "12%",
              grid: { color: colors.grid },
              ticks: {
                color: colors.text,
                font: { size: 11 },
                callback(val) {
                  const n = Number(val) || 0;
                  if (n >= 1000000) return `${(n / 1000000).toFixed(1).replace(/\.0$/, "")}tr`;
                  if (n >= 1000) return `${Math.round(n / 1000)}k`;
                  return `${n}đ`;
                },
              },
            },
          },
        },
      });
    }

    // 2. Sales by 7 Categories (Doughnut Chart)
    const catData = Array.isArray(data.sales_by_category) ? data.sales_by_category : [];
    const totalCatRevenue = catData.reduce((sum, item) => sum + (Number(item.revenue) || 0), 0);
    const catCanvas = document.getElementById("categoryChart");
    const catEmpty = document.getElementById("categoryChartEmpty");
    catCanvas.setAttribute("aria-label", `Tỷ trọng doanh thu theo danh mục. Tổng doanh thu ${formatVND(totalCatRevenue)}`);

    if (state.charts.category) {
      state.charts.category.destroy();
      state.charts.category = null;
    }

    if (catData.length === 0 || totalCatRevenue <= 0) {
      if (catEmpty) {
        catEmpty.hidden = false;
        catEmpty.style.display = "flex";
      }
    } else {
      if (catEmpty) {
        catEmpty.hidden = true;
        catEmpty.style.display = "none";
      }
      const ctxCat = catCanvas.getContext("2d");
      const shares = catData.map((row) => {
        const share = (Number(row.revenue) || 0) * 100 / totalCatRevenue;
        return share > 0 && share < 0.1 ? "<0,1%" : `${share.toLocaleString("vi-VN", { maximumFractionDigits: 1 })}%`;
      });
      state.charts.category = new Chart(ctxCat, {
        type: "doughnut",
        data: {
          labels: catData.map((row, index) => row.revenue > 0 ? `${row.category_name} ${shares[index]}` : row.category_name),
          datasets: [
            {
              data: catData.map((c) => Number(c.revenue) || 0),
              backgroundColor: colors.palette,
              borderColor: colors.cardBg,
              borderWidth: 2,
              hoverOffset: 8,
            },
          ],
        },
        plugins: [{
          id: "categoryTotal",
          afterDraw: (chart) => drawCategoryTotal(chart, totalCatRevenue, colors),
        }],
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: "68%",
          plugins: {
            legend: {
              position: "bottom",
              labels: {
                color: colors.text,
                usePointStyle: true,
                pointStyle: "circle",
                padding: 12,
                font: { size: 11, weight: 600 },
              },
            },
            tooltip: {
              backgroundColor: colors.tooltipBg,
              titleColor: colors.tooltipText,
              bodyColor: colors.tooltipText,
              padding: 12,
              cornerRadius: 10,
              callbacks: {
                label(ctxItem) {
                  const row = catData[ctxItem.dataIndex];
                  return ` ${formatVND(row.revenue)} · ${shares[ctxItem.dataIndex]} · ${row.units_sold} SP`;
                },
              },
            },
          },
        },
      });
    }
  }

  // ==========================================================================
  // 6B. MODAL BÁO CÁO DOANH THU CHI TIẾT & XUẤT CSV
  // ==========================================================================
  async function openRevenueReportModal() {
    document.querySelectorAll("#revenueRangeGroup .revenue-range-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.range === "all");
    });
    openModal("revenueReportModal");
    await loadRevenueReport("all");
  }

  async function loadRevenueReport(range = "all") {
    const request = ++state.revenueReportRequest;
    state.revenueReport = null;
    const exportBtn = document.getElementById("exportRevenueCsvBtn");
    if (exportBtn) exportBtn.disabled = true;
    const body = document.getElementById("revenueReportBody");
    if (body) {
      body.innerHTML = `<div class="revenue-loading">Đang tải báo cáo doanh thu...</div>`;
    }

    try {
      const data = await adminFetch(`/api/admin/revenue-report?range=${encodeURIComponent(range)}`);
      if (request !== state.revenueReportRequest) return;
      if (data?.range !== range || !Array.isArray(data.orders)) {
        throw new Error("Máy chủ trả về dữ liệu báo cáo không hợp lệ.");
      }
      renderRevenueReport(data);
      state.revenueReport = data;
      if (exportBtn) exportBtn.disabled = false;
    } catch (err) {
      if (request !== state.revenueReportRequest) return;
      if (body) {
        body.innerHTML = `<div class="revenue-loading">Không thể tải báo cáo: ${escapeHtml(
          err.message || "Lỗi không xác định"
        )}</div>`;
      }
      showToast(err.message || "Không thể tải báo cáo doanh thu!", "error");
    }
  }

  function renderRevenueReport(data) {
    const body = document.getElementById("revenueReportBody");
    if (!body || !data) return;

    const summary = data.summary || {};
    const totalRev = Number(summary.total_revenue) || 0;
    const orderCount = Number(summary.order_count) || 0;
    const avgVal = Number(summary.avg_order_value) || 0;
    const paidRev = Number(summary.paid_revenue) || 0;
    const pendingRev = Number(summary.pending_revenue) || 0;

    const byPay = data.by_payment_method || {};
    const vietqr = byPay.vietqr || { revenue: 0, order_count: 0 };
    const cod = byPay.cod || { revenue: 0, order_count: 0 };
    const payTotal = (Number(vietqr.revenue) || 0) + (Number(cod.revenue) || 0);
    const vietqrPct = payTotal > 0 ? Math.round(((Number(vietqr.revenue) || 0) / payTotal) * 100) : 0;
    const codPct = payTotal > 0 ? 100 - vietqrPct : 0;

    const byFulfill = data.by_fulfillment || {};
    const delivery = byFulfill.delivery || { revenue: 0, order_count: 0 };
    const pickup = byFulfill.pickup || { revenue: 0, order_count: 0 };

    const topProducts = Array.isArray(data.top_products) ? data.top_products : [];
    const orders = Array.isArray(data.orders) ? data.orders : [];

    const topProductsHtml =
      topProducts.length === 0
        ? `<div class="text-muted-empty" style="padding:12px 0;">Chưa có dữ liệu sản phẩm trong khoảng thời gian này.</div>`
        : topProducts
            .map(
              (p, idx) => `
              <div class="rev-top-item">
                <div class="rev-top-left">
                  <span class="rev-top-rank">${idx + 1}</span>
                  <div style="min-width:0;">
                    <div class="rev-top-name" title="${escapeHtml(p.product_name)}">${escapeHtml(p.product_name)}</div>
                    <div class="rev-top-qty">Đã bán: ${Number(p.units_sold) || 0} SP</div>
                  </div>
                </div>
                <div class="rev-top-rev">${formatVND(p.revenue)}</div>
              </div>
            `
            )
            .join("");

    const ordersRowsHtml =
      orders.length === 0
        ? `<tr><td colspan="5" class="table-empty">Không có đơn hàng hợp lệ nào trong khoảng thời gian này.</td></tr>`
        : orders
            .map((o) => {
              const isVietQR = o.payment_method === "vietqr";
              const isPaid = o.payment_status === "paid" || (o.payment_method === "cod" && o.status === "completed");
              const methodLabel = isVietQR ? "VietQR" : "COD";
              const payBadge = isPaid
                ? `<span class="rev-pay-badge is-paid">${methodLabel} • Đã thu</span>`
                : `<span class="rev-pay-badge is-pending">${methodLabel} • Chờ thu</span>`;

              return `
                <tr class="rev-order-row js-rev-open-order" data-id="${o.id}" title="Bấm để xem chi tiết đơn ${escapeHtml(
                  o.order_code
                )}">
                  <td><strong>${escapeHtml(o.order_code)}</strong></td>
                  <td>${formatDateTimeVN(o.created_at, "Asia/Ho_Chi_Minh")}</td>
                  <td>
                    <div><strong>${escapeHtml(o.customer_name)}</strong></div>
                    <div style="font-size:0.75rem;color:var(--text-muted);">${
                      o.delivery_method === "pickup" ? "Showroom Thủ Đức" : "Giao tận nơi"
                    }</div>
                  </td>
                  <td>${payBadge}</td>
                  <td class="text-right"><strong>${formatVND(o.total_amount)}</strong></td>
                </tr>
              `;
            })
            .join("");

    body.innerHTML = `
      <!-- Hàng 1: 3 thẻ chỉ số nhanh -->
      <div class="revenue-summary-grid">
        <div class="rev-stat-card">
          <div class="rev-stat-top">
            <span>Tổng giá trị đơn chưa hủy hoặc hoàn tiền</span>
            <span class="rev-stat-icon" aria-hidden="true">
              <i data-lucide="wallet" aria-hidden="true"></i>
            </span>
          </div>
          <div class="rev-stat-value">${formatVND(totalRev)}</div>
          <div class="rev-stat-sub">${orderCount.toLocaleString("vi-VN")} đơn hợp lệ • TB ${formatVND(avgVal)}/đơn</div>
        </div>

        <div class="rev-stat-card is-paid">
          <div class="rev-stat-top">
            <span>Đã thu thực tế</span>
            <span class="rev-stat-icon" aria-hidden="true">
              <i data-lucide="circle-check" aria-hidden="true"></i>
            </span>
          </div>
          <div class="rev-stat-value">${formatVND(paidRev)}</div>
          <div class="rev-stat-sub">VietQR đã xác nhận &amp; đơn đã hoàn thành</div>
        </div>

        <div class="rev-stat-card is-pending">
          <div class="rev-stat-top">
            <span>Chờ thu / COD</span>
            <span class="rev-stat-icon" aria-hidden="true">
              <i data-lucide="clock" aria-hidden="true"></i>
            </span>
          </div>
          <div class="rev-stat-value">${formatVND(pendingRev)}</div>
          <div class="rev-stat-sub">Giá trị đơn trung bình: <strong>${formatVND(avgVal)}</strong></div>
        </div>
      </div>

      <!-- Hàng 2: 2 khung phân tích tỷ trọng -->
      <div class="revenue-analytics-grid">
        <div class="rev-panel">
          <h3 class="rev-panel-title">
            <i data-lucide="credit-card" aria-hidden="true"></i>
            <span>Tỷ trọng theo Phương thức thanh toán</span>
          </h3>
          <div class="rev-progress-list">
            <div class="rev-progress-item">
              <div class="rev-progress-head">
                <span class="rev-progress-label">Chuyển khoản VietQR</span>
                <span class="rev-progress-meta"><strong>${formatVND(vietqr.revenue)}</strong> (${vietqrPct}% · ${Number(
                  vietqr.order_count
                ) || 0} đơn)</span>
              </div>
              <div class="rev-progress-track">
                <div class="rev-progress-fill fill-vietqr" style="width:${vietqrPct}%"></div>
              </div>
            </div>
            <div class="rev-progress-item">
              <div class="rev-progress-head">
                <span class="rev-progress-label">Thanh toán khi nhận (COD)</span>
                <span class="rev-progress-meta"><strong>${formatVND(cod.revenue)}</strong> (${codPct}% · ${Number(
                  cod.order_count
                ) || 0} đơn)</span>
              </div>
              <div class="rev-progress-track">
                <div class="rev-progress-fill fill-cod" style="width:${codPct}%"></div>
              </div>
            </div>
          </div>

          <div class="rev-fulfillment-divider">
            <div class="rev-fulfillment-chip">
              <span>${adminIcon("truck")} Giao tận nơi</span>
              <strong>${formatVND(delivery.revenue)}</strong>
              <small>${Number(delivery.order_count) || 0} đơn hàng</small>
            </div>
            <div class="rev-fulfillment-chip">
              <span>${adminIcon("store")} Cửa hàng</span>
              <strong>${formatVND(pickup.revenue)}</strong>
              <small>${Number(pickup.order_count) || 0} đơn hàng</small>
            </div>
          </div>
        </div>

        <div class="rev-panel">
          <h3 class="rev-panel-title">
            <i data-lucide="star" aria-hidden="true"></i>
            <span>Top 5 sản phẩm doanh thu cao nhất</span>
          </h3>
          <div class="rev-top-products">
            ${topProductsHtml}
          </div>
        </div>
      </div>

      <!-- Hàng 3: Bảng đối soát đơn tính doanh thu -->
      <div class="rev-orders-section">
        <div class="rev-orders-head">
          <h3 class="rev-panel-title">
            <i data-lucide="file-text" aria-hidden="true"></i>
            <span>Bảng đối soát đơn tính doanh thu (${orders.length} đơn)</span>
          </h3>
          <span style="font-size:0.76rem;color:var(--text-muted);">Bấm vào từng dòng để xem chi tiết đơn</span>
        </div>
        <div class="rev-orders-table-wrap">
          <table class="rev-orders-table">
            <thead>
              <tr>
                <th>Mã đơn</th>
                <th>Ngày tạo</th>
                <th>Khách hàng</th>
                <th>Thanh toán</th>
                <th class="text-right">Số tiền</th>
              </tr>
            </thead>
            <tbody>
              ${ordersRowsHtml}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function exportRevenueReportCsv() {
    const report = state.revenueReport;
    const orders = report && Array.isArray(report.orders) ? report.orders : [];
    if (orders.length === 0) {
      showToast("Không có dữ liệu đơn hàng để xuất CSV!", "info");
      return;
    }

    const csvEscape = (val) => {
      const s = String(val ?? "");
      if (/[",\r\n]/.test(s)) {
        return `"${s.replace(/"/g, '""')}"`;
      }
      return s;
    };

    const headers = [
      "Mã đơn",
      "Ngày tạo",
      "Khách hàng",
      "Số điện thoại",
      "Hình thức nhận",
      "Phương thức TT",
      "Trạng thái thanh toán",
      "Trạng thái đơn",
      "Tổng tiền (VNĐ)",
    ];

    const rows = orders.map((o) => {
      const isPaid = o.payment_status === "paid" || (o.payment_method === "cod" && o.status === "completed");
      return [
        o.order_code || `DA${1000 + o.id}`,
        formatDateTimeVN(o.created_at, "Asia/Ho_Chi_Minh"),
        o.customer_name || "",
        o.customer_phone || "",
        getShippingTypeLabel(o),
        o.payment_method === "vietqr" ? "VietQR" : "COD",
        isPaid ? "Đã thu" : "Chờ thu",
        getStatusLabel(o.status, o.delivery_method),
        Number(o.total_amount) || 0,
      ]
        .map(csvEscape)
        .join(",");
    });

    const csvContent = "\uFEFF" + [headers.map(csvEscape).join(","), ...rows].join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "bao-cao-doanh-thu-duc-anh-tech.csv";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showToast(`Đã xuất ${orders.length} đơn hàng ra file CSV!`, "success");
  }

  function initRevenueReportModal() {
    const dashboardRangeGroup = document.getElementById("dashboardRangeGroup");
    if (dashboardRangeGroup) {
      dashboardRangeGroup.addEventListener("click", (e) => {
        const btn = e.target.closest(".dashboard-range-btn");
        if (!btn) return;
        const nextRange = btn.dataset.range || "7d";
        if (nextRange === state.dashboardRange) return;
        loadDashboard(nextRange).catch((err) => {
          showToast(err.message || "Không thể tải dữ liệu doanh thu!", "error");
        });
      });
    }

    const rangeGroup = document.getElementById("revenueRangeGroup");
    if (rangeGroup) {
      rangeGroup.addEventListener("click", (e) => {
        const btn = e.target.closest(".revenue-range-btn");
        if (!btn) return;
        const nextRange = btn.dataset.range || "all";
        rangeGroup.querySelectorAll(".revenue-range-btn").forEach((b) => {
          b.classList.toggle("active", b === btn);
        });
        loadRevenueReport(nextRange);
      });
    }

    const exportBtn = document.getElementById("exportRevenueCsvBtn");
    if (exportBtn) {
      exportBtn.addEventListener("click", exportRevenueReportCsv);
    }

    const body = document.getElementById("revenueReportBody");
    if (body) {
      body.addEventListener("click", async (e) => {
        const row = e.target.closest(".js-rev-open-order");
        if (!row) return;
        const orderId = Number(row.dataset.id);
        let order = state.orders.find((o) => o.id === orderId);
        if (!order) {
          try {
            await loadOrders();
            order = state.orders.find((o) => o.id === orderId);
          } catch (_) {
            order = null;
          }
        }
        if (order) {
          openOrderDetailModal(order);
        } else {
          showToast("Không tìm thấy chi tiết đơn hàng!", "error");
        }
      });
    }
  }

  // ==========================================================================
  // 7. TAB 2 — QUẢN LÝ SẢN PHẨM + FEATURED TOGGLE + ADMIN AI
  // ==========================================================================
  async function loadCategories() {
    const res = await fetch(`${API_BASE}/api/categories`);
    if (!res.ok) throw new Error("Không thể tải danh mục");
    state.categories = await res.json();
    populateCategorySelects();
  }

  function populateCategorySelects() {
    const filterSel = document.getElementById("productCategoryFilter");
    const modalSel = document.getElementById("prodCategory");

    if (filterSel) {
      const current = filterSel.value || "all";
      filterSel.innerHTML =
        `<option value="all">Tất cả ${state.categories.length || 7} danh mục</option>` +
        state.categories
          .map((c) => `<option value="${escapeHtml(c.code)}">${escapeHtml(c.name)}</option>`)
          .join("");
      filterSel.value = current;
    }

    if (modalSel) {
      modalSel.innerHTML = state.categories
        .map((c) => `<option value="${escapeHtml(c.code)}">${escapeHtml(c.name)}</option>`)
        .join("");
    }
  }

  async function loadProducts() {
    const res = await fetch(`${API_BASE}/api/products`);
    if (!res.ok) throw new Error("Không thể tải danh sách sản phẩm");
    state.products = await res.json();
    updateFeaturedCounter();
    renderProductsTable();
    document.getElementById("tab-retail")?.syncProducts?.(state.products);
  }

  function updateFeaturedCounter() {
    const total = state.products.length;
    const featured = state.products.filter((p) => Boolean(p.is_featured)).length;
    const counterEl = document.getElementById("featuredCountText");
    if (counterEl) {
      counterEl.textContent = `${featured} / ${total}`;
    }
    const navBadge = document.getElementById("navProductsBadge");
    if (navBadge) {
      navBadge.textContent = String(total);
    }
  }

  function syncLowStockFilterButton() {
    const btn = document.getElementById("lowStockFilterBtn");
    if (!btn) return;
    btn.classList.toggle("active", state.productFilters.lowStockOnly);
    btn.setAttribute("aria-pressed", String(state.productFilters.lowStockOnly));
  }

  function getFilteredProducts() {
    const q = state.productFilters.search.trim().toLowerCase();
    const cat = state.productFilters.category;
    const lowOnly = state.productFilters.lowStockOnly;

    const list = state.products.filter((p) => {
      if (cat !== "all" && p.category !== cat) return false;
      if (lowOnly && !window.stockOptions(p).some(window.isLowStock)) return false;
      if (state.productFilters.featuredOnly && !p.is_featured) return false;
      if (q && ![p.name, getProductSku(p)].some((value) => String(value || "").toLowerCase().includes(q))) return false;
      return true;
    });
    const balance = p => lowOnly ? Math.min(...window.stockOptions(p).map(item => item.stock)) : Number(p.stock);
    const comparators = {
      "stock-asc": (a, b) => balance(a) - balance(b),
      "price-asc": (a, b) => Number(a.price) - Number(b.price),
      "price-desc": (a, b) => Number(b.price) - Number(a.price),
    };
    const compare = comparators[state.productFilters.sort];
    return compare ? list.sort(compare) : list;
  }

  function getProductSku(product) {
    return String(product.sku || "").trim() || `DAT-${String(product.id || 0).padStart(2, "0")}`;
  }

  function renderProductPagination(total, start, pageCount) {
    const page = state.productPage;
    document.getElementById("productPageSummary").textContent =
      `Hiển thị ${total ? start + 1 : 0}–${Math.min(start + PRODUCT_PAGE_SIZE, total)} trên tổng ${total} sản phẩm`;
    document.getElementById("productTableFooter").hidden = false;
    const pages = [];
    for (let n = 1; n <= pageCount; n += 1) {
      if (n === 1 || n === pageCount || Math.abs(n - page) <= 1) {
        if (pages.length && n - pages.at(-1) > 1) pages.push(n - pages.at(-1) === 2 ? n - 1 : null);
        pages.push(n);
      }
    }
    document.getElementById("productPagination").innerHTML = `
      <button type="button" data-page="${page - 1}" ${page === 1 ? "disabled" : ""}>Trước</button>
      ${pages.map((n) => n === null
        ? '<span aria-hidden="true">…</span>'
        : `<button type="button" data-page="${n}" aria-label="Trang ${n}" ${n === page ? 'aria-current="page"' : ""}>${n}</button>`
      ).join("")}
      <button type="button" data-page="${page + 1}" ${page === pageCount ? "disabled" : ""}>Sau</button>
    `;
  }

  function renderProductsTable() {
    const tbody = document.getElementById("productsTableBody");
    const list = getFilteredProducts();
    const pageCount = Math.max(1, Math.ceil(list.length / PRODUCT_PAGE_SIZE));
    state.productPage = Math.max(1, Math.min(state.productPage, pageCount));
    const start = (state.productPage - 1) * PRODUCT_PAGE_SIZE;
    renderProductPagination(list.length, start, pageCount);
    const featuredButton = document.getElementById("featuredCounterPill");
    featuredButton.setAttribute("aria-pressed", String(state.productFilters.featuredOnly));
    featuredButton.title = state.productFilters.featuredOnly ? "Xem tất cả sản phẩm" : "Lọc sản phẩm đang hiển thị trang chủ";

    if (list.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" class="table-empty">Không tìm thấy sản phẩm phù hợp với bộ lọc hiện tại.</td></tr>`;
      window.lucide?.createIcons();
      return;
    }

    tbody.innerHTML = list
      .slice(start, start + PRODUCT_PAGE_SIZE)
      .map((p) => {
        const reviewCount = Number(p.review_count || 0);
        const lowItems = window.stockOptions(p).filter(window.isLowStock);
        const isLow = window.isLowStock(p);
        const stockText =
          Number(p.stock) === 0
            ? `0 · Hết hàng`
            : isLow
            ? `${p.stock} · Sắp hết`
            : `${p.stock} sẵn kho`;

        const showOrig = Number(p.original_price) > Number(p.price);

        return `
          <tr data-product-id="${p.id}">
            <td>
              <div class="prod-cell">
                <span class="prod-thumb-placeholder" role="img" aria-label="${escapeHtml(p.name)}">
                  ${adminIcon("image")}
                  ${p.image ? `<img
                  src="${escapeHtml(p.image)}"
                  alt="${escapeHtml(p.name)}"
                  class="prod-thumb"
                  loading="lazy"
                  onerror="this.onerror=null;this.hidden=true"
                />` : ""}
                </span>
                <div>
                  <div class="prod-name">${escapeHtml(p.name)}</div>
                  <div class="prod-meta">
                    ${p.pending_color_stock ? `<strong class="prod-sku color-pending">${p.pending_color_stock} hàng hoàn cần chia màu</strong>` : ""}
                    ${p.colors?.length ? `<span class="prod-sku" title="${escapeHtml(p.colors.map(c => c.name + ' · ' + c.stock).join(' / '))}">${p.colors.length} màu</span>` : ""}
                    <span class="cat-tag">${escapeHtml(p.category_name || p.category)}</span>
                    <span class="prod-sku">${escapeHtml(getProductSku(p))}${p.video_id ? " · ▶ Video" : ""}</span>
                    <span class="prod-sku">${escapeHtml(p.component_ids?.length ? "BH từng món" : warrantySummary(p))}</span>
                  </div>
                </div>
              </div>
            </td>
            <td class="price-cell">
              <div class="price-main">${formatVND(p.price)}</div>
              ${showOrig ? `<div class="price-orig">${formatVND(p.original_price)}</div>` : ""}
            </td>
            <td>
              ${lowItems.length ? `<button type="button" class="product-stock-alert" data-stock-alert="${p.id}"
                title="Xem chi tiết và nhập kho" aria-label="Xem hàng sắp hết của ${escapeHtml(getProductSku(p))} và nhập kho">
                <span>${p.colors?.length ? 'Tổng ' + p.stock + ' chiếc' : stockText}</span>
                <strong>${p.colors?.length ? lowItems.length + ' màu dưới 5' : 'Nhập kho'} ${adminIcon("arrow-right")}</strong>
              </button>` : `<span class="stock-badge ${isLow ? "stock-low" : "stock-ok"}">
                ${adminIcon(isLow ? "triangle-alert" : "check")} ${stockText}
              </span>`}
            </td>
            <td class="rating-cell${reviewCount === 0 ? " rating-empty" : ""}">
              <span class="star-icon">${adminIcon("star")}</span> ${reviewCount === 0 ? "—" : Number(p.rating_avg ?? 0).toFixed(1)}
              <span class="rating-count">(${reviewCount})</span>
            </td>
            <td class="text-center">
              <label class="switch" title="Bật/tắt hiển thị ngoài trang chủ">
                <input
                  type="checkbox"
                  class="js-featured-toggle"
                  data-id="${p.id}"
                  ${p.is_featured ? "checked" : ""}
                />
                <span class="switch-slider"></span>
              </label>
            </td>
            <td class="text-right">
              <div class="row-actions">
                <button type="button" class="btn btn-secondary btn-xs js-edit-product" data-id="${p.id}">
                  ${adminIcon("pencil")} Sửa
                </button>
                <button type="button" class="btn btn-ghost-danger btn-xs js-delete-product" data-id="${p.id}">
                  ${adminIcon("trash-2")} Xóa
                </button>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");
    window.lucide?.createIcons();
  }

  async function handleToggleFeatured(productId, checkboxEl) {
    const newVal = checkboxEl.checked;
    checkboxEl.disabled = true;

    try {
      const res = await adminFetch(`/api/admin/products/${productId}/featured`, {
        method: "PATCH",
        body: JSON.stringify({ is_featured: newVal }),
      });

      const prod = state.products.find((p) => p.id === productId);
      if (prod) prod.is_featured = Boolean(res.is_featured);

      updateFeaturedCounter();
      renderProductsTable();
      showToast(
        res.is_featured
          ? `Đã đưa "${prod?.name || "sản phẩm"}" lên trang chủ (Tổng: ${res.total_featured})`
          : `Đã gỡ "${prod?.name || "sản phẩm"}" khỏi trang chủ (Tổng: ${res.total_featured})`,
        "success"
      );
    } catch (err) {
      checkboxEl.checked = !newVal;
      showToast(err.message || "Không thể cập nhật trạng thái trang chủ!", "error");
    } finally {
      checkboxEl.disabled = false;
    }
  }

  function getFirstEmptyImageSlot() {
    return state.productImageSlots.findIndex((url) => !String(url || "").trim());
  }

  function getImageSlotLabel(index) {
    return index === 0 ? "Ảnh 1 (Chính)" : `Ảnh ${index + 1}`;
  }

  function setProductImageStatus(message, type = "") {
    const el = document.getElementById("prodImageStatus");
    if (!el) return;
    el.textContent = message;
    el.className = "image-studio-status" + (type ? ` is-${type}` : "");
  }

  function updateDefaultImageStatus() {
    const label = getImageSlotLabel(state.activeImageSlot);
    const suffix = state.imageAutoFill ? " · Tự điền ô trống tiếp theo" : "";
    setProductImageStatus(`Đang chọn: ${label}${suffix}`);
  }

  function selectProductImageSlot(index, autoFill = false) {
    if (index < 0 || index > 2) return;
    state.activeImageSlot = index;
    state.imageAutoFill = Boolean(autoFill);
    document.querySelectorAll("#prodImageSlotsGrid .image-slot-card").forEach((card) => {
      const isSelected = Number(card.dataset.slot) === index;
      card.classList.toggle("active", isSelected);
      const targetBtn = card.querySelector(".image-slot-target");
      if (targetBtn) targetBtn.setAttribute("aria-pressed", String(isSelected));
    });
    updateDefaultImageStatus();
  }

  function renderProductImageSlots() {
    refreshColorInfo();
    const grid = document.getElementById("prodImageSlotsGrid");
    const progressEl = document.getElementById("prodImageProgress");
    if (!grid) return;

    const slots = state.productImageSlots || ["", "", ""];
    const filledCount = slots.filter((u) => String(u || "").trim()).length;
    if (progressEl) {
      progressEl.textContent = `${filledCount}/3`;
      progressEl.classList.toggle("complete", filledCount === 3);
    }

    const name = document.getElementById("prodName")?.value.trim() || "Sản phẩm";
    const cat = document.getElementById("prodCategory")?.value || "phu-kien-setup";
    const fallback = getProductFallbackImg(name, cat);

    grid.innerHTML = [0, 1, 2]
      .map((idx) => {
        const url = String(slots[idx] || "").trim();
        const label = getImageSlotLabel(idx);
        const isActive = state.activeImageSlot === idx;
        const isLoading = state.imageUploadingSlot === idx;
        const cardClasses = [
          "image-slot-card",
          isActive ? "active" : "",
          url ? "has-image" : "",
        ]
          .filter(Boolean)
          .join(" ");

        return `
      <div class="${cardClasses}" data-slot="${idx}">
        ${
          url
            ? `<button type="button" class="image-slot-remove" data-remove-slot="${idx}" title="Xóa ${escapeHtml(label)}" aria-label="Xóa ${escapeHtml(label)}">×</button>`
            : ""
        }
        <button type="button" class="image-slot-target" data-slot-target="${idx}" aria-pressed="${isActive}" aria-label="${escapeHtml(label)} · Chọn để dán ảnh">
          <div class="image-slot-frame">
            ${
              url
                ? `<img src="${escapeHtml(url)}" alt="${escapeHtml(label)}" loading="lazy" onerror="this.onerror=null;this.src='${fallback}'" />`
                : `<div class="image-slot-placeholder">${adminIcon("image-plus")}<span>Chưa có ảnh</span></div>`
            }
            ${isLoading ? `<div class="image-slot-loading">Đang xử lý...</div>` : ""}
          </div>
          <span class="image-slot-label">${escapeHtml(label)}</span>
        </button>
        ${
          url && idx > 0
            ? `<button type="button" class="image-slot-promote" data-promote-slot="${idx}">Đặt làm chính</button>`
            : ""
        }
      </div>
    `;
      })
      .join("");
  }

  async function uploadProductImageToBackend({ file = null, imageUrl = "", slotIndex = 0 }) {
    const token = getAuthToken();
    const productName = document.getElementById("prodName")?.value.trim() || "";
    const sku = state.editingProductSku || "";
    const slotNum = slotIndex + 1;

    if (!file && imageUrl) {
      const trimmedUrl = imageUrl.trim();
      if (!/^https?:\/\//i.test(trimmedUrl) && !/^data:image\//i.test(trimmedUrl)) {
        return trimmedUrl;
      }
      const res = await fetch(`${API_BASE}/api/admin/products/upload-image`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          image_url: trimmedUrl,
          sku,
          product_name: productName,
          slot: slotNum,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.detail || "Không thể tải ảnh từ URL!");
      }
      return data.url || "";
    }

    if (!file) {
      throw new Error("Không tìm thấy dữ liệu ảnh!");
    }
    if (file.size > 15 * 1024 * 1024) {
      throw new Error("File ảnh vượt quá giới hạn 15MB!");
    }

    const formData = new FormData();
    formData.append("file", file, file.name || `clipboard-${Date.now()}.png`);
    formData.append("sku", sku);
    formData.append("product_name", productName);
    formData.append("slot", String(slotNum));

    const res = await fetch(`${API_BASE}/api/admin/products/upload-image`, {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.detail || "Không thể tải ảnh lên!");
    }
    return data.url || "";
  }

  async function applyImageToSlot({ file = null, imageUrl = "", targetSlot = null, fromAutoZone = false }) {
    if (state.imageUploadingSlot !== -1) {
      setProductImageStatus("Đang xử lý ảnh trước đó, vui lòng chờ giây lát...", "error");
      return false;
    }

    let slotIndex = targetSlot;
    if (slotIndex === null || slotIndex === undefined) {
      if (fromAutoZone || state.imageAutoFill) {
        slotIndex = getFirstEmptyImageSlot();
        if (slotIndex === -1) {
          setProductImageStatus("Đã đủ 3 ảnh. Hãy bấm chọn 1 ô để thay thế ảnh.", "error");
          showToast("Đã đủ 3 ảnh. Hãy bấm chọn 1 ô để thay thế ảnh.", "info");
          return false;
        }
      } else {
        slotIndex = state.activeImageSlot;
      }
    }

    state.activeImageSlot = slotIndex;
    state.imageUploadingSlot = slotIndex;
    renderProductImageSlots();
    setProductImageStatus(`Đang xử lý & chuẩn hóa ${getImageSlotLabel(slotIndex)}...`);

    const pasteZone = document.getElementById("prodPasteZone");
    if (pasteZone) pasteZone.disabled = true;

    try {
      const targetSlots = state.productImageSlots;
      const savedUrl = await uploadProductImageToBackend({ file, imageUrl, slotIndex });
      if (targetSlots !== state.productImageSlots) return false;
      if (!savedUrl) {
        throw new Error("Không nhận được đường dẫn ảnh từ máy chủ!");
      }
      state.productImageSlots[slotIndex] = savedUrl;

      const nextEmpty = getFirstEmptyImageSlot();
      if (fromAutoZone || state.imageAutoFill) {
        if (nextEmpty !== -1) {
          state.activeImageSlot = nextEmpty;
          state.imageAutoFill = true;
        } else {
          state.activeImageSlot = slotIndex;
          state.imageAutoFill = false;
        }
      }

      state.imageUploadingSlot = -1;
      renderProductImageSlots();
      setProductImageStatus(`Đã lưu ${getImageSlotLabel(slotIndex)}!`, "success");
      showToast(`Đã nạp ${getImageSlotLabel(slotIndex)} thành công!`, "success");

      if (fromAutoZone && pasteZone) {
        pasteZone.disabled = false;
        pasteZone.focus({ preventScroll: true });
      }
      return true;
    } catch (err) {
      state.imageUploadingSlot = -1;
      renderProductImageSlots();
      const msg = err.message || "Không thể xử lý ảnh!";
      setProductImageStatus(msg, "error");
      showToast(msg, "error");
      return false;
    } finally {
      if (pasteZone) pasteZone.disabled = false;
    }
  }

  async function handleImageDataTransfer(transfer, { targetSlot = null, fromAutoZone = false } = {}) {
    if (!transfer) return;

    const itemFiles = Array.from(transfer.items || [])
      .filter((item) => item.kind === "file" && (!item.type || item.type.startsWith("image/")))
      .map((item) => item.getAsFile())
      .filter(Boolean);
    const directFiles = Array.from(transfer.files || []).filter(
      (f) => !f.type || f.type.startsWith("image/")
    );
    const files = itemFiles.length ? itemFiles : directFiles;

    if (files.length) {
      if (targetSlot !== null && files.length === 1) {
        await applyImageToSlot({ file: files[0], targetSlot, fromAutoZone: false });
        return;
      }
      for (let i = 0; i < files.length; i += 1) {
        const slot = i === 0 && targetSlot !== null ? targetSlot : null;
        const ok = await applyImageToSlot({
          file: files[i],
          targetSlot: slot,
          fromAutoZone: slot === null ? true : fromAutoZone,
        });
        if (!ok) break;
      }
      return;
    }

    const uriList = (transfer.getData("text/uri-list") || "")
      .split(/\r?\n/)
      .find((line) => line.trim() && !line.startsWith("#"));
    const textValue = (uriList || transfer.getData("text/plain") || "").trim();
    if (
      /^https?:\/\//i.test(textValue) ||
      /^data:image\//i.test(textValue) ||
      /^images\//i.test(textValue)
    ) {
      await applyImageToSlot({ imageUrl: textValue, targetSlot, fromAutoZone });
      return;
    }

    setProductImageStatus("Hãy dán ảnh, URL ảnh trực tiếp hoặc kéo thả file ảnh.", "error");
    showToast("Hãy dán ảnh, URL ảnh trực tiếp hoặc kéo thả file ảnh.", "error");
  }

  function openQuickImageSearch(engine) {
    const prodNameInput = document.getElementById("prodName");
    const keyword = prodNameInput?.value.trim() || "";
    if (!keyword) {
      showToast("Vui lòng nhập Tên sản phẩm trước khi tìm ảnh!", "error");
      prodNameInput?.focus();
      return;
    }
    const q = encodeURIComponent(keyword);
    const urls = {
      google: `https://www.google.com/search?tbm=isch&q=${q}`,
      shopee: `https://shopee.vn/search?keyword=${q}`,
      gearvn: `https://gearvn.com/search?type=product&q=${q}`,
    };
    const targetUrl = urls[engine];
    if (targetUrl) {
      window.open(targetUrl, "_blank", "noopener,noreferrer");
    }
  }

  function warrantySummary(product) {
    if (product.warranty_months > 0) return `BH ${product.warranty_months} tháng`;
    if (product.warranty_test_days) return `Bao test ${product.warranty_test_days} ngày`;
    return product.warranty_months === 0 ? "Không bảo hành" : "Chưa nhập BH";
  }

  function setWarrantyEditor(product, kit) {
    const type = document.getElementById("prodWarrantyType");
    const duration = document.getElementById("prodWarrantyDuration");
    document.getElementById("warrantyTypeGroup").hidden = kit;
    document.getElementById("warrantyDurationGroup").hidden = kit;
    document.getElementById("kitWarranty").hidden = !kit;
    type.disabled = kit;
    type.value = product?.warranty_test_days ? "days" : product?.warranty_months === 0 ? "none" : "months";
    type.dataset.original = type.value;
    duration.value = product?.warranty_test_days || product?.warranty_months || "";
    duration.dataset.original = duration.value;
    const syncUnit = () => {
      document.getElementById("warrantyDurationLabel").textContent =
        type.value === "days" ? "Thời hạn (ngày)" : "Thời hạn (tháng)";
      duration.disabled = kit || type.value === "none";
      duration.placeholder = duration.disabled ? "Không áp dụng" : "Để trống nếu chưa xác nhận";
    };
    type.onchange = () => {
      duration.value = "";
      syncUnit();
      if (!duration.disabled) duration.focus();
    };
    syncUnit();
    document.getElementById("kitWarrantyParts").innerHTML = (product?.component_ids || []).map(id => {
      const part = state.products.find(p => p.id === id);
      return part ? `<li><span>${escapeHtml(getProductSku(part))} · ${escapeHtml(part.name)}</span><strong>${escapeHtml(warrantySummary(part))}</strong></li>` : "";
    }).join("");
  }

  // The image studio always edits the active color's three slots by reference.
  let colorDraft = null;

  function setupColors(product, kit) {
    const rows = (product?.colors || []).map(c => ({
      id: c.id, name: c.name, stock: c.stock, images: [...c.images, "", ""].slice(0, 3),
    }));
    colorDraft = { rows, initial: JSON.stringify(rows), active: 0, kit, revision: product?.color_revision ?? 0,
      pending: product?.pending_color_stock || 0,
      splitting: Boolean(product && !kit && (!rows.length || product.pending_color_stock)),
      original: (product?.stock || 0) + (product?.pending_color_stock || 0) };
    document.getElementById("prodColors").hidden = kit;
    if (rows.length) state.productImageSlots = rows[0].images;
    renderColorRows();
  }

  function refreshColorInfo() {
    if (!colorDraft) return;
    const { rows, active, splitting, original } = colorDraft;
    const stock = document.getElementById("prodStock");
    const total = rows.reduce((sum, row) => sum + (Number(row.stock) || 0), 0);
    if (rows.length) stock.value = total;
    const summary = document.getElementById("prodColorSummary");
    const gap = original - total;
    summary.classList.toggle("is-pending", Boolean(splitting && gap && rows.length));
    summary.textContent = !rows.length ? "Dùng chung giá bán. Mỗi màu có kho riêng và từ 1 đến 3 ảnh."
      : splitting && gap ? (gap > 0 ? `Còn ${gap} sản phẩm cần chia vào các màu.` : `Đang vượt ${-gap} sản phẩm so với tồn kho.`)
      : `Tổng ${total} sản phẩm · Màu đầu dùng làm ảnh bìa. Chọn nút ảnh để chỉnh từng màu.`;
    if (colorDraft.pending) {
      summary.textContent = `Có ${colorDraft.pending} hàng hoàn từ đơn cũ cần xác định màu. ` + summary.textContent;
    }
    const row = rows[active];
    document.querySelector("#prodImageStudio .image-studio-title").textContent =
      row ? "Ảnh · " + (row.name.trim() || `Màu ${active+1}`) : "Thư viện ảnh sản phẩm (3 ảnh)";
    const button = document.querySelector(`#prodColorRows [data-edit-images="${active}"]`);
    if (row && button) {
      const images = row.images.filter(Boolean);
      button.innerHTML = (images.length ? `<img src="${escapeHtml(images[0])}" alt="">` : "") + `Ảnh ${images.length}/3`;
    }
  }

  function renderColorRows() {
    const { rows, active, kit } = colorDraft;
    document.getElementById("prodStock").readOnly = kit || rows.length > 0;
    document.getElementById("prodColorRows").innerHTML = rows.map((c, index) => `
      <div class="color-row" data-color-row="${index}">
        <label>Tên màu<input class="form-input" data-color-name maxlength="50" value="${escapeHtml(c.name)}" placeholder="VD: Trắng xanh"></label>
        <label>Số lượng<input class="form-input" data-color-stock type="number" inputmode="numeric" min="0" step="1" value="${c.stock}"></label>
        <button type="button" class="btn btn-secondary" data-edit-images="${index}" aria-pressed="${index === active}">
          ${c.images.find(Boolean) ? `<img src="${escapeHtml(c.images.find(Boolean))}" alt="">` : ""}Ảnh ${c.images.filter(Boolean).length}/3
        </button>
        <button type="button" class="btn btn-secondary" data-drop-color aria-label="Xóa màu ${index+1}">×</button>
      </div>`).join("");
    refreshColorInfo();
  }

  function selectColorRow(index) {
    colorDraft.active = index;
    const row = colorDraft.rows[index];
    if (row) state.productImageSlots = row.images;
    const empty = getFirstEmptyImageSlot();
    state.activeImageSlot = Math.max(0, empty);
    state.imageAutoFill = empty !== -1;
    document.getElementById("prodImageUrlInput").value = "";
    renderColorRows();
    renderProductImageSlots();
    updateDefaultImageStatus();
  }

  function initColorControls() {
    const editor = document.getElementById("prodColors");
    editor.addEventListener("input", e => {
      const line = e.target.closest("[data-color-row]");
      if (!line) return;
      const c = colorDraft.rows[Number(line.dataset.colorRow)];
      if (e.target.hasAttribute("data-color-name")) c.name = e.target.value;
      else c.stock = e.target.value === "" ? "" : Number(e.target.value);
      refreshColorInfo();
    });
    editor.addEventListener("click", e => {
      const button = e.target.closest("button");
      if (!button || !colorDraft || colorDraft.kit) return;
      if (state.imageUploadingSlot !== -1) return showToast("Hãy chờ tải ảnh xong.", "info");
      const { rows, active } = colorDraft;
      const index = Number(button.closest("[data-color-row]")?.dataset.colorRow);
      if (button.id === "addProductColor") {
        const first = !rows.length;
        rows.push({name:"", stock:first ? Number(document.getElementById("prodStock").value) : 0,
          images:first ? state.productImageSlots : ["","",""]});
        selectColorRow(rows.length - 1);
        editor.querySelector(`[data-color-row="${rows.length - 1}"] [data-color-name]`).focus();
      } else if (button.hasAttribute("data-drop-color")) {
        if (rows.length === 1 && colorDraft.pending) return showToast("Hãy chia kho hàng hoàn trước khi gỡ màu.", "error");
        if (rows.length > 1 && rows[index].id && rows[index].stock > 0) {
          return showToast("Hãy phân bổ hết số lượng của màu này trước khi xóa.", "error");
        }
        if (rows[index].id && !window.confirm("Gỡ màu này khỏi sản phẩm? Thay đổi có hiệu lực khi lưu.")) return;
        rows.splice(index, 1);
        if (!rows.length && colorDraft.splitting) document.getElementById("prodStock").value = colorDraft.original;
        selectColorRow(Math.max(0, Math.min(rows.length-1, active - (index < active ? 1 : 0))));
      } else if (button.hasAttribute("data-edit-images")) {
        selectColorRow(index);
        document.getElementById("prodImageStudio").scrollIntoView({block:"nearest"});
      }
    });
  }

  function colorPayload(isEdit, originalStock) {
    const { rows, initial, revision, splitting, original } = colorDraft;
    if (state.imageUploadingSlot !== -1) throw Error("Hãy chờ tải ảnh xong trước khi lưu.");
    if (initial === JSON.stringify(rows)) return {};
    const names = new Set();
    const colors = rows.map((row, i) => {
      const name = row.name.trim().replace(/\s+/g, " ");
      const images = [...new Set(row.images.filter(Boolean))];
      const duplicate = names.has(name.toLocaleLowerCase("vi"));
      const invalid = !Number.isInteger(row.stock) || row.stock < 0;
      if (!name || duplicate || invalid || !images.length) {
        selectColorRow(i);
        document.querySelector(`[data-color-row="${i}"] ${invalid ? "[data-color-stock]" : "[data-color-name]"}`).focus();
        throw Error(!name || duplicate ? "Hãy nhập tên riêng cho từng màu." : invalid
          ? "Số lượng từng màu phải là số nguyên từ 0." : `Hãy thêm ít nhất một ảnh cho màu ${name}.`);
      }
      names.add(name.toLocaleLowerCase("vi"));
      return {id:row.id, name, stock:row.stock, images};
    });
    if (splitting && colors.length && colors.reduce((n,c) => n+c.stock,0) !== original) {
      throw Error(`Hãy phân bổ đúng ${original} sản phẩm trước khi lưu.`);
    }
    return {colors, ...(isEdit ? {expected_stock:originalStock, color_revision:revision} : {})};
  }

  function openProductModal(product = null) {
    const isEdit = Boolean(product);
    resetVideoSearch();
    const videoInput = document.getElementById("prodVideo");
    videoInput.value = product?.video_id ? videoLink(product.video_id) : "";
    videoInput.dataset.original = videoInput.value;
    document.getElementById("productModalTitle").textContent = isEdit
      ? `Chỉnh sửa sản phẩm #${product.id}`
      : "Thêm sản phẩm mới";

    document.getElementById("prodId").value = isEdit ? String(product.id) : "";
    document.getElementById("prodName").value = isEdit ? product.name || "" : "";
    document.getElementById("prodCategory").value =
      isEdit && product.category
        ? product.category
        : state.categories[0]?.code || "ban-phim-co";
    document.getElementById("prodPrice").value = isEdit ? product.price : "";
    document.getElementById("prodOriginalPrice").value =
      isEdit && product.original_price ? product.original_price : "";
    const stockInput = document.getElementById("prodStock");
    const kit = Boolean(isEdit && product.component_ids?.length);
    setWarrantyEditor(product, kit);
    stockInput.readOnly = kit;
    document.getElementById("prodCategory").disabled = kit;
    document.getElementById("kitStockHint").hidden = !kit;
    stockInput.value = isEdit ? product.stock : 15;
    stockInput.dataset.original = stockInput.value;
    document.getElementById("prodDescription").value = isEdit ? product.description || "" : "";
    document.getElementById("prodFeatured").checked = isEdit ? Boolean(product.is_featured) : false;

    state.editingProductSku = isEdit ? String(product.sku || "").trim() : "";
    state.imageUploadingSlot = -1;

    const existingImages = [];
    if (isEdit) {
      const sourceList = Array.isArray(product.images) && product.images.length
        ? product.images
        : [product.image || product.image_url || "", ...(Array.isArray(product.gallery_images) ? product.gallery_images : [])];
      for (const item of sourceList) {
        const clean = typeof item === "string" ? item.trim() : "";
        if (clean && !existingImages.includes(clean)) {
          existingImages.push(clean);
        }
        if (existingImages.length >= 3) break;
      }
    }
    state.productImageSlots = [
      existingImages[0] || "",
      existingImages[1] || "",
      existingImages[2] || "",
    ];
    setupColors(product, kit);
    const firstEmpty = getFirstEmptyImageSlot();
    state.activeImageSlot = firstEmpty !== -1 ? firstEmpty : 0;
    state.imageAutoFill = firstEmpty !== -1;

    const urlInput = document.getElementById("prodImageUrlInput");
    if (urlInput) urlInput.value = "";
    renderProductImageSlots();
    updateDefaultImageStatus();

    const specs = isEdit && Array.isArray(product.specs) ? product.specs : [];
    const highlights = isEdit && product.highlights?.length ? product.highlights : specs.slice(0, 3);
    document.getElementById("prodTechnicalSpecs").value = specs.join("\n");
    document.getElementById("prodSpec1").value = highlights[0] || "";
    document.getElementById("prodSpec2").value = highlights[1] || "";
    document.getElementById("prodSpec3").value = highlights[2] || "";

    const useCases = new Set(isEdit && Array.isArray(product.use_cases) ? product.use_cases : []);
    document.querySelectorAll('#productForm input[name="use_cases"]').forEach((cb) => {
      cb.checked = useCases.has(cb.value);
    });

    openModal("productModal");
  }

  async function handleAIGenerateProduct() {
    const name = document.getElementById("prodName").value.trim();
    const category = document.getElementById("prodCategory").value;
    const priceRaw = document.getElementById("prodPrice").value;
    const price = parseInt(priceRaw, 10);

    if (!name) {
      showToast("Vui lòng nhập Tên sản phẩm trước khi gọi AI!", "error");
      document.getElementById("prodName").focus();
      return;
    }
    if (Number.isNaN(price) || price < 0) {
      showToast("Vui lòng nhập Giá bán hợp lệ trước khi gọi AI!", "error");
      document.getElementById("prodPrice").focus();
      return;
    }

    const btn = document.getElementById("aiGenerateBtn");
    const textEl = btn.querySelector(".ai-btn-text");
    const originalText = textEl.textContent;
    btn.disabled = true;
    textEl.innerHTML = adminIcon("hourglass") + " Gemini AI đang viết nội dung...";

    try {
      const res = await adminFetch("/api/admin/ai/generate-product", {
        method: "POST",
        body: JSON.stringify({ name, price, category }),
      });

      if (res.description) {
        document.getElementById("prodDescription").value = res.description;
      }

      const specs = Array.isArray(res.specs) ? res.specs : [];
      const highlights = Array.isArray(res.highlights) ? res.highlights : specs.slice(0, 3);
      if (specs.length) document.getElementById("prodTechnicalSpecs").value = specs.join("\n");
      if (highlights.length) {
        document.getElementById("prodSpec1").value = highlights[0] || "";
        document.getElementById("prodSpec2").value = highlights[1] || "";
        document.getElementById("prodSpec3").value = highlights[2] || "";
      }

      const aiUseCases = new Set(Array.isArray(res.use_cases) ? res.use_cases : []);
      document.querySelectorAll('#productForm input[name="use_cases"]').forEach((cb) => {
        cb.checked = aiUseCases.has(cb.value);
      });

      showToast("AI đã điền xong mô tả, 3 tem thông số và tag nhu cầu!", "success");
    } catch (err) {
      showToast(err.message || "Không thể tạo nội dung bằng AI!", "error");
    } finally {
      btn.disabled = false;
      textEl.innerHTML = adminIcon("sparkles");
      textEl.append(originalText);
    }
  }

  async function handleSaveProduct(e) {
    e.preventDefault();
    const idRaw = document.getElementById("prodId").value.trim();
    const isEdit = Boolean(idRaw);

    const name = document.getElementById("prodName").value.trim();
    const category = document.getElementById("prodCategory").value;
    const price = parseInt(document.getElementById("prodPrice").value, 10);
    const origRaw = document.getElementById("prodOriginalPrice").value.trim();
    const original_price = origRaw === "" ? null : parseInt(origRaw, 10);
    const stockInput = document.getElementById("prodStock");
    const stock = parseInt(stockInput.value, 10);
    const originalStock = Number(stockInput.dataset.original);
    let colorChanges;
    try { colorChanges = colorPayload(isEdit, originalStock); }
    catch (err) { showToast(err.message, "error"); return; }
    const description = document.getElementById("prodDescription").value.trim();
    const is_featured = document.getElementById("prodFeatured").checked;

    const orderedImages = [];
    for (const rawImg of colorDraft.rows[0]?.images || state.productImageSlots || []) {
      const clean = String(rawImg || "").trim();
      if (clean && !orderedImages.includes(clean)) {
        orderedImages.push(clean);
      }
      if (orderedImages.length >= 3) break;
    }
    const primaryImage = orderedImages[0] || "";
    const galleryImages = orderedImages.slice(1, 3);

    const specs = document.getElementById("prodTechnicalSpecs").value.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    const highlights = [
      document.getElementById("prodSpec1").value.trim(),
      document.getElementById("prodSpec2").value.trim(),
      document.getElementById("prodSpec3").value.trim(),
    ].filter(Boolean);

    const use_cases = Array.from(
      document.querySelectorAll('#productForm input[name="use_cases"]:checked')
    ).map((cb) => cb.value);

    if (!name) {
      showToast("Tên sản phẩm không được để trống!", "error");
      return;
    }
    if (Number.isNaN(price) || price < 0) {
      showToast("Giá bán không hợp lệ!", "error");
      return;
    }
    if (original_price !== null && (Number.isNaN(original_price) || original_price < 0 || (original_price > 0 && original_price < price))) {
      showToast("Giá gốc không được nhỏ hơn giá bán!", "error");
      return;
    }
    if (Number.isNaN(stock) || stock < 0) {
      showToast("Số lượng tồn kho không hợp lệ!", "error");
      return;
    }

    const type = document.getElementById("prodWarrantyType");
    const duration = document.getElementById("prodWarrantyDuration");
    if (!duration.checkValidity()) {
      showToast("Thời hạn phải là số nguyên dương.", "error");
      duration.focus();
      return;
    }
    const warranty = {};
    if (!type.disabled && (type.value !== type.dataset.original || duration.value !== duration.dataset.original)) {
      const amount = duration.value ? Number(duration.value) : null;
      warranty.warranty_months = type.value === "none" ? 0 : type.value === "months" ? amount : null;
      warranty.warranty_test_days = type.value === "days" ? amount : null;
    }

    const payload = {
      name,
      category,
      price,
      original_price,
      ...warranty,
      ...colorChanges,
      ...(!isEdit ? { stock } : stock !== originalStock ? { stock, expected_stock: originalStock } : {}),
      image: primaryImage,
      image_url: primaryImage,
      gallery_images: galleryImages,
      images: orderedImages,

      description,
      specs,
      highlights,
      use_cases,
      is_featured,
    };

    const videoInput = document.getElementById("prodVideo");
    if (videoInput.value.trim() !== videoInput.dataset.original) {
      payload.video_url = videoInput.value.trim();
    }
    const saveBtn = document.getElementById("saveProductBtn");
    saveBtn.disabled = true;
    saveBtn.textContent = "Đang lưu...";

    try {
      if (isEdit) {
        const res = await adminFetch(`/api/admin/products/${idRaw}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        const idx = state.products.findIndex((p) => p.id === Number(idRaw));
        if (idx >= 0 && res.product) {
          state.products[idx] = res.product;
        }
        showToast("Đã cập nhật sản phẩm thành công!", "success");
      } else {
        const res = await adminFetch("/api/admin/products", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        if (res.product) {
          state.products.unshift(res.product);
        }
        showToast("Đã thêm sản phẩm mới thành công!", "success");
      }

      closeModal("productModal");
      updateFeaturedCounter();
      renderProductsTable();
      document.getElementById("tab-retail")?.syncProducts?.(state.products);
      loadDashboard().catch(() => {});
    } catch (err) {
      if (isEdit && err.status === 409 && "expected_stock" in payload) {
        await loadProducts().catch(() => {});
        const fresh = state.products.find((p) => p.id === Number(idRaw));
        if (fresh && !payload.colors && document.getElementById("prodId").value === idRaw) {
          stockInput.value = fresh.stock;
          stockInput.dataset.original = stockInput.value;
          stockInput.focus();
        }
      }
      showToast(err.message || "Không thể lưu sản phẩm!", "error");
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = "Lưu sản phẩm";
    }
  }

  async function handleDeleteProduct(productId) {
    const prod = state.products.find((p) => p.id === productId);
    const ok = await showConfirmModal({
      title: "Xóa sản phẩm",
      message: `Bạn có chắc chắn muốn xóa sản phẩm "${prod?.name || "#" + productId}"? Thao tác này không thể hoàn tác.`,
      okText: "Xóa sản phẩm",
    });
    if (!ok) return;

    try {
      await adminFetch(`/api/admin/products/${productId}`, { method: "DELETE" });
      state.products = state.products.filter((p) => p.id !== productId);
      updateFeaturedCounter();
      renderProductsTable();
      document.getElementById("tab-retail")?.syncProducts?.(state.products);
      showToast(`Đã xóa sản phẩm "${prod?.name || ""}"!`, "success");
      loadDashboard().catch(() => {});
    } catch (err) {
      showToast(err.message || "Không thể xóa sản phẩm!", "error");
    }
  }

  const videoLink = id => "https://youtu.be/" + id;
  let videoChoices = [];
  let videoSearchVersion = 0;

  function resetVideoSearch() {
    videoSearchVersion++;
    videoChoices = [];
    document.getElementById("videoPreview").replaceChildren();
    document.getElementById("videoStatus").textContent = "";
    const button = document.getElementById("findVideo");
    button.textContent = "Tự động tìm video";
    button.disabled = false;
  }

  function previewVideo() {
    const raw = document.getElementById("prodVideo").value.trim();
    const valid = /^[\w-]{11}$/;
    let id = raw;
    if (!valid.test(raw)) {
      id = "";
      try {
        const url = new URL(raw.includes("://") ? raw : "https://" + raw);
        const path = url.pathname.replace(/^\/|\/$/g, "");
        if (url.hostname === "youtu.be") id = path;
        if (["youtube.com","www.youtube.com","m.youtube.com","www.youtube-nocookie.com"].includes(url.hostname)) {
          id = path === "watch" ? url.searchParams.get("v") : path.match(/^(?:embed|shorts|live)\/([^/]+)$/)?.[1];
        }
      } catch { id = ""; }
    }
    if (!valid.test(id || "")) {
      document.getElementById("videoStatus").textContent = "Hãy nhập link YouTube hợp lệ.";
      return;
    }
    const frame = document.createElement("iframe");
    frame.title = "Xem trước video review";
    frame.src = "https://www.youtube-nocookie.com/embed/" + id + "?rel=0";
    frame.allowFullscreen = true;
    document.getElementById("videoPreview").replaceChildren(frame);
  }

  async function findVideo() {
    const name = document.getElementById("prodName").value.trim();
    const status = document.getElementById("videoStatus");
    const button = document.getElementById("findVideo");
    const input = document.getElementById("prodVideo");
    if (!name) {
      status.textContent = "Nhập tên sản phẩm trước khi tìm.";
      return;
    }
    const version = ++videoSearchVersion;
    button.disabled = true;
    try {
      if (!videoChoices.length) {
        status.textContent = "Đang tìm trên YouTube…";
        const data = await adminFetch("/api/admin/videos/search", {
          method: "POST", body: JSON.stringify({name})
        });
        if (version !== videoSearchVersion) return;
        videoChoices = data.videos.filter(item => videoLink(item.id) !== input.value);
      }
      const video = videoChoices.shift();
      if (!video) {
        status.textContent = "Không có video mới phù hợp. Bạn có thể dán link thủ công.";
        return;
      }
      input.value = videoLink(video.id);
      status.textContent = video.title + " · " + video.channel + " · " + video.views.toLocaleString("vi-VN") + " lượt xem";
      button.textContent = "Tìm video khác";
      previewVideo();
    } catch (err) {
      if (version === videoSearchVersion) status.textContent = err.message;
    } finally {
      if (version === videoSearchVersion) button.disabled = false;
    }
  }

  let filling = false;
  let stopFill = false;
  async function fillVideos() {
    const button = document.getElementById("fillVideos");
    const report = document.getElementById("fillReport");
    if (filling) {
      stopFill = true;
      button.disabled = true;
      return;
    }
    const pending = state.products.filter(p => !p.video_id);
    if (!pending.length) return showToast("Tất cả sản phẩm đã có video.", "info");
    if (!await showConfirmModal({
      title: "Tìm video còn thiếu",
      message: "Tự động tìm và đăng video cho tối đa " + pending.length + " sản phẩm trong toàn bộ danh mục. Tác vụ dùng hạn mức YouTube. Hãy giữ trang mở đến khi hoàn tất.",
      okText: "Tìm và lưu"
    })) return;
    filling = true;
    stopFill = false;
    button.textContent = "Dừng sau sản phẩm này";
    let done = 0, saved = 0;
    const summary = () => "Đã kiểm tra " + done + "/" + pending.length + " · Đã thêm " + saved + " video.";
    try {
      for (const product of pending) {
        if (stopFill) break;
        report.textContent = summary() + " Đang tìm cho " + product.name;
        const result = await adminFetch("/api/admin/products/" + product.id + "/find-video", {method:"POST"});
        done++;
        if (result.updated) saved++;
        if (result.video_id) product.video_id = result.video_id;
      }
      report.textContent = summary() + (stopFill ? " Đã dừng." : " Hoàn tất.");
    } catch (err) {
      report.textContent = summary() + " " + err.message;
    } finally {
      filling = false;
      button.disabled = false;
      button.textContent = "Tìm video còn thiếu";
      renderProductsTable();
    }
  }

  function initProductsTab() {
    document.getElementById("fillVideos").onclick = fillVideos;
    document.getElementById("findVideo").onclick = findVideo;
    document.getElementById("previewVideo").onclick = previewVideo;
    document.getElementById("clearVideo").onclick = () => {
      document.getElementById("prodVideo").value = "";
      resetVideoSearch();
    };
    document.getElementById("prodName").addEventListener("input", resetVideoSearch);
    document.getElementById("prodVideo").addEventListener("input", resetVideoSearch);
    document.getElementById("addProductBtn").addEventListener("click", () => openProductModal(null));
    document.getElementById("aiGenerateBtn").addEventListener("click", handleAIGenerateProduct);
    initColorControls();
    document.getElementById("productForm").addEventListener("submit", handleSaveProduct);

    // Quick image search buttons (Google Ảnh, Shopee, GearVN)
    document.querySelectorAll("[data-image-search]").forEach((btn) => {
      btn.addEventListener("click", () => openQuickImageSearch(btn.dataset.imageSearch));
    });

    // 3-slot grid interactions (select, remove, promote, drag & drop)
    const slotsGrid = document.getElementById("prodImageSlotsGrid");
    if (slotsGrid) {
      slotsGrid.addEventListener("click", (e) => {
        const removeBtn = e.target.closest("[data-remove-slot]");
        if (removeBtn) {
          const idx = Number(removeBtn.dataset.removeSlot);
          if (!Number.isNaN(idx) && idx >= 0 && idx <= 2) {
            state.productImageSlots[idx] = "";
            selectProductImageSlot(idx, false);
            renderProductImageSlots();
            setProductImageStatus(`Đã xóa ${getImageSlotLabel(idx)}.`);
          }
          return;
        }

        const promoteBtn = e.target.closest("[data-promote-slot]");
        if (promoteBtn) {
          const idx = Number(promoteBtn.dataset.promoteSlot);
          if (!Number.isNaN(idx) && idx > 0 && idx <= 2 && state.productImageSlots[idx]) {
            const prevMain = state.productImageSlots[0] || "";
            state.productImageSlots[0] = state.productImageSlots[idx];
            state.productImageSlots[idx] = prevMain;
            state.activeImageSlot = 0;
            state.imageAutoFill = false;
            renderProductImageSlots();
            setProductImageStatus("Đã đặt làm Ảnh 1 (Chính)!", "success");
            showToast("Đã đặt làm ảnh đại diện chính!", "success");
          }
          return;
        }

        const targetBtn = e.target.closest("[data-slot-target]");
        if (targetBtn) {
          const idx = Number(targetBtn.dataset.slotTarget);
          if (!Number.isNaN(idx)) {
            selectProductImageSlot(idx, false);
            targetBtn.focus({ preventScroll: true });
          }
        }
      });

      slotsGrid.addEventListener("dragover", (e) => {
        const card = e.target.closest(".image-slot-card");
        if (!card) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
        card.classList.add("dragging");
      });

      slotsGrid.addEventListener("dragleave", (e) => {
        const card = e.target.closest(".image-slot-card");
        if (card) card.classList.remove("dragging");
      });

      slotsGrid.addEventListener("drop", (e) => {
        const card = e.target.closest(".image-slot-card");
        if (!card) return;
        e.preventDefault();
        card.classList.remove("dragging");
        const idx = Number(card.dataset.slot);
        if (!Number.isNaN(idx)) {
          selectProductImageSlot(idx, false);
          handleImageDataTransfer(e.dataTransfer, { targetSlot: idx, fromAutoZone: false });
        }
      });
    }

    // Smart Paste & Drag-Drop Zone
    const pasteZone = document.getElementById("prodPasteZone");
    if (pasteZone) {
      pasteZone.addEventListener("click", () => {
        const nextEmpty = getFirstEmptyImageSlot();
        if (nextEmpty !== -1) {
          selectProductImageSlot(nextEmpty, true);
        } else {
          setProductImageStatus("Đã đủ 3 ảnh. Bấm chọn 1 ô để thay ảnh hoặc xóa bớt ô cũ.");
        }
        pasteZone.focus({ preventScroll: true });
      });

      pasteZone.addEventListener("dragover", (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
        pasteZone.classList.add("dragging");
      });

      pasteZone.addEventListener("dragleave", () => {
        pasteZone.classList.remove("dragging");
      });

      pasteZone.addEventListener("drop", (e) => {
        e.preventDefault();
        pasteZone.classList.remove("dragging");
        pasteZone.focus({ preventScroll: true });
        handleImageDataTransfer(e.dataTransfer, { fromAutoZone: true });
      });
    }

    // URL input + Apply button
    const applyUrl = async () => {
      const input = document.getElementById("prodImageUrlInput");
      const rawUrl = input?.value.trim() || "";
      if (!rawUrl) {
        setProductImageStatus("Vui lòng dán URL ảnh hợp lệ!", "error");
        showToast("Vui lòng dán URL ảnh hợp lệ!", "error");
        input?.focus();
        return;
      }
      const ok = await applyImageToSlot({
        imageUrl: rawUrl,
        targetSlot: state.imageAutoFill ? null : state.activeImageSlot,
        fromAutoZone: state.imageAutoFill,
      });
      if (ok && input) {
        input.value = "";
      }
    };

    document.getElementById("applyImageUrlBtn")?.addEventListener("click", applyUrl);
    document.getElementById("prodImageUrlInput")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        applyUrl();
      }
    });

    // File picker (supports 1 or multiple files)
    document.getElementById("prodImageFileInput")?.addEventListener("change", async (e) => {
      const files = Array.from(e.target.files || []);
      e.target.value = "";
      if (!files.length) return;

      for (let i = 0; i < files.length; i += 1) {
        const useExplicitSlot = i === 0 && !state.imageAutoFill;
        const ok = await applyImageToSlot({
          file: files[i],
          targetSlot: useExplicitSlot ? state.activeImageSlot : null,
          fromAutoZone: !useExplicitSlot,
        });
        if (!ok) break;
      }
    });

    // Global paste listener while Product Modal is open
    document.addEventListener("paste", (e) => {
      const modal = document.getElementById("productModal");
      if (!modal || !modal.classList.contains("open")) return;

      const active = document.activeElement;
      if (active?.closest("#prodPasteZone")) {
        e.preventDefault();
        handleImageDataTransfer(e.clipboardData, { fromAutoZone: true });
        return;
      }

      const slotTarget = active?.closest(".image-slot-target");
      if (slotTarget) {
        e.preventDefault();
        const idx = Number(slotTarget.dataset.slotTarget);
        handleImageDataTransfer(e.clipboardData, { targetSlot: idx, fromAutoZone: false });
        return;
      }

      const isTextControl =
        active &&
        (active.tagName === "INPUT" ||
          active.tagName === "TEXTAREA" ||
          active.isContentEditable);
      if (!isTextControl) {
        const hasClipboardImage = Array.from(e.clipboardData?.items || []).some(
          (item) => item.kind === "file" && item.type.startsWith("image/")
        );
        if (hasClipboardImage) {
          e.preventDefault();
          handleImageDataTransfer(e.clipboardData, { fromAutoZone: state.imageAutoFill });
        }
      }
    });

    document.getElementById("productSearchInput").addEventListener("input", (e) => {
      state.productFilters.search = e.target.value;
      state.productPage = 1;
      renderProductsTable();
    });

    document.getElementById("productCategoryFilter").addEventListener("change", (e) => {
      state.productFilters.category = e.target.value;
      state.productPage = 1;
      renderProductsTable();
    });

    document.getElementById("lowStockFilterBtn").addEventListener("click", () => {
      state.productFilters.lowStockOnly = !state.productFilters.lowStockOnly;
      state.productPage = 1;
      syncLowStockFilterButton();
      renderProductsTable();
    });

    document.getElementById("featuredCounterPill").addEventListener("click", () => {
      state.productFilters.featuredOnly = !state.productFilters.featuredOnly;
      state.productPage = 1;
      renderProductsTable();
    });

    document.getElementById("productSortSelect").addEventListener("change", (e) => {
      state.productFilters.sort = e.target.value;
      state.productPage = 1;
      renderProductsTable();
    });

    document.getElementById("productPagination").addEventListener("click", (e) => {
      const button = e.target.closest("button[data-page]");
      if (!button || button.disabled) return;
      state.productPage = Number(button.dataset.page);
      renderProductsTable();
    });

    document.getElementById("productsTableBody").addEventListener("change", (e) => {
      const toggle = e.target.closest(".js-featured-toggle");
      if (toggle) {
        handleToggleFeatured(Number(toggle.dataset.id), toggle);
      }
    });

    document.getElementById("productsTableBody").addEventListener("click", (e) => {
      const stockButton = e.target.closest("[data-stock-alert]");
      if (stockButton) return openStockAlerts(Number(stockButton.dataset.stockAlert));
      const editBtn = e.target.closest(".js-edit-product");
      if (editBtn) {
        const prod = state.products.find((p) => p.id === Number(editBtn.dataset.id));
        if (prod) openProductModal(prod);
        return;
      }

      const delBtn = e.target.closest(".js-delete-product");
      if (delBtn) {
        handleDeleteProduct(Number(delBtn.dataset.id));
      }
    });
  }

  // ==========================================================================
  // 8. TAB 3 — QUẢN LÝ ĐƠN HÀNG (O2O & IN PHIẾU ĐƠN)
  // ==========================================================================
  function getStatusOptionsForOrder(deliveryMethod) {
    if (deliveryMethod === "pickup") {
      return [
        { value: "pending", label: "Chờ xác nhận" },
        { value: "confirmed", label: "Đã giữ hàng" },
        { value: "shipping", label: "Sẵn sàng nhận tại quầy" },
        { value: "completed", label: "Đã nhận tại cửa hàng" },
        { value: "cancelled", label: "Đã hủy" },
      ];
    }
    return [
      { value: "pending", label: "Chờ xác nhận" },
      { value: "confirmed", label: "Đã xác nhận" },
      { value: "shipping", label: "Đang giao hàng" },
      { value: "completed", label: "Hoàn tất" },
      { value: "cancelled", label: "Đã hủy" },
    ];
  }

  function getStatusLabel(status, deliveryMethod) {
    const opts = getStatusOptionsForOrder(deliveryMethod);
    const found = opts.find((o) => o.value === normalizeOrderStatus(status));
    return found ? found.label : status;
  }

  function normalizeOrderStatus(status) {
    return status === "Đã hủy" ? "cancelled" : status;
  }

  function getOrderStatusGroup(status) {
    return ["confirmed", "shipping"].includes(status) ? "processing" : status;
  }

  function getOrderPayment(order) {
    if (order.refunded) return "refunded";
    if (order.payment_method === "vietqr") {
      if (order.payment_status === "paid") {
        return normalizeOrderStatus(order.status) === "cancelled" ? "refund" : "paid";
      }
      if (order.payment_status === "pending_verification") return "pending";
      return "unpaid";
    }
    return order.delivery_method === "pickup" ? "counter" : "cod";
  }

  function renderOrderPaymentBadge(payment) {
    return `<span class="badge-pay badge-pay-${payment}">${ORDER_PAYMENT_LABELS[payment]}</span>`;
  }

  function pickupDeadline(order) {
    if (order.delivery_method !== "pickup" || !order.pickup_expires_at ||
        order.payment_status !== "unpaid" || !["pending", "confirmed"].includes(order.status)) return "";
    return "Giữ đến " + formatDateTimeVN(order.pickup_expires_at, "Asia/Ho_Chi_Minh");
  }

  function activeDeliveryDeadline(order) {
    if (order.delivery_method === "pickup" || !order.delivery_by) return NaN;
    const status = normalizeOrderStatus(order.status);
    if (status === "completed" || status === "cancelled") return NaN;
    return Date.parse(order.delivery_by);
  }

  function isDeliveryOverdue(order) {
    return activeDeliveryDeadline(order) <= Date.now();
  }

  let deadlineTimer;
  let nextDeadline = Infinity;

  function scheduleDeliveryCheck() {
    clearTimeout(deadlineTimer);
    const now = Date.now();
    nextDeadline = Infinity;
    for (const order of state.orders) {
      const due = activeDeliveryDeadline(order);
      if (due > now && due < nextDeadline) nextDeadline = due;
    }
    if (Number.isFinite(nextDeadline)) {
      deadlineTimer = setTimeout(renderOrdersTable, Math.min(nextDeadline - now, 2147483647));
    }
  }

  function updateOpenOrderDeadline() {
    const modal = document.getElementById("orderModal");
    if (!modal.classList.contains("open")) return;
    const order = state.orders.find(o => o.id === state.activeOrderForPrint?.id);
    const overdue = order && isDeliveryOverdue(order);
    for (const el of modal.querySelectorAll(".badge-overdue, .order-overdue-note")) {
      el.hidden = !overdue;
    }
  }

  function getShippingTypeLabel(order) {
    if (order.delivery_method === "pickup") {
      return "Nhận tại Cửa hàng Thủ Đức";
    }
    if (order.fast_label) return order.fast_label;
    if (order.shipping_type === "express_morning") return "Giao nhanh buổi sáng";
    if (order.shipping_type === "express_2h") {
      return "Giao hỏa tốc 2H nội thành TP.HCM";
    }
    return "Giao hàng tiêu chuẩn";
  }

  async function loadOrders() {
    let data;
    try {
      data = await adminFetch("/api/admin/orders");
    } catch (error) {
      if (!state.orders.length) {
        document.getElementById("recentOrdersBody").innerHTML =
          '<tr><td colspan="5" class="table-empty">Không thể tải đơn hàng.</td></tr>';
      }
      if (document.getElementById("orderTableFooter").hidden) {
        document.getElementById("ordersTableBody").innerHTML =
          '<tr><td colspan="7" class="table-empty">Không thể tải danh sách đơn hàng.</td></tr>';
      }
      throw error;
    }
    state.orders = Array.isArray(data) ? data : [];
    renderRecentOrders();
    renderOrdersTable();
  }

  function orderPriorityRank(order) {
    const status = normalizeOrderStatus(order.status);
    if (isDeliveryOverdue(order)) return 0;
    if (order.service_status === "pending" || (status === "cancelled" && getOrderPayment(order) === "pending")) return 1;
    const isFast = Boolean(order.fast_label || order.shipping_type === "express_2h" || order.shipping_type === "express_morning");
    if (status === "pending") return isFast ? 2 : 3;
    if (status === "confirmed") return isFast ? 4 : 5;
    if (status === "shipping") return 6;
    if (status === "completed") return 7;
    return 8;
  }

  function getFilteredOrders() {
    const { delivery, status, payment, time, sort, search } = state.orderFilters;
    const q = search.trim().toLocaleLowerCase("vi-VN");
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const start = new Date(today);
    const end = new Date(today);
    if (time !== "all" && time !== "today") start.setDate(start.getDate() - (Number(time) - 1));
    end.setDate(end.getDate() + 1);

    const filtered = state.orders.filter((o) => {
      if (delivery !== "all" && o.delivery_method !== delivery) return false;
      const orderStatus = normalizeOrderStatus(o.status);
      if (status === "service") {
        if (!o.service_status && !o.refunded) return false;
      } else if (status !== "all" && status !== orderStatus && status !== getOrderStatusGroup(orderStatus)) {
        return false;
      }
      if (payment !== "all" && payment !== getOrderPayment(o)) return false;
      if (time !== "all") {
        const createdAt = new Date(o.created_at);
        if (!o.created_at || !(createdAt >= start && createdAt < end)) return false;
      }
      return !q || [o.order_code || `DA${1000 + o.id}`, o.customer_phone, o.customer_name].some(
        (value) => String(value ?? "").toLocaleLowerCase("vi-VN").includes(q)
      );
    });

    if (sort !== "priority") return filtered;
    return [...filtered].sort((a, b) => {
      const rankDiff = orderPriorityRank(a) - orderPriorityRank(b);
      if (rankDiff !== 0) return rankDiff;
      const aDue = a.delivery_by ? Date.parse(a.delivery_by) : Number.POSITIVE_INFINITY;
      const bDue = b.delivery_by ? Date.parse(b.delivery_by) : Number.POSITIVE_INFINITY;
      if (aDue !== bDue) return aDue - bDue;
      return (Number(b.id) || 0) - (Number(a.id) || 0);
    });
  }

  function renderOrderFilters() {
    const filters = state.orderFilters;
    const statusCounts = new Map();
    const channelCounts = new Map();
    for (const order of state.orders) {
      const group = getOrderStatusGroup(normalizeOrderStatus(order.status));
      statusCounts.set(group, (statusCounts.get(group) || 0) + 1);
      if (order.service_status || order.refunded) {
        statusCounts.set("service", (statusCounts.get("service") || 0) + 1);
      }
      const channel = order.delivery_method;
      channelCounts.set(channel, (channelCounts.get(channel) || 0) + 1);
    }
    for (const card of document.querySelectorAll("#orderSummary button")) {
      const group = card.dataset.orderStatus;
      const count = group === "all" ? state.orders.length : statusCounts.get(group) || 0;
      card.querySelector("strong").textContent = count.toLocaleString("vi-VN");
      card.setAttribute("aria-pressed", String(group === filters.status));
    }
    for (const chip of document.querySelectorAll("#orderO2OChips button")) {
      const channel = chip.dataset.delivery;
      const count = channel === "all" ? state.orders.length : channelCounts.get(channel) || 0;
      const active = channel === filters.delivery;
      chip.querySelector("span").textContent = `(${count.toLocaleString("vi-VN")})`;
      chip.classList.toggle("active", active);
      chip.setAttribute("aria-pressed", String(active));
    }
    for (const [filter, id] of Object.entries(ORDER_FILTER_CONTROLS)) {
      const control = document.getElementById(id);
      if (control.value !== filters[filter]) control.value = filters[filter];
      if (control.tagName === "SELECT") {
        const changed = filters[filter] !== ORDER_FILTER_DEFAULTS[filter];
        control.classList.toggle("is-filtered", changed && filter !== "sort");
        control.classList.toggle("is-priority", filter === "sort" && filters.sort === "priority");
      }
    }
    document.getElementById("clearOrderFilters").hidden = !Object.entries(ORDER_FILTER_DEFAULTS).some(
      ([key, value]) => filters[key].trim() !== value
    );
  }

  function renderOrderPagination(total, start, pageCount) {
    const page = state.orderPage;
    const end = Math.min(start + ORDER_PAGE_SIZE, total);
    document.getElementById("orderPageSummary").textContent =
      `Hiển thị ${total ? start + 1 : 0}–${end} trên tổng ${total} đơn hàng`;
    document.getElementById("orderTableFooter").hidden = false;

    const pages = [];
    for (let n = 1; n <= pageCount; n += 1) {
      if (n === 1 || n === pageCount || Math.abs(n - page) <= 1) {
        if (pages.length && n - pages.at(-1) > 1) pages.push(n - pages.at(-1) === 2 ? n - 1 : null);
        pages.push(n);
      }
    }
    document.getElementById("orderPagination").innerHTML = `
      <button type="button" data-page="${page - 1}" ${page === 1 ? "disabled" : ""}>Trước</button>
      ${pages.map((n) => n === null
        ? '<span aria-hidden="true">…</span>'
        : `<button type="button" data-page="${n}" aria-label="Trang ${n}" ${n === page ? 'aria-current="page"' : ""}>${n}</button>`
      ).join("")}
      <button type="button" data-page="${page + 1}" ${page === pageCount ? "disabled" : ""}>Sau</button>
    `;
  }

  function renderOrdersTable() {
    scheduleDeliveryCheck();
    updateOpenOrderDeadline();
    const tbody = document.getElementById("ordersTableBody");
    const list = getFilteredOrders();
    const pageCount = Math.max(1, Math.ceil(list.length / ORDER_PAGE_SIZE));
    state.orderPage = Math.min(state.orderPage, pageCount);
    const start = (state.orderPage - 1) * ORDER_PAGE_SIZE;
    renderOrderFilters();
    renderOrderPagination(list.length, start, pageCount);
    tbody.innerHTML = list
      .slice(start, start + ORDER_PAGE_SIZE)
      .map((o) => {
        const isPickup = o.delivery_method === "pickup";
        const o2oBadge = isPickup
          ? `<span class="badge-o2o badge-o2o-pickup">${adminIcon("store")} Giữ hàng tại Cửa hàng</span>`
          : `<span class="badge-o2o badge-o2o-delivery">${adminIcon("truck")} ${o.fast_label ? "Giao nhanh" : "Giao tận nơi"}</span>`;
        const schedule = pickupDeadline(o) || o.fast_label;
        const overdue = isDeliveryOverdue(o);

        const status = normalizeOrderStatus(o.status);
        const isCancelled = status === "cancelled";
        const updating = state.updatingOrders.has(o.id);
        const orderCode = escapeHtml(o.order_code || `DA${1000 + o.id}`);
        const canConfirmPayment = o.payment_method === "vietqr" && o.payment_status !== "paid" && !isCancelled;
        const reconcile = isCancelled && getOrderPayment(o) === "pending" && state.currentUser.role === "admin";

        const next = {
          pending:["confirmed","cancelled"],
          confirmed:[o.delivery_method === "pickup" ? "completed" : "shipping","cancelled"],
          shipping:["completed","cancelled"]
        }[status] || [];
        const optionsHtml = getStatusOptionsForOrder(o.delivery_method)
          .filter(opt => opt.value === status || (next.includes(opt.value) &&
            !(canConfirmPayment && ["shipping","completed"].includes(opt.value))))
          .map(
            (opt) =>
              `<option value="${opt.value}" ${status === opt.value ? "selected" : ""}>${escapeHtml(
                opt.label
              )}</option>`
          )
          .join("");

        const svcBadge = o.service_status === "pending"
          ? `<button type="button" class="order-service-tag is-pending js-open-order-service" data-id="${o.id}" title="${escapeHtml(o.service_reason || "Yêu cầu đổi trả đang chờ xử lý")}">${o.service_kind === "refund" ? "Yêu cầu hoàn tiền" : "Yêu cầu đổi hàng"}</button>`
          : o.service_status === "resolved"
            ? `<span class="order-service-tag is-resolved">${o.refunded ? "Đã hoàn tiền" : o.service_kind === "refund" ? "Hoàn một phần" : "Đã đổi hàng"}</span>`
            : o.service_status === "rejected"
              ? `<span class="order-service-tag is-rejected">Từ chối đổi trả</span>`
              : "";

        return `
          <tr data-order-id="${o.id}">
            <td>
              <div class="order-code">${orderCode}</div>
              <div class="order-date">${formatDateTimeVN(o.created_at)}</div>
              ${svcBadge}
            </td>
            <td>
              <div><strong>${escapeHtml(o.customer_name)}</strong></div>
              <div class="customer-phone">${escapeHtml(o.customer_phone)}</div>
            </td>
            <td>${o2oBadge}${overdue ? ' <span class="badge-overdue">Quá hạn giao</span>' : ""}${schedule ? `<div class="order-date${overdue ? " is-overdue" : ""}">${escapeHtml(schedule)}</div>` : ""}</td>
            <td>${renderOrderPaymentBadge(getOrderPayment(o))}</td>
            <td class="price-cell">
              <div class="price-main">${formatVND(o.total_amount)}</div>
            </td>
            <td>
              <select
                class="status-select st-${escapeHtml(status)} js-order-status"
                data-id="${o.id}"
                aria-label="Trạng thái đơn ${orderCode}"
                ${isCancelled || status === "completed" || updating ? "disabled" : ""}
                ${isCancelled ? 'title="Đơn hàng đã hủy không thể thay đổi trạng thái"' : ""}
              >
                ${optionsHtml}
              </select>
            </td>
            <td class="text-right">
              <div class="row-actions">
                ${
                  canConfirmPayment && state.currentUser.role === "admin"
                    ? `<button type="button" class="btn btn-confirm-pay btn-xs js-confirm-payment" data-id="${o.id}" ${updating ? "disabled" : ""}>
                        ${adminIcon("check")} Xác nhận đã nhận tiền
                      </button>`
                    : ""
                }
                ${reconcile ? `
                  <button type="button" class="btn btn-confirm-pay btn-xs" data-reconcile="received" data-id="${o.id}" ${updating ? "disabled" : ""}>Đã nhận tiền</button>
                  <button type="button" class="btn btn-secondary btn-xs" data-reconcile="missing" data-id="${o.id}" ${updating ? "disabled" : ""}>Không nhận được tiền</button>
                ` : ""}
                <button type="button" class="btn btn-secondary btn-xs js-view-order" data-id="${o.id}">
                  ${adminIcon("eye")} Xem chi tiết
                </button>
                <button type="button" class="btn btn-secondary btn-xs js-print-order" data-id="${o.id}">
                  ${adminIcon("printer")} In phiếu
                </button>
              </div>
            </td>
          </tr>
        `;
      })
      .join("") || `<tr><td colspan="7" class="table-empty">${state.orders.length
        ? "Không có đơn hàng nào khớp với bộ lọc hiện tại."
        : "Chưa có đơn hàng."}</td></tr>`;
    window.lucide?.createIcons({ attrs: { "stroke-width": 1.75 } });
  }

  async function handleConfirmOrderPayment(orderId) {
    const order = state.orders.find((o) => o.id === orderId);
    if (!order || confirmResolver || state.updatingOrders.has(orderId)) return;

    const orderCode = order.order_code || `DA${1000 + order.id}`;
    const transferNote = `DATech ${orderCode}`;
    state.updatingOrders.add(orderId);

    try {
      const ok = await showConfirmModal({
        title: "Xác nhận đã nhận tiền VietQR",
        message: `Xác nhận đã nhận đủ ${formatVND(order.total_amount)} từ giao dịch nội dung "${transferNote}" cho đơn hàng ${orderCode}?`,
        okText: "Xác nhận đã nhận tiền",
      });
      if (!ok) return;
      renderOrdersTable();
      const res = await adminFetch(`/api/admin/orders/${orderId}/confirm-payment`, {
        method: "PATCH",
      });
      const current = state.orders.find((o) => o.id === orderId) || order;
      current.payment_status = "paid";
      current.status = res?.status || (current.status === "pending" ? "confirmed" : current.status);
      renderRecentOrders();
      showToast(`Đã xác nhận thanh toán cho đơn ${orderCode}!`, "success");
      loadDashboard().catch(() => {});
    } catch (err) {
      showToast(err.message || "Không thể xác nhận thanh toán!", "error");
    } finally {
      state.updatingOrders.delete(orderId);
      renderOrdersTable();
    }
  }

  async function reconcileTransfer(orderId, received) {
    const order = state.orders.find((o) => o.id === orderId);
    if (!order || confirmResolver || state.updatingOrders.has(orderId)) return;
    const code = order.order_code || `DA${1000 + orderId}`;
    const ok = await showConfirmModal({
      title: `Đối soát đơn đã hủy ${code}`,
      message: received
        ? `Đã kiểm tra và nhận đủ ${formatVND(order.total_amount)} với nội dung "DATech ${code}"? Đơn vẫn bị hủy. Hệ thống sẽ tạo yêu cầu hoàn tiền trong mục Vận hành.`
        : `Đã kiểm tra sao kê và xác nhận không nhận được tiền cho đơn ${code}? Thao tác này sẽ kết thúc đối soát.`,
      okText: received ? "Tạo yêu cầu hoàn tiền" : "Xác nhận không nhận tiền",
    });
    if (!ok) return;
    state.updatingOrders.add(orderId);
    renderOrdersTable();
    try {
      const result = await adminFetch(`/api/admin/orders/${orderId}/reconcile-transfer`, {
        method: "PATCH", body: JSON.stringify({ received }),
      });
      const current = state.orders.find((o) => o.id === orderId) || order;
      current.payment_status = result.payment_status;
      showToast(received ? "Đã tạo yêu cầu hoàn tiền trong mục Vận hành." : "Đã kết thúc đối soát.", "success");
    } catch (err) {
      showToast(err.message, "error");
      await loadOrders().catch(() => {});
    } finally {
      state.updatingOrders.delete(orderId);
      renderOrdersTable();
    }
  }

  async function handleOrderStatusChange(orderId, selectEl) {
    const newStatus = selectEl.value;
    const order = state.orders.find((o) => o.id === orderId);
    if (order) selectEl.value = normalizeOrderStatus(order.status);
    await updateOrderStatus(orderId, newStatus, selectEl);
  }

  async function updateOrderStatus(orderId, newStatus, control) {
    const order = state.orders.find((o) => o.id === orderId);
    if (!order) return;
    const prevStatus = normalizeOrderStatus(order.status);
    if (newStatus === prevStatus) return;
    if (confirmResolver || state.updatingOrders.has(orderId) || control.disabled) return;

    const orderCode = order.order_code || `DA${1000 + order.id}`;
    const newLabel = getStatusLabel(newStatus, order.delivery_method);
    state.updatingOrders.add(orderId);
    control.disabled = true;
    if (state.activeOrderForPrint?.id === orderId) renderOrderQuickAction(order);
    try {
      if (newStatus === "cancelled" || prevStatus === "completed" || prevStatus === "cancelled") {
        const previousLabel = getStatusLabel(prevStatus, order.delivery_method);
        const needsRefund = newStatus === "cancelled" && order.payment_method === "vietqr" && order.payment_status === "paid";
        const confirmation = showConfirmModal({
          title: newStatus === "cancelled" ? "Xác nhận hủy đơn hàng" : "Xác nhận đổi trạng thái",
          message: `Chuyển đơn ${orderCode} từ “${previousLabel}” sang “${newLabel}”?${
            needsRefund ? " Đơn đã thanh toán qua VietQR và cần được hoàn tiền sau khi hủy."
              : order.payment_status === "pending_verification" ? " Khách đã báo chuyển khoản. Quản trị viên cần đối soát sau khi hủy." : ""
          }`,
          okText: newStatus === "cancelled" ? "Hủy đơn hàng" : "Đổi trạng thái",
        });
        document.getElementById("confirmCancelBtn").focus();
        if (!(await confirmation)) return;
      }
      const res = await adminFetch(`/api/admin/orders/${orderId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: newStatus }),
      });
      const current = state.orders.find((o) => o.id === orderId) || order;
      current.status = res?.status || newStatus;
      current.payment_status = res?.payment_status ?? current.payment_status;
      if (Array.isArray(res?.items)) {
        current.items = res.items;
      }
      renderRecentOrders();
      showToast(`Đã cập nhật đơn ${orderCode} sang ${newLabel}`, "success");

      loadDashboard().catch(() => {});
      if (newStatus === "cancelled") {
        loadProducts().catch(() => {});
      }
    } catch (err) {
      showToast(err.message || "Không thể cập nhật trạng thái đơn hàng!", "error");
    } finally {
      state.updatingOrders.delete(orderId);
      const restoreFocus = document.activeElement === document.body
        || document.getElementById("confirmModal").contains(document.activeElement);
      renderOrdersTable();
      if (state.activeOrderForPrint?.id === orderId && document.getElementById("orderModal").classList.contains("open")) {
        const content = document.getElementById("orderDetailContent");
        const scrollTop = content.scrollTop;
        openOrderDetailModal(state.orders.find((o) => o.id === orderId) || order);
        content.scrollTop = scrollTop;
        if (control.id === "orderQuickActionBtn") {
          const quickButton = document.getElementById("orderQuickActionBtn");
          const focusTarget = quickButton.hidden
            ? document.querySelector('#orderModal [data-close-modal="orderModal"].btn')
            : quickButton;
          focusTarget.focus({ preventScroll: true });
        }
      }
      if (restoreFocus) {
        document.querySelector(`.js-order-status[data-id="${orderId}"]:enabled`)?.focus({ preventScroll: true });
      }
    }
  }

  function orderWarrantyHtml(item, { plain = false } = {}) {
    const w = item?.warranty;
    if (w && typeof w === "object" && w.label) {
      if (plain) {
        return `<br><small style="color:#475569;">${escapeHtml(w.label)}</small>`;
      }
      const st = ["active", "expired", "pending", "void", "policy"].includes(w.status) ? w.status : "policy";
      return `<div class="order-item-warranty-wrap"><span class="order-item-warranty is-${st}"><span class="warranty-dot" aria-hidden="true"></span>${escapeHtml(w.label)}</span></div>`;
    }
    const fallback = typeof w === "string" ? w : item?.warranty_snapshot;
    return fallback ? `<br><small>${escapeHtml(fallback).replaceAll("\n", "<br>")}</small>` : "";
  }

  function buildInvoiceHtml(order) {
    const isPickup = order.delivery_method === "pickup";
    const items = Array.isArray(order.items) ? order.items : [];
    const rowsHtml = items
      .map(
        (it, idx) => `
          <tr>
            <td style="text-align:center;">${idx + 1}</td>
            <td>${escapeHtml(it.product_name)}${orderWarrantyHtml(it, { plain: true })}</td>
            <td style="text-align:right;">${formatVND(it.price)}</td>
            <td style="text-align:center;">${Number(it.quantity) || 1}</td>
            <td style="text-align:right;font-weight:700;">${formatVND((Number(it.price) || 0) * (Number(it.quantity) || 1))}</td>
          </tr>
        `
      )
      .join("");

    return `
      <div class="invoice-sheet">
        <div class="invoice-head">
          <div>
            <div class="invoice-brand">ĐỨC ANH <span>TECH</span></div>
            <div style="font-size:12px;color:#475569;margin-top:4px;">
              Showroom Thủ Đức, TP. Hồ Chí Minh · Mở cửa 08:00 – 21:00<br/>
              Hotline / Zalo hỗ trợ: 0900 123 456 · ducanhtech.vn
            </div>
          </div>
          <div class="invoice-meta">
            <div><strong>Mã đơn:</strong> ${escapeHtml(order.order_code)}</div>
            <div><strong>Ngày đặt:</strong> ${formatDateTimeVN(order.created_at)}</div>
            ${pickupDeadline(order) ? `<div><strong>${escapeHtml(pickupDeadline(order))}</strong> · tự hủy nếu chưa thanh toán</div>` : ""}
            <div><strong>Trạng thái:</strong> ${escapeHtml(getStatusLabel(order.status, order.delivery_method))}</div>
          </div>
        </div>

        <h2 class="invoice-title">Phiếu Đơn Hàng / Hóa Đơn Bán Lẻ</h2>

        <div class="invoice-info-grid">
          <div class="invoice-box">
            <div><strong>Khách hàng:</strong> ${escapeHtml(order.customer_name)}</div>
            <div><strong>Điện thoại:</strong> ${escapeHtml(order.customer_phone)}</div>
            ${order.customer_email ? `<div><strong>Email:</strong> ${escapeHtml(order.customer_email)}</div>` : ""}
          </div>
          <div class="invoice-box">
            <div><strong>Kênh O2O:</strong> ${isPickup ? "Giữ hàng tại Showroom Thủ Đức" : "Giao hàng tận nơi"}</div>
            <div><strong>Vận chuyển:</strong> ${escapeHtml(getShippingTypeLabel(order))}</div>
            <div><strong>Địa chỉ:</strong> ${escapeHtml(order.shipping_address || "Nhận tại Showroom Thủ Đức")}</div>
            <div><strong>Thanh toán:</strong> ${order.payment_method === "vietqr" ? "Chuyển khoản VietQR" : "Thanh toán khi nhận hàng (COD)"}</div>
          </div>
        </div>

        ${order.note ? `<div style="margin-bottom:14px;font-size:13px;"><strong>Ghi chú:</strong> ${escapeHtml(order.note)}</div>` : ""}

        <table class="invoice-table">
          <thead>
            <tr>
              <th style="width:44px;text-align:center;">STT</th>
              <th>Tên sản phẩm</th>
              <th style="text-align:right;width:120px;">Đơn giá</th>
              <th style="text-align:center;width:64px;">SL</th>
              <th style="text-align:right;width:130px;">Thành tiền</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml || `<tr><td colspan="5" style="text-align:center;">Không có dữ liệu sản phẩm</td></tr>`}
          </tbody>
        </table>

        <div class="invoice-total">
          ${
            Number(order.discount_amount) > 0
              ? `<div style="font-size:13px; color:#059669; margin-bottom:4px;">Giảm giá (${escapeHtml(order.voucher_code || "Ưu đãi tự động")}): -${Number(order.discount_amount).toLocaleString("vi-VN")}đ</div>`
              : ""
          }
          Tổng thanh toán: ${formatVND(order.total_amount)}
        </div>

        <div class="invoice-footer">
          <div>Cảm ơn Quý khách đã mua sắm tại Đức Anh Tech! Bảo hành theo từng sản phẩm trong đơn.</div>
          <div>Người lập phiếu: ${escapeHtml(state.currentUser?.full_name || "Admin")}</div>
        </div>
      </div>
    `;
  }

  function renderOrderStepper(order) {
    const status = normalizeOrderStatus(order.status);
    const options = getStatusOptionsForOrder(order.delivery_method);
    if (status === "cancelled") {
      return `<div class="order-stepper-cancelled" aria-label="Tiến trình đơn hàng">
        ${adminIcon("circle-x")} <strong>Đã hủy</strong>
      </div>`;
    }
    const steps = options.filter((step) => step.value !== "cancelled");
    const currentIndex = steps.findIndex((step) => step.value === status);
    return `<ol class="order-stepper" aria-label="Tiến trình đơn hàng">
      ${steps.map((step, index) => {
        const current = index === currentIndex;
        const done = index < currentIndex;
        return `<li class="${done ? "is-done" : ""}" ${current ? 'aria-current="step"' : ""}>
          <span class="order-step-marker" aria-hidden="true">${done ? adminIcon("check") : index + 1}</span>
          <span>${escapeHtml(step.label)}</span>
        </li>`;
      }).join("")}
    </ol>`;
  }

  function renderOrderQuickAction(order) {
    const status = normalizeOrderStatus(order.status);
    const actions = {
      pending: { status: "confirmed", label: "Xác nhận đơn" },
      confirmed: {
        status: "shipping",
        label: order.delivery_method === "pickup" ? "Sẵn sàng tại quầy" : "Bắt đầu giao",
      },
      shipping: { status: "completed", label: "Hoàn tất đơn" },
    };
    const action = actions[status];
    const button = document.getElementById("orderQuickActionBtn");
    button.hidden = !action;
    button.disabled = state.updatingOrders.has(order.id);
    button.dataset.status = action?.status || "";
    button.textContent = button.disabled ? "Đang cập nhật…" : action?.label || "";
  }

  function openOrderDetailModal(order) {
    if (typeof order === "number") order = state.orders.find(o => o.id === order);
    if (!order) return;
    state.activeOrderForPrint = order;
    const isPickup = order.delivery_method === "pickup";
    const payment = getOrderPayment(order);
    const note = String(order.note || "").trim();
    const pickupAddress = "Cửa hàng Đức Anh Tech — 128 Võ Văn Ngân, P. Bình Thọ, TP. Thủ Đức, TP.HCM";
    const savedAddress = order.shipping_address?.trim();
    const shippingAddress = isPickup && (!savedAddress || savedAddress === "Nhận tại Cửa hàng Đức Anh Tech - Thủ Đức, TP.HCM")
      ? pickupAddress
      : savedAddress || "Chưa cung cấp";

    document.getElementById("orderModalTitle").textContent = `Đơn hàng ${order.order_code || "#" + order.id}`;
    document.getElementById("orderModalSubtitle").textContent = `Đặt lúc ${formatDateTimeVN(
      order.created_at
    )} · ${getStatusLabel(order.status, order.delivery_method)}`;

    const items = Array.isArray(order.items) ? order.items : [];
    const subtotal = order.subtotal ?? (items.length
      ? items.reduce((sum, item) => sum + (Number(item.price) || 0) * (Number(item.quantity) || 0), 0)
      : null);
    const discount = Number(order.discount_amount) || 0;
    // Older orders only carry the final total and the stored item prices.
    const shippingFee = order.shipping_fee ?? (subtotal === null
      ? (isPickup ? 0 : null)
      : Math.max(0, Number(order.total_amount) - Math.max(0, subtotal - discount)));
    const itemsHtml = items
      .map(
        (it) => `
          <tr>
            <td><strong>${escapeHtml(it.product_name)}</strong>${orderWarrantyHtml(it)}</td>
            <td class="text-right">${formatVND(it.price)}</td>
            <td class="text-center">${Number(it.quantity) || 0}
              ${it.returned_quantity ? `<br><small>Đã hoàn tiền ${Number(it.returned_quantity)} chiếc</small>` : ""}</td>
            <td class="text-right"><strong>${formatVND((Number(it.price) || 0) * (Number(it.quantity) || 0))}</strong></td>
          </tr>
        `
      )
      .join("");

    const servicePanelHtml = (() => {
      if (!order.service_status) return "";
      const isRefund = order.service_kind === "refund";
      const isPending = order.service_status === "pending";
      const stateText = isPending ? "Chờ xử lý"
        : order.service_status === "resolved" ? (order.refunded ? "Đã hoàn tiền" : isRefund ? "Đã hoàn một phần" : "Đã đổi hàng")
        : "Đã từ chối";
      const canResolve = isPending && state.currentUser.role === "admin" && order.service_id;
      const isCancelled = order.status === "cancelled";
      return `
        <div class="order-service-panel is-${escapeHtml(order.service_status)}">
          <div class="order-service-panel-head">
            <div>
              <span class="order-service-tag is-${escapeHtml(order.service_status)}">${isRefund ? "Yêu cầu hoàn tiền" : "Yêu cầu đổi hàng"}</span>
              <strong style="margin-left:8px;">${isRefund ? formatVND(order.service_amount ?? order.total_amount) : "Đổi sản phẩm"}</strong>
              <span class="order-service-meta">· ${stateText}${order.service_created_at ? " · " + formatDateTimeVN(order.service_created_at) : ""}</span>
            </div>
            ${canResolve ? `
              <div class="order-service-actions">
                <button type="button" class="btn btn-confirm-pay btn-sm js-resolve-service" data-service-id="${order.service_id}" data-result="resolved" data-kind="${escapeHtml(order.service_kind || "exchange")}" data-cancelled="${isCancelled ? "1" : "0"}">
                  ${adminIcon("check")} ${isRefund ? "Xác nhận đã hoàn tiền" : "Xác nhận đã đổi hàng"}
                </button>
                ${!isCancelled ? `
                  <button type="button" class="btn btn-secondary btn-sm js-resolve-service" data-service-id="${order.service_id}" data-result="rejected" data-kind="${escapeHtml(order.service_kind || "exchange")}" data-cancelled="0">
                    Từ chối
                  </button>
                ` : ""}
              </div>
            ` : ""}
          </div>
          ${(order.service_items||[]).map(i=>`<div class="order-service-reason">${escapeHtml(i.name)} × ${Number(i.quantity)}</div>`).join("")}
          <div class="order-service-reason"><strong>Lý do khách gửi:</strong> ${escapeHtml(order.service_reason || "—")}</div>
          ${order.service_refund_info ? `<div class="order-service-reason"><strong>Thông tin nhận hoàn tiền:</strong> ${escapeHtml(order.service_refund_info)}</div>` : ""}
          ${order.service_resolution_note ? `<div class="order-service-reason"><strong>Ghi chú xử lý / Lý do từ chối:</strong> ${escapeHtml(order.service_resolution_note)}</div>` : ""}
        </div>
      `;
    })();

    document.getElementById("orderDetailContent").innerHTML = `
      ${renderOrderStepper(order)}
      ${servicePanelHtml}
      <div class="order-detail-grid">
        <div class="detail-box">
          <h4>Thông tin khách hàng</h4>
          <div class="detail-line"><strong>Họ tên:</strong> ${escapeHtml(order.customer_name || "Chưa cung cấp")}</div>
          <div class="detail-line"><strong>Số điện thoại:</strong> ${escapeHtml(order.customer_phone || "Chưa cung cấp")}</div>
          <div class="detail-line"><strong>Email:</strong> ${escapeHtml(order.customer_email || "Không cung cấp")}</div>
          ${note ? `<div class="detail-line order-customer-note"><strong>Ghi chú:</strong> ${escapeHtml(note)}</div>` : ""}
        </div>

        <div class="detail-box">
          <h4>Kênh O2O & Thanh toán</h4>
          <div class="detail-line">
            ${
              isPickup
                ? `<span class="badge-o2o badge-o2o-pickup">${adminIcon("store")} Giữ hàng tại Cửa hàng</span>`
                : `<span class="badge-o2o badge-o2o-delivery">${adminIcon("truck")} Giao tận nơi</span> <span class="badge-overdue" hidden>Quá hạn giao</span>`
            }
          </div>
          <div class="detail-line"><strong>Hình thức nhận:</strong> ${escapeHtml(getShippingTypeLabel(order))}</div>
          <div class="detail-line order-overdue-note" role="status" hidden><strong>Quá hạn giao:</strong> Đã quá mốc dự kiến, vui lòng liên hệ khách xác nhận lại thời gian giao hoặc hủy đơn nếu khách không còn nhu cầu.</div>
          ${pickupDeadline(order) ? `<div class="detail-line">${escapeHtml(pickupDeadline(order))} · tự hủy nếu chưa thanh toán</div>` : ""}
          <div class="detail-line"><strong>${isPickup ? "Cửa hàng giữ hàng" : "Địa chỉ giao hàng"}:</strong> ${escapeHtml(shippingAddress)}</div>
          <div class="detail-line"><strong>Thanh toán:</strong> ${renderOrderPaymentBadge(payment)}</div>
        </div>
      </div>

      ${payment === "refund" ? `<div class="order-refund-note">
        ${adminIcon("triangle-alert")}
        <div><strong>Cần hoàn tiền VietQR</strong><br>Đơn đã hủy sau khi nhận tiền. Hãy đối soát giao dịch và hoàn ${formatVND(order.total_amount)} cho khách.</div>
      </div>` : ""}

      <div class="table-wrap">
        <table class="order-items-table" aria-label="Sản phẩm trong đơn hàng">
          <thead>
            <tr>
              <th>Sản phẩm</th>
              <th class="text-right">Đơn giá</th>
              <th class="text-center">Số lượng</th>
              <th class="text-right">Thành tiền</th>
            </tr>
          </thead>
          <tbody>
            ${itemsHtml || `<tr><td colspan="4" class="table-empty">Chưa có sản phẩm trong đơn hàng.</td></tr>`}
          </tbody>
        </table>
      </div>

      <dl class="order-cost-summary">
        <div><dt>Tạm tính</dt><dd>${subtotal === null ? "—" : formatVND(subtotal)}</dd></div>
        <div><dt>Phí vận chuyển</dt><dd class="${shippingFee !== null && Number(shippingFee) === 0 ? "order-free-shipping" : ""}">${shippingFee === null ? "—" : Number(shippingFee) === 0 ? "Miễn phí" : formatVND(shippingFee)}</dd></div>
        <div><dt>Giảm giá${order.voucher_code ? ` (${escapeHtml(order.voucher_code)})` : ""}</dt><dd>${discount > 0 ? "−" : ""}${formatVND(discount)}</dd></div>
        ${order.refunded_amount ? `<div><dt>Đã hoàn</dt><dd>${formatVND(order.refunded_amount)}</dd></div>
          <div><dt>Thực thu</dt><dd>${formatVND(order.total_amount-order.refunded_amount)}</dd></div>` : ""}
        <div class="order-total-bar"><dt>Tổng cộng</dt><dd><strong>${formatVND(order.total_amount)}</strong></dd></div>
      </dl>
    `;

    document.getElementById("printInvoiceArea").innerHTML = buildInvoiceHtml(order);
    renderOrderQuickAction(order);
    openModal("orderModal");
    updateOpenOrderDeadline();
    window.lucide?.createIcons({ attrs: { "stroke-width": 1.75 } });
  }

  function printOrderInvoice(order) {
    if (!order) return;
    document.getElementById("printInvoiceArea").innerHTML = buildInvoiceHtml(order);
    window.print();
  }

  function initOrdersTab() {
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && Date.now() >= nextDeadline) renderOrdersTable();
    });
    document.getElementById("orderO2OChips").addEventListener("click", (e) => {
      const chip = e.target.closest(".filter-chip");
      if (!chip) return;
      state.orderFilters.delivery = chip.dataset.delivery;
      state.orderPage = 1;
      renderOrdersTable();
    });

    document.getElementById("orderSummary").addEventListener("click", (e) => {
      const card = e.target.closest("[data-order-status]");
      if (!card) return;
      state.orderFilters.status = card.dataset.orderStatus;
      state.orderPage = 1;
      renderOrdersTable();
    });

    for (const [filter, id] of Object.entries(ORDER_FILTER_CONTROLS)) {
      document.getElementById(id).addEventListener(filter === "search" ? "input" : "change", (e) => {
        state.orderFilters[filter] = e.target.value;
        state.orderPage = 1;
        renderOrdersTable();
      });
    }

    document.getElementById("clearOrderFilters").addEventListener("click", () => {
      state.orderFilters = { ...ORDER_FILTER_DEFAULTS };
      state.orderPage = 1;
      renderOrdersTable();
      document.getElementById("orderSearchInput").focus();
    });

    document.getElementById("orderPagination").addEventListener("click", (e) => {
      const button = e.target.closest("button[data-page]");
      if (!button || button.disabled) return;
      state.orderPage = Number(button.dataset.page);
      renderOrdersTable();
      document.querySelector("#orderPagination [aria-current='page']")?.focus();
    });

    document.getElementById("ordersTableBody").addEventListener("change", (e) => {
      const sel = e.target.closest(".js-order-status");
      if (sel) {
        handleOrderStatusChange(Number(sel.dataset.id), sel);
      }
    });
    document.getElementById("ordersTableBody").addEventListener("click", (e) => {
      const svcBtn = e.target.closest(".js-open-order-service");
      if (svcBtn) {
        openOrderDetailModal(Number(svcBtn.dataset.id));
      }
    });
    document.getElementById("orderDetailContent").addEventListener("click", async (e) => {
      const btn = e.target.closest(".js-resolve-service");
      if (!btn || btn.disabled) return;
      const serviceId = Number(btn.dataset.serviceId);
      const result = btn.dataset.result;
      const isRefund = btn.dataset.kind === "refund";
      const cancelled = btn.dataset.cancelled === "1";
      const order = state.orders.find((o) => Number(o.service_id) === serviceId);
      const code = order?.order_code || `#${order?.id || ""}`;
      let note = "";
      if (result === "rejected") {
        const input = prompt(`Nhập lý do từ chối yêu cầu cho đơn ${code} (sẽ hiển thị cho khách hàng):`, "");
        if (input === null) return;
        note = input.trim();
      } else {
        const question = cancelled
          ? "Đã hoàn tiền toàn bộ cho khách bên ngoài hệ thống? Đơn đã hủy nên doanh thu và tồn kho giữ nguyên."
          : isRefund
            ? `Xác nhận đã hoàn tiền ${formatVND(order?.service_amount ?? order?.total_amount ?? 0)} cho đơn ${code}? Thao tác này sẽ trừ doanh thu.`
            : `Xác nhận đã đổi hàng cho đơn ${code}?`;
        if (!confirm(question)) return;
      }
      const restock = !cancelled && result === "resolved" && isRefund
        && confirm("Đã nhận lại đúng số lượng và màu trong yêu cầu, đủ điều kiện bán lại? Chọn OK để cộng lại tồn kho, Hủy để giữ nguyên kho.");
      btn.disabled = true;
      try {
        await adminFetch(`/api/admin/service/${serviceId}`, {
          method: "PATCH",
          body: JSON.stringify({ status: result, restock, note: note || undefined }),
        });
        showToast(result === "rejected" ? "Đã từ chối yêu cầu đổi trả." : isRefund ? "Đã xác nhận hoàn tiền thành công." : "Đã xác nhận đổi hàng thành công.", "success");
        await loadAllData(false);
        window.refreshOperationsBadge?.();
        if (order) openOrderDetailModal(order.id);
      } catch (err) {
        showToast(err.message || "Không thể xử lý yêu cầu đổi trả.", "error");
        btn.disabled = false;
      }
    });

    document.getElementById("ordersTableBody").addEventListener("click", (e) => {
      const reconcile = e.target.closest("[data-reconcile]");
      if (reconcile) {
        reconcileTransfer(Number(reconcile.dataset.id), reconcile.dataset.reconcile === "received");
        return;
      }
      const confirmPayBtn = e.target.closest(".js-confirm-payment");
      if (confirmPayBtn) {
        handleConfirmOrderPayment(Number(confirmPayBtn.dataset.id));
        return;
      }

      const viewBtn = e.target.closest(".js-view-order");
      if (viewBtn) {
        const order = state.orders.find((o) => o.id === Number(viewBtn.dataset.id));
        if (order) openOrderDetailModal(order);
        return;
      }

      const printBtn = e.target.closest(".js-print-order");
      if (printBtn) {
        const order = state.orders.find((o) => o.id === Number(printBtn.dataset.id));
        if (order) printOrderInvoice(order);
      }
    });

    document.getElementById("orderQuickActionBtn").addEventListener("click", (event) => {
      const button = event.currentTarget;
      const order = state.activeOrderForPrint;
      if (order && !button.hidden && button.dataset.status) {
        updateOrderStatus(order.id, button.dataset.status, button);
      }
    });

    document.getElementById("printOrderBtn").addEventListener("click", () => {
      if (state.activeOrderForPrint) {
        printOrderInvoice(state.activeOrderForPrint);
      }
    });
  }

  // ==========================================================================
  // 8B. TAB 3B — QUẢN LÝ KHÁCH HÀNG (CUSTOMERS)
  // ==========================================================================
  async function loadCustomers() {
    const data = await adminFetch("/api/admin/users");
    state.customers = Array.isArray(data) ? data : [];
    const navBadge = document.getElementById("navCustomersBadge");
    if (navBadge) navBadge.textContent = state.customers.length.toLocaleString("vi-VN");
    renderCustomersTable();
  }

  function renderCustomersSummary() {
    const counts = { all: state.customers.length, customer: 0, sales: 0, warehouse: 0, purchased: 0, admin: 0 };
    state.customers.forEach((user) => {
      if (user.role === "admin") counts.admin++;
      if (user.role === "sales") counts.sales++;
      if (user.role === "warehouse") counts.warehouse++;
      if (user.role === "customer") {
        counts.customer++;
        if (Number(user.order_count) >= 1) counts.purchased++;
      }
    });
    document.querySelectorAll("[data-customer-count]").forEach((el) => {
      el.textContent = (counts[el.dataset.customerCount] ?? 0).toLocaleString("vi-VN");
    });
    document.querySelectorAll("#customerRoleChips .filter-chip").forEach((chip) => {
      const active = chip.dataset.role === state.customerFilters.role;
      chip.classList.toggle("active", active);
      chip.setAttribute("aria-pressed", String(active));
    });
  }

  function getFilteredCustomers() {
    const q = state.customerFilters.search.trim().toLowerCase();
    const role = state.customerFilters.role;

    return state.customers.filter((u) => {
      if (role !== "all" && u.role !== role) return false;
      if (q) {
        const hay = `${u.full_name || ""} ${u.email || ""} ${u.phone || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    }).sort((a, b) => {
      const newest = (Date.parse(b.created_at) || 0) - (Date.parse(a.created_at) || 0)
        || (Number(b.id) || 0) - (Number(a.id) || 0);
      if (state.customerFilters.sort === "spent") {
        return (Number(b.total_spent) || 0) - (Number(a.total_spent) || 0) || newest;
      }
      if (state.customerFilters.sort === "orders") {
        return (Number(b.order_count) || 0) - (Number(a.order_count) || 0) || newest;
      }
      return newest;
    });
  }

  function renderCustomersTable() {
    renderCustomersSummary();
    const tbody = document.getElementById("customersTableBody");
    if (!tbody) return;
    const list = getFilteredCustomers();

    if (list.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="table-empty">Không có tài khoản nào khớp với bộ lọc hiện tại.</td></tr>`;
      return;
    }

    tbody.innerHTML = list
      .map((u) => {
        const name = (u.full_name || "Người dùng").trim();
        const initial = name.charAt(0).toUpperCase() || "U";
        const isAdmin = u.role === "admin";
        const phoneHtml = u.phone && u.phone.trim()
          ? escapeHtml(u.phone.trim())
          : `<span class="text-muted-empty">Chưa cập nhật</span>`;
        const roleBadge = isAdmin
          ? `<span class="badge-role badge-role-admin">Quản trị viên</span>`
          : `<span class="badge-role badge-role-customer">Khách hàng</span>`;
        const orderCount = Number(u.order_count) || 0;
        const totalSpent = Number(u.total_spent) || 0;

        return `
          <tr data-user-id="${u.id}">
            <td>
              <div class="customer-cell">
                <span class="customer-avatar ${isAdmin ? "is-admin" : ""}" aria-hidden="true">${escapeHtml(initial)}</span>
                <div>
                  <div class="customer-name">${escapeHtml(name)}</div>
                  <div class="customer-email">${escapeHtml(u.email || "")}</div>
                </div>
              </div>
            </td>
            <td>${phoneHtml}</td>
            <td>${u.id===state.currentUser.id ? roleBadge :
              `<select class="user-role" aria-label="Vai trò của ${escapeHtml(name)}" data-user="${u.id}">
                ${Object.entries(roles).map(([key,label])=>`<option value="${key}" ${key===u.role?'selected':''}>${label}</option>`).join('')}
              </select>`}</td>
            <td><strong>${orderCount} đơn</strong></td>
            <td class="price-cell">
              <div class="price-main ${totalSpent > 0 ? "customer-spent-positive" : "customer-spent-zero"}">${formatVND(totalSpent)}</div>
              ${totalSpent === 0 && orderCount > 0 ? '<div class="customer-spent-note">Chưa có đơn hoàn tất</div>' : ""}
            </td>
            <td>
              <div class="order-date">${formatDateTimeVN(u.created_at)}</div>
            </td>
            <td class="text-right">
              <div class="row-actions">
                <button type="button" class="btn btn-secondary btn-xs js-view-customer-orders" data-id="${u.id}" ${orderCount === 0 ? 'disabled title="Chưa có đơn hàng"' : ""}>
                  ${adminIcon("receipt-text")} Xem đơn
                </button>
                <button type="button" class="btn btn-ghost-danger btn-xs js-delete-user" data-id="${u.id}" ${u.id === state.currentUser.id ? 'disabled title="Không thể tự xóa tài khoản đang đăng nhập"' : ""}>
                  ${adminIcon("trash-2")} Xóa
                </button>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");
    window.lucide?.createIcons({ attrs: { "stroke-width": 1.75 } });
  }

  function openCustomerOrdersModal(user) {
    const titleEl = document.getElementById("customerOrdersModalTitle");
    const subEl = document.getElementById("customerOrdersModalSub");
    const bodyEl = document.getElementById("customerOrdersModalBody");
    if (!bodyEl) return;

    if (titleEl) titleEl.textContent = `Đơn hàng của ${user.full_name || "Khách hàng"}`;
    if (subEl) subEl.textContent = `${user.email || ""} · ${user.phone || "Chưa có SĐT"}`;

    const userOrders = state.orders.filter((o) => Number(o.user_id) === Number(user.id));

    if (userOrders.length === 0) {
      bodyEl.innerHTML = `<div class="table-empty" style="padding:28px 12px;">Khách hàng này chưa có đơn hàng nào.</div>`;
    } else {
      bodyEl.innerHTML = `
        <div class="customer-orders-list">
          ${userOrders
            .map((o) => {
              const code = o.order_code || `DA${1000 + o.id}`;
              const stLabel = getStatusLabel(o.status, o.delivery_method);
              return `
                <div class="customer-order-mini-card">
                  <div>
                    <div class="order-code">${escapeHtml(code)}</div>
                    <div class="order-date">${formatDateTimeVN(o.created_at)} · ${escapeHtml(stLabel)}</div>
                  </div>
                  <div style="display:flex; align-items:center; gap:10px;">
                    <strong style="color:var(--accent);">${formatVND(o.total_amount)}</strong>
                    <button type="button" class="btn btn-secondary btn-xs js-open-order-from-customer" data-order-id="${o.id}">
                      ${adminIcon("eye")} Chi tiết
                    </button>
                  </div>
                </div>
              `;
            })
            .join("")}
        </div>
      `;
    }

    openModal("customerOrdersModal");
  }

  function initCustomersTab() {
    document.getElementById("tab-customers").addEventListener("change", async e=>{
      const el = e.target.closest(".user-role");
      if (!el) return;
      const user = state.customers.find(u=>u.id===Number(el.dataset.user));
      const role = el.value;
      el.value = user.role;
      if (!confirm("Đổi quyền của "+user.email+" thành "+roles[role]+"?")) return;
      el.disabled=true;
      try {
        await adminFetch("/api/admin/users/"+user.id+"/role",{method:"PUT",body:JSON.stringify({role})});
        await loadCustomers();
        showToast("Đã đổi vai trò","success");
      } catch(err) { showToast(err.message,"error"); }
      finally { el.disabled=false; }
    });
    document.getElementById("customerRoleChips")?.addEventListener("click", (e) => {
      const chip = e.target.closest(".filter-chip");
      if (!chip) return;
      state.customerFilters.role = chip.dataset.role || "all";
      renderCustomersTable();
    });

    document.getElementById("customerSearchInput")?.addEventListener("input", (e) => {
      state.customerFilters.search = e.target.value;
      renderCustomersTable();
    });

    document.getElementById("customerSortSelect")?.addEventListener("change", (e) => {
      state.customerFilters.sort = e.target.value;
      renderCustomersTable();
    });

    document.getElementById("customersTableBody")?.addEventListener("click", async (e) => {
      const delBtn = e.target.closest(".js-delete-user");
      if (delBtn && !delBtn.disabled) {
        const user = state.customers.find((u) => Number(u.id) === Number(delBtn.dataset.id));
        if (!user) return;
        const ok = await showConfirmModal({
          title: "Xóa tài khoản",
          message: `Bạn có chắc chắn muốn xóa tài khoản "${user.full_name || user.email}" (${user.email})? Thao tác này không thể hoàn tác.`,
          okText: "Xóa tài khoản",
        });
        if (!ok) return;
        try {
          const res = await adminFetch(`/api/admin/users/${user.id}`, { method: "DELETE" });
          showToast(res?.message || "Đã xóa tài khoản!", "success");
          await loadCustomers();
        } catch (err) {
          showToast(err.message || "Không thể xóa tài khoản!", "error");
        }
        return;
      }
      const btn = e.target.closest(".js-view-customer-orders");
      if (!btn || btn.disabled) return;
      const user = state.customers.find((u) => Number(u.id) === Number(btn.dataset.id));
      if (user) openCustomerOrdersModal(user);
    });

    document.getElementById("customerOrdersModalBody")?.addEventListener("click", (e) => {
      const btn = e.target.closest(".js-open-order-from-customer");
      if (!btn) return;
      const order = state.orders.find((o) => Number(o.id) === Number(btn.dataset.orderId));
      if (order) {
        openOrderDetailModal(order);
      }
    });
  }

  // ==========================================================================
  // 9. TAB 4 — QUẢN LÝ & KIỂM DUYỆT ĐÁNH GIÁ (REVIEWS)
  // ==========================================================================
  const REVIEW_PAGE_SIZE = 10;

  async function loadReviews() {
    const data = await adminFetch("/api/admin/reviews");
    state.reviews = Array.isArray(data) ? data : [];
    const navBadge = document.getElementById("navReviewsBadge");
    if (navBadge) navBadge.textContent = String(state.reviews.length);
    renderReviewsTable();
  }

  function getFilteredReviews() {
    const ratingFilter = state.reviewFilters.rating;
    const q = state.reviewFilters.search.trim().toLowerCase();

    return state.reviews.filter((r) => {
      const rating = Number(r.rating);
      if (state.reviewFilters.sentiment === "positive" && !(rating >= 4 && rating <= 5)) return false;
      if (state.reviewFilters.sentiment === "attention" && !(rating >= 1 && rating <= 3)) return false;
      if (ratingFilter !== "all" && Number(r.rating) !== Number(ratingFilter)) return false;
      if (q) {
        const hay = `${r.product_name || ""} ${r.user_name || ""} ${r.comment || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    }).sort((a, b) => {
      const newest = (Date.parse(b.created_at) || 0) - (Date.parse(a.created_at) || 0) || Number(b.id) - Number(a.id);
      if (state.reviewFilters.sort === "rating-asc") return Number(a.rating) - Number(b.rating) || newest;
      if (state.reviewFilters.sort === "rating-desc") return Number(b.rating) - Number(a.rating) || newest;
      return newest;
    });
  }

  function renderRatingIcons(rating) {
    const n = Math.max(1, Math.min(5, Number(rating) || 5));
    return adminIcon("star", "star-filled").repeat(Math.trunc(n)) + adminIcon("star").repeat(Math.trunc(5 - n));
  }

  function renderReviewsTable() {
    const tbody = document.getElementById("reviewsTableBody");
    const list = getFilteredReviews();
    renderReviewSummary();
    const pageCount = Math.max(1, Math.ceil(list.length / REVIEW_PAGE_SIZE));
    state.reviewPage = Math.max(1, Math.min(state.reviewPage, pageCount));
    const start = (state.reviewPage - 1) * REVIEW_PAGE_SIZE;
    renderReviewPagination(list.length, start, pageCount);

    if (list.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" class="table-empty">Không có đánh giá nào phù hợp.</td></tr>`;
      window.lucide?.createIcons();
      return;
    }

    tbody.innerHTML = list.slice(start, start + REVIEW_PAGE_SIZE)
      .map((r) => {
        const verifiedHtml = r.is_verified_purchase
          ? `<span class="verified-badge">${adminIcon("check")} Đã mua hàng</span>`
          : "";

        return `
          <tr data-review-id="${r.id}">
            <td>
              <strong class="review-product-name">${escapeHtml(r.product_name || "Sản phẩm #" + r.product_id)}</strong>
            </td>
            <td>
              <span><strong>${escapeHtml(r.user_name || "Khách hàng")}</strong></span>
              ${verifiedHtml}
            </td>
            <td>
              <div class="review-rating"><span class="review-stars" role="img" aria-label="${Number(r.rating)} sao" title="${Number(r.rating)} sao">${renderRatingIcons(r.rating)}</span><small class="review-rating-score">${Number(r.rating).toFixed(1)}</small></div>
            </td>
            <td>
              <div class="review-comment${String(r.comment || "").trim() ? "" : " review-comment-empty"}">${String(r.comment || "").trim() ? escapeHtml(r.comment) : "Chưa viết nhận xét"}</div>
            </td>
            <td class="order-date">${formatDateTimeVN(r.created_at)}</td>
            <td class="text-right">
              <button type="button" class="btn btn-ghost-danger btn-xs js-delete-review" data-id="${r.id}">
                ${adminIcon("trash-2")} Xóa
              </button>
            </td>
          </tr>
        `;
      })
      .join("");
    window.lucide?.createIcons();
  }

  function renderReviewSummary() {
    const ratings = state.reviews.map((r) => Number(r.rating)).filter((rating) => rating >= 1 && rating <= 5);
    document.getElementById("reviewTotalCount").textContent = String(state.reviews.length);
    document.getElementById("reviewAverageRating").textContent = ratings.length
      ? `${(ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length).toFixed(1)} / 5★`
      : "— / 5★";
    document.getElementById("reviewPositiveCount").textContent = String(ratings.filter((rating) => rating >= 4).length);
    document.getElementById("reviewAttentionCount").textContent = String(ratings.filter((rating) => rating <= 3).length);
    document.querySelectorAll("#reviewSummary [data-review-filter]").forEach((card) => {
      const active = card.dataset.reviewFilter === state.reviewFilters.sentiment && state.reviewFilters.rating === "all";
      card.classList.toggle("active", active);
      card.setAttribute("aria-pressed", String(active));
    });
  }

  function renderReviewPagination(total, start, pageCount) {
    const page = state.reviewPage;
    document.getElementById("reviewTableFooter").hidden = total <= REVIEW_PAGE_SIZE;
    document.getElementById("reviewPageSummary").textContent =
      `Hiển thị ${total ? start + 1 : 0}–${Math.min(start + REVIEW_PAGE_SIZE, total)} trên tổng ${total} đánh giá`;
    const pages = [];
    for (let n = 1; n <= pageCount; n += 1) {
      if (n === 1 || n === pageCount || Math.abs(n - page) <= 1) {
        if (pages.length && n - pages.at(-1) > 1) pages.push(n - pages.at(-1) === 2 ? n - 1 : null);
        pages.push(n);
      }
    }
    document.getElementById("reviewPagination").innerHTML = `
      <button type="button" data-page="${page - 1}" ${page === 1 ? "disabled" : ""}>Trước</button>
      ${pages.map((n) => n === null ? '<span aria-hidden="true">…</span>'
        : `<button type="button" data-page="${n}" aria-label="Trang ${n}" ${n === page ? 'aria-current="page"' : ""}>${n}</button>`).join("")}
      <button type="button" data-page="${page + 1}" ${page === pageCount ? "disabled" : ""}>Sau</button>`;
  }

  async function handleDeleteReview(reviewId) {
    const rev = state.reviews.find((r) => r.id === reviewId);
    const ok = await showConfirmModal({
      title: "Xóa đánh giá",
      message: `Xóa bình luận của "${rev?.user_name || "khách hàng"}" cho sản phẩm "${
        rev?.product_name || ""
      }"? Điểm sao trung bình của sản phẩm sẽ được tính lại tự động.`,
      okText: "Xóa đánh giá",
    });
    if (!ok) return;

    try {
      const res = await adminFetch(`/api/admin/reviews/${reviewId}`, { method: "DELETE" });
      state.reviews = state.reviews.filter((r) => r.id !== reviewId);

      // Cập nhật lại điểm sao của sản phẩm trong bộ nhớ local nếu đang có
      if (res && res.product_id) {
        const prod = state.products.find((p) => p.id === Number(res.product_id));
        if (prod) {
          prod.rating_avg = res.rating_avg;
          prod.review_count = res.review_count;
          renderProductsTable();
        }
      }

      const navBadge = document.getElementById("navReviewsBadge");
      if (navBadge) navBadge.textContent = String(state.reviews.length);

      renderReviewsTable();
      showToast("Đã xóa đánh giá và cập nhật lại điểm sao sản phẩm", "success");
    } catch (err) {
      showToast(err.message || "Không thể xóa đánh giá!", "error");
    }
  }

  function initReviewsTab() {
    document.getElementById("reviewSearchInput").addEventListener("input", (e) => {
      state.reviewFilters.search = e.target.value;
      state.reviewPage = 1;
      renderReviewsTable();
    });

    document.getElementById("reviewRatingFilter").addEventListener("change", (e) => {
      state.reviewFilters.rating = e.target.value;
      state.reviewFilters.sentiment = "all";
      state.reviewPage = 1;
      renderReviewsTable();
    });

    document.getElementById("reviewSortSelect").addEventListener("change", (e) => {
      state.reviewFilters.sort = e.target.value;
      state.reviewPage = 1;
      renderReviewsTable();
    });

    document.getElementById("reviewSummary").addEventListener("click", (e) => {
      const card = e.target.closest("[data-review-filter]");
      if (!card) return;
      state.reviewFilters.sentiment = state.reviewFilters.sentiment === card.dataset.reviewFilter ? "all" : card.dataset.reviewFilter;
      state.reviewFilters.rating = "all";
      document.getElementById("reviewRatingFilter").value = "all";
      state.reviewPage = 1;
      renderReviewsTable();
    });

    document.getElementById("reviewPagination").addEventListener("click", (e) => {
      const button = e.target.closest("button[data-page]:not(:disabled)");
      if (!button) return;
      state.reviewPage = Number(button.dataset.page);
      renderReviewsTable();
      document.querySelector("#reviewPagination [aria-current='page']")?.focus();
    });

    document.getElementById("reviewsTableBody").addEventListener("click", (e) => {
      const delBtn = e.target.closest(".js-delete-review");
      if (delBtn) {
        handleDeleteReview(Number(delBtn.dataset.id));
      }
    });
  }

  // ==========================================================================
  // 9B. TAB 5 — QUẢN LÝ PHIẾU GIỮ HÀNG 24H TẠI SHOWROOM
  // ==========================================================================
  const RESERVATION_STATUSES = ["Đang giữ 24h", "Đã đến Cửa hàng", "Đã hủy"];

  function reservationStatusLabel(status) {
    return status === "Đã đến Showroom" ? "Đã đến Cửa hàng" : status;
  }

  function reservationStatusClass(status) {
    const label = reservationStatusLabel(status);
    if (["Đang giữ 24h", "Chờ xác nhận", "Chờ đến"].includes(label)) return "pending";
    if (["Đã đến Cửa hàng", "Hoàn tất"].includes(label)) return "completed";
    if (["Đã hủy", "Hết hạn"].includes(label)) return "cancelled";
    return "unknown";
  }

  function reservationIsToday(item) {
    // Compare calendar dates in the store's timezone, without parsing a date-only string as UTC.
    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit",
    }).formatToParts(new Date());
    const part = (type) => today.find((p) => p.type === type).value;
    return String(item.visit_date || "").slice(0, 10) === `${part("year")}-${part("month")}-${part("day")}`;
  }

  function reservationMatchesQuickFilter(item, filter) {
    if (filter === "pending") return reservationStatusClass(item.status) === "pending";
    if (filter === "arrived") return reservationStatusLabel(item.status) === "Đã đến Cửa hàng";
    if (filter === "today") return reservationIsToday(item);
    return true;
  }

  function renderReservationsSummary() {
    const filters = state.reservationFilters;
    document.querySelectorAll("[data-reservation-count]").forEach((el) => {
      el.textContent = String(state.reservations.filter((r) => reservationMatchesQuickFilter(r, el.dataset.reservationCount)).length);
    });
    document.querySelectorAll("[data-reservation-filter]").forEach((el) => {
      el.setAttribute("aria-pressed", String(filters.status === "all" && filters.quick === el.dataset.reservationFilter));
    });
  }

  function updateReservationsBadge() {
    const navBadge = document.getElementById("navReservationsBadge");
    if (!navBadge) return;
    const activeCount = state.reservations.filter((r) => reservationStatusClass(r.status) === "pending").length;
    navBadge.textContent = String(activeCount);
    navBadge.classList.toggle("nav-pill-accent", activeCount > 0);
    navBadge.hidden = false;
    navBadge.setAttribute("aria-label", `${activeCount} phiếu chờ đến`);
  }

  async function loadReservations() {
    const data = await adminFetch("/api/admin/reservations");
    state.reservations = Array.isArray(data) ? data : [];
    updateReservationsBadge();
    renderReservationsTable();
  }

  function formatVisitDateVN(isoDate) {
    if (!isoDate) return "";
    const parts = String(isoDate).trim().split("-");
    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return String(isoDate);
  }

  function getFilteredReservations() {
    const statusFilter = state.reservationFilters.status;
    const q = state.reservationFilters.search.trim().toLowerCase();

    return state.reservations.filter((r) => {
      if (statusFilter !== "all" && reservationStatusLabel(r.status) !== statusFilter) return false;
      if (!reservationMatchesQuickFilter(r, state.reservationFilters.quick)) return false;
      if (q) {
        const code = r.code || `#SR-${String(r.id).padStart(3, "0")}`;
        const visitDateText = formatVisitDateVN(r.visit_date);
        const hay = `${code} ${r.customer_name || ""} ${r.phone || ""} ${r.product_name || ""} ${visitDateText} ${r.time_slot || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderReservationsTable() {
    const tbody = document.getElementById("reservationsTableBody");
    if (!tbody) return;
    const list = getFilteredReservations();
    renderReservationsSummary();

    if (list.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="table-empty">Chưa có phiếu giữ hàng nào phù hợp.</td></tr>`;
      return;
    }

    tbody.innerHTML = list
      .map((r) => {
        const code = r.code || `#SR-${String(r.id).padStart(3, "0")}`;
        const status = reservationStatusLabel(r.status);
        // Preserve a selected value even when records contain a newer status.
        const statuses = RESERVATION_STATUSES.includes(status) ? RESERVATION_STATUSES : [...RESERVATION_STATUSES, status || "Chưa rõ"];
        const optionsHtml = statuses.map(
          (st) => `<option value="${escapeHtml(st)}" ${(status || "Chưa rõ") === st ? "selected" : ""}>${escapeHtml(st)}</option>`
        ).join("");

        const formattedDate = formatVisitDateVN(r.visit_date);
        const scheduleParts = [];
        if (formattedDate) scheduleParts.push(formattedDate);
        if (r.time_slot) scheduleParts.push(`(${r.time_slot})`);
        const scheduleHtml =
          scheduleParts.length > 0
            ? `<div class="reservation-schedule">${adminIcon("calendar-days")} Hẹn test: ${escapeHtml(scheduleParts.join(" "))}</div>`
            : "";
        const noTimeHtml = !r.time_slot?.trim()
          ? `<div class="reservation-schedule reservation-schedule-muted">Giữ hàng 24h (chưa chọn giờ hẹn)</div>` : "";
        const phone = String(r.phone || "").replace(/[^\d+]/g, "");

        return `
          <tr data-reservation-id="${r.id}">
            <td><strong>${escapeHtml(code)}</strong></td>
            <td class="order-date">${formatDateTimeVN(r.created_at)}</td>
            <td><strong>${escapeHtml(r.customer_name || "")}</strong></td>
            <td>${phone ? `<a class="reservation-phone" href="tel:${escapeHtml(phone)}">${escapeHtml(r.phone)}</a>` : "—"}</td>
            <td>
              <div>${escapeHtml(r.product_name || "")}</div>
              ${scheduleHtml}
              ${r.expires_at && status === "Đang giữ 24h" ?
                `<small class="${Date.parse(r.expires_at)-Date.now()<7200000 ? "hold-warning" : ""}">Hạn giữ · ${formatDateTimeVN(r.expires_at)}</small>` : ""}
              ${noTimeHtml}
            </td>
            <td>
              <select
                class="status-select st-${reservationStatusClass(r.status)} js-reservation-status"
                data-id="${r.id}"
                ${status !== "Đang giữ 24h" ? "disabled" : ""}
                aria-label="Trạng thái phiếu ${escapeHtml(code)}"
              >
                ${optionsHtml}
              </select>
            </td>
            <td><div class="row-actions">
              ${phone ? `<a class="btn btn-secondary btn-xs" href="tel:${escapeHtml(phone)}" aria-label="Liên hệ ${escapeHtml(r.customer_name || code)}">${adminIcon("phone")} Liên hệ</a>` : `<button type="button" class="btn btn-secondary btn-xs" disabled title="Phiếu chưa có số điện thoại">${adminIcon("phone")} Liên hệ</button>`}
            </div></td>
          </tr>
        `;
      })
      .join("");
    if (window.lucide) window.lucide.createIcons();
  }

  async function handleUpdateReservationStatus(reservationId, newStatus, selectEl) {
    const item = state.reservations.find((r) => r.id === reservationId);
    const prevStatus = reservationStatusLabel(item ? item.status : "Đang giữ 24h");
    if (selectEl) selectEl.disabled = true;

    try {
      const updated = await adminFetch(`/api/admin/reservations/${reservationId}`, {
        method: "PATCH",
        // The current API still accepts the legacy value; only the UI uses the new label.
        body: JSON.stringify({ status: newStatus === "Đã đến Cửa hàng" ? "Đã đến Showroom" : newStatus }),
      });
      if (item && updated) {
        item.status = updated.status;
      }
      updateReservationsBadge();
      renderReservationsTable();
      loadProducts().catch(() => {});
      loadDashboard().catch(() => {});
      const code = updated?.code || item?.code || `#SR-${String(reservationId).padStart(3, "0")}`;
      showToast(`Đã cập nhật ${code} sang "${newStatus}"`, "success");
    } catch (err) {
      if (selectEl) selectEl.value = prevStatus;
      showToast(err.message || "Không thể cập nhật trạng thái phiếu giữ hàng!", "error");
    } finally {
      if (selectEl) selectEl.disabled = false;
    }
  }

  function initReservationsTab() {
    const searchInput = document.getElementById("reservationSearchInput");
    const statusFilter = document.getElementById("reservationStatusFilter");
    const tbody = document.getElementById("reservationsTableBody");
    const summary = document.getElementById("reservationSummary");

    summary?.addEventListener("click", (e) => {
      const card = e.target.closest("[data-reservation-filter]");
      if (!card) return;
      state.reservationFilters.quick = card.dataset.reservationFilter;
      state.reservationFilters.status = "all";
      state.reservationFilters.search = "";
      if (statusFilter) statusFilter.value = "all";
      if (searchInput) searchInput.value = "";
      renderReservationsTable();
    });

    if (searchInput) {
      searchInput.addEventListener("input", (e) => {
        state.reservationFilters.search = e.target.value;
        renderReservationsTable();
      });
    }

    if (statusFilter) {
      statusFilter.addEventListener("change", (e) => {
        state.reservationFilters.status = e.target.value;
        state.reservationFilters.quick = "all";
        renderReservationsTable();
      });
    }

    if (tbody) {
      tbody.addEventListener("change", (e) => {
        const selectEl = e.target.closest(".js-reservation-status");
        if (!selectEl) return;
        const id = Number(selectEl.dataset.id);
        handleUpdateReservationStatus(id, selectEl.value, selectEl);
      });
    }
  }

  // ==========================================================================
  // 9B. QUẢN LÝ MÃ GIẢM GIÁ (VOUCHERS)
  // ==========================================================================
  function toDatetimeLocalValue(isoStr) {
    if (!isoStr) return "";
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return "";
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function formatVoucherDiscountAdmin(v) {
    if (v.discount_type === "percent") {
      const maxTxt = v.max_discount ? ` (tối đa ${Number(v.max_discount).toLocaleString("vi-VN")}đ)` : "";
      return `<strong>${Number(v.discount_value)}%</strong>${maxTxt ? `<span class="voucher-sub-note">${maxTxt}</span>` : ""}`;
    }
    return `<strong>${Number(v.discount_value).toLocaleString("vi-VN")}đ</strong>`;
  }

  function getVoucherStatus(v, now = Date.now()) {
    const expired = Boolean(v.expires_at) && now > new Date(v.expires_at).getTime();
    const upcoming = Boolean(v.starts_at) && now < new Date(v.starts_at).getTime();
    const used = Number(v.used_count || 0);
    const depleted = v.usage_limit != null && used >= Number(v.usage_limit);
    return {
      expired, upcoming, used, depleted,
      exhausted: expired || depleted,
      active: Boolean(v.is_active) && !expired && !depleted && !upcoming,
    };
  }

  function formatVoucherPeriodAdmin(v, status = getVoucherStatus(v)) {

    let badge = "";
    if (status.expired) {
      badge = `<span class="voucher-time-badge is-expired">Hết hạn</span>`;
    } else if (status.upcoming) {
      badge = `<span class="voucher-time-badge is-upcoming">Sắp diễn ra</span>`;
    }

    if (!v.starts_at && !v.expires_at) {
      return `<div class="voucher-period-cell"><span>Vô thời hạn</span>${badge}</div>`;
    }
    const startLabel = v.starts_at ? formatDateTimeVN(v.starts_at) : "Ngay lập tức";
    const endLabel = v.expires_at ? formatDateTimeVN(v.expires_at) : "Không giới hạn";
    return `
      <div class="voucher-period-cell">
        <span>${escapeHtml(startLabel)}</span>
        <span class="voucher-sub-note">${adminIcon("arrow-right")} ${escapeHtml(endLabel)}</span>
        ${badge}
      </div>
    `;
  }

  async function loadVouchers() {
    const data = await adminFetch("/api/admin/vouchers");
    state.vouchers = Array.isArray(data) ? data : [];
    const badge = document.getElementById("navVouchersBadge");
    if (badge) badge.textContent = String(state.vouchers.length);
    renderVouchersTable();
  }

  function renderVouchersTable() {
    const tbody = document.getElementById("vouchersTableBody");
    if (!tbody) return;

    const { search, visibility, status, usedOnly } = state.voucherFilters;
    const q = (search || "").trim().toLowerCase();
    const now = Date.now();
    const statuses = new Map(state.vouchers.map((v) => [v, getVoucherStatus(v, now)]));
    const counts = { all: state.vouchers.length, active: 0, exhausted: 0, used: 0 };
    statuses.forEach((s) => {
      counts.active += Number(s.active);
      counts.exhausted += Number(s.exhausted);
      counts.used += s.used;
    });
    document.querySelectorAll("[data-voucher-count]").forEach((el) => {
      el.textContent = counts[el.dataset.voucherCount].toLocaleString("vi-VN");
    });
    document.querySelectorAll("[data-voucher-filter]").forEach((el) => {
      const filter = el.dataset.voucherFilter;
      const selected = filter === "used" ? usedOnly
        : filter === "all" ? status === "all" && !usedOnly && !q && visibility === "all"
        : status === filter && !usedOnly;
      el.setAttribute("aria-pressed", String(selected));
    });
    const list = state.vouchers.filter((v) => {
      const s = statuses.get(v);
      if (visibility === "public" && !v.is_public) return false;
      if (visibility === "private" && v.is_public) return false;
      if (status === "active" && !s.active) return false;
      if (status === "exhausted" && !s.exhausted) return false;
      if (status === "inactive" && v.is_active) return false;
      if (usedOnly && s.used <= 0) return false;
      return !q || (
        String(v.code || "").toLowerCase().includes(q) ||
        String(v.title || "").toLowerCase().includes(q) ||
        String(v.allowed_email || "").toLowerCase().includes(q)
      );
    });

    if (!list.length) {
      tbody.innerHTML = `
        <tr>
          <td colspan="7" class="table-empty">
            ${state.vouchers.length ? "Không tìm thấy mã giảm giá phù hợp với bộ lọc." : "Chưa có mã giảm giá nào. Bấm '+ Tạo mã giảm giá' để bắt đầu."}
          </td>
        </tr>
      `;
      window.lucide?.createIcons();
      return;
    }

    tbody.innerHTML = list
      .map((v) => {
        const s = statuses.get(v);
        const statusNote = !v.is_active ? "Đang tắt"
          : s.exhausted ? [s.expired ? "Đã hết hạn" : "", s.depleted ? "Hết lượt" : ""].filter(Boolean).join(" / ")
          : s.upcoming ? "Sắp diễn ra" : "Đang hiệu lực";
        const usageText =
          v.usage_limit !== null && v.usage_limit !== undefined
            ? `${Number(v.used_count || 0)} / ${Number(v.usage_limit)}`
            : `${Number(v.used_count || 0)} / Không giới hạn`;
        const visBadge = v.is_public
          ? `<span class="voucher-vis-badge is-public">Công khai</span>`
          : `<span class="voucher-vis-badge is-private">Riêng tư</span>`;
        return `
          <tr>
            <td>
              <div class="voucher-code-cell">
                <div class="voucher-code-top">
                  <span class="voucher-code-badge">${escapeHtml(v.code)}</span>
                  <button
                    type="button"
                    class="voucher-copy-btn"
                    data-copy-voucher="${escapeHtml(v.code)}"
                    title="Sao chép mã"
                    aria-label="Sao chép mã ${escapeHtml(v.code)}"
                  >${adminIcon("copy")}</button>
                  ${visBadge}
                </div>
                <div class="voucher-title-sub">${escapeHtml(v.title || "—")}</div>
                ${v.allowed_email ? `<div class="voucher-sub-note">Email áp dụng: ${escapeHtml(v.allowed_email)}</div>` : ""}
              </div>
            </td>
            <td><div class="voucher-discount-cell">${formatVoucherDiscountAdmin(v)}</div></td>
            <td>${Number(v.min_order_value || 0) > 0 ? Number(v.min_order_value).toLocaleString("vi-VN") + "đ" : '<span class="voucher-no-minimum">Không yêu cầu</span>'}</td>
            <td><div class="voucher-usage-cell"><span class="voucher-usage-text">${escapeHtml(usageText)}</span>${s.depleted ? '<span class="voucher-time-badge is-depleted">Hết lượt</span>' : ""}</div></td>
            <td>${formatVoucherPeriodAdmin(v, s)}</td>
            <td>
              <div class="voucher-status-cell">
                <label class="switch${v.is_active && !s.active ? " voucher-switch-unavailable" : ""}" title="${statusNote}">
                  <input
                    type="checkbox"
                    data-toggle-voucher="${v.id}"
                    aria-label="Bật/tắt mã ${escapeHtml(v.code)}: ${statusNote}"
                    ${v.is_active ? "checked" : ""}
                  />
                  <span class="switch-slider"></span>
                </label>
                <span class="voucher-sub-note">${statusNote}</span>
              </div>
            </td>
            <td class="text-right">
              <div class="row-actions">
                <button type="button" class="btn btn-secondary btn-xs" data-edit-voucher="${v.id}">${adminIcon("pencil")} Sửa</button>
                <button type="button" class="btn btn-ghost-danger btn-xs" data-delete-voucher="${v.id}">${adminIcon("trash-2")} Xóa</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");
    window.lucide?.createIcons();
  }

  function evaluateVoucherMarginRisk(discountType, discountValue, minOrderValue, maxDiscount) {
    if (!Number.isFinite(discountValue) || discountValue <= 0) return null;
    const minRetailMargin = 19.6;
    const minComboMargin = 13.8;
    const fmtPct = (n) => Number(n).toLocaleString("vi-VN", { maximumFractionDigits: 1 }) + "%";
    const roundUp100k = (n) => Math.ceil(n / 100000) * 100000;

    if (discountType === "percent") {
      if (discountValue > 100) return null;
      const capHint = !maxDiscount
        ? " Nên đặt thêm mức Giảm tối đa (VNĐ) để tránh giảm quá sâu trên đơn lớn."
        : "";
      if (discountValue > minRetailMargin) {
        return {
          level: "danger",
          needsConfirm: true,
          title: `Cảnh báo nguy cơ bán lỗ (${fmtPct(discountValue)})`,
          message: `Mức giảm ${fmtPct(discountValue)} vượt biên lãi gộp tối thiểu của sản phẩm lẻ (~19,6%) và combo (~13,9%). Nên giữ mức giảm ≤ 12%.${capHint}`,
        };
      }
      if (discountValue > minComboMargin) {
        return {
          level: "warn",
          needsConfirm: true,
          title: `Cảnh báo biên lãi combo (${fmtPct(discountValue)})`,
          message: `Mức giảm ${fmtPct(discountValue)} cao hơn biên lãi tối thiểu của một số combo (~13,9%), có thể gây âm lãi khi áp lên combo.${capHint}`,
        };
      }
      if (!maxDiscount) {
        return {
          level: "warn",
          needsConfirm: false,
          title: `Biên lãi ổn (${fmtPct(discountValue)}) — chưa có trần giảm tối đa`,
          message: "Nên đặt thêm mức Giảm tối đa (VNĐ) để kiểm soát ngân sách khuyến mãi trên các đơn hàng giá trị cao.",
        };
      }
      return {
        level: "ok",
        needsConfirm: false,
        title: `Mức giảm an toàn (${fmtPct(discountValue)}, tối đa ${formatVND(maxDiscount)})`,
        message: "Thấp hơn biên lãi gộp tối thiểu của cả combo (≥ 13,9%) và sản phẩm lẻ (≥ 19,6%).",
      };
    }

    // Fixed amount voucher
    const safeMinOrder = roundUp100k(discountValue * 10);
    if (!Number.isFinite(minOrderValue) || minOrderValue <= 0) {
      return {
        level: "danger",
        needsConfirm: true,
        title: "Cảnh báo: Chưa đặt giá trị đơn tối thiểu",
        message: `Giảm cố định ${formatVND(discountValue)} không có đơn tối thiểu có thể vượt giá trị hoặc biên lãi của đơn nhỏ. Gợi ý: đặt đơn tối thiểu từ ${formatVND(safeMinOrder)} (≤ 10%).`,
      };
    }
    const effectivePct = (discountValue / minOrderValue) * 100;
    const safeDiscount = Math.floor((minOrderValue * 0.1) / 10000) * 10000;
    if (effectivePct > minRetailMargin) {
      return {
        level: "danger",
        needsConfirm: true,
        title: `Cảnh báo nguy cơ bán lỗ (giảm tới ${fmtPct(effectivePct)})`,
        message: `Giảm ${formatVND(discountValue)} cho đơn từ ${formatVND(minOrderValue)} tương đương ${fmtPct(effectivePct)}, vượt biên lãi tối thiểu của nhiều sản phẩm lẻ (~19,6%) và combo (~13,9%). Gợi ý: nâng đơn tối thiểu lên ≥ ${formatVND(safeMinOrder)}${safeDiscount > 0 ? ` hoặc giảm mức ưu đãi xuống ≤ ${formatVND(safeDiscount)}` : ""}.`,
      };
    }
    if (effectivePct > minComboMargin) {
      return {
        level: "warn",
        needsConfirm: true,
        title: `Cảnh báo biên lãi combo (giảm tới ${fmtPct(effectivePct)})`,
        message: `Giảm ${formatVND(discountValue)} cho đơn từ ${formatVND(minOrderValue)} tương đương ${fmtPct(effectivePct)}, cao hơn biên lãi tối thiểu của combo (~13,9%). Nên nâng đơn tối thiểu lên ≥ ${formatVND(safeMinOrder)} để giữ tỉ lệ ≤ 10%.`,
      };
    }
    return {
      level: "ok",
      needsConfirm: false,
      title: `Mức giảm an toàn (tối đa ${fmtPct(effectivePct)} giá trị đơn)`,
      message: "Thấp hơn biên lãi gộp tối thiểu của cả combo (≥ 13,9%) và sản phẩm lẻ (≥ 19,6%).",
    };
  }

  function updateVoucherMarginWarning() {
    const box = document.getElementById("voucherMarginWarning");
    if (!box) return;
    const discountType = document.getElementById("voucherDiscountType")?.value || "fixed";
    const rawVal = document.getElementById("voucherDiscountValue")?.value.trim() || "";
    const discountValue = rawVal === "" ? NaN : Number(rawVal);
    const minOrderValue = Number(document.getElementById("voucherMinOrderValue")?.value || 0);
    const rawMax = document.getElementById("voucherMaxDiscount")?.value.trim() || "";
    const maxDiscount = discountType === "percent" && rawMax !== "" ? Number(rawMax) : null;

    const risk = evaluateVoucherMarginRisk(discountType, discountValue, minOrderValue, maxDiscount);
    if (!risk) {
      box.hidden = true;
      box.innerHTML = "";
      box.className = "voucher-margin-warning";
      return;
    }
    const iconName = risk.level === "ok" ? "shield-check" : "alert-triangle";
    box.className = `voucher-margin-warning is-${risk.level}`;
    box.innerHTML = `<i data-lucide="${iconName}" aria-hidden="true" style="width:18px;height:18px;flex-shrink:0;margin-top:2px;"></i><div><strong>${escapeHtml(risk.title)}</strong><span>${escapeHtml(risk.message)}</span></div>`;
    box.hidden = false;
    window.lucide?.createIcons({ attrs: { "aria-hidden": "true" } });
  }

  function syncVoucherTypeFields() {
    const typeEl = document.getElementById("voucherDiscountType");
    const maxGroup = document.getElementById("voucherMaxDiscountGroup");
    const valLabel = document.getElementById("voucherDiscountValueLabel");
    const valInput = document.getElementById("voucherDiscountValue");
    if (!typeEl) return;

    const isPercent = typeEl.value === "percent";
    if (maxGroup) maxGroup.hidden = !isPercent;
    if (valLabel) valLabel.textContent = isPercent ? "Mức giảm (%) *" : "Mức giảm (VNĐ) *";
    if (valInput) {
      valInput.placeholder = isPercent ? "VD: 10 (từ 1 đến 100)" : "VD: 50000";
      if (isPercent) {
        valInput.max = "100";
      } else {
        valInput.removeAttribute("max");
      }
    }
    updateVoucherMarginWarning();
  }

  // ==========================================================================
  // 9B.1. CUSTOM DATE-TIME PICKER (VOUCHER MODAL)
  // ==========================================================================
  const dtpState = {
    popover: null,
    activeInputId: null,
    activeTrigger: null,
    viewYear: new Date().getFullYear(),
    viewMonth: new Date().getMonth(), // 0..11
    selectedYear: null,
    selectedMonth: null,
    selectedDay: null,
    hour: 0,
    minute: 0,
  };

  const DTP_PLACEHOLDER = "Chưa thiết lập (tùy chọn)";

  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  function parseDtpValue(val) {
    if (!val || typeof val !== "string") return null;
    const match = val.trim().match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]) - 1;
    const day = Number(match[3]);
    const hour = Math.min(23, Math.max(0, Number(match[4])));
    const minute = Math.min(59, Math.max(0, Number(match[5])));
    if (month < 0 || month > 11 || day < 1 || day > 31) return null;
    return { year, month, day, hour, minute };
  }

  function formatDtpIso(year, month, day, hour, minute) {
    return `${year}-${pad2(month + 1)}-${pad2(day)}T${pad2(hour)}:${pad2(minute)}`;
  }

  function formatDtpDisplay(val) {
    const p = parseDtpValue(val);
    if (!p) return "";
    return `${pad2(p.day)}/${pad2(p.month + 1)}/${p.year} • ${pad2(p.hour)}:${pad2(p.minute)}`;
  }

  function syncDtpTriggerById(inputId) {
    const field = document.querySelector(`.dtp-field[data-dtp-input="${inputId}"]`);
    const input = document.getElementById(inputId);
    if (!field || !input) return;
    const valueEl = field.querySelector(".dtp-value");
    if (!valueEl) return;
    const formatted = formatDtpDisplay(input.value);
    if (formatted) {
      valueEl.textContent = formatted;
      valueEl.classList.remove("is-placeholder");
    } else {
      valueEl.textContent = DTP_PLACEHOLDER;
      valueEl.classList.add("is-placeholder");
    }
  }

  function syncVoucherDateTimePickers() {
    syncDtpTriggerById("voucherStartsAt");
    syncDtpTriggerById("voucherExpiresAt");
  }

  function isVoucherDateTimePickerOpen() {
    return Boolean(dtpState.popover && dtpState.popover.classList.contains("is-open"));
  }

  function closeVoucherDateTimePicker() {
    if (dtpState.popover) {
      dtpState.popover.classList.remove("is-open");
      dtpState.popover.setAttribute("aria-hidden", "true");
    }
    if (dtpState.activeTrigger) {
      dtpState.activeTrigger.classList.remove("is-open");
      dtpState.activeTrigger.setAttribute("aria-expanded", "false");
    }
    dtpState.activeInputId = null;
    dtpState.activeTrigger = null;
  }

  function ensureDtpPopover() {
    if (dtpState.popover) return dtpState.popover;
    const pop = document.createElement("div");
    pop.className = "dtp-popover";
    pop.id = "voucherDtpPopover";
    pop.setAttribute("role", "dialog");
    pop.setAttribute("aria-hidden", "true");
    pop.innerHTML = `
      <div class="dtp-header">
        <span class="dtp-month-label" data-dtp-month-label></span>
        <div class="dtp-nav-group">
          <button type="button" class="dtp-nav-btn" data-dtp-prev aria-label="Tháng trước">
            <i data-lucide="chevron-left" aria-hidden="true"></i>
          </button>
          <button type="button" class="dtp-nav-btn" data-dtp-next aria-label="Tháng sau">
            <i data-lucide="chevron-right" aria-hidden="true"></i>
          </button>
        </div>
      </div>
      <div class="dtp-weekdays">
        <span class="dtp-weekday">T2</span>
        <span class="dtp-weekday">T3</span>
        <span class="dtp-weekday">T4</span>
        <span class="dtp-weekday">T5</span>
        <span class="dtp-weekday">T6</span>
        <span class="dtp-weekday">T7</span>
        <span class="dtp-weekday">CN</span>
      </div>
      <div class="dtp-days" data-dtp-days></div>
      <div class="dtp-time-bar">
        <span class="dtp-time-label">Giờ:</span>
        <div class="dtp-time-controls">
          <div class="dtp-time-stepper">
            <button type="button" class="dtp-step-btn" data-dtp-step="hour:-1" aria-label="Giảm giờ">−</button>
            <input type="text" inputmode="numeric" maxlength="2" class="dtp-time-input" data-dtp-hour aria-label="Giờ (00-23)" />
            <button type="button" class="dtp-step-btn" data-dtp-step="hour:1" aria-label="Tăng giờ">+</button>
          </div>
          <span class="dtp-time-sep">:</span>
          <div class="dtp-time-stepper">
            <button type="button" class="dtp-step-btn" data-dtp-step="minute:-1" aria-label="Giảm phút">−</button>
            <input type="text" inputmode="numeric" maxlength="2" class="dtp-time-input" data-dtp-minute aria-label="Phút (00-59)" />
            <button type="button" class="dtp-step-btn" data-dtp-step="minute:1" aria-label="Tăng phút">+</button>
          </div>
        </div>
      </div>
      <div class="dtp-footer">
        <button type="button" class="dtp-btn-clear" data-dtp-clear>Xóa</button>
        <div class="dtp-footer-right">
          <button type="button" class="dtp-btn-today" data-dtp-today>Hôm nay</button>
          <button type="button" class="dtp-btn-done" data-dtp-done>Xong</button>
        </div>
      </div>
    `;
    document.body.appendChild(pop);
    dtpState.popover = pop;

    pop.addEventListener("click", (e) => {
      const prevBtn = e.target.closest("[data-dtp-prev]");
      if (prevBtn) {
        dtpState.viewMonth -= 1;
        if (dtpState.viewMonth < 0) {
          dtpState.viewMonth = 11;
          dtpState.viewYear -= 1;
        }
        renderDtpCalendar();
        return;
      }

      const nextBtn = e.target.closest("[data-dtp-next]");
      if (nextBtn) {
        dtpState.viewMonth += 1;
        if (dtpState.viewMonth > 11) {
          dtpState.viewMonth = 0;
          dtpState.viewYear += 1;
        }
        renderDtpCalendar();
        return;
      }

      const dayBtn = e.target.closest("[data-dtp-date]");
      if (dayBtn) {
        const [y, m, d] = dayBtn.getAttribute("data-dtp-date").split("-").map(Number);
        dtpState.selectedYear = y;
        dtpState.selectedMonth = m;
        dtpState.selectedDay = d;
        dtpState.viewYear = y;
        dtpState.viewMonth = m;
        renderDtpCalendar();
        return;
      }

      const stepBtn = e.target.closest("[data-dtp-step]");
      if (stepBtn) {
        const [unit, deltaStr] = stepBtn.getAttribute("data-dtp-step").split(":");
        const delta = Number(deltaStr);
        if (unit === "hour") {
          dtpState.hour = (dtpState.hour + delta + 24) % 24;
        } else {
          dtpState.minute = (dtpState.minute + delta + 60) % 60;
        }
        renderDtpTime();
        return;
      }

      if (e.target.closest("[data-dtp-clear]")) {
        if (dtpState.activeInputId) {
          const input = document.getElementById(dtpState.activeInputId);
          if (input) input.value = "";
          syncDtpTriggerById(dtpState.activeInputId);
        }
        closeVoucherDateTimePicker();
        return;
      }

      if (e.target.closest("[data-dtp-today]")) {
        const now = new Date();
        dtpState.selectedYear = now.getFullYear();
        dtpState.selectedMonth = now.getMonth();
        dtpState.selectedDay = now.getDate();
        dtpState.viewYear = now.getFullYear();
        dtpState.viewMonth = now.getMonth();
        dtpState.hour = now.getHours();
        dtpState.minute = now.getMinutes();
        renderDtpCalendar();
        renderDtpTime();
        return;
      }

      if (e.target.closest("[data-dtp-done]")) {
        commitDtpSelection();
        closeVoucherDateTimePicker();
      }
    });

    const hourInput = pop.querySelector("[data-dtp-hour]");
    const minInput = pop.querySelector("[data-dtp-minute]");

    hourInput.addEventListener("input", () => {
      const digits = hourInput.value.replace(/\D/g, "").slice(0, 2);
      hourInput.value = digits;
      if (digits !== "") {
        dtpState.hour = Math.min(23, Math.max(0, Number(digits)));
      }
    });
    hourInput.addEventListener("blur", () => {
      const val = parseInt(hourInput.value, 10);
      dtpState.hour = Number.isFinite(val) ? Math.min(23, Math.max(0, val)) : 0;
      renderDtpTime();
    });
    hourInput.addEventListener("keydown", (e) => {
      if (e.key === "ArrowUp") {
        e.preventDefault();
        dtpState.hour = (dtpState.hour + 1) % 24;
        renderDtpTime();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        dtpState.hour = (dtpState.hour + 23) % 24;
        renderDtpTime();
      }
    });

    minInput.addEventListener("input", () => {
      const digits = minInput.value.replace(/\D/g, "").slice(0, 2);
      minInput.value = digits;
      if (digits !== "") {
        dtpState.minute = Math.min(59, Math.max(0, Number(digits)));
      }
    });
    minInput.addEventListener("blur", () => {
      const val = parseInt(minInput.value, 10);
      dtpState.minute = Number.isFinite(val) ? Math.min(59, Math.max(0, val)) : 0;
      renderDtpTime();
    });
    minInput.addEventListener("keydown", (e) => {
      if (e.key === "ArrowUp") {
        e.preventDefault();
        dtpState.minute = (dtpState.minute + 1) % 60;
        renderDtpTime();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        dtpState.minute = (dtpState.minute + 59) % 60;
        renderDtpTime();
      }
    });

    return pop;
  }

  function commitDtpSelection() {
    if (!dtpState.activeInputId) return;
    const input = document.getElementById(dtpState.activeInputId);
    if (!input) return;
    if (dtpState.selectedYear === null) {
      const now = new Date();
      dtpState.selectedYear = now.getFullYear();
      dtpState.selectedMonth = now.getMonth();
      dtpState.selectedDay = now.getDate();
    }
    input.value = formatDtpIso(
      dtpState.selectedYear,
      dtpState.selectedMonth,
      dtpState.selectedDay,
      dtpState.hour,
      dtpState.minute
    );
    syncDtpTriggerById(dtpState.activeInputId);
  }

  function renderDtpTime() {
    if (!dtpState.popover) return;
    const hourInput = dtpState.popover.querySelector("[data-dtp-hour]");
    const minInput = dtpState.popover.querySelector("[data-dtp-minute]");
    if (hourInput) hourInput.value = pad2(dtpState.hour);
    if (minInput) minInput.value = pad2(dtpState.minute);
  }

  function renderDtpCalendar() {
    if (!dtpState.popover) return;
    const labelEl = dtpState.popover.querySelector("[data-dtp-month-label]");
    const daysEl = dtpState.popover.querySelector("[data-dtp-days]");
    if (!labelEl || !daysEl) return;

    const year = dtpState.viewYear;
    const month = dtpState.viewMonth;
    labelEl.textContent = `Tháng ${month + 1}, ${year}`;

    const firstDayOfMonth = new Date(year, month, 1);
    // Monday = 0 .. Sunday = 6
    const startWeekday = (firstDayOfMonth.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const prevMonthLastDate = new Date(year, month, 0).getDate();

    const now = new Date();
    const todayY = now.getFullYear();
    const todayM = now.getMonth();
    const todayD = now.getDate();

    const cells = [];
    // Leading days from previous month
    for (let i = startWeekday - 1; i >= 0; i--) {
      const d = prevMonthLastDate - i;
      const pm = month === 0 ? 11 : month - 1;
      const py = month === 0 ? year - 1 : year;
      cells.push({ y: py, m: pm, d, outside: true });
    }
    // Current month days
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ y: year, m: month, d, outside: false });
    }
    // Trailing days to complete 6 rows (or 5 rows if exact)
    const totalCells = cells.length <= 35 ? 35 : 42;
    let nextD = 1;
    while (cells.length < totalCells) {
      const nm = month === 11 ? 0 : month + 1;
      const ny = month === 11 ? year + 1 : year;
      cells.push({ y: ny, m: nm, d: nextD++, outside: true });
    }

    daysEl.innerHTML = cells
      .map((c) => {
        const isToday = c.y === todayY && c.m === todayM && c.d === todayD;
        const isSelected =
          dtpState.selectedYear === c.y &&
          dtpState.selectedMonth === c.m &&
          dtpState.selectedDay === c.d;
        const cls = [
          "dtp-day",
          c.outside ? "is-outside" : "",
          isToday ? "is-today" : "",
          isSelected ? "is-selected" : "",
        ]
          .filter(Boolean)
          .join(" ");
        return `<button type="button" class="${cls}" data-dtp-date="${c.y}-${c.m}-${c.d}">${c.d}</button>`;
      })
      .join("");
  }

  function positionDtpPopover() {
    if (!dtpState.popover || !dtpState.activeTrigger) return;
    const pop = dtpState.popover;
    const rect = dtpState.activeTrigger.getBoundingClientRect();
    const popW = pop.offsetWidth || 286;
    const popH = pop.offsetHeight || 360;
    const margin = 12;
    const gap = 8;

    const modalEl = dtpState.activeTrigger.closest(".modal");
    const bounds = modalEl
      ? modalEl.getBoundingClientRect()
      : { left: 0, right: window.innerWidth, top: 0, bottom: window.innerHeight };

    // Horizontal: align left with trigger, or align right if overflowing modal/viewport right edge
    let left = rect.left;
    const maxRight = Math.min(bounds.right - margin, window.innerWidth - margin);
    if (left + popW > maxRight) {
      left = rect.right - popW;
    }
    left = Math.max(margin, Math.min(left, window.innerWidth - popW - margin));

    // Vertical: open below trigger, or above if near bottom of viewport/modal
    const spaceBelow = window.innerHeight - rect.bottom - margin;
    const spaceAbove = rect.top - margin;
    let top = rect.bottom + gap;
    if (spaceBelow < popH + gap && spaceAbove > spaceBelow) {
      top = Math.max(margin, rect.top - popH - gap);
    } else if (top + popH > window.innerHeight - margin) {
      top = Math.max(margin, window.innerHeight - popH - margin);
    }

    pop.style.left = `${Math.round(left)}px`;
    pop.style.top = `${Math.round(top)}px`;
  }

  function openVoucherDateTimePicker(inputId, triggerEl) {
    // Toggle off if clicking the same active trigger
    if (isVoucherDateTimePickerOpen() && dtpState.activeInputId === inputId) {
      closeVoucherDateTimePicker();
      return;
    }

    // Close previous trigger state if switching directly to the other picker
    if (dtpState.activeTrigger && dtpState.activeTrigger !== triggerEl) {
      dtpState.activeTrigger.classList.remove("is-open");
      dtpState.activeTrigger.setAttribute("aria-expanded", "false");
    }

    const pop = ensureDtpPopover();
    const input = document.getElementById(inputId);
    const parsed = parseDtpValue(input ? input.value : "");
    const now = new Date();

    if (parsed) {
      dtpState.selectedYear = parsed.year;
      dtpState.selectedMonth = parsed.month;
      dtpState.selectedDay = parsed.day;
      dtpState.viewYear = parsed.year;
      dtpState.viewMonth = parsed.month;
      dtpState.hour = parsed.hour;
      dtpState.minute = parsed.minute;
    } else {
      dtpState.selectedYear = null;
      dtpState.selectedMonth = null;
      dtpState.selectedDay = null;
      dtpState.viewYear = now.getFullYear();
      dtpState.viewMonth = now.getMonth();
      dtpState.hour = now.getHours();
      dtpState.minute = now.getMinutes();
    }

    dtpState.activeInputId = inputId;
    dtpState.activeTrigger = triggerEl;
    triggerEl.classList.add("is-open");
    triggerEl.setAttribute("aria-expanded", "true");

    renderDtpCalendar();
    renderDtpTime();

    pop.classList.add("is-open");
    pop.setAttribute("aria-hidden", "false");
    positionDtpPopover();
  }

  function initVoucherDateTimePickers() {
    document.querySelectorAll(".dtp-field[data-dtp-input]").forEach((field) => {
      const inputId = field.getAttribute("data-dtp-input");
      const trigger = field.querySelector(".dtp-trigger");
      if (!inputId || !trigger) return;
      trigger.addEventListener("click", (e) => {
        e.stopPropagation();
        openVoucherDateTimePicker(inputId, trigger);
      });
    });

    document.addEventListener("mousedown", (e) => {
      if (!isVoucherDateTimePickerOpen()) return;
      if (dtpState.popover && dtpState.popover.contains(e.target)) return;
      if (e.target.closest(".dtp-trigger")) return;
      closeVoucherDateTimePicker();
    });

    window.addEventListener("resize", () => {
      if (isVoucherDateTimePickerOpen()) positionDtpPopover();
    });

    const voucherModal = document.getElementById("voucherModal");
    voucherModal?.addEventListener(
      "scroll",
      () => {
        if (isVoucherDateTimePickerOpen()) positionDtpPopover();
      },
      true
    );

    syncVoucherDateTimePickers();
  }

  function openVoucherModal(voucher = null) {
    const form = document.getElementById("voucherForm");
    if (!form) return;
    form.reset();
    closeVoucherDateTimePicker();

    document.getElementById("voucherEditId").value = voucher ? String(voucher.id) : "";
    document.getElementById("voucherModalTitle").textContent = voucher
      ? `Chỉnh sửa mã ${voucher.code}`
      : "Tạo mã giảm giá";

    document.getElementById("voucherCode").value = voucher ? voucher.code : "";
    document.getElementById("voucherTitle").value = voucher ? voucher.title || "" : "";
    document.getElementById("voucherDiscountType").value = voucher ? voucher.discount_type || "fixed" : "fixed";
    document.getElementById("voucherDiscountValue").value = voucher ? voucher.discount_value : "";
    document.getElementById("voucherMaxDiscount").value =
      voucher && voucher.max_discount !== null && voucher.max_discount !== undefined ? voucher.max_discount : "";
    document.getElementById("voucherMinOrderValue").value = voucher ? voucher.min_order_value ?? 0 : 0;
    document.getElementById("voucherUsageLimit").value =
      voucher && voucher.usage_limit !== null && voucher.usage_limit !== undefined ? voucher.usage_limit : "";
    document.getElementById("voucherStartsAt").value = voucher ? toDatetimeLocalValue(voucher.starts_at) : "";
    document.getElementById("voucherExpiresAt").value = voucher ? toDatetimeLocalValue(voucher.expires_at) : "";
    document.getElementById("voucherIsPublic").checked = voucher ? Boolean(voucher.is_public) : false;
    document.getElementById("voucherIsActive").checked = voucher ? Boolean(voucher.is_active) : true;

    syncVoucherDateTimePickers();
    syncVoucherTypeFields();
    openModal("voucherModal");
  }

  function initVouchersTab() {
    initVoucherDateTimePickers();
    document.getElementById("voucherSummary")?.addEventListener("click", (e) => {
      const card = e.target.closest("[data-voucher-filter]");
      if (!card) return;
      const filter = card.dataset.voucherFilter;
      Object.assign(state.voucherFilters, {
        search: "", visibility: "all",
        status: ["active", "exhausted"].includes(filter) ? filter : "all",
        usedOnly: filter === "used",
      });
      document.getElementById("voucherSearchInput").value = "";
      document.getElementById("voucherVisibilityFilter").value = "all";
      document.getElementById("voucherStatusFilter").value = state.voucherFilters.status;
      renderVouchersTable();
    });
    document.getElementById("voucherVisibilityFilter")?.addEventListener("change", (e) => {
      state.voucherFilters.visibility = e.target.value;
      renderVouchersTable();
    });
    document.getElementById("voucherStatusFilter")?.addEventListener("change", (e) => {
      state.voucherFilters.status = e.target.value;
      state.voucherFilters.usedOnly = false;
      renderVouchersTable();
    });
    document.getElementById("voucherSearchInput")?.addEventListener("input", (e) => {
      state.voucherFilters.search = e.target.value;
      renderVouchersTable();
    });

    document.getElementById("openCreateVoucherBtn")?.addEventListener("click", () => {
      openVoucherModal(null);
    });

    document.getElementById("voucherDiscountType")?.addEventListener("change", syncVoucherTypeFields);
    document.getElementById("voucherDiscountValue")?.addEventListener("input", updateVoucherMarginWarning);
    document.getElementById("voucherMinOrderValue")?.addEventListener("input", updateVoucherMarginWarning);
    document.getElementById("voucherMaxDiscount")?.addEventListener("input", updateVoucherMarginWarning);

    document.getElementById("voucherCode")?.addEventListener("input", (e) => {
      e.target.value = e.target.value.toUpperCase().replace(/\s+/g, "");
    });

    document.getElementById("vouchersTableBody")?.addEventListener("click", async (e) => {
      const copyBtn = e.target.closest("[data-copy-voucher]");
      if (copyBtn) {
        const code = copyBtn.getAttribute("data-copy-voucher");
        try {
          await navigator.clipboard.writeText(code);
          showToast(`Đã sao chép mã ${code}!`, "success");
        } catch (_) {
          showToast(`Mã: ${code}`, "info");
        }
        return;
      }

      const editBtn = e.target.closest("[data-edit-voucher]");
      if (editBtn) {
        const id = Number(editBtn.getAttribute("data-edit-voucher"));
        const found = state.vouchers.find((item) => item.id === id);
        if (found) openVoucherModal(found);
        return;
      }

      const deleteBtn = e.target.closest("[data-delete-voucher]");
      if (deleteBtn) {
        const id = Number(deleteBtn.getAttribute("data-delete-voucher"));
        const found = state.vouchers.find((item) => item.id === id);
        if (!found) return;
        const ok = await showConfirmModal({
          title: "Xóa mã giảm giá",
          message: `Bạn có chắc muốn xóa mã "${found.code}"? Các đơn hàng cũ đã dùng mã này sẽ không bị ảnh hưởng.`,
          okText: "Xóa mã",
        });
        if (!ok) return;
        try {
          await adminFetch(`/api/admin/vouchers/${id}`, { method: "DELETE" });
          showToast(`Đã xóa mã giảm giá ${found.code}!`, "success");
          await loadVouchers();
        } catch (err) {
          showToast(err.message || "Không thể xóa mã giảm giá!", "error");
        }
      }
    });

    document.getElementById("vouchersTableBody")?.addEventListener("change", async (e) => {
      const toggleEl = e.target.closest("[data-toggle-voucher]");
      if (!toggleEl) return;
      const id = Number(toggleEl.getAttribute("data-toggle-voucher"));
      toggleEl.disabled = true;
      try {
        const updated = await adminFetch(`/api/admin/vouchers/${id}/toggle`, { method: "PATCH" });
        const idx = state.vouchers.findIndex((item) => item.id === id);
        if (idx !== -1) state.vouchers[idx] = updated;
        renderVouchersTable();
        showToast(
          updated.is_active
            ? `Đã kích hoạt mã ${updated.code}!`
            : `Đã tạm ngưng mã ${updated.code}!`,
          "success"
        );
      } catch (err) {
        toggleEl.checked = !toggleEl.checked;
        showToast(err.message || "Không thể đổi trạng thái mã!", "error");
      } finally {
        toggleEl.disabled = false;
      }
    });

    document.getElementById("voucherForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const editId = document.getElementById("voucherEditId").value.trim();
      const saveBtn = document.getElementById("saveVoucherBtn");

      const code = document.getElementById("voucherCode").value.trim().toUpperCase();
      const title = document.getElementById("voucherTitle").value.trim();
      const discount_type = document.getElementById("voucherDiscountType").value;
      const discount_value = Number(document.getElementById("voucherDiscountValue").value);
      const rawMax = document.getElementById("voucherMaxDiscount").value.trim();
      const max_discount = discount_type === "percent" && rawMax !== "" ? Number(rawMax) : null;
      const min_order_value = Number(document.getElementById("voucherMinOrderValue").value || 0);
      const rawLimit = document.getElementById("voucherUsageLimit").value.trim();
      const usage_limit = rawLimit !== "" ? Number(rawLimit) : null;
      const starts_at = document.getElementById("voucherStartsAt").value || null;
      const expires_at = document.getElementById("voucherExpiresAt").value || null;
      const is_public = document.getElementById("voucherIsPublic").checked;
      const is_active = document.getElementById("voucherIsActive").checked;

      if (!code || /\s/.test(code)) {
        showToast("Mã giảm giá không được để trống và không chứa khoảng trắng!", "error");
        return;
      }
      if (!Number.isFinite(discount_value) || discount_value <= 0) {
        showToast("Mức giảm phải lớn hơn 0!", "error");
        return;
      }
      if (discount_type === "percent" && (discount_value < 1 || discount_value > 100)) {
        showToast("Mức giảm theo phần trăm phải từ 1% đến 100%!", "error");
        return;
      }

      const marginRisk = evaluateVoucherMarginRisk(discount_type, discount_value, min_order_value, max_discount);
      if (marginRisk?.needsConfirm) {
        const proceed = await showConfirmModal({
          title: marginRisk.title,
          message: `${marginRisk.message} Bạn vẫn muốn lưu mã "${code}"?`,
          okText: "Vẫn lưu mã",
        });
        if (!proceed) return;
      }

      const payload = {
        code,
        title,
        discount_type,
        discount_value,
        max_discount,
        min_order_value,
        usage_limit,
        starts_at,
        expires_at,
        is_public,
        is_active,
      };

      if (saveBtn) saveBtn.disabled = true;
      try {
        if (editId) {
          await adminFetch(`/api/admin/vouchers/${editId}`, {
            method: "PUT",
            body: JSON.stringify(payload),
          });
          showToast(`Đã cập nhật mã giảm giá ${code}!`, "success");
        } else {
          await adminFetch("/api/admin/vouchers", {
            method: "POST",
            body: JSON.stringify(payload),
          });
          showToast(`Đã tạo mã giảm giá ${code}!`, "success");
        }
        closeModal("voucherModal");
        await loadVouchers();
      } catch (err) {
        showToast(err.message || "Không thể lưu mã giảm giá!", "error");
      } finally {
        if (saveBtn) saveBtn.disabled = false;
      }
    });
  }

  // ==========================================================================
  // 10. KHỞI CHẠY TOÀN BỘ ỨNG DỤNG ADMIN
  // ==========================================================================
  let refreshAdvice;
  let funnelPeriod = "30d";
  async function loadFunnelReport(period = funnelPeriod) {
    const body = document.getElementById("funnelBody");
    if (!body || state.currentUser?.role !== "admin") return;
    funnelPeriod = period;
    document.querySelectorAll("#funnelPeriodGroup [data-funnel-period]").forEach((btn) => {
      const active = btn.dataset.funnelPeriod === period;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
    try {
      const data = await adminFetch(`/api/admin/funnel?period=${encodeURIComponent(period)}`);
      const s = data?.stages || {};
      const views = Number(s.view_product || 0);
      const adds = Number(s.add_to_cart || 0);
      const checkouts = Number(s.begin_checkout || 0);
      const purchases = Number(s.purchase || 0);
      const maxVal = Math.max(1, views, adds, checkouts, purchases);
      const rows = [
        { label: "1. Xem sản phẩm", value: views, color: "#3b82f6" },
        { label: "2. Thêm vào giỏ hàng", value: adds, color: "#8b5cf6" },
        { label: "3. Mở trang thanh toán", value: checkouts, color: "#f59e0b" },
        { label: "4. Đặt hàng thành công", value: purchases, color: "#10b981" },
      ];
      body.innerHTML = `
        <div class="funnel-kpis">
          <div class="funnel-kpi is-warn">
            <span>Tỷ lệ bỏ giỏ hàng</span>
            <strong>${Number(data.cart_abandon_rate || 0).toFixed(1)}%</strong>
            <small>${Number(data.cart_abandoned || 0)} phiên thêm giỏ chưa thanh toán</small>
          </div>
          <div class="funnel-kpi is-danger">
            <span>Tỷ lệ bỏ thanh toán</span>
            <strong>${Number(data.checkout_abandon_rate || 0).toFixed(1)}%</strong>
            <small>${Number(data.checkout_abandoned || 0)} phiên mở thanh toán chưa đặt</small>
          </div>
          <div class="funnel-kpi is-ok">
            <span>Chuyển đổi mua hàng</span>
            <strong>${Number(data.overall_conversion_rate || 0).toFixed(1)}%</strong>
            <small>${purchases} / ${views} phiên xem sản phẩm</small>
          </div>
        </div>
        <div class="funnel-bars">
          ${rows.map((r) => `
            <div class="funnel-bar-row">
              <div class="funnel-bar-label">
                <span>${r.label}</span>
                <strong>${r.value.toLocaleString("vi-VN")} phiên</strong>
              </div>
              <div class="funnel-bar-track">
                <div class="funnel-bar-fill" style="width:${Math.round((r.value / maxVal) * 100)}%; background:${r.color};"></div>
              </div>
            </div>
          `).join("")}
        </div>
      `;
    } catch {
      body.innerHTML = `<div class="table-empty">Chưa có dữ liệu phễu mua hàng.</div>`;
    }
  }

  async function loadAllData(showNotice = false) {
    const refreshBtn = document.getElementById("refreshBtn");
    if (refreshBtn) refreshBtn.disabled = true;

    try {
      const role = state.currentUser.role;
      const retail = () => window.installRetail(adminFetch,escapeHtml,formatVND,formatDateTimeVN,showToast,
        state.products,()=>loadAllData(false),role==="admin",showConfirmModal);
      if (role==="sales") return await Promise.all([loadOrders(),loadReservations()]);
      if (role==="warehouse") {
        await loadProducts();
        return await retail();
      }
      await Promise.all([
        loadCategories(),
        loadDashboard(),
        loadFunnelReport(),
        loadProducts(),
        loadOrders(),
        loadCustomers(),
        loadReviews(),
        loadReservations(),
        loadVouchers(),
        state.activeTab === "advice" && refreshAdvice(),
      ]);
      await retail();
      if (showNotice) {
        showToast("Đã làm mới toàn bộ dữ liệu quản trị!", "success");
      }
    } catch (err) {
      showToast(err.message || "Có lỗi khi tải dữ liệu quản trị!", "error");
    } finally {
      if (refreshBtn) refreshBtn.disabled = false;
    }
  }

  async function bootstrap() {
    initThemeToggle();
    initAdminIcons();
    initModalListeners();
    initNavigation();
    initRevenueReportModal();
    initProductsTab();
    initOrdersTab();
    initCustomersTab();
    initReviewsTab();
    initReservationsTab();
    initVouchersTab();

    const authorized = await verifyAdminAccess();
    if (!authorized) return;
    if (state.currentUser.role !== "admin") {
      const warehouse = state.currentUser.role === "warehouse";
      const allowed = warehouse ? ["retail"] : ["orders","reservations"];
      document.querySelectorAll(".sidebar-nav [data-tab]").forEach(el=>{
        if(!allowed.includes(el.dataset.tab)) el.style.display="none";
      });
      document.getElementById("operationsBtn").style.display="none";
      switchTab(allowed[0]);
    } else {
      refreshAdvice = window.installChatAnalytics(adminFetch, escapeHtml);
      document.getElementById("funnelPeriodGroup")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-funnel-period]");
      if (btn) loadFunnelReport(btn.dataset.funnelPeriod);
    });
    window.installOperations(adminFetch, escapeHtml, formatDateTimeVN, formatVND, () => loadAllData(false));
    }
    await loadAllData(false);
    if (location.hash === "#tab-advice" && state.currentUser.role === "admin") switchTab("advice");
  }

  document.addEventListener("DOMContentLoaded", bootstrap);
})();
