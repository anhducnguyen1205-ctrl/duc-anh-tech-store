/* ==========================================================================
   ĐỨC ANH TECH — FRONTEND APPLICATION LOGIC (CHẶNG 2)
   ========================================================================== */

(function () {
  "use strict";

  const API_BASE = window.API_BASE;
  const CART_STORAGE_KEY = "dat_cart";
  const THEME_STORAGE_KEY = "dat_theme";
  const RECENT_SEARCH_STORAGE_KEY = "dat_recent_searches";
  const FREESHIP_THRESHOLD = 500000;
  const DELIVERY_FEE = 25000;
  const DEFAULT_PRODUCT_COUNT = 20;

  // ==========================================================================
  // STATE
  // ==========================================================================
  const state = {
    categories: [],
    products: [],
    featuredProducts: [],
    productCacheById: new Map(),
    filters: {
      category: "all",
      use_case: "",
      min_price: "",
      max_price: "",
      search: "",
      sort: "",
      showAll: false,
    },
    aiBuilder: {
      budget: 2500000,
      use_case: "gaming-pc",
      lastCombo: null,
    },
    compareList: [], // Tối đa 3 sản phẩm
    detailModal: {
      productId: null,
      qty: 1,
      rating: 5,
    },
  };

  // ==========================================================================
  // TIỆN ÍCH CHUNG (FORMAT, ESCAPE, TOAST, IMAGE FALLBACK)
  // ==========================================================================
  function formatVND(amount) {
    const num = Number(amount) || 0;
    return num.toLocaleString("vi-VN") + "₫";
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function calcDiscountPercent(price, originalPrice) {
    const p = Number(price) || 0;
    const orig = Number(originalPrice) || 0;
    if (orig <= p || orig <= 0) return 0;
    return Math.round(((orig - p) / orig) * 100);
  }

  function formatDateVN(isoStr) {
    if (!isoStr) return "";
    try {
      return new Date(isoStr).toLocaleDateString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });
    } catch (_) {
      return "";
    }
  }

  const SVG_ICONS = {
    user: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>`,
    package: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>`,
    settings: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>`,
    logout: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg>`,
    moon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>`,
    sun: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>`,
    cart: `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="21" r="1"></circle><circle cx="20" cy="21" r="1"></circle><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path></svg>`,
    search: `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>`,
    bolt: `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>`,
    eye: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>`,
    cartSm: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="21" r="1"></circle><circle cx="20" cy="21" r="1"></circle><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path></svg>`,
    compare: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v18"></path><path d="M5 7h14"></path><path d="M3 14l2-7 2 7a2.5 2.5 0 0 1-4 0z"></path><path d="M17 14l2-7 2 7a2.5 2.5 0 0 1-4 0z"></path><path d="M8 21h8"></path></svg>`,
    check: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>`,
    clock: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>`,
    closeSm: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`,
    trendingUp: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"></polyline><polyline points="17 6 23 6 23 12"></polyline></svg>`,
    gift: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 12 20 22 4 22 4 12"></polyline><rect x="2" y="7" width="20" height="5"></rect><line x1="12" y1="22" x2="12" y2="7"></line><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"></path><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"></path></svg>`,
    flame: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"></path></svg>`,
    zap: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>`,
    sparkles: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.912 5.813a2 2 0 0 0 1.275 1.275L21 12l-5.813 1.912a2 2 0 0 0-1.275 1.275L12 21l-1.912-5.813a2 2 0 0 0-1.275-1.275L3 12l5.813-1.912a2 2 0 0 0 1.275-1.275L12 3z"></path><path d="M5 3v4"></path><path d="M3 5h4"></path></svg>`,
    arrowRight: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg>`,
    expressTruck: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 17h4V5H5v12h1"></path><path d="M14 8h4l3 3v6h-2"></path><circle cx="7.5" cy="17.5" r="2"></circle><circle cx="16.5" cy="17.5" r="2"></circle><line x1="1" y1="8" x2="3.5" y2="8"></line><line x1="2" y1="12" x2="3.5" y2="12"></line></svg>`,
  };

  function getProductHighlights(product) {
    const highlights = getDetailTextList(product.highlights);
    return (highlights.length ? highlights : getDetailTextList(product.specs)).slice(0, 3);
  }

  function normalizeSpecCompare(text) {
    return String(text ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/gi, "d")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  }

  function formatShortCardSpec(rawSpec) {
    const text = String(rawSpec ?? "").trim();
    if (!text) return null;
    const colonIdx = text.indexOf(":");
    const rawLabel = colonIdx >= 0 ? text.slice(0, colonIdx).trim() : "";
    const rawVal = (colonIdx >= 0 ? text.slice(colonIdx + 1) : text).trim();
    const labelKey = normalizeSpecCompare(rawLabel);

    // Bỏ qua các dòng mô tả thành phần combo dài hoặc giá trị phủ định
    if (/^(thanh phan|thong so mon|mau tham chieu|chia cong suat|nguon vao)/.test(labelKey)) return null;
    if (/^(khong co|khong|khong co pin)/.test(normalizeSpecCompare(rawVal))) return null;

    // Giữ nguyên số thập phân (3,5 mm / 2.4 GHz / 5.1) — chỉ tách theo dấu phẩy có khoảng trắng sau, chấm phẩy hoặc ·
    let val = rawVal
      .replace(/\([^)]*\)/g, "")
      .replace(/\s*(tùy phiên bản|theo nhà phân phối|với firmware hỗ trợ|với receiver chuẩn|ở chế độ hiệu suất|kèm pin|tùy bản|trước khi gập|theo tài liệu.*|theo hãng|ở chế độ USB|đầu ra USB-C|đầu vào tối đa).*$/i, "")
      .trim();

    if (!val) return null;
    const firstClause = val.split(/(?:,\s+|;\s*|·)/)[0].trim();
    const compactDecimal = (str) => str.replace(/(\d),(\d)/g, "$1.$2").replace(/(\d)\s*(mm|cm|m|g|kg|w|hz|mah|gbps|ω)\b/gi, "$1$2");

    let priority = 50;
    let display = firstClause;
    let group = labelKey || "other";

    if (/switch/.test(labelKey)) {
      priority = 1;
      group = "switch";
      if (/lightforce/i.test(val)) display = "LIGHTFORCE";
      else if (/optical\s*gen[- ]?(\d)/i.test(val)) display = `Optical Gen-${val.match(/optical\s*gen[- ]?(\d)/i)[1]}`;
      else if (/kailh/i.test(val)) display = "Switch Kailh";
      else if (/dareu/i.test(val)) display = "Switch DareU";
      else if (/huano/i.test(val)) display = "Switch Huano";
      else if (/hmx/i.test(val)) display = "Switch HMX";
      else if (/keychron\s*k\s*pro/i.test(val)) display = "Switch K Pro";
      else if (/akko/i.test(val)) display = "Switch Akko";
      else if (/hot[ -]?swap/i.test(val)) display = "Hot-swap";
      else if (/cơ học/i.test(val)) display = "Switch cơ";
    } else if (/ket noi|cong monitor|cong sac|cong/.test(labelKey)) {
      priority = 2;
      group = "connect";
      if (/usb-c.*2[.,]?4.*bluetooth|usb.*2[.,]?4.*bluetooth/i.test(val)) display = "3 chế độ";
      else if (/lightspeed.*bluetooth.*3[.,]5/i.test(val)) display = "3 kết nối";
      else if (/3[.,]5\s*mm.*usb/i.test(val)) display = "3.5mm / USB";
      else if (/jack\s*3[.,]5\s*mm/i.test(val)) display = "Jack 3.5mm";
      else if (/2[.,]?4.*usb-c|usb-c.*2[.,]?4/i.test(val)) display = "2.4G / USB-C";
      else if (/bluetooth.*2[.,]?4|2[.,]?4.*bluetooth/i.test(val)) display = "BT / 2.4G";
      else if (/usb-c.*bluetooth|bluetooth.*usb-c/i.test(val)) display = "BT / USB-C";
      else if (/bluetooth.*bolt/i.test(val)) display = "BT / Bolt";
      else if (/lightspeed/i.test(val)) display = "LIGHTSPEED";
      else if (/2\s*usb-c\s*\+\s*1\s*usb-a/i.test(val)) display = "2C + 1A";
      else if (/^1\s*usb-c$/i.test(val)) display = "1 cổng USB-C";
      else if (/usb-c\s*\/\s*xlr/i.test(val)) display = "USB-C / XLR";
      else if (/usb-c/i.test(val)) display = "USB-C";
      else if (/usb-a/i.test(val)) display = "USB-A";
      else if (/usb có dây/i.test(val)) display = "USB có dây";
    } else if (/trong luong/.test(labelKey)) {
      priority = 3;
      group = "weight";
      display = val.replace(/^khoảng\s+/i, "");
    } else if (/cong suat/.test(labelKey)) {
      priority = 4;
      group = "power";
      const wMatch = val.match(/(\d+\s*W)/i);
      display = wMatch ? `Sạc ${wMatch[1].replace(/\s+/g, "")}` : val.replace(/^tối đa\s+/i, "");
    } else if (/bao hanh/.test(labelKey)) {
      priority = 5;
      group = "warranty";
      display = /bảo hành|bh\b/i.test(val) ? val : `BH ${val}`;
    } else if (/led/.test(labelKey)) {
      priority = 6;
      group = "led";
      if (/argb/i.test(val)) display = "LED ARGB";
      else if (/rgb/i.test(val)) display = "LED RGB";
      else if (/rainbow/i.test(val)) display = "LED Rainbow";
      else display = `LED ${firstClause}`;
    } else if (/dieu khien/.test(labelKey)) {
      priority = 7;
      group = "control";
      if (/núm/i.test(val)) display = "Núm xoay";
      else return null;
    } else if (/pin/.test(labelKey)) {
      priority = 8;
      group = "battery";
      const mah = val.match(/(\d[\d.]*\s*mAh)/i);
      const hrs = val.match(/(\d+\s*giờ)/i);
      if (mah) display = `Pin ${mah[1].replace(/\s+/g, "")}`;
      else if (hrs) display = `Pin ${hrs[1]}`;
      else display = /^pin\b/i.test(firstClause) ? firstClause : `Pin ${firstClause}`;
    } else if (/tan so quet/.test(labelKey)) {
      priority = 9;
      group = "polling";
      const hz = val.match(/(\d+\s*Hz)/i);
      display = hz ? hz[1] : firstClause.replace(/^tối đa\s+/i, "");
    } else if (/keycap/.test(labelKey)) {
      priority = 10;
      group = "keycap";
      if (/pbt/i.test(val)) display = "Keycap PBT";
      else if (/abs/i.test(val)) display = "Keycap ABS";
      else display = `Keycap ${firstClause.split(/\s+/)[0]}`;
    } else if (/do day/.test(labelKey)) {
      priority = 11;
      group = "thickness";
      display = `Dày ${compactDecimal(firstClause)}`;
    } else if (/so luong/.test(labelKey)) {
      priority = 12;
      group = "combo";
      const m = val.match(/(\d+)/);
      display = m ? `Combo ${m[1]} món` : firstClause;
    } else if (/chuan sac/.test(labelKey)) {
      priority = 13;
      group = "charge";
      display = firstClause;
    } else if (/bao ve/.test(labelKey)) {
      priority = 14;
      group = "shield";
      display = /activeshield/i.test(val) ? "ActiveShield" : firstClause;
    } else if (/tai trong/.test(labelKey)) {
      priority = 15;
      group = "load";
      const kg = val.match(/(\d+(?:[–-]\d+)?\s*kg)/i);
      display = kg ? `Tải ${kg[1]}` : firstClause;
    } else if (/tuong thich man/.test(labelKey)) {
      priority = 16;
      group = "screen";
      display = firstClause;
    } else if (/cap/.test(labelKey)) {
      priority = 17;
      group = "cable";
      const m = val.match(/(\d+[.,]\d+\s*m|\d+\s*m)/i);
      display = m ? `Cáp ${compactDecimal(m[1])}` : firstClause;
    } else if (/tro khang/.test(labelKey)) {
      priority = 18;
      group = "impedance";
      display = `Trở kháng ${firstClause.replace(/\s+/g, "")}`;
    } else if (/kieu tai nghe/.test(labelKey)) {
      priority = 19;
      group = "headsetType";
      if (/in-ear/i.test(val)) display = "In-ear";
      else if (/earbuds/i.test(val)) display = "Earbuds";
      else if (/over-ear/i.test(val)) display = "Over-ear";
      else display = firstClause;
    } else if (/am thanh/.test(labelKey)) {
      priority = 20;
      group = "audio";
      const drv = val.match(/driver\s*\d+[.,]?\d*\s*mm/i);
      display = drv ? compactDecimal(drv[0]) : firstClause;
    } else if (/chat lieu/.test(labelKey)) {
      priority = 21;
      group = "material";
      if (/dây bện|vỏ bện/i.test(val)) display = "Dây bện";
      else if (/nhôm/i.test(val)) display = "Hợp kim nhôm";
      else display = firstClause;
    } else if (/nut sau/.test(labelKey)) {
      priority = 22;
      group = "buttons";
      const n = val.match(/(\d+)/);
      display = n ? `${n[1]} nút sau` : firstClause;
    } else if (/du lieu/.test(labelKey)) {
      priority = 23;
      group = "data";
      const gbps = val.match(/(\d+\s*Gbps)/i);
      display = gbps ? `Tốc độ ${gbps[1].replace(/\s+/g, "")}` : "USB 2.0";
    } else if (/dem tai|de/.test(labelKey)) {
      priority = 24;
      group = "cushion";
      if (/memory foam/i.test(val)) display = "Memory foam";
      else if (/silicone/i.test(val)) display = "Đệm silicone";
      else display = firstClause;
    } else if (/goc nhin/.test(labelKey)) {
      priority = 25;
      group = "fov";
      const deg = val.match(/(\d+°)/);
      display = deg ? `Góc nhìn ${deg[1]}` : firstClause;
    } else if (/hien thi/.test(labelKey)) {
      priority = 26;
      group = "display";
      if (/nhiệt độ/i.test(val)) display = "Màn nhiệt độ";
      else if (/kỹ thuật số/i.test(val)) display = "Màn hình LED";
      else display = firstClause;
    } else if (/che do/.test(labelKey)) {
      priority = 27;
      group = "mode";
      if (/monitor.*music/i.test(val)) display = "2 chế độ âm";
      else return null;
    }

    display = display.replace(/\s+/g, " ").trim();
    if (!display || display.length > 14) return null;
    return { label: display, title: text, priority, group };
  }

  function isCardSpecDuplicate(candidate, existingItems) {
    const candNorm = normalizeSpecCompare(candidate.label);
    if (!candNorm) return true;
    const combinedNorm = existingItems.map((it) => normalizeSpecCompare(it.label)).join(" | ");

    for (const item of existingItems) {
      const itemNorm = normalizeSpecCompare(item.label);
      if (!itemNorm) continue;
      if (itemNorm === candNorm || itemNorm.includes(candNorm) || candNorm.includes(itemNorm)) {
        return true;
      }
    }

    // Tránh trùng lặp ngữ nghĩa với 3 tag đầu
    if (candidate.group === "connect" && /\b(3 che do|2 che do|3 ket noi|bluetooth|lightspeed|2 4g|usb|jack|trs|rca|xlr|2c 1a|3 cong|5 in 1|2 in 1|khong day)\b/.test(combinedNorm)) return true;
    if (candidate.group === "weight" && /\b\d+\s*g\b/.test(combinedNorm)) return true;
    if (candidate.group === "battery" && /\b(pin|mah)\b/.test(combinedNorm)) return true;
    if (candidate.group === "power" && /\b(\d+\s*w|pd)\b/.test(combinedNorm)) return true;
    if (candidate.group === "charge" && /\b(pd|gan|sac)\b/.test(combinedNorm)) return true;
    if (candidate.group === "led" && /\b(led|rgb|rainbow|ra95)\b/.test(combinedNorm)) return true;
    if (candidate.group === "polling" && /\b\d+\s*hz\b/.test(combinedNorm)) return true;
    if (candidate.group === "keycap" && /\b(keycap|pbt|abs)\b/.test(combinedNorm)) return true;
    if (candidate.group === "control" && /\b(num|nut|trigger)\b/.test(combinedNorm)) return true;
    if (candidate.group === "switch" && /\b(switch|hot swap|quang analog|hall effect)\b/.test(combinedNorm)) return true;
    if (candidate.group === "material" && /\b(nhom|cnc|day ben|vai|go|soi bac)\b/.test(combinedNorm)) return true;
    if (candidate.group === "audio" && /\b(driver|triforce|graphene)\b/.test(combinedNorm)) return true;
    if (candidate.group === "thickness" && /\b(mong|day)\b/.test(combinedNorm)) return true;
    if (candidate.group === "load" && /\b(tai|\d+\s*kg)\b/.test(combinedNorm)) return true;
    if (candidate.group === "screen" && /\b(inch|man den)\b/.test(combinedNorm)) return true;
    if (candidate.group === "display" && /\b(man hinh|man nhiet)\b/.test(combinedNorm)) return true;
    return false;
  }

  function getProductCardSpecs(product) {
    const items = getDetailTextList(product.highlights)
      .slice(0, 3)
      .map((text) => ({ label: text, title: text }));

    const candidates = getDetailTextList(product.specs)
      .map(formatShortCardSpec)
      .filter(Boolean)
      .sort((a, b) => a.priority - b.priority);

    for (const cand of candidates) {
      if (items.length >= 4) break;
      if (!isCardSpecDuplicate(cand, items)) {
        items.push({ label: cand.label, title: cand.title });
      }
    }

    const fallbacks = [
      { label: "Chính hãng", title: "Sản phẩm chính hãng Đức Anh Tech" },
    ];
    for (const fb of fallbacks) {
      if (items.length >= 4) break;
      if (!isCardSpecDuplicate({ label: fb.label, group: "warranty" }, items)) {
        items.push(fb);
      }
    }
    return items.slice(0, 4);
  }

  function getSpecIcon(specText) {
    const s = String(specText ?? "").normalize("NFC").toLowerCase();
    if (/sò lạnh|tản nhiệt|làm lạnh|đóng băng|chống nóng|tản \d+w/.test(s)) return "snowflake";
    if (/nam châm|magsafe|từ tính/.test(s)) return "magnet";
    if (/tải|\b\d+\s*kg\b/.test(s)) return "weight";
    if (/nhiệt độ|màn nhiệt/.test(s)) return "thermometer";
    if (/màn hình|màn đến|inch|vesa|arm/.test(s)) return "monitor";
    if (/autofocus|webcam|full hd|1080p|720p|fps|góc nhìn/.test(s)) return "camera";
    if (/micro|mic|dynamic|cardioid|xlr/.test(s)) return "mic";
    if (/driver|triforce|graphene|dts|âm thanh|chống ồn|tai nghe|loa|bass|in-ear|earbuds|over-ear|trở kháng|chế độ âm/.test(s)) return "volume-2";
    if (/pin|mah/.test(s)) return "battery-charging";
    if (/\d+\s*w\b|sạc|gan|power delivery|\bpd\b|active ?shield/.test(s)) return "zap";
    if (/rapid trigger|polling|hz|dpi|focus pro|mag ?speed|gbps/.test(s)) return "gauge";
    if (/paw|hero|hall|switch|hot[ -]?swap|quang analog|optical|e-marker|chip|lightforce/.test(s)) return "cpu";
    if (/lightspeed|không dây|wireless|2[.,]4\s*g|bluetooth|[23]\s*(mode|chế độ|kết nối)/.test(s)) return "wifi";
    if (/hub|[25]-in-1|2c\s*\+\s*1a|hdmi|cổng|trs|rca/.test(s)) return "plug";
    if (/usb|jack|3[.,]5\s*mm|type[- ]c|dây|cáp/.test(s)) return "cable";
    if (/qmk|via|tkl|layout|phím|keycap|gõ/.test(s)) return "keyboard";
    if (/silent click|siêu êm|không ồn|nút bấm yên tĩnh/.test(s)) return "wind";
    if (/nút|núm|chỉnh|trigger|trợ lực|co giãn/.test(s)) return "sliders-horizontal";
    if (/\b\d+\s*g\b|siêu nhẹ|nhẹ|gram/.test(s)) return "feather";
    if (/rgb|led|rainbow|cri|ra95|đèn|chói|ánh sáng/.test(s)) return "sparkles";
    if (/combo|\d+\s*món|sản phẩm/.test(s)) return "package";
    if (/nhôm|cnc|gỗ|vỏ|khung|gasket|cordura|vải|sợi bạc|bao ngón|ngàm kẹp|đệm|cao su|bề mặt/.test(s)) return "layers";
    if (/bảo hành|\bbh\b|chống trượt|chống nước|chống mồ hôi|chính hãng/.test(s)) return "shield-check";
    if (/\b(cm|mm)\b|dày\s*\d|deskmat|pad|large|xl|gấp gọn|gọn|khe|dựng dọc|rộng|kích thước/.test(s)) return "ruler";
    if (/tay|điện thoại|ứng dụng|công thái học/.test(s)) return "hand";
    return "check";
  }

  function getSpecMiniIcon(specText) {
    return `<i data-lucide="${getSpecIcon(specText)}" class="spec-mini-icon" aria-hidden="true"></i>`;
  }

  function formatSavedShort(savedAmount) {
    const diff = Math.round(Number(savedAmount) || 0);
    if (diff <= 0) return "";
    if (diff >= 1000000) {
      return `${(diff / 1000000).toFixed(1).replace(/\.0$/, "")}tr`;
    }
    if (diff >= 1000) {
      return `${Math.round(diff / 1000)}k`;
    }
    return `${diff}₫`;
  }

  function getCategoryLabel(product) {
    if (product.category_name) return product.category_name;
    const found = state.categories.find((c) => c.code === product.category);
    return found ? found.name : product.category || "Phụ kiện công nghệ";
  }

  function getProductFallbackImg(name) {
    const rawTitle = String(name || "Đức Anh Tech").trim();
    const words = rawTitle.split(/\s+/).filter(Boolean);
    const lines = [];
    let current = "";
    const maxCharsPerLine = 22;

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (candidate.length <= maxCharsPerLine) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word.length > maxCharsPerLine ? `${word.slice(0, maxCharsPerLine - 1)}…` : word;
        if (lines.length === 1) break;
      }
    }
    if (current && lines.length < 2) {
      lines.push(current);
    }
    if (!lines.length) lines.push("Đức Anh Tech");
    if (lines.length === 2 && words.join(" ").length > (lines[0].length + lines[1].length + 2)) {
      if (!lines[1].endsWith("…")) {
        lines[1] = `${lines[1].slice(0, Math.max(1, maxCharsPerLine - 1))}…`;
      }
    }

    const titleSvg =
      lines.length === 1
        ? `<text x="240" y="206" text-anchor="middle" fill="#111827" font-family="Inter, Arial, sans-serif" font-size="16" font-weight="600">${escapeHtml(lines[0])}</text>`
        : `<text x="240" y="198" text-anchor="middle" fill="#111827" font-family="Inter, Arial, sans-serif" font-size="15.5" font-weight="600">${escapeHtml(lines[0])}</text>
           <text x="240" y="220" text-anchor="middle" fill="#111827" font-family="Inter, Arial, sans-serif" font-size="15.5" font-weight="600">${escapeHtml(lines[1])}</text>`;
    const brandY = lines.length === 1 ? 232 : 246;

    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="480" height="360" viewBox="0 0 480 360">
        <rect width="480" height="360" fill="#F4F4F6"/>
        <rect x="206" y="108" width="68" height="52" rx="10" fill="none" stroke="#9CA3AF" stroke-width="2"/>
        <circle cx="226" cy="126" r="5" fill="#9CA3AF"/>
        <path d="M214 152 L232 134 L245 146 L254 138 L266 152" fill="none" stroke="#9CA3AF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        ${titleSvg}
        <text x="240" y="${brandY}" text-anchor="middle" fill="#6B7280" font-family="Inter, Arial, sans-serif" font-size="11" font-weight="600" letter-spacing="2">ĐỨC ANH TECH</text>
      </svg>
    `.trim();
    return "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg);
  }
  window.getProductFallbackImg = getProductFallbackImg;

  function showToast(message, type = "info") {
    const container = document.getElementById("toastContainer");
    if (!container) return;
    const el = document.createElement("div");
    el.className = `toast-item ${type}`;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transform = "translateX(20px)";
      el.style.transition = "all 0.2s ease";
      setTimeout(() => el.remove(), 220);
    }, 3000);
  }
  window.showToast = showToast;

  // ==========================================================================
  // AUTH HELPERS (ĐỒNG BỘ VỚI CHẶNG 3 QUA LOCALSTORAGE)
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
      // A guest can sign in at checkout. Bind the referral to that first account.
      const cart = getCart();
      if (cart.some(item => item.chatEventId && item.chatOwner == null)) {
        for (const item of cart) {
          if (item.chatEventId && item.chatOwner == null) item.chatOwner = user.id;
        }
        localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
      }
      window.dispatchEvent(new Event("dat-account"));
    }
  }

  function clearAuthSession() {
    localStorage.removeItem("dat_token");
    localStorage.removeItem("dat_user");
    localStorage.removeItem("token");
    localStorage.removeItem("access_token");
    localStorage.removeItem("user");
    window.dispatchEvent(new Event("dat-account"));
  }

  function getAuthHeaders(extra = {}) {
    const headers = { ...extra };
    const token = getAuthToken();
    if (token) headers.Authorization = `Bearer ${token}`;
    return headers;
  }

  function renderAuthControl(container, token, user, isDetail = false) {
    if (!container) return;
    const prefix = isDetail ? "detail" : "";
    const btnClass = isDetail ? "hdr-btn hdr-btn-primary detail-auth-btn" : "hdr-btn hdr-btn-primary";
    if (token && user) {
      const displayName = (user.full_name || user.email || "Tài khoản").split(" ").slice(-2).join(" ");
      const menuId = prefix ? `${prefix}UserMenuBtn` : "userMenuBtn";
      const ddId = prefix ? `${prefix}UserDropdown` : "userDropdown";
      container.innerHTML = `
        <button type="button" id="${menuId}" class="${btnClass}" aria-label="Tài khoản" aria-expanded="false">
          ${SVG_ICONS.user}
          <span class="btn-label-desktop">${escapeHtml(displayName)}</span>
        </button>
        <div class="user-dropdown" id="${ddId}">
          <div class="user-dropdown-header">
            <strong>${escapeHtml(user.full_name || "Khách hàng")}</strong>
            <span>${escapeHtml(user.email || user.phone || "")}</span>
          </div>
          <button type="button" class="dropdown-item" data-auth-action="orders">${SVG_ICONS.package}<span>Đơn hàng của tôi</span></button>
          <button type="button" class="dropdown-item" data-auth-action="profile">${SVG_ICONS.user}<span>Hồ sơ cá nhân</span></button>
          ${["admin","sales","warehouse"].includes(user.role) ? `<a href="admin.html" class="dropdown-item">${SVG_ICONS.settings}<span>Trang Quản trị</span></a>` : ""}
          <button type="button" class="dropdown-item danger" data-auth-action="logout">${SVG_ICONS.logout}<span>Đăng xuất</span></button>
        </div>
      `;

      const menuBtn = container.querySelector(`#${menuId}`);
      const dropdown = container.querySelector(`#${ddId}`);
      menuBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        document.querySelectorAll(".user-dropdown.open").forEach((el) => {
          if (el !== dropdown) el.classList.remove("open");
        });
        const isOpen = dropdown.classList.toggle("open");
        menuBtn.setAttribute("aria-expanded", String(isOpen));
      });
      dropdown.querySelector('[data-auth-action="orders"]')?.addEventListener("click", () => {
        dropdown.classList.remove("open");
        menuBtn.setAttribute("aria-expanded", "false");
        window.openTrackOrderModal("my-orders");
      });
      dropdown.querySelector('[data-auth-action="profile"]')?.addEventListener("click", () => {
        dropdown.classList.remove("open");
        menuBtn.setAttribute("aria-expanded", "false");
        window.openProfileModal();
      });
      dropdown.querySelector('[data-auth-action="logout"]')?.addEventListener("click", () => {
        clearAuthSession();
        dropdown.classList.remove("open");
        refreshAuthHeader();
        showToast("Đã đăng xuất tài khoản.", "info");
        if (detailPageSession) {
          closeProductDetail(() => window.scrollTo({ top: 0, behavior: "smooth" }));
        }
      });
    } else {
      const loginId = prefix ? `${prefix}LoginHeaderBtn` : "loginHeaderBtn";
      container.innerHTML = `
        <button type="button" id="${loginId}" class="${btnClass}" aria-label="Đăng nhập">
          ${SVG_ICONS.user}
          <span class="btn-label-desktop">Đăng nhập</span>
        </button>
      `;
      container.querySelector(`#${loginId}`).addEventListener("click", () => {
        window.openAuthModal("login");
      });
    }
  }

  function refreshAuthHeader() {
    const token = getAuthToken();
    const user = getStoredUser();
    renderAuthControl(document.getElementById("authHeaderArea"), token, user, false);
    renderAuthControl(document.getElementById("detailAuthArea"), token, user, true);
  }
  window.refreshAuthHeader = refreshAuthHeader;

  async function syncAuthSessionOnLoad() {
    const token = getAuthToken();
    if (!token) return;
    const cachedUser = JSON.stringify(getStoredUser());
    try {
      const res = await fetch(`${API_BASE}/api/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (token !== getAuthToken()) return;
      if (res.status === 401) {
        clearAuthSession();
        refreshAuthHeader();
        return;
      }
      if (res.ok) {
        const data = await res.json();
        if (token !== getAuthToken() || cachedUser !== JSON.stringify(getStoredUser())) return;
        const freshUser = data.user || data;
        if (freshUser && freshUser.id) {
          saveAuthSession(token, freshUser);
          refreshAuthHeader();
        }
      }
    } catch (_) {
      // Bỏ qua lỗi mạng tạm thời
    }
  }

  // ==========================================================================
  // LIGHT / DARK MODE
  // ==========================================================================
  function applyTheme(theme) {
    const clean = theme === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", clean);
    localStorage.setItem(THEME_STORAGE_KEY, clean);
    const icon = document.getElementById("themeToggleIcon");
    if (icon) icon.innerHTML = clean === "dark" ? SVG_ICONS.sun : SVG_ICONS.moon;
  }

  function initThemeToggle() {
    applyTheme(localStorage.getItem(THEME_STORAGE_KEY) || "light");
    const btn = document.getElementById("themeToggleBtn");
    if (btn) {
      btn.addEventListener("click", () => {
        const current = document.documentElement.getAttribute("data-theme");
        applyTheme(current === "dark" ? "light" : "dark");
      });
    }
  }

  // ==========================================================================
  // MODAL HELPERS
  // ==========================================================================
  function syncPageScrollLock() {
    const overlayOpen = document.querySelector(".modal-backdrop.open, #cartDrawer.open, #productDetailPage.open, #aiCompareModal:not([hidden])");
    document.body.style.overflow = overlayOpen ? "hidden" : "";
  }

  function openModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.add("open");
    syncPageScrollLock();
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.remove("open");
    if (addrDrawerState.owner === el) closeAddressDrawer();
    if (id === "trackOrderModal") {
      ordersRequest++;
      lookupOtp?.reset();
      document.getElementById("guestLookup").reset();
    }
    if (id === "checkoutModal") {
      stopShippingCheck();
      checkoutOtp?.reset();
      if (typeof stopVietQRPolling === "function") {
        stopVietQRPolling();
      }
      if (typeof resetCheckoutVoucher === "function") {
        resetCheckoutVoucher();
      }
    }
    if (id === "authModal" && typeof authState !== "undefined") {
      authState.pendingCheckout = false;
      authState.pendingAction = null;
      authState.context = "default";
    }
    syncPageScrollLock();
  }

  function initModalListeners() {
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => closeModal(btn.dataset.closeModal));
    });

    document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) {
          // Khóa không tự đóng khi bấm ra nền mờ đối với modal Tài khoản & Thanh toán (chỉ đóng bằng nút × hoặc Esc)
          if (backdrop.id === "authModal" || backdrop.id === "checkoutModal") {
            return;
          }
          closeModal(backdrop.id);
        }
      });
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        const zoom = document.getElementById("quickColorZoom");
        if (zoom.open) {
          e.preventDefault();
          zoom.close();
          return;
        }
        if (document.getElementById("reviewPlayer")?.open || document.getElementById("quickColorDialog").open) return;
        if (document.getElementById("galleryLightbox")?.classList.contains("open")) {
          e.preventDefault();
          closeGalleryLightbox();
          return;
        }
        if (document.getElementById("addressDrawer")?.classList.contains("open")) {
          e.preventDefault();
          closeAddressDrawer();
          return;
        }
        if (document.getElementById("cartDrawer")?.classList.contains("open")) {
          e.preventDefault();
          closeCartDrawer();
          return;
        }
        const openModals = document.querySelectorAll(".modal-backdrop.open");
        if (compareSession && !openModals.length) {
          e.preventDefault();
          closeComparePage();
          return;
        }
        if (detailPageSession && !openModals.length) {
          e.preventDefault();
          closeProductDetail();
          return;
        }
        openModals.forEach((m) => closeModal(m.id));
      }
    });

    document.addEventListener("click", () => {
      document.querySelectorAll(".user-dropdown.open").forEach((dd) => {
        dd.classList.remove("open");
        dd.previousElementSibling?.setAttribute("aria-expanded", "false");
      });
    });
  }

  // ==========================================================================
  // GIỎ HÀNG (CART DRAWER + LOCALSTORAGE + GLOBAL window.addToCart)
  // ==========================================================================
  function colorGroups(product) {
    if (product?.colors?.length) return [{ product_id:product.id, name:product.name, colors:product.colors }];
    return product?.color_parts || [];
  }

  function colorSelection(product, saved = {}, initial = false) {
    const ids = {};
    let stock = product.stock ?? 99;
    let image = product.image || "";
    let images = product.images;
    let incomplete = false;
    const labels = [];
    const groups = colorGroups(product);
    for (const group of groups) {
      let c = group.colors.find(c => c.id === saved[group.product_id]);
      if (initial) c = c || group.colors.find(c => c.stock > 0) || group.colors[0];
      if (!c && group.colors.length === 1 && !saved[group.product_id]) c = group.colors[0];
      if (!c) { incomplete = true; continue; }
      ids[group.product_id] = c.id;
      stock = Math.min(stock, c.stock);
      if (group.product_id === product.id) {
        image = c.images[0];
        images = c.images;
        labels.push(c.name);
      } else labels.push(group.name + " – " + c.name);
    }
    if (Object.keys(saved).some(key => !ids[key])) incomplete = true;
    return { ids, image, images, stock, incomplete, label:labels.join(" · ") };
  }

  function cartKey(id, ids = {}) {
    return [id, ...Object.keys(ids).sort().map(k => k + "-" + ids[k])].join(":");
  }

  function currentCartItem(item, product) {
    if (!product) return item;
    const selection = colorSelection(product, item.colorIds);
    return { ...item, price:product.price ?? item.price, name:product.name || item.name,
      image:selection.image, stock:selection.stock, colorLabel:selection.label,
      colorIds:selection.incomplete ? item.colorIds || {} : selection.ids, needsColor:selection.incomplete };
  }

  function colorDropdowns(product, ids = {}, key = "") {
    return colorGroups(product).filter(g => g.colors.length > 1 || (ids[g.product_id] && ids[g.product_id] !== g.colors[0]?.id)).map(group => {
      const label = group.product_id === product.id ? "Màu sắc" : group.name;
      const selected = ids[group.product_id];
      return `<label class="color-select">${escapeHtml(label)}
        <select data-color-part="${group.product_id}" data-line="${escapeHtml(key)}" required>
          <option value="">Chọn màu</option>
          ${group.colors.map(c => `<option value="${escapeHtml(c.id)}" ${c.id === selected ? "selected" : ""} ${!c.stock ? "disabled" : ""}>${escapeHtml(c.name)}${!c.stock ? " · Hết hàng" : ""}</option>`).join("")}
        </select></label>`;
    }).join("");
  }

  function changeCartColor(select) {
    const cart = getCart();
    const line = cart.find(c => cartKey(c.id, c.colorIds) === select.dataset.line);
    const product = state.productCacheById.get(Number(line?.id));
    if (!line || !product || !select.value) return renderCartDrawer();
    const ids = { ...colorSelection(product, line.colorIds).ids, [select.dataset.colorPart]: select.value };
    const next = currentCartItem({ ...line, colorIds:ids }, product);
    const duplicate = cart.find(c => c !== line && cartKey(c.id,c.colorIds) === cartKey(next.id,next.colorIds));
    if (duplicate) {
      duplicate.quantity += next.quantity;
      cart.splice(cart.indexOf(line),1);
    } else Object.assign(line, next);
    saveCart(cart);
  }

  function renderColorChoices(product, selected, showStock = false) {
    const groups = colorGroups(product).filter(group => group.colors.length > 1);
    if (!groups.length) return "";
    return `<div class="detail-colors">${groups.map(group => {
      const heading = group.product_id === product.id ? "Màu sắc" : group.name;
      return `<fieldset><legend>${escapeHtml(heading)}</legend>
        <div class="color-choices">${group.colors.map(c => `
          <button type="button" class="color-choice" data-part="${group.product_id}" data-color="${escapeHtml(c.id)}"
            aria-pressed="${selected[group.product_id] === c.id}" ${c.stock ? "" : "disabled"}>
            <img src="${escapeHtml(c.images[0])}" alt="">
            <span>${escapeHtml(c.name)}${!c.stock ? "<small>Hết hàng</small>" : showStock
              ? `<small class="${c.stock < 5 ? "is-low" : ""}">${c.stock < 5 ? "Chỉ còn" : "Còn"} ${Number(c.stock)}</small>` : ""}</span>
          </button>`).join("")}</div>
      </fieldset>`;
    }).join("")}</div>`;
  }

  function bindColorChoices(container, product, initial, onChange) {
    const choices = container.querySelector(".detail-colors");
    if (!choices) return;
    let selected = initial;
    choices.addEventListener("click", event => {
      const button = event.target.closest("[data-color]");
      if (!button || button.disabled || button.getAttribute("aria-pressed") === "true") return;
      const next = colorSelection(product, { ...selected, [button.dataset.part]:button.dataset.color });
      if (next.incomplete || !next.stock) return;
      selected = next.ids;
      for (const choice of button.closest("fieldset").querySelectorAll("[data-color]")) {
        choice.setAttribute("aria-pressed", String(choice === button));
      }
      onChange(next, Number(button.dataset.part));
    });
  }

  function previewQuickColor(img, src, name) {
    img.alt = name;
    if (img.getAttribute("src") === src) return;
    img.onload = () => {
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        img.animate([{opacity:0.35, transform:"scale(.96)"}, {opacity:1, transform:"scale(1)"}],
          {duration:200, easing:"ease-out"});
      }
    };
    img.src = src;
  }

  function zoomQuickColor(img) {
    const viewer = document.getElementById("quickColorZoom");
    document.getElementById("quickZoomImage").src = img.src;
    document.getElementById("quickZoomCaption").textContent = img.alt;
    viewer.onclick = event => {
      if (event.target === viewer || event.target.closest("button, img")) viewer.close();
    };
    viewer.showModal();
  }

  function quickColorParts(product, selected) {
    return (product.component_ids || []).map(id => {
      const item = state.productCacheById.get(id);
      const group = product.color_parts?.find(g => g.product_id === id);
      const color = group?.colors.find(c => c.id === selected[id]);
      return {
        id, name:group?.name || item?.name || `Sản phẩm #${id}`,
        price:item?.price, image:color?.images[0] || item?.image, color,
      };
    });
  }

  function renderQuickColorParts(container, parts) {
    container.innerHTML = parts.map(part => `
      <button type="button" data-preview-part="${part.id}" aria-haspopup="dialog" aria-controls="quickColorZoom"
        ${part.image ? "" : "disabled"}>
        <img alt="" width="60" height="54">
        <span>${escapeHtml(part.name)}<strong></strong></span>
      </button>`).join("");
    container.onclick = event => {
      const part = event.target.closest("[data-preview-part]");
      if (part) zoomQuickColor(part.querySelector("img"));
    };
  }

  function openQuickColorDialog(product) {
    const dialog = document.getElementById("quickColorDialog");
    const options = document.getElementById("quickColorOptions");
    const add = document.getElementById("quickColorAdd");
    const buy = document.getElementById("quickColorBuy");
    const dec = document.getElementById("quickQtyDec");
    const inc = document.getElementById("quickQtyInc");
    const notice = document.getElementById("quickColorNotice");
    const stock = document.getElementById("quickColorStock");
    const image = document.getElementById("quickColorImage");
    const partsBox = document.getElementById("quickColorParts");
    const savings = document.getElementById("quickColorSavings");
    const isKit = Boolean(product.component_ids?.length);
    let selection = colorSelection(product, {}, true);
    let quantity = 1;
    let parts = quickColorParts(product, selection.ids);
    document.getElementById("quickColorTitle").textContent = isKit ? "Chọn màu cho combo" : "Chọn màu";
    document.getElementById("quickColorName").textContent = product.name;
    document.getElementById("quickColorPrice").textContent = formatVND(product.price);
    document.getElementById("quickColorWarranty").textContent = getDetailPolicy(product).title;
    document.getElementById("quickColorPreview").onclick = () => zoomQuickColor(image);
    document.getElementById("quickColorSummary").hidden = !isKit;
    renderQuickColorParts(partsBox, parts);
    options.innerHTML = renderColorChoices(product, selection.ids, true);

    function updateQuantity(requested) {
      const cart = getCart();
      const key = cartKey(product.id, selection.ids);
      const existing = cart.find(item => cartKey(item.id, item.colorIds) === key)?.quantity || 0;
      const available = remainingStock(product, selection, cart);
      quantity = Math.max(1, Math.min(requested, available));
      document.getElementById("quickQtyVal").textContent = quantity;
      document.getElementById("quickColorTotal").textContent = formatVND(product.price * quantity);
      dec.disabled = quantity <= 1;
      inc.disabled = quantity >= available;
      add.disabled = available < quantity;
      // Buy now reuses units already in the cart, just like the product detail page.
      buy.disabled = Math.max(0, quantity - existing) > available;

      savings.hidden = !isKit || parts.some(part => !Number.isFinite(part.price));
      if (!savings.hidden) {
        const retail = parts.reduce((sum, part) => sum + part.price, 0) * quantity;
        const saved = retail - product.price * quantity;
        savings.innerHTML = `Tổng giá mua lẻ ${formatVND(retail)}${saved > 0
          ? ` <strong>Tiết kiệm ${formatVND(saved)}</strong>` : ""}`;
      }
      const messages = [];
      if (available < 1) messages.push("Không thể thêm vì giỏ đã đủ số lượng còn trong kho.");
      else if (requested > available) messages.push(`Đã giảm số lượng còn ${quantity} theo tồn kho.`);
      else if (available < selection.stock) messages.push(`Có thể thêm tối đa ${available} vào giỏ.`);
      if (existing) messages.push(`Giỏ có ${existing}. Mua ngay sẽ tính ${Math.max(existing, quantity)} cho lựa chọn này và thanh toán cả giỏ.`);
      else if (cart.length && !buy.disabled) messages.push("Mua ngay sẽ thanh toán cả giỏ.");
      notice.textContent = messages.join(" ");
      notice.hidden = !messages.length;
    }

    function updateSelection(next, changedPart) {
      selection = next;
      parts = quickColorParts(product, next.ids);
      const preview = parts.find(part => part.id === changedPart);
      const caption = preview ? `${preview.name} · ${preview.color.name}`
        : isKit ? product.name : `${product.name} · ${next.label}`;
      previewQuickColor(image, preview?.image || next.image || product.images?.[0], caption);
      for (const part of parts) {
        const button = partsBox.querySelector(`[data-preview-part="${part.id}"]`);
        const color = part.color?.name || "Mặc định";
        if (part.image) previewQuickColor(button.querySelector("img"), part.image, `${part.name} · ${color}`);
        const low = part.color && part.color.stock < 5;
        button.querySelector("strong").textContent = low ? `${color} · Chỉ còn ${part.color.stock}` : color;
      }
      stock.classList.toggle("is-low", next.stock < 5);
      stock.textContent = isKit ? `Ghép được ${next.stock} bộ` : `Còn ${next.stock} sản phẩm`;
      updateQuantity(quantity);
    }

    function submit(buyNow) {
      const requested = quantity;
      updateQuantity(requested);
      if (quantity !== requested || (buyNow ? buy : add).disabled) return;
      if (!addToCart(product, quantity, null, buyNow, selection.ids)) return;
      dialog.close();
      if (buyNow) openCheckoutModal();
    }

    bindColorChoices(options, product, selection.ids, updateSelection);
    updateSelection(selection);
    dec.onclick = () => updateQuantity(quantity - 1);
    inc.onclick = () => updateQuantity(quantity + 1);
    add.onclick = () => submit(false);
    buy.onclick = () => submit(true);
    dialog.querySelector(".modal-close").onclick = () => dialog.close();
    dialog.onclick = event => {
      if (event.target === dialog) dialog.close();
    };
    dialog.onclose = () => {
      if (dialog.open) return;
      options.replaceChildren();
      partsBox.replaceChildren();
      dec.onclick = inc.onclick = add.onclick = buy.onclick = null;
    };
    dialog.showModal();
    dialog.querySelector(".quick-color-body").scrollTop = 0;
  }

  function cartSubtotal(cart) {
    return cart.reduce((total, item) => total + item.price * item.quantity, 0);
  }

  function getCart() {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.map((item) => {
        const current = state.productCacheById.get(Number(item.id));
        return currentCartItem(item, current);
      }) : [];
    } catch (_) {
      return [];
    }
  }

  function stockParts(product) {
    return product.component_ids?.length ? product.component_ids : [Number(product.id)];
  }

  function cartDemand(cart) {
    // A retail item can also be part of one or more kits in the same cart.
    const required = new Map();
    const perColor = new Map();
    for (const line of cart) {
      for (const id of stockParts(state.productCacheById.get(Number(line.id)) || line)) {
        required.set(id, (required.get(id) || 0) + line.quantity);
      }
      for (const [id, colorId] of Object.entries(line.colorIds || {})) {
        const key = `${id}:${colorId}`;
        perColor.set(key, (perColor.get(key) || 0) + line.quantity);
      }
    }
    return {required, perColor};
  }

  function remainingStock(product, selection, cart) {
    if (selection.incomplete) return 0;
    const {required, perColor} = cartDemand(cart);
    let available = selection.stock;
    for (const id of stockParts(product)) {
      const part = state.productCacheById.get(id);
      if (part) available = Math.min(available, part.stock - (required.get(id) || 0));
    }
    for (const group of colorGroups(product)) {
      const id = group.product_id;
      const color = group.colors.find(c => c.id === selection.ids[id]);
      if (!color) return 0;
      available = Math.min(available, color.stock - (perColor.get(`${id}:${color.id}`) || 0));
    }
    return Math.max(0, available);
  }

  function cartStockWarnings(cart) {
    const {required, perColor} = cartDemand(cart);
    return cart.map(item => {
      if (item.needsColor) return "Hãy chọn màu để tiếp tục. Nếu màu đã bị gỡ, vui lòng thêm lại sản phẩm.";
      const product = state.productCacheById.get(Number(item.id));
      for (const group of colorGroups(product)) {
        const color = group.colors.find(c => c.id === item.colorIds?.[group.product_id]);
        if (color && perColor.get(`${group.product_id}:${color.id}`) > color.stock) {
          return `Màu ${color.name} chỉ còn ${color.stock} sản phẩm cho cả giỏ.`;
        }
      }
      if (item.stock != null && item.quantity > item.stock) {
        return item.stock > 0 ? `Chỉ còn ${item.stock} sản phẩm. Vui lòng giảm số lượng.`
          : "Đã hết hàng. Vui lòng xóa sản phẩm khỏi giỏ.";
      }
      for (const id of stockParts(product || item)) {
        const part = state.productCacheById.get(id);
        if (part && required.get(id) > part.stock) {
          return `Chỉ còn ${part.stock} ${part.name} cho cả giỏ. Hãy giảm số lượng món lẻ hoặc combo.`;
        }
      }
      return "";
    });
  }

  function renderCartWarning(message) {
    return message ? `<p class="cart-stock-warning" role="alert">${escapeHtml(message)}</p>` : "";
  }

  function saveCart(cart) {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    renderCartBadge();
    renderCartDrawer();
  }

  function recordChatInteraction(eventId, productId, action) {
    if (!eventId) return;
    fetch(`${API_BASE}/api/chat/${encodeURIComponent(eventId)}/interaction`, {
      method: "POST", keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ product_id: productId, action }),
    }).catch(() => {}); // Measurement is optional and must not interrupt shopping.
  }

  function getFunnelSessionId() {
    try {
      let sid = sessionStorage.getItem("dat_funnel_sid");
      if (!sid || sid.length < 8) {
        sid = (crypto.randomUUID ? crypto.randomUUID() : `s${Date.now()}${Math.random().toString(36).slice(2, 10)}`);
        sessionStorage.setItem("dat_funnel_sid", sid);
      }
      return sid;
    } catch {
      return `s${Date.now()}fallback`;
    }
  }

  function trackFunnelEvent(eventType, extra = {}) {
    try {
      const payload = { session_id: getFunnelSessionId(), event_type: eventType };
      if (extra.product_id) payload.product_id = Number(extra.product_id);
      if (extra.order_id) payload.order_id = Number(extra.order_id);
      fetch(`${API_BASE}/api/analytics/funnel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        keepalive: true,
      }).catch(() => {});
    } catch { /* ignore */ }
  }

  function resetFunnelSession() {
    try { sessionStorage.removeItem("dat_funnel_sid"); } catch { /* ignore */ }
  }

  function addToCart(product, qty = 1, chatEventId, buyNow = false, colorIds = {}) {
    if (!product || !product.id) return;
    const addQty = Math.max(1, parseInt(qty, 10) || 1);
    product = state.productCacheById.get(Number(product.id)) || product;
    if (!state.productCacheById.has(Number(product.id))) state.productCacheById.set(Number(product.id), product);
    const selection = colorSelection(product, colorIds);
    const maxStock = selection.stock;
    if (maxStock <= 0) {
      showToast("Sản phẩm này hiện tạm hết hàng!", "error");
      return;
    }

    const cart = getCart();
    const key = cartKey(product.id, selection.ids);
    const idx = cart.findIndex(item => cartKey(item.id, item.colorIds) === key);
    if (idx >= 0) {
      if (buyNow && cart[idx].quantity >= addQty) {
        showToast(`Giữ nguyên ${cart[idx].quantity} sản phẩm đã có trong giỏ.`, "info");
        return true;
      }
      if (cart[idx].quantity >= maxStock) {
        showToast("Đã đạt số lượng tối đa hiện có trong kho.", "error");
        return;
      }
      const nextQty = Math.min(maxStock, buyNow ? addQty : cart[idx].quantity + addQty);
      cart[idx].quantity = nextQty;
      cart[idx].stock = maxStock;
    } else {
      cart.push({
        id: product.id,
        name: product.name,
        price: Number(product.price) || 0,
        image: selection.image,
        colorIds: selection.ids,
        colorLabel: selection.label,
        needsColor: selection.incomplete,
        category: product.category || "",
        stock: maxStock,
        quantity: Math.min(maxStock, addQty),
      });
    }
    if (chatEventId) {
      const line = idx >= 0 ? cart[idx] : cart[cart.length - 1];
      line.chatEventId = chatEventId;
      line.chatOwner = getStoredUser()?.id ?? null;
    }
    trackFunnelEvent("add_to_cart", { product_id: product.id });
    saveCart(cart);
    recordChatInteraction(chatEventId, product.id, "cart");
    if (selection.incomplete) {
      openCartDrawer();
      showToast("Chọn màu trong giỏ hàng trước khi thanh toán.", "info");
    } else {
      showToast(`Đã thêm "${product.name}${selection.label ? " · " + selection.label : ""}" vào giỏ hàng!`, "success");
    }
    return !selection.incomplete;
  }

  function updateCartItemQty(productId, delta) {
    const cart = getCart();
    const idx = cart.findIndex((i) => cartKey(i.id, i.colorIds) === productId);
    if (idx < 0) return;
    const next = cart[idx].quantity + delta;
    if (next <= 0) {
      cart.splice(idx, 1);
    } else {
      if (delta > 0 && next > (cart[idx].stock ?? 99)) return;
      cart[idx].quantity = next;
    }
    saveCart(cart);
  }

  function removeCartItem(productId) {
    const cart = getCart().filter((i) => cartKey(i.id, i.colorIds) !== productId);
    saveCart(cart);
  }

  function renderCartBadge() {
    updateDetailDeliveryFees();
    const totalQty = getCart().reduce((sum, i) => sum + (Number(i.quantity) || 0), 0);
    document.querySelectorAll("#cartBadge, #detailCartBadge").forEach((badge) => {
      badge.textContent = String(totalQty);
    });
  }

  function getCartRecommendationGroup(product) {
    const { category } = product;
    const { key } = getProductCompareGroup(product);
    if (category === "mobile-gaming" && (key === "cable" || key === "charger")) return "sac-nhanh-cap";
    if (category === "chuot-lot-chuot" || category === "mobile-gaming") return key;
    return category || key;
  }

  function getCartRecommendations(cart) {
    const cartIds = new Set(cart.map((item) => String(item.id)));
    const cartProducts = cart.map((item) => state.productCacheById.get(Number(item.id)) || item);
    const usedGroups = new Set(cartProducts.map(getCartRecommendationGroup));
    const preferred = new Set();
    if (usedGroups.has("ban-phim-co") || usedGroups.has("keyboard")) {
      ["mouse", "mousepad", "phu-kien-setup"].forEach((group) => preferred.add(group));
    }
    if (usedGroups.has("mouse")) {
      preferred.add("ban-phim-co");
      preferred.add("headset");
    }
    const mobileCart = cartProducts.some((product) => product.category === "mobile-gaming");
    if (mobileCart) {
      ["cooler", "sac-nhanh-cap", "gamepad", "finger_sleeve", "headset"].forEach((group) => preferred.add(group));
    }

    // Match accessories using explicit connector data and the intended use of the cart.
    const uses = new Set(cartProducts.flatMap(p => p.use_cases || []));
    const typeC = p => /(?:usb|type)[- ]?c/i.test([p.name,...(p.specs || [])].join(" "));
    const cartHasTypeC = cartProducts.some(typeC);
    const accessoryGroups = new Set(["mousepad", "am-thanh", "phu-kien-setup", "sac-nhanh-cap", "cooler", "gamepad", "finger_sleeve"]);
    const candidates = Array.from(state.productCacheById.values())
      .filter((product) => Number(product.stock) > 0 && !cartIds.has(String(product.id)) &&
        (!mobileCart || product.use_cases?.includes("game-mobile")) &&
        (!uses.size || product.use_cases?.some(use => uses.has(use))) &&
        (!["cable","charger","hub"].includes(getProductCompareGroup(product).key) ||
          (cartHasTypeC && typeC(product))))
      .map((product) => {
        const group = getCartRecommendationGroup(product);
        const isPreferred = preferred.has(group) ||
          (preferred.has("headset") && group === "am-thanh" && getProductCompareGroup(product).key === "headset");
        return { product, group, isPreferred };
      })
      .filter(({ product, group, isPreferred }) =>
        !usedGroups.has(group) && (isPreferred || (accessoryGroups.has(group) && product.price < 600000))
      )
      .sort((a, b) =>
        Number(b.isPreferred) - Number(a.isPreferred) ||
        Number(Boolean(b.product.is_featured)) - Number(Boolean(a.product.is_featured)) ||
        a.product.price - b.product.price
      );

    const suggestions = [];
    for (const { product, group } of candidates) {
      if (usedGroups.has(group)) continue;
      usedGroups.add(group);
      suggestions.push(product);
      if (suggestions.length === 2) break;
    }
    return suggestions;
  }

  function renderCartProductImage(product) {
    const name = escapeHtml(product.name);
    return `<img src="${escapeHtml(product.image || getProductFallbackImg(product.name))}" alt=""
      data-name="${name}" onerror="this.onerror=null;this.src=window.getProductFallbackImg(this.dataset.name)" />`;
  }

  function renderCartDrawer() {
    const body = document.getElementById("cartDrawerBody");
    if (!body) return;

    const cart = getCart();
    const totalQty = cart.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
    const subtotal = cartSubtotal(cart);
    const hasItems = cart.length > 0;
    const shipping = hasItems ? calcShippingFee(subtotal) : 0;
    const freeShipping = hasItems && shipping === 0;
    const clearBtn = document.getElementById("clearCartBtn");
    const activeButton = document.activeElement;
    const shippingEl = document.getElementById("cartShippingDisplay");
    const progress = document.getElementById("cartFreeshipProgress");
    document.getElementById("cartDrawerTitleText").textContent = `Giỏ hàng của bạn (${totalQty})`;
    clearBtn.hidden = !hasItems;
    const warnings = cartStockWarnings(cart);
    document.getElementById("proceedCheckoutBtn").disabled = cartRefreshing || !hasItems || warnings.some(Boolean);
    document.getElementById("cartSubtotalDisplay").textContent = formatVND(subtotal);
    shippingEl.textContent = hasItems ? (freeShipping ? "Miễn phí" : formatVND(shipping)) : "—";
    shippingEl.classList.toggle("is-free", freeShipping);
    document.getElementById("cartTotalDisplay").textContent = formatVND(subtotal + shipping);

    document.getElementById("cartFreeshipBar").classList.toggle("unlocked", freeShipping);
    document.getElementById("cartFreeshipMessage").innerHTML = freeShipping
      ? '<i data-lucide="circle-check" aria-hidden="true"></i><span>Đơn hàng của bạn đã được <strong>MIỄN PHÍ VẬN CHUYỂN</strong></span>'
      : `<i data-lucide="truck" aria-hidden="true"></i><span>Mua thêm <strong>${formatVND(FREESHIP_THRESHOLD - subtotal)}</strong> để được <strong>Miễn phí vận chuyển</strong></span>`;
    progress.max = FREESHIP_THRESHOLD;
    progress.value = Math.min(subtotal, FREESHIP_THRESHOLD);

    if (hasItems) {
      const suggestions = getCartRecommendations(cart);
      body.innerHTML = `
        <div class="cart-items">
          ${cart.map((item, i) => {
            const name = escapeHtml(item.name);
            const lineKey = cartKey(item.id, item.colorIds);
            const id = escapeHtml(lineKey);
            const choices = colorDropdowns(state.productCacheById.get(Number(item.id)), item.colorIds, lineKey);
            return `
              <article class="cart-item">
                ${renderCartProductImage(item)}
                <div class="cart-item-info">
                  <p class="cart-item-title" title="${name}">${name}</p>
                  ${choices || (item.colorLabel ? `<div class="color-caption">${escapeHtml(item.colorLabel)}</div>` : "")}
                  <p class="cart-unit-price">Đơn giá ${formatVND(item.price)}</p>
                  ${renderCartWarning(warnings[i])}
                  <div class="cart-item-controls">
                    <div class="qty-stepper" role="group" aria-label="Số lượng: ${name}">
                      <button type="button" data-cart-action="decrease" data-cart-id="${id}" aria-label="Giảm số lượng ${name}">−</button>
                      <span>${escapeHtml(item.quantity)}</span>
                      <button type="button" data-cart-action="increase" data-cart-id="${id}" aria-label="Tăng số lượng ${name}" ${item.quantity >= (item.stock ?? 99) ? "disabled" : ""}>+</button>
                    </div>
                    <strong class="cart-item-total ${item.quantity > 1 ? "is-accent" : ""}" aria-label="Thành tiền ${formatVND(item.price * item.quantity)}">${formatVND(item.price * item.quantity)}</strong>
                  </div>
                </div>
                <button type="button" class="cart-remove-btn" data-cart-action="remove" data-cart-id="${id}" aria-label="Xóa ${name}" title="Xóa sản phẩm">
                  <i data-lucide="trash-2" aria-hidden="true"></i>
                </button>
              </article>`;
          }).join("")}
        </div>
        <section class="cart-suggestions" aria-labelledby="cartSuggestionsTitle">
          <h4 id="cartSuggestionsTitle"><i data-lucide="sparkles" aria-hidden="true"></i> Phụ kiện cùng nhu cầu</h4>
          ${suggestions.length ? suggestions.map((product) => `
            <article class="cart-suggestion">
              ${renderCartProductImage(product)}
              <div class="cart-suggestion-info">
                <p title="${escapeHtml(product.name)}">${escapeHtml(product.name)}</p>
                <strong>${formatVND(product.price)}</strong>
              </div>
              <button type="button" data-cart-action="add" data-cart-id="${escapeHtml(product.id)}" aria-label="Thêm ${escapeHtml(product.name)} vào giỏ">+ Thêm</button>
            </article>`).join("") : '<p class="cart-suggestions-empty">Chưa có phụ kiện ghép bộ phù hợp.</p>'}
        </section>`;
    } else {
      body.innerHTML = `
        <div class="cart-empty">
          <i data-lucide="shopping-bag" aria-hidden="true"></i>
          <p>Giỏ hàng đang trống</p>
        </div>`;
    }

    window.lucide?.createIcons?.();
    if (activeButton?.dataset.cartAction) {
      const buttons = [...body.querySelectorAll("[data-cart-action]:enabled")];
      const replacement = buttons.find((button) =>
        button.dataset.cartId === activeButton.dataset.cartId &&
        button.dataset.cartAction === activeButton.dataset.cartAction
      ) || buttons.find((button) => button.dataset.cartId === activeButton.dataset.cartId);
      (replacement || document.getElementById("closeCartBtn")).focus({ preventScroll: true });
    } else if (activeButton === clearBtn && !hasItems) {
      document.getElementById("closeCartBtn").focus({ preventScroll: true });
    }
  }

  let cartDrawerTrigger = null;

  let cartRefreshId = 0;
  let cartRefreshing = false;
  async function refreshCartProducts() {
    if (!getCart().length) return;
    const requestId = ++cartRefreshId;
    cartRefreshing = true;
    document.getElementById("proceedCheckoutBtn").disabled = true;
    document.getElementById("confirmOrderBtn").disabled = true;
    try {
      const res = await fetch(`${API_BASE}/api/products`, { cache: "no-store" });
      if (!res.ok) return;
      const products = await res.json();
      if (requestId !== cartRefreshId || !Array.isArray(products)) return;
      const ids = new Set(products.map(p => p.id));
      products.forEach((product) => state.productCacheById.set(product.id, product));
      const cart = getCart();
      for (const item of cart) {
        if (!ids.has(Number(item.id))) {
          state.productCacheById.delete(Number(item.id));
          item.stock = 0;
        }
      }
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch (_) {
      // Keep the saved cart usable if the API is temporarily unavailable.
    } finally {
      if (requestId === cartRefreshId) {
        cartRefreshing = false;
        if (document.getElementById("cartDrawer")?.classList.contains("open")) renderCartDrawer();
        if (document.getElementById("checkoutModal")?.classList.contains("open")) updateCheckoutSummaryUI();
      }
    }
  }

  function openCartDrawer() {
    const drawer = document.getElementById("cartDrawer");
    if (!drawer || drawer.classList.contains("open")) return;
    cartDrawerTrigger = document.activeElement;
    renderCartDrawer();
    document.getElementById("cartDrawerBackdrop")?.classList.add("open");
    drawer.inert = false;
    drawer.classList.add("open");
    refreshCartProducts();
    syncPageScrollLock();
    document.getElementById("closeCartBtn").focus({ preventScroll: true });
  }

  function closeCartDrawer() {
    const drawer = document.getElementById("cartDrawer");
    if (!drawer?.classList.contains("open")) return;
    document.getElementById("cartDrawerBackdrop")?.classList.remove("open");
    drawer.classList.remove("open");
    drawer.inert = true;
    syncPageScrollLock();
    if (cartDrawerTrigger?.isConnected) cartDrawerTrigger.focus({ preventScroll: true });
    cartDrawerTrigger = null;
  }

  window.getCart = getCart;
  window.saveCart = saveCart;
  window.addToCart = addToCart;
  window.openCartDrawer = openCartDrawer;
  window.closeCartDrawer = closeCartDrawer;

  // ==========================================================================
  // 7 DANH MỤC & LƯỚI SẢN PHẨM 4 CỘT
  // ==========================================================================
  async function loadCategories() {
    const bar = document.getElementById("categoryBar");
    if (!bar) return;
    try {
      const res = await fetch(`${API_BASE}/api/categories`);
      if (!res.ok) throw new Error("Không tải được danh mục");
      state.categories = await res.json();
    } catch (_) {
      state.categories = [
        { code: "ban-phim-co", name: "Bàn phím cơ", product_count: 8 },
        { code: "chuot-lot-chuot", name: "Chuột & Lót chuột", product_count: 8 },
        { code: "am-thanh", name: "Âm thanh", product_count: 8 },
        { code: "sac-nhanh-cap", name: "Sạc nhanh & Cáp", product_count: 8 },
        { code: "phu-kien-setup", name: "Phụ kiện Setup", product_count: 8 },
        { code: "mobile-gaming", name: "Mobile Gaming", product_count: 8 },
        { code: "combo-setup", name: "Combo & Setup AI", product_count: 8 },
      ];
    }
    renderCategoryBar();
  }

  function renderCategoryBar() {
    const bar = document.getElementById("categoryBar");
    if (!bar) return;
    const totalCount = state.categories.reduce((s, c) => s + (c.product_count || 0), 0) || 56;
    const activeCat = state.filters.category;

    const pills = [
      `<button type="button" class="cat-pill ${activeCat === "all" ? "active" : ""}" data-cat="all">
        <span>Tất cả</span><span class="cat-count">(${totalCount})</span>
      </button>`,
      ...state.categories.map(
        (c) => `
        <button type="button" class="cat-pill ${activeCat === c.code ? "active" : ""}" data-cat="${escapeHtml(c.code)}">
          <span>${escapeHtml(c.name)}</span>
          <span class="cat-count">(${c.product_count ?? 8})</span>
        </button>
      `
      ),
    ];

    bar.innerHTML = pills.join("");
    bar.querySelectorAll(".cat-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.filters.category = btn.dataset.cat;
        state.filters.showAll = false;
        renderCategoryBar();
        loadProducts();
      });
    });
  }

  let specFilters = null;

  function isDefaultFeaturedView() {
    const f = state.filters;
    return (
      f.category === "all" &&
      !f.use_case &&
      !f.min_price &&
      !f.max_price &&
      !f.search &&
      !f.sort &&
      !(specFilters && specFilters.hasActive())
    );
  }

  function renderProductSkeletons(count = 8) {
    const grid = document.getElementById("productGrid");
    if (!grid) return;
    grid.innerHTML = Array.from({ length: count })
      .map(() => `<div class="skeleton-card"></div>`)
      .join("");
  }

  let productsRequestId = 0;

  async function loadProducts() {
    const requestId = ++productsRequestId;
    specFilters?.setCategory(state.filters.category);
    renderProductSkeletons(8);
    const loadMoreWrap = document.getElementById("loadMoreWrap");
    if (loadMoreWrap) loadMoreWrap.style.display = "none";
    const f = state.filters;
    const params = new URLSearchParams();

    const defaultFeatured = isDefaultFeaturedView();
    if (f.category && f.category !== "all") params.set("category", f.category);
    if (f.use_case) params.set("use_case", f.use_case);
    if (f.min_price !== "") params.set("min_price", f.min_price);
    if (f.max_price !== "") params.set("max_price", f.max_price);
    if (f.search) params.set("search", f.search);
    if (f.sort) params.set("sort", f.sort);

    try {
      const qs = params.toString();
      const res = await fetch(`${API_BASE}/api/products${qs ? "?" + qs : ""}`);
      if (!res.ok) throw new Error("Lỗi tải danh sách sản phẩm");
      const list = await res.json();
      if (requestId !== productsRequestId) return;
      state.products = list;
      list.forEach((p) => state.productCacheById.set(p.id, p));
      maybeOpenSharedAiCombo();
      const quickPickProduct = history.state?.compareView?.baseProduct;
      if (compareSession && quickPickProduct && !document.querySelector("#aiCompareBody [data-modal-pick-id]")) {
        renderCompareQuickPick(quickPickProduct);
      }
      if (defaultFeatured) {
        state.featuredProducts = list.filter((p) => p.is_featured).slice(0, 6);
        if (typeof window.__refreshSmartSearchFeatured === "function") {
          window.__refreshSmartSearchFeatured();
        }
      }
      renderProductsGrid(defaultFeatured);
      if (document.getElementById("cartDrawer")?.classList.contains("open")) renderCartDrawer();
    } catch (err) {
      if (requestId !== productsRequestId) return;
      const grid = document.getElementById("productGrid");
      if (grid) {
        grid.innerHTML = `
          <div class="empty-state">
            <p style="font-weight:700; color:var(--accent); margin:0 0 6px;">Không thể kết nối Backend API (${API_BASE})</p>
            <p style="margin:0; font-size:0.88rem;">Hãy chắc chắn server FastAPI đang chạy (chay_server.bat) rồi tải lại trang.</p>
          </div>
        `;
      }
    }
  }

  function renderProductsGrid(isFeaturedDefault) {
    const grid = document.getElementById("productGrid");
    const heading = document.getElementById("catalogHeading");
    const countText = document.getElementById("catalogCountText");
    const loadMoreWrap = document.getElementById("loadMoreWrap");
    const loadMoreBtn = document.getElementById("loadMoreBtn");
    if (!grid) return;

    specFilters?.render(state.products, state.filters.category);
    const filteredProducts = specFilters
      ? specFilters.apply(state.products, state.filters.category)
      : state.products;

    const featured = isFeaturedDefault ? filteredProducts.filter((p) => p.is_featured) : [];
    const collapsedProducts = isFeaturedDefault && featured.length && filteredProducts.length > DEFAULT_PRODUCT_COUNT
      ? featured.slice(0, DEFAULT_PRODUCT_COUNT)
      : filteredProducts.slice(0, DEFAULT_PRODUCT_COUNT);
    const visibleProducts = state.filters.showAll ? filteredProducts : collapsedProducts;

    // Cập nhật tiêu đề khu vực sản phẩm
    if (heading) {
      if (state.filters.search) {
        heading.textContent = `Kết quả tìm kiếm cho "${state.filters.search}"`;
      } else if (state.filters.category !== "all") {
        const foundCat = state.categories.find((c) => c.code === state.filters.category);
        heading.textContent = foundCat ? foundCat.name : "Danh mục sản phẩm";
      } else if (isFeaturedDefault && !state.filters.showAll) {
        heading.textContent = "Sản phẩm nổi bật";
      } else {
        heading.textContent = "Tất cả sản phẩm";
      }
    }

    if (countText) {
      countText.textContent = `Hiển thị ${visibleProducts.length} sản phẩm`;
    }

    if (loadMoreWrap) {
      loadMoreWrap.style.display = filteredProducts.length > DEFAULT_PRODUCT_COUNT ? "block" : "none";
    }
    if (loadMoreBtn) {
      loadMoreBtn.setAttribute("aria-expanded", String(state.filters.showAll));
      loadMoreBtn.innerHTML = state.filters.showAll
        ? '<span>Thu gọn danh sách</span><i data-lucide="chevron-up" aria-hidden="true"></i>'
        : `<span>Xem thêm tất cả ${filteredProducts.length} sản phẩm</span><i data-lucide="chevron-down" aria-hidden="true"></i>`;
      window.lucide?.createIcons?.();
    }

    if (!filteredProducts.length) {
      const clearSpecBtn = specFilters?.hasActive()
        ? `<button type="button" class="btn-outline spec-empty-reset" data-clear-spec-filters data-clear-all-stock>Xóa bộ lọc thông số</button>`
        : "";
      grid.innerHTML = `
        <div class="empty-state">
          <div style="display:inline-flex; margin-bottom:8px; opacity:0.65;">${SVG_ICONS.search}</div>
          <p style="margin:0 0 6px; font-weight:700; color:var(--text-primary);">Không tìm thấy sản phẩm phù hợp</p>
          <p style="margin:0; font-size:0.88rem;">Hãy thử bỏ bớt bộ lọc hoặc tìm từ khóa khác nhé!</p>
          ${clearSpecBtn}
        </div>
      `;
      return;
    }

    const activeCompareGroup = state.compareList.length
      ? getProductCompareGroup(state.compareList[0])
      : null;

    grid.innerHTML = visibleProducts
      .map((p) => {
        const disc = calcDiscountPercent(p.price, p.original_price);
        const specs = getProductCardSpecs(p);
        const isCompared = state.compareList.some((c) => c.id === p.id);
        const pCompareGroup = getProductCompareGroup(p);
        const isCompareMismatch = Boolean(
          activeCompareGroup && !isCompared && pCompareGroup.key !== activeCompareGroup.key
        );
        const compareBtnTitle = isCompareMismatch
          ? `Chỉ so sánh cùng loại (đang chọn ${activeCompareGroup.label})`
          : "So sánh thông số bằng AI";
        const ratingStr = Number(p.rating_avg || 0).toFixed(1);
        const chooseColor = colorGroups(p).some(group => group.colors.length > 1);
        const stockNum = Number(p.stock) || 0;
        const outOfStock = stockNum <= 0;
        const lowStock = stockNum > 0 && stockNum < 5;

        const stockHtml = outOfStock
          ? `<span class="product-stock out-stock">Tạm hết hàng</span>`
          : lowStock
            ? `<span class="product-stock low-stock"><span class="stock-dot"></span>Chỉ còn ${stockNum}</span>`
            : `<span class="product-stock in-stock"><span class="stock-dot"></span>Sẵn hàng</span>`;

        return `
        <article class="product-card" data-product-id="${p.id}">
          <div class="product-thumb-wrap" data-open-detail="${p.id}">
            <img
              class="product-thumb"
              src="${escapeHtml(p.image || "")}"
              alt="${escapeHtml(p.name)}"
              loading="lazy"
              data-name="${escapeHtml(p.name)}"
              data-cat="${escapeHtml(p.category || "")}"
              onerror="this.onerror=null;this.src=window.getProductFallbackImg(this.dataset.name,this.dataset.cat)"
            />
          </div>

          <div class="product-body">
            ${
              !outOfStock
                ? `<div class="card-express-row"><span class="card-express-badge">${SVG_ICONS.expressTruck}<span>HỎA TỐC 2H</span></span></div>`
                : `<div class="card-express-row"><span class="card-express-badge is-out">TẠM HẾT HÀNG</span></div>`
            }
            <h3 class="product-name" data-open-detail="${p.id}" title="${escapeHtml(p.name)}">${escapeHtml(p.name)}</h3>

            <div class="product-spec-box">
              ${
                specs.length
                  ? specs
                      .map(
                        (s) =>
                          `<span class="spec-box-item" title="${escapeHtml(s.title)}">${getSpecMiniIcon(s.label)}<span>${escapeHtml(s.label)}</span></span>`
                      )
                      .join("")
                  : `<span class="spec-box-item" title="Chính hãng Đức Anh Tech">${getSpecMiniIcon("Chính hãng Đức Anh Tech")}<span>Chính hãng</span></span>`
              }
            </div>

            <div class="product-price-block">
              ${
                p.original_price > p.price || disc > 0
                  ? `<div class="price-top-row">
                      ${p.original_price > p.price ? `<span class="price-original">${formatVND(p.original_price)}</span>` : ""}
                      ${disc > 0 ? `<span class="price-discount-tag">-${disc}%</span>` : ""}
                    </div>`
                  : ""
              }
              <div class="price-current">${formatVND(p.price)}</div>
            </div>

            <div class="product-meta-row">
              ${Number(p.review_count) > 0
                ? `<div class="product-rating">
                    <span class="star-icon">★</span>
                    <span>${ratingStr}</span>
                    <span class="product-rating-count">(${p.review_count})</span>
                  </div>`
                : `<div class="product-rating product-rating--empty">
                    <span class="star-icon">★</span>
                    <span>Chưa có đánh giá</span>
                  </div>`}
              ${stockHtml}
            </div>

            <div class="product-actions">
              <button type="button" class="btn-card btn-card-add" data-add-cart="${p.id}"
                ${chooseColor ? 'aria-haspopup="dialog" aria-controls="quickColorDialog" title="Chọn màu để thêm vào giỏ"' : ""} ${outOfStock ? "disabled" : ""}>
                ${outOfStock ? "Tạm hết hàng" : `${SVG_ICONS.cartSm}<span>Thêm giỏ</span>`}
              </button>
              <button type="button" class="btn-card btn-card-compare ${isCompared ? "selected" : ""} ${isCompareMismatch ? "is-mismatch" : ""}" data-compare-id="${p.id}" title="${escapeHtml(compareBtnTitle)}">
                ${isCompared ? `${SVG_ICONS.check}<span>Đã chọn</span>` : `${SVG_ICONS.compare}<span>So sánh</span>`}
              </button>
            </div>
          </div>
        </article>
      `;
      })
      .join("");

    window.lucide?.createIcons?.();

    // Bind events cho thẻ sản phẩm
    grid.querySelectorAll("[data-open-detail]").forEach((el) => {
      el.addEventListener("click", () => window.openProductDetail(Number(el.dataset.openDetail)));
    });
    grid.querySelectorAll("[data-add-cart]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const prod = state.productCacheById.get(Number(btn.dataset.addCart));
        if (!prod) return;
        if (colorGroups(prod).some(group => group.colors.length > 1)) openQuickColorDialog(prod);
        else addToCart(prod, 1);
      });
    });
    grid.querySelectorAll("[data-compare-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const prod = state.productCacheById.get(Number(btn.dataset.compareId));
        if (prod) toggleCompareProduct(prod);
      });
    });
  }

  // ==========================================================================
  // TRANG CHI TIẾT SẢN PHẨM & ĐÁNH GIÁ (GLOBAL window.openProductDetail)
  // ==========================================================================
  const RATING_LABELS = {
    1: "Rất tệ",
    2: "Không hài lòng",
    3: "Bình thường",
    4: "Hài lòng",
    5: "Tuyệt vời",
  };

  function getInitials(name) {
    const parts = String(name || "KH")
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    if (!parts.length) return "KH";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  const DETAIL_SPEC_RULES = {
    keyboard: [
      ["Bố cục", /(?:layout\s+)?\b(?:TKL(?:\s+\d+\s*phím)?|\d+\s*phím|\d{2,3}%)/i],
      ["Switch", /(?:Analog Optical Gen-2|(?:Dream|(?:Akko )?Cream|HMX) Switch)/i],
      ["Kiểu lắp", /Gasket Mount/i],
      ["Hotswap", /hot[- ]?swap(?:\s+\d+\s*pin)?/i],
      ["Foam tiêu âm", /foam\s+\d+\s*lớp/i],
      ["Keycap", /PBT(?:\s+Double[- ]shot)?/i],
      ["Điều khiển", /núm xoay(?:\s+kim loại)?/i],
      ["Tùy chỉnh phím", /QMK\s*\/\s*VIA/i],
      ["Tương thích", /Mac\s*\/\s*Win/i],
    ],
    mouse: [
      ["Cảm biến", /(?:PixArt\s+)?PAW\d+|HERO(?:\s+2)?\b|Focus Pro\s+\d+K/i],
      ["Độ nhạy", /[\d.,]+\s*DPI\b/i],
      ["Switch", /(?:switch quang-cơ\s+)?Lightforce/i],
      ["Độ trễ", /(?:dưới\s+)?\d+\s*ms\b/i],
      ["Loại pin", /\bpin\s+AA\b/i],
    ],
    mousepad: [
      ["Kích thước", /\b\d+\s*[x×]\s*\d+\s*cm\b/i],
      ["Bề mặt", /vải mịn|(?:bề mặt\s+)?(?:vải\s+)?Control\b/i],
      ["Mặt đế", /đế cao su(?: chống trượt)?/i],
      ["Đường viền", /bo viền(?: chống sờn)?/i],
      ["Kháng nước", /(?:kháng nước nhẹ|chống nước)/i],
    ],
    headset: [
      ["Thiết kế", /chụp tai|in-ear(?:\s+IEM)?|True Wireless|\bTWS\b/i],
      ["Driver", /(?:driver\s+)?Graphene(?:\s+\d+\s*mm)?|driver\s+\d+\s*mm(?:\s+đặt nghiêng)?|màng loa hợp kim nhôm-magie/i],
      ["Âm thanh", /DTS:X(?:\s+Spatial)?/i],
      ["Chống ồn", /chống ồn chủ động|\bANC\b/i],
      ["Chip", /chip\s+V\d+\b/i],
      ["Micro", /micro rời\s+\d+\s*mm(?:\s+lọc tạp âm)?|micro tích hợp lọc giọng|micro lọc (?:giọng|ồn)|mic rõ/i],
      ["Dây tai nghe", /dây tháo rời(?:\s+\d+-pin)?/i],
      ["Độ trễ", /(?:dưới\s+)?\d+\s*ms\b/i],
    ],
    speaker: [
      ["Thiết kế", /bookshelf|loa bỏ túi|loa Bluetooth di động(?: mini)?/i],
      ["Chuẩn bảo vệ", /\bIP\d{2}\b/i],
      ["Ghép nối loa", /Auracast/i],
    ],
    microphone: [["Kiểu micro", /\bDynamic\b/i]],
    charger: [
      ["Công nghệ", /GaNInfinity|GaN(?:\s+II)?\b/i],
      ["Chân cắm", /chân (?:cắm\s+)?gập/i],
      ["Bảo vệ", /ActiveShield\s+[\d.]+/i],
      ["Sạc đồng thời", /sạc (?:cùng lúc|đồng thời)\s+\d+\s+(?:laptop|máy tính xách tay)/i],
    ],
    cable: [
      ["Đầu cáp", /(?:đầu (?:nối )?)?(?:chữ L|gập góc\s+\d+\s*độ|gập\s+\d+\s*độ)(?:\s+\d+°)?/i],
      ["Chiều dài dây", /\b\d+(?:[.,]\d+)?\s*m\b/i],
      ["Vỏ dây", /bọc dù|dây dù/i],
      ["Chip", /E-Marker/i],
    ],
    powerbank: [
      ["Cáp tích hợp", /(?:tích hợp\s+(?:sẵn\s+)?cáp|cáp tích hợp)\s+(?:Type-C|USB-C|C\b)/i],
      ["Màn hình", /(?:màn(?: hình)?(?: màu)?\s+)?TFT\b/i],
    ],
    mount: [
      ["Chiều dài", /\b\d+\s*cm\b/i],
      ["Số tầng", /\b\d+\s*tầng/i],
      ["Điều chỉnh", /\b\d+\s*nấc(?:\s+độ cao|\s+chỉnh)?/i],
      ["Cơ cấu", /Piston trợ lực/i],
      ["Tải trọng", /\b\d+(?:[.,]\d+)?\s*kg\b/i],
      ["Cỡ màn hình", /\b\d+\s*[-–]\s*\d+\s*inch\b/i],
    ],
    wrist_rest: [["Bố cục tương thích", /\b\d{2,3}%\s*\/\s*TKL\b/i]],
    hub: [
      ["Số cổng", /\b\d+\s*cổng/i],
      ["Xuất hình", /HDMI\s+\d+K\b/i],
      ["Truyền dữ liệu", /USB\s+[\d.]+\d/i],
    ],
    lighting: [
      ["Chỉ số hoàn màu", /(?:CRI\s+)?Ra\s*\d+/i],
      ["Điều khiển", /núm (?:điều khiển(?: không dây)?|xoay)/i],
      ["Chiếu sáng", /quang học bất đối xứng|chống chói|không chói màn/i],
    ],
    webcam: [
      ["Độ phân giải", /\bFull HD\s+1080p\b|\b1080p\b/i],
      ["Tốc độ khung hình", /\b\d+\s*fps\s+ở\s+\d{3,4}p\b/i],
      ["Micro", /Dual Mic/i],
    ],
    finger_sleeve: [
      ["Chất liệu", /sợi bạc(?: dẫn điện)?(?: siêu mỏng)?/i],
      ["Đóng gói", /\b\d+\s*chiếc/i],
    ],
    cooler: [
      ["Hiển thị", /màn hình (?:LED\s+hiển thị\s+)?nhiệt độ/i],
      ["Ứng dụng", /Shark Arsenal/i],
    ],
    gamepad: [
      ["Cần analog", /Hall Effect/i],
      ["Nút bấm", /nút bấm cơ học/i],
      ["Sạc khi chơi", /sạc xuyên thấu/i],
      ["Nền tảng", /PC,\s*Android,\s*iOS và Nintendo Switch|PC\s*\/\s*Mobile/i],
    ],
  };

  const DETAIL_SPEC_ALIASES = {
    sku: "mã sản phẩm", brand: "thương hiệu", category: "danh mục",
    connection: "kết nối", connectivity: "kết nối", layout: "bố cục",
    material: "chất liệu", weight: "trọng lượng", sensor: "cảm biến",
    dpi: "độ nhạy", pollingrate: "tần số quét", power: "công suất",
    batterycapacity: "dung lượng pin", batterylife: "thời lượng pin",
    warranty: "bảo hành", warrantymonths: "bảo hành",
    switchtype: "switch", led: "đèn led", lighting: "đèn led",
  };
  const DETAIL_BRANDS = /\b(?:DareU|E-DRA|Aula|Xinmeng|Akko|WOBKEY|Keychron|HyperWork|Logitech|VXE|Razer|ASUS|Edifier|HyperX|Baseus|Ugreen|Anker|Human Motion|Xiaomi|Fifine|Memo|Flydigi|GameSir|Black Shark)\b/i;
  const DETAIL_SPEC_LIMIT = 7;

  function readDetailField(value) {
    if (typeof value !== "string") return value;
    const text = value.trim();
    if (!text.startsWith("{") && !text.startsWith("[")) return text;
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }

  function detailSpecValue(value) {
    if (Array.isArray(value)) return value.map(detailSpecValue).filter(Boolean).join(", ");
    if (typeof value === "boolean") return value ? "Có" : "Không";
    if (value && typeof value === "object") {
      return Object.entries(value).flatMap(([label, item]) => {
        const text = detailSpecValue(item);
        return label.trim() && text ? [label + " – " + text] : [];
      }).join(" · ");
    }
    return typeof value === "string" || typeof value === "number" ? String(value).trim() : "";
  }

  function getDetailSpecEntries(value) {
    if (Array.isArray(value)) {
      return value.flatMap((item) => {
        if (Array.isArray(item)) return item.length === 2 ? [item] : [];
        if (item && typeof item === "object") {
          const label = item.label ?? item.name ?? item.key;
          return label == null || !Object.hasOwn(item, "value") ? Object.entries(item) : [[label, item.value]];
        }
        const pair = typeof item === "string" && item.match(/^([^:]+):\s+(\S.*)$/);
        return pair ? [[pair[1], pair[2]]] : [];
      });
    }
    return value && typeof value === "object" ? Object.entries(value) : [];
  }

  function getDetailTextList(value) {
    const field = readDetailField(value);
    const items = Array.isArray(field) ? field : typeof field === "string" ? field.split("|") : [];
    return items.filter((item) => typeof item === "string").map((item) => item.trim()).filter(Boolean);
  }

  function getDetailPolicy(product) {
    if (product.component_ids?.length) {
      const parts = (product.warranty_parts || []).map(part =>
        `${part.sku} · ${part.warranty || "Liên hệ xác nhận"}`);
      return { title: "Bảo hành từng món", label: "Bảo hành", term: parts.join(" / ") || "Theo từng món" };
    }
    if (product.warranty_test_days) {
      return { title: product.warranty, label: "Bao test", term: `${product.warranty_test_days} ngày` };
    }
    if (product.warranty_months === 0) {
      return { title: "Không bảo hành", label: "Bảo hành", term: "Không áp dụng" };
    }
    return {
      title: product.warranty ? `Bảo hành ${product.warranty}` : "Bảo hành & đổi trả",
      label: "Bảo hành",
      term: product.warranty || "Liên hệ cửa hàng để xác nhận thời hạn",
    };
  }

  function isSimilarToDescription(candidate, description) {
    const descNorm = normalizeCompareText(description);
    const candNorm = normalizeCompareText(candidate);
    if (!descNorm || !candNorm) return false;
    if (descNorm.includes(candNorm)) return true;
    const words = candNorm.split(/\s+/).filter((w) => w.length > 2);
    if (words.length < 4) return false;
    let matched = 0;
    for (const w of words) {
      if (descNorm.includes(w)) matched += 1;
    }
    return matched / words.length >= 0.72;
  }

  function getDetailHighlights(group, find, tags, useCases, description, rows, policyText) {
    const featureBenefits = {
      keyboard: [
        [/Rapid Trigger|Analog Optical/i, "Phản hồi phím tức thì theo hành trình nhả, tối ưu tốc độ xử lý trong các tựa game FPS."],
        [/nhôm CNC|6063/i, "Khung nhôm CNC gia công chắc chắn, hạn chế rung rỗng và cho âm gõ đầm tay hơn."],
        [/Gasket Mount/i, "Cấu trúc Gasket Mount đàn hồi êm ái, giảm mỏi đầu ngón tay khi gõ văn bản hoặc code lâu."],
        [/hot[- ]?swap/i, "Mạch hot-swap cho phép tự thay đổi switch nhanh chóng theo gu gõ mà không cần hàn."],
        [/QMK\s*\/\s*VIA/i, "Hỗ trợ tinh chỉnh keymap, macro và chuyển đổi nhanh giữa macOS với Windows."],
        [/3\s*(?:Mode|chế độ)|Bluetooth.*2[.,]4/i, "Chuyển đổi linh hoạt giữa máy bàn, laptop và tablet chỉ với thao tác gạt nút."],
        [/PBT/i, "Keycap PBT bề mặt nhám nhẹ, chống bóng dầu và giữ ký tự sắc nét sau thời gian dài."],
      ],
      mouse: [
        [/\b[4-6]\d\s*g\b|siêu nhẹ/i, "Trọng lượng siêu nhẹ giúp vẩy chuột linh hoạt và hạn chế mỏi cổ tay khi chơi dài giờ."],
        [/HERO|PAW\d+|Focus Pro|8000\s*DPI/i, "Mắt đọc độ chính xác cao, bám bề mặt ổn định và không bị mất tín hiệu khi lia nhanh."],
        [/Lightspeed|2[.,]4\s*GHz|3\s*(?:Mode|chế độ)/i, "Kết nối không dây độ trễ thấp, phản hồi mượt mà tương đương chuột có dây."],
        [/công thái học|MagSpeed|MX Master/i, "Form ôm sát lòng bàn tay kết hợp con lăn mượt, tối ưu hiệu suất làm việc cả ngày."],
      ],
      mousepad: [
        [/90\s*[x×]\s*40|900\s*[x×]\s*400|Deskmat/i, "Khổ lớn trải rộng cho cả bàn phím lẫn chuột, bảo vệ mặt bàn và tạo sự đồng bộ."],
        [/Cordura|kháng nước/i, "Bề mặt chống bám bẩn, dễ lau chùi khi lỡ đổ nước và giữ tốc độ di chuột ổn định."],
        [/Control|vải/i, "Bề mặt tối ưu độ kiểm soát khi dừng chuột, hỗ trợ ngắm bắn và thao tác đồ họa chuẩn xác."],
        [/cao su/i, "Đế cao su tự nhiên bám chặt mặt bàn, không bị xô lệch khi thao tác tốc độ cao."],
      ],
      headset: [
        [/\bANC\b|chống ồn/i, "Khả năng cách âm tốt giúp tách biệt tạp âm xung quanh để tập trung nghe chi tiết."],
        [/Lightspeed|2[.,]4\s*GHz|Bluetooth/i, "Kết nối không dây ổn định, thoải mái di chuyển quanh góc máy mà không vướng dây."],
        [/3[.,]5\s*mm|in-ear|nhét tai/i, "Thiết kế gọn nhẹ, dễ mang theo và cắm dùng ngay trên điện thoại, laptop hay PC."],
        [/Graphene|DTS:X|50\s*mm|53\s*mm/i, "Tái tạo âm trường rõ nét, định vị hướng bước chân và hiệu ứng trong game chính xác."],
      ],
      speaker: [
        [/bookshelf|kiểm âm|MR4/i, "Chất âm cân bằng, chi tiết rõ dải trung và cao cho nghe nhạc lẫn dựng video cơ bản."],
        [/TRS|RCA|3[.,]5\s*mm/i, "Đa dạng cổng kết nối giúp dễ dàng ghép với PC, laptop, soundcard hoặc thiết bị di động."],
      ],
      microphone: [
        [/USB\s*\/\s*XLR/i, "Linh hoạt dùng ngay qua cổng USB cho người mới hoặc nâng cấp qua XLR với soundcard."],
        [/Dynamic/i, "Đầu thu Dynamic tập trung bắt giọng nói phía trước, hạn chế lọt tiếng quạt và gõ phím."],
      ],
      charger: [
        [/GaN/i, "Công nghệ GaN giúp củ sạc nhỏ gọn hơn nhưng vẫn kiểm soát nhiệt độ tốt khi tải cao."],
        [/\d+\s*cổng/i, "Tự động phân bổ dòng điện thông minh khi sạc đồng thời laptop, điện thoại và phụ kiện."],
      ],
      cable: [
        [/100\s*W|60\s*W|E-?Marker/i, "Truyền tải công suất ổn định và an toàn cho pin nhờ cơ chế điều tiết dòng thông minh."],
        [/bọc dù|bện|dây dù/i, "Lớp vỏ bện chống rối và chịu uốn gập tốt, kéo dài tuổi thọ khi mang theo hàng ngày."],
      ],
      powerbank: [
        [/100\s*W|30\s*W|PD/i, "Hỗ trợ sạc nhanh công suất lớn, rút ngắn đáng kể thời gian chờ nạp pin khi ra ngoài."],
        [/20\.?000|10\.?000/i, "Dung lượng đáp ứng tốt nhu cầu di chuyển, học tập cả ngày mà vẫn gọn gàng trong balo."],
      ],
      mount: [
        [/Piston|trợ lực/i, "Điều chỉnh góc nhìn và độ cao nhẹ nhàng, giải phóng đáng kể không gian trên mặt bàn."],
        [/nhôm|thép|gỗ/i, "Kết cấu chịu lực chắc chắn kèm đệm chống trượt giúp thiết bị đứng vững, không rung lắc."],
      ],
      hub: [
        [/HDMI/i, "Mở rộng kết nối màn hình rời và thiết bị ngoại vi chỉ qua một cổng USB-C duy nhất."],
        [/nhôm/i, "Vỏ hợp kim hỗ trợ tản nhiệt nhanh, đảm bảo tín hiệu truyền tải ổn định khi dùng liên tục."],
      ],
      lighting: [
        [/chống chói|bất đối xứng/i, "Chiếu sáng tập trung khu vực bàn làm việc, hạn chế lóa màn hình và giảm mỏi mắt ban đêm."],
        [/núm|không dây/i, "Chỉnh nhanh độ sáng và nhiệt độ màu theo nhu cầu đọc sách, làm việc hay thư giãn."],
      ],
      webcam: [
        [/1080p|60\s*fps/i, "Hình ảnh sắc nét và chuyển động mượt mà, đáp ứng tốt nhu cầu họp trực tuyến và livestream."],
        [/Dual Mic|Tripod/i, "Lắp đặt linh hoạt trên màn hình hoặc chân tripod, cắm cổng USB là nhận ngay."],
      ],
      finger_sleeve: [
        [/sợi bạc|0[.,]3\s*mm/i, "Cảm giác vuốt mượt và nhạy đều trên màn hình cảm ứng kể cả khi tay ra mồ hôi."],
        [/co giãn|spandex/i, "Ôm gọn đầu ngón tay, thoáng khí và không gây bí khi chiến game liên tục."],
      ],
      cooler: [
        [/sò lạnh|Peltier|nhiệt độ/i, "Hạ nhiệt nhanh vùng lưng máy, giúp duy trì FPS ổn định và hạn chế tụt sáng màn hình."],
        [/từ tính|nam châm|ngàm kẹp/i, "Lắp đặt nhanh gọn, tương thích linh hoạt nhiều dòng smartphone phổ biến hiện nay."],
      ],
      gamepad: [
        [/Hall Effect/i, "Cần analog Hall Effect chống trôi cần hiệu quả, giữ độ chính xác bền bỉ theo thời gian."],
        [/sạc xuyên thấu|đa nền tảng/i, "Thao tác bấm nảy rõ ràng, tương thích rộng và hỗ trợ chơi game thoải mái không lo gián đoạn."],
      ],
      combo: [
        [/3 sản phẩm|\+/i, "Các thiết bị được phối sẵn đồng bộ về hiệu năng lẫn thẩm mỹ, tiết kiệm chi phí hơn mua lẻ."],
        [/gaming|học tập|làm việc|livestream/i, "Sẵn sàng cắm là dùng ngay, tối ưu trải nghiệm trọn gói cho góc máy từ ngày đầu."],
      ],
    };

    const groupFallbacks = {
      keyboard: [
        "Cảm giác gõ ổn định, bố cục tối ưu diện tích giúp góc máy gọn gàng và dễ thao tác chuột hơn.",
        "Hoàn thiện chắc chắn, độ bền phím cao đáp ứng tốt cả nhu cầu học tập, làm việc lẫn giải trí.",
        "Cắm là nhận nhanh trên Windows và macOS, dễ dàng làm quen ngay từ lần sử dụng đầu tiên.",
      ],
      mouse: [
        "Form cầm cân đối, bám tay tự nhiên giúp giảm mỏi cổ tay khi sử dụng liên tục nhiều giờ.",
        "Nút bấm độ nảy rõ ràng và chân đế lướt mượt, đảm bảo độ bền ổn định theo thời gian.",
        "Tương thích tốt với Windows và macOS, cắm là dùng ngay không cần cài đặt phức tạp.",
      ],
      mousepad: [
        "Đường may bo viền chắc chắn, hạn chế bung chỉ và giữ form phẳng đẹp sau thời gian dài.",
        "Tương thích mượt mà với mọi loại mắt đọc chuột quang và laser phổ thông đến cao cấp.",
        "Dễ dàng cuộn gọn mang theo hoặc vệ sinh nhẹ bằng khăn ẩm khi cần làm sạch.",
      ],
      headset: [
        "Đệm tai mềm mại và lực kẹp vừa phải, tạo cảm giác đeo dễ chịu trong các phiên dùng dài.",
        "Hoàn thiện chắc chắn, dây dẫn và khớp nối bền bỉ cho nhu cầu nghe nhạc, học online và gaming.",
        "Tương thích rộng với PC, laptop và thiết bị di động có chuẩn kết nối tương ứng.",
      ],
      speaker: [
        "Thiết kế gọn gàng dễ bố trí hai bên màn hình mà vẫn đảm bảo độ phủ âm tốt trong phòng.",
        "Thùng loa hoàn thiện chắc chắn giúp hạn chế rung nhiễu ở mức âm lượng cao.",
        "Kết nối đơn giản, dễ tinh chỉnh âm lượng trực tiếp ngay trên mặt trước loa.",
      ],
      microphone: [
        "Thu giọng nói trong trẻo, rõ nét cho các buổi họp online, thuyết trình, podcast và stream.",
        "Kết cấu chắc chắn, dễ gắn thêm arm rời hoặc đặt gọn ngay trên bàn làm việc.",
        "Hoạt động ổn định trên Windows và macOS theo chuẩn Plug & Play tiện lợi.",
      ],
      charger: [
        "Tích hợp cơ chế bảo vệ quá nhiệt, quá dòng và ngắn mạch giúp an tâm sạc qua đêm.",
        "Thiết kế nhỏ gọn dễ bỏ túi mang đi học, đi làm hoặc công tác mà không chiếm ổ cắm.",
        "Tương thích rộng với laptop, smartphone, tablet hỗ trợ chuẩn sạc nhanh PD/QC.",
      ],
      cable: [
        "Đầu cắm gia cố chắc chắn, hạn chế gãy gập cổ cáp ở vị trí thường xuyên thao tác.",
        "Tương thích rộng rãi với các củ sạc nhanh và thiết bị dùng chuẩn kết nối tương ứng.",
        "Độ dài hợp lý giúp thao tác linh hoạt trên bàn làm việc hoặc khi mang theo di chuyển.",
      ],
      powerbank: [
        "Mạch bảo vệ nhiều lớp kiểm soát nhiệt độ và dòng sạc an toàn cho pin thiết bị.",
        "Hoàn thiện chắc chắn, bề mặt chống trầy nhẹ phù hợp mang theo trong balo hàng ngày.",
        "Sạc tương thích cho điện thoại, tai nghe, máy tính bảng và nhiều thiết bị USB-C.",
      ],
      mount: [
        "Cải thiện tư thế ngồi chuẩn công thái học, giảm mỏi cổ vai gáy khi làm việc lâu.",
        "Vật liệu hoàn thiện bền bỉ, chống oxy hóa và giữ góc setup luôn ngăn nắp, hiện đại.",
        "Lắp đặt đơn giản, tương thích hầu hết kích thước máy và mặt bàn phổ thông.",
      ],
      hub: [
        "Truyền dữ liệu nhanh chóng và ổn định, hạn chế tình trạng ngắt kết nối khi cắm nhiều thiết bị.",
        "Thiết kế mỏng nhẹ dễ mang theo cùng laptop mỏng nhẹ có ít cổng kết nối.",
        "Cắm là nhận ngay trên Windows, macOS và iPadOS hỗ trợ USB-C mà không cần driver.",
      ],
      lighting: [
        "Ánh sáng dịu mắt, độ hoàn màu cao giúp nhìn rõ chữ viết và màu sắc vật thể trên bàn.",
        "Tiết kiệm tối đa diện tích bàn nhờ cơ chế kẹp gọn phía trên viền màn hình.",
        "Lắp đặt nhanh không cần khoan đục, tương thích đa số màn hình phẳng phổ thông.",
      ],
      webcam: [
        "Tự động cân bằng sáng tốt trong điều kiện phòng học, phòng làm việc ánh sáng vừa phải.",
        "Micro thu âm tích hợp giúp trao đổi rõ ràng mà không cần thêm phụ kiện rườm rà.",
        "Tương thích trực tiếp với Zoom, Google Meet, Microsoft Teams, OBS trên Windows và macOS.",
      ],
      finger_sleeve: [
        "Chất vải bền sợi, giữ độ đàn hồi tốt và hạn chế xù lông sau nhiều lần sử dụng.",
        "Tương thích mọi màn hình cảm ứng điện dung trên smartphone và máy tính bảng.",
        "Nhỏ gọn dễ cất vào hộp hoặc túi áo để mang theo chiến game mọi lúc.",
      ],
      cooler: [
        "Vận hành êm ái, hạn chế tiếng ồn lọt vào micro khi giao tiếp voice chat cùng đồng đội.",
        "Kết cấu tản nhiệt bền bỉ, cấp nguồn tiện lợi qua củ sạc hoặc pin dự phòng USB-C.",
        "Phù hợp đa số điện thoại iOS và Android, hỗ trợ giữ hiệu năng ổn định khi chơi lâu.",
      ],
      gamepad: [
        "Báng cầm chắc tay, bố cục nút quen thuộc giúp làm quen nhanh ở nhiều thể loại game.",
        "Độ bền nút bấm và cò trigger cao, đảm bảo phản hồi đồng đều sau thời gian dài.",
        "Hỗ trợ kết nối linh hoạt, dễ dàng chuyển đổi giữa các thiết bị chơi game tương thích.",
      ],
      combo: [
        "Tiết kiệm thời gian chọn lựa với các món đã được kiểm chứng độ tương thích khi dùng chung.",
        "Tất cả sản phẩm đều là hàng mới nguyên hộp, đầy đủ phụ kiện tiêu chuẩn từ hãng.",
        "Hỗ trợ tư vấn setup và bảo hành đồng bộ từng món minh bạch tại Đức Anh Tech.",
      ],
    };

    const selected = [];
    const pushUnique = (text) => {
      if (!text || selected.length >= 4) return;
      if (selected.includes(text)) return;
      if (isSimilarToDescription(text, description)) return;
      selected.push(text);
    };

    for (const [pattern, benefit] of featureBenefits[group] || []) {
      if (find(pattern)) pushUnique(benefit);
    }
    for (const fallback of groupFallbacks[group] || [
      "Trải nghiệm sử dụng ổn định, tối ưu sự tiện lợi cho góc học tập và làm việc hàng ngày.",
      "Chất lượng hoàn thiện tốt, độ bền cao và dễ dàng vệ sinh bảo quản trong quá trình dùng.",
      "Tương thích rộng với các thiết bị phổ thông, lắp đặt và sử dụng nhanh chóng.",
    ]) {
      if (selected.length >= 3) break;
      pushUnique(fallback);
    }

    const warrantyBullet = /^7 ngày$/i.test(policyText)
      ? "Bao test 7 ngày với lỗi ngoại quan hoặc đường may."
      : "Xem thời hạn bảo hành và điều kiện đổi trả trước khi đặt.";
    if (selected.length < 4) pushUnique(warrantyBullet);

    return selected.slice(0, 4);
  }

  function getDetailBoxItems(product, group, name, description, rows) {
    const explicit = getDetailTextList(product.box_contents);
    if (explicit.length) return explicit;

    const fullText = `${name}\n${description}\n${Array.from(rows.values(), (r) => r.join(" ")).join("\n")}`;
    const items = [];
    const addItem = (item) => {
      const clean = String(item || "").trim();
      if (clean && !items.some((existing) => normalizeCompareText(existing) === normalizeCompareText(clean))) {
        items.push(clean);
      }
    };

    if (group.key === "combo") {
      const parts = (rows.get("thành phần")?.[1] || "").split(/\s+\+\s+/).filter(Boolean);
      if (parts.length) {
        parts.forEach((part) => addItem(part));
      } else {
        for (const [label, value] of rows.values()) {
          if (/^thành phần\s*\d+/i.test(label)) addItem(value);
        }
      }
      if (!items.length) addItem(name);
      addItem("Đầy đủ cáp, đầu thu & phụ kiện nguyên hộp của từng sản phẩm");
      addItem("Sách hướng dẫn sử dụng & thẻ bảo hành Đức Anh Tech");
      return items;
    }

    const isWireless = /không dây|wireless|bluetooth|2[.,]4\s*g|lightspeed|3\s*(?:mode|chế độ)/i.test(fullText);
    const usesDisposableBattery = /\bpin\s*(?:AA|AAA)\b|\b2 viên AAA\b/i.test(fullText);

    switch (group.key) {
      case "keyboard":
        addItem(`Bàn phím cơ ${product.model || product.brand || ""}`.trim());
        if (isWireless && /2[.,]4\s*g|3\s*(?:mode|chế độ)|receiver|lightspeed/i.test(fullText)) {
          addItem("Đầu thu USB 2.4 GHz");
        }
        if (usesDisposableBattery) {
          addItem("Pin đi kèm theo hộp sản phẩm");
        } else if (/usb-c|type-c/i.test(fullText) || isWireless) {
          addItem("Cáp kết nối & sạc USB-C");
        } else {
          addItem("Cáp kết nối USB gắn liền chống nhiễu");
        }
        addItem(/hot[- ]?swap/i.test(fullText) ? "Dụng cụ tháo keycap & switch (Puller)" : "Dụng cụ tháo keycap (Keycap Puller)");
        addItem("Sách hướng dẫn sử dụng & thẻ bảo hành");
        break;

      case "mouse":
        addItem(`Chuột ${isWireless ? "không dây" : "có dây"} ${product.model || ""}`.trim());
        if (isWireless) {
          addItem(/bolt/i.test(fullText) ? "Đầu thu USB Logi Bolt" : "Đầu thu USB không dây 2.4 GHz");
          if (usesDisposableBattery) {
            addItem("Pin AA đi kèm trong hộp");
          } else {
            addItem("Cáp sạc & kết nối USB-C");
          }
        } else {
          addItem("Cáp USB gắn liền độ bền cao");
          addItem("Tài liệu thông số & hướng dẫn thiết lập");
        }
        addItem("Sách hướng dẫn sử dụng & thẻ bảo hành");
        break;

      case "mousepad":
        addItem(name.replace(/\s*\([^)]*\)$/, ""));
        addItem("Hộp đựng / ống cuộn bảo vệ chống gãy nếp");
        addItem("Hướng dẫn vệ sinh & bảo quản bề mặt");
        break;

      case "headset":
        if (/nhét tai|in-ear|earbuds|\biem\b|tws|true wireless/i.test(fullText)) {
          addItem("Tai nghe nhét tai chính hãng");
          addItem("Bộ nút đệm tai silicone nhiều kích cỡ (S / M / L)");
          addItem(/hộp|túi/i.test(fullText) ? "Hộp / túi đựng bảo quản tai nghe" : "Kẹp áo / túi bảo quản đi kèm");
          addItem("Sách hướng dẫn sử dụng & thẻ bảo hành");
        } else {
          addItem("Tai nghe chụp tai kèm đệm tai êm ái");
          if (isWireless) {
            addItem("Đầu thu USB không dây 2.4 GHz");
            addItem("Cáp sạc USB-C");
          } else {
            addItem(/micro|mic/i.test(fullText) ? "Micro lọc tạp âm & dây kết nối âm thanh" : "Cáp kết nối âm thanh 3.5 mm");
            addItem("Bộ chia cổng / phụ kiện đi kèm (tùy phiên bản)");
          }
          addItem("Sách hướng dẫn sử dụng & thẻ bảo hành");
        }
        break;

      case "microphone":
        addItem("Micro thu âm Dynamic");
        addItem("Chân đế để bàn & mút lọc gió gắn sẵn");
        addItem("Cáp kết nối USB-C sang USB-A");
        addItem("Sách hướng dẫn sử dụng & thẻ bảo hành");
        break;

      case "speaker":
        addItem("Cặp loa kiểm âm (Loa chính & Loa phụ)");
        addItem("Dây nối hai loa & cáp âm thanh 3.5 mm / RCA");
        addItem("Dây nguồn AC tiêu chuẩn");
        addItem("Sách hướng dẫn sử dụng & thẻ bảo hành");
        break;

      case "charger":
        addItem("Củ sạc nhanh chính hãng nguyên seal");
        addItem("Hộp đựng bảo vệ từ nhà sản xuất");
        addItem("Tài liệu hướng dẫn an toàn & thông số nguồn");
        addItem("Thẻ bảo hành chính hãng");
        break;

      case "cable":
        addItem(/chuyển|2-in-1/i.test(fullText) ? "Cáp chuyển đổi 2-in-1" : "Cáp sạc nhanh chính hãng");
        addItem("Dây đai quấn cáp gọn gàng");
        addItem("Hộp đựng chính hãng");
        addItem("Sách hướng dẫn & thẻ bảo hành");
        break;

      case "powerbank":
        addItem("Pin sạc dự phòng chính hãng");
        addItem(/tích hợp.*cáp|cáp tích hợp/i.test(fullText) ? "Cáp sạc USB-C tích hợp sẵn trên thân pin" : "Cáp sạc nhanh USB-C to C đi kèm");
        addItem("Sách hướng dẫn sử dụng & lưu ý an toàn bay");
        addItem("Thẻ bảo hành chính hãng");
        break;

      case "mount":
        if (/giá treo màn hình|arm|piston/i.test(fullText)) {
          addItem("Tay nâng màn hình trợ lực");
          addItem("Bộ ngàm kẹp bàn & bộ gắn khoan lỗ");
          addItem("Bộ ốc vít chuẩn VESA & lục giác lắp đặt");
          addItem("Sách hướng dẫn lắp đặt & thẻ bảo hành");
        } else if (/kệ màn hình|desk shelf/i.test(fullText)) {
          addItem("Mặt kệ màn hình gỗ hoàn thiện");
          addItem("Bộ chân đế & ốc vít cố định");
          addItem("Đệm chống trượt bảo vệ mặt bàn");
          addItem("Hướng dẫn lắp ráp & bảo quản");
        } else {
          addItem(name.match(/^(?:giá đỡ laptop|đế dựng dọc laptop)/i)?.[0] || "Giá đỡ laptop");
          addItem(/gấp gọn|túi nhung/i.test(fullText) ? "Túi nhung đựng chống trầy khi di chuyển" : "Lục giác tinh chỉnh độ rộng khe giữ");
          addItem("Đệm silicone chống trượt lắp sẵn");
          addItem("Sách hướng dẫn sử dụng & thẻ bảo hành");
        }
        break;

      case "hub":
        addItem("Hub chuyển đổi đa cổng");
        addItem("Cáp USB-C gắn liền chống nhiễu");
        addItem("Hộp đựng bảo vệ chính hãng");
        addItem("Sách hướng dẫn sử dụng & thẻ bảo hành");
        break;

      case "lighting":
        addItem("Thanh đèn treo màn hình chống chói");
        addItem("Ngàm kẹp đối trọng gắn màn hình");
        addItem("Núm điều khiển không dây & cáp nguồn USB-C");
        addItem("Sách hướng dẫn sử dụng & thẻ bảo hành");
        break;

      case "webcam":
        addItem("Webcam Full HD kèm ngàm kẹp màn hình");
        if (/tripod/i.test(fullText)) addItem("Chân máy Tripod để bàn đi kèm");
        addItem("Cáp kết nối USB gắn liền");
        addItem("Sách hướng dẫn sử dụng & thẻ bảo hành");
        break;

      case "finger_sleeve":
        addItem(`Bộ bao ngón tay sợi bạc${rows.has("đóng gói") ? ` (${rows.get("đóng gói")[1]})` : ""}`);
        addItem("Túi / hộp bảo quản chống ẩm");
        addItem("Hướng dẫn vệ sinh sợi bạc bền lâu");
        break;

      case "cooler":
        addItem("Quạt tản nhiệt sò lạnh");
        addItem("Cáp cấp nguồn USB-C");
        if (/từ tính|nam châm/i.test(fullText)) addItem("Miếng dán từ tính tản nhiệt");
        if (/ngàm kẹp/i.test(fullText) || !/từ tính|nam châm/i.test(fullText)) addItem("Ngàm kẹp điện thoại chống trầy");
        addItem("Sách hướng dẫn sử dụng & thẻ bảo hành");
        break;

      case "gamepad":
        addItem("Tay cầm chơi game chính hãng");
        if (/kẹp điện thoại|galileo/i.test(fullText)) {
          addItem("Bộ núm joystick thay thế nhiều kích cỡ");
          addItem("Đệm cao su bảo vệ viền điện thoại");
        } else {
          addItem("Đầu thu USB không dây 2.4 GHz");
          addItem("Cáp sạc & kết nối USB-C");
        }
        addItem("Sách hướng dẫn sử dụng & thẻ bảo hành");
        break;

      default:
        addItem(name);
        addItem("Phụ kiện tiêu chuẩn đi kèm từ nhà sản xuất");
        addItem("Sách hướng dẫn sử dụng");
        addItem("Thẻ bảo hành chính hãng Đức Anh Tech");
        break;
    }

    return items.slice(0, 5);
  }

  const DETAIL_EXTENDED_DEFAULTS = {
    keyboard: {
      material: "Nhựa ABS cao cấp / Khung gia cố chắc chắn",
      weight: "Khoảng 700 – 1.200 g (tùy phiên bản)",
      compatibility: "Windows, macOS (cắm là nhận)",
    },
    mouse: {
      material: "Nhựa ABS nhám chống bám mồ hôi, feet PTFE",
      weight: "Thiết kế tối ưu trọng lượng, cân bằng tâm chuột",
      compatibility: "Windows, macOS, Linux",
    },
    mousepad: {
      material: "Vải dệt mật độ cao & đế cao su tự nhiên",
      weight: "Mỏng nhẹ, dễ cuộn gọn mang theo",
      compatibility: "Mọi mắt đọc chuột quang & laser",
    },
    headset: {
      material: "Nhựa ABS cao cấp, đệm tai mềm êm ái",
      weight: "Tối ưu phân bổ lực đeo nhẹ đầu",
      compatibility: "PC, Laptop, thiết bị di động hỗ trợ cổng tương ứng",
    },
    speaker: {
      material: "Thùng gỗ MDF giảm cộng hưởng âm",
      weight: "Đầm chắc, chống rung trên mặt bàn",
      compatibility: "PC, Laptop, điện thoại, soundcard (3.5mm / RCA / TRS)",
    },
    microphone: {
      material: "Kim loại & nhựa ABS bền bỉ",
      weight: "Chân đế đầm chắc chống rung",
      compatibility: "Windows, macOS, máy thu âm hỗ trợ USB / XLR",
    },
    charger: {
      material: "Nhựa PC chống cháy cao cấp",
      weight: "Nhỏ gọn, tiện mang theo trong balo",
      compatibility: "Laptop, điện thoại, máy tính bảng hỗ trợ sạc nhanh PD / QC",
    },
    cable: {
      material: "Lõi đồng dẫn điện ổn định, vỏ bện chống rối",
      weight: "Nhẹ, dẻo dai, dễ cuộn gọn",
      compatibility: "Thiết bị & củ sạc chuẩn USB-C / PD tương ứng",
    },
    powerbank: {
      material: "Vỏ nhựa PC chống cháy chịu lực",
      weight: "Gọn nhẹ, đạt chuẩn an toàn mang lên máy bay",
      compatibility: "Điện thoại, máy tính bảng, laptop hỗ trợ USB-C PD",
    },
    mount: {
      material: "Hợp kim nhôm / thép sơn tĩnh điện bền bỉ",
      weight: "Chịu tải ổn định, đệm chống trượt bảo vệ thiết bị",
      compatibility: "Phù hợp đa số bàn làm việc & thiết bị phổ thông",
    },
    hub: {
      material: "Vỏ hợp kim nhôm tản nhiệt nhanh",
      weight: "Mỏng nhẹ, dễ bỏ túi cùng laptop",
      compatibility: "Windows, macOS, iPadOS có cổng USB-C",
    },
    lighting: {
      material: "Hợp kim nhôm sơn mờ chống bám vân tay",
      weight: "Đối trọng cân bằng, không gây nghiêng màn hình",
      compatibility: "Đa số màn hình máy tính phẳng phổ thông",
    },
    webcam: {
      material: "Nhựa ABS cao cấp, ống kính quang học",
      weight: "Nhẹ gọn, kẹp chắc trên viền màn hình",
      compatibility: "Windows, macOS, Zoom, Meet, Teams, OBS",
    },
    finger_sleeve: {
      material: "Vải sợi bạc dẫn điện pha spandex co giãn",
      weight: "Siêu nhẹ, thoáng khí không gây bí ngón tay",
      compatibility: "Mọi màn hình cảm ứng điện dung iOS & Android",
    },
    cooler: {
      material: "Nhựa ABS & tấm dẫn nhiệt hợp kim",
      weight: "Nhẹ gọn, không gây nặng tay khi chơi game",
      compatibility: "Hầu hết smartphone iOS & Android",
    },
    gamepad: {
      material: "Nhựa ABS nhám công thái học chống trượt",
      weight: "Cân đối tay cầm, thoải mái khi chơi dài giờ",
      compatibility: "PC, Android, iOS (tùy chuẩn kết nối)",
    },
    combo: {
      material: "Đồng bộ chính hãng từ từng thương hiệu",
      weight: "Đóng gói nguyên hộp từng sản phẩm",
      compatibility: "PC, Laptop hoặc Smartphone theo từng nhóm combo",
    },
  };

  function getProductDetailInfo(product, sku) {
    const name = detailSpecValue(product.name);
    const description = detailSpecValue(product.description);
    const group = product.category === "chuot-lot-chuot" && /^(?:lót chuột|deskmat|mousepad)\b/i.test(name)
      ? { key: "mousepad", label: "Lót chuột" }
      : getProductCompareGroup(product);
    const tags = [...new Set([product.highlights, product.specs, product.specifications, product.features].flatMap(getDetailTextList))]
      .filter((tag) => !/^([^:]+):\s+\S/.test(tag));
    const rows = new Map();
    const specKey = (label) => {
      const key = label.toLowerCase().replace(/[\s_-]/g, "");
      return Object.hasOwn(DETAIL_SPEC_ALIASES, key) ? DETAIL_SPEC_ALIASES[key] : normalizeCompareText(label);
    };
    const add = (label, value) => {
      const cleanLabel = detailSpecValue(label);
      const cleanValue = detailSpecValue(value);
      if (cleanLabel && cleanValue && !rows.has(specKey(cleanLabel))) rows.set(specKey(cleanLabel), [cleanLabel, cleanValue]);
    };

    for (const field of [product.specifications, product.specs]) {
      for (const [label, value] of getDetailSpecEntries(readDetailField(field))) add(label, value);
    }
    const facts = [description, name, ...tags, ...[product.features, product.tags].flatMap((field) =>
      getDetailSpecEntries(readDetailField(field)).filter(([, value]) => value !== false).map(([label, value]) => `${label} ${detailSpecValue(value)}`)
    ), ...Array.from(rows.values(), (row) => row.join(" "))];
    const find = (pattern) => {
      for (const fact of facts) {
        const match = fact.match(pattern);
        if (match) return match[0];
      }
      return "";
    };
    const extract = (rules) => {
      for (const [label, pattern] of rules) add(label, find(pattern));
    };

    if (group.key === "combo") {
      add("Thành phần", name.match(/\(([^()]+)\)\s*$/)?.[1]);
    } else {
      add("Thương hiệu", product.brand || name.match(DETAIL_BRANDS)?.[0]);
      if (group.key === "charger") {
        const portCount = /\b\d+\s*cổng(?:\s*sạc)?/i;
        add("Số cổng", name.match(portCount)?.[0] || find(portCount));
      }
      if (group.key === "cooler") {
        add("Kiểu gắn", name.match(/ngàm kẹp\s*&\s*từ tính|hít nam châm(?:\s+MagSafe)?/i)?.[0]
          || find(/ngàm kẹp|hít nam châm|từ tính/i));
      }
      extract(DETAIL_SPEC_RULES[group.key] || []);
      const mode = name.match(/\b[23]\s*Mode\b/i)?.[0] || find(/\b[23]\s*(?:Mode\b|chế độ kết nối)/i);
      const bluetooth = find(/\bBluetooth(?:\s+\d+(?:\.\d+)?)?/i);
      const wireless = find(/\b(?:Wireless\s+)?2[.,]4\s*GHz\b|Lightspeed/i);
      const wired = find(/có dây/i);
      const ports = [
        /Type-C\s+to\s+C\b|(?:USB|Type)[ -]C\b/i, /\bUSB-A\b/i,
        /\b3[.,]5\s*mm(?:\s+(?:chữ )?L\b)?/i, /\bOptical\b/i, /\bRCA\b/i, /\bSub-Out\b/i,
        /USB\s*\/\s*XLR/i,
      ].map(find).filter(Boolean);
      add("Kết nối", [mode, bluetooth, wireless, wired].filter(Boolean).join(" · ")
        || (["keyboard", "mouse", "headset", "speaker", "gamepad"].includes(group.key) ? name.match(/không dây/i)?.[0] : ""));
      add("Cổng / Đầu nối", find(/\b\d+\s*cổng USB-C\s*\+\s*\d+\s*(?:cổng\s+)?USB-A\b/i) || ports.join(" · "));
      extract([
        ["Đèn LED", /\b(?:LED\s+)?RGB\b|LED Rainbow/i],
        ["Chất liệu", /(?:(?:khung )?vỏ\s+)?nhôm CNC(?:\s+6063)?|hợp kim nhôm|vỏ hợp kim(?: đúc)?|(?:vỏ\s+)?gỗ (?:Óc Chó|Plywood)|vỏ gỗ/i],
        ["Công suất", /\b\d+\s*W(?:\s+RMS)?\b/i],
        ["Chuẩn sạc", /\bPD\s*\/\s*QC\b|\bPD\b|\bPPS\b/i],
        ["Dung lượng pin", /\b[\d.,]+\s*mAh\b/i],
        ["Thời lượng pin", /(?<![\w.,])\d+(?:[.,]\d+)?\s*(?:giờ|h)(?![\p{L}\p{N}])/iu],
        ["Trọng lượng", /(?<![\w.,])\d+(?:[.,]\d+)?\s*g\b/],
        ["Tần số quét", /\b\d+\s*Hz\b/i],
        ["Công nghệ", /Rapid Trigger/i],
      ]);
    }
    const remaining = tags.filter((tag) => {
      const text = normalizeCompareText(tag);
      return !Array.from(rows.values()).some((row) => normalizeCompareText(row.join(" ")).includes(text));
    });
    add("Đặc điểm", remaining.join(" · "));

    // Bổ sung thông số mở rộng để khi bấm "Xem thêm thông số" luôn có ít nhất 3-4 dòng hữu ích
    const defaults = DETAIL_EXTENDED_DEFAULTS[group.key] || {
      material: "Hoàn thiện chính hãng theo tiêu chuẩn nhà sản xuất",
      weight: "Gọn nhẹ, dễ bố trí trên bàn làm việc",
      compatibility: "Tương thích các thiết bị phổ thông",
    };
    add("Chất liệu", defaults.material);
    add("Trọng lượng", defaults.weight);
    add("Tương thích", defaults.compatibility);
    add("Danh mục", product.category_name || group.label);
    add("Mã sản phẩm", sku);
    add("Tình trạng", "Mới 100%, nguyên hộp chính hãng");
    const policy = getDetailPolicy(product);
    if (product.warranty || product.component_ids?.length) {
      rows.delete("bảo hành");
      rows.delete("bao test");
    }
    if (!rows.has("bảo hành") && !rows.has("bao test")) add(policy.label, policy.term);
    const effectivePolicy = rows.get("bảo hành")?.[1] || rows.get("bao test")?.[1] || policy.term;

    return {
      description,
      rows: Array.from(rows.values()),
      highlights: getDetailHighlights(group.key, find, tags, getDetailTextList(product.use_cases), description, rows, effectivePolicy),
      boxItems: getDetailBoxItems(product, group, name, description, rows),
    };
  }

  function renderProductInfo(container, product, sku) {
    const template = document.getElementById("detailProductInfoTemplate");
    if (!template) return;
    const section = template.content.cloneNode(true);
    const { description, rows, highlights, boxItems } = getProductDetailInfo(product, sku);
    const renderRows = (items) => items.map(([label, value]) =>
      `<tr><th scope="row">${escapeHtml(label)}</th><td>${escapeHtml(value)}</td></tr>`
    ).join("");
    const renderList = (items) => items.map((item) => `<li>${escapeHtml(item)}</li>`).join("");
    const descriptionEl = section.querySelector(".detail-info-description");
    descriptionEl.textContent = description;
    descriptionEl.hidden = !description;
    const highlightsEl = section.querySelector(".detail-info-highlights");
    highlightsEl.innerHTML = renderList(highlights);
    highlightsEl.hidden = !highlights.length;
    section.querySelector(".detail-box-items").innerHTML = renderList(boxItems);
    section.querySelector("[data-detail-specs]").innerHTML = renderRows(rows.slice(0, DETAIL_SPEC_LIMIT));

    const extra = section.querySelector("#detailExtraSpecs");
    const toggle = section.querySelector(".detail-spec-toggle");
    extra.innerHTML = renderRows(rows.slice(DETAIL_SPEC_LIMIT));
    toggle.hidden = rows.length <= DETAIL_SPEC_LIMIT;
    toggle.addEventListener("click", () => {
      const expanded = extra.hidden;
      extra.hidden = !expanded;
      toggle.setAttribute("aria-expanded", String(expanded));
      toggle.querySelector("span").textContent = expanded ? "Thu gọn" : "Xem thêm thông số";
    });
    container.querySelector("#detailReviewsSection").before(section);
  }

  function renderCompareBtnContent(isCompared) {
    return `<i data-lucide="${isCompared ? "check" : "scale"}" width="15" height="15" aria-hidden="true"></i>
      <span>${isCompared ? "Đã chọn so sánh" : "So sánh AI"}</span>`;
  }

  let galleryLightboxBound = false;

  function syncLightboxView() {
    const imgs = state.detailModal.images || [];
    const idx = state.detailModal.imageIndex || 0;
    const lbImg = document.getElementById("lightboxImg");
    const lbCounter = document.getElementById("lightboxCounter");
    const lbPrev = document.getElementById("lightboxPrevBtn");
    const lbNext = document.getElementById("lightboxNextBtn");
    const hasMulti = imgs.length >= 2;

    if (lbImg) {
      const src = imgs[idx] || getProductFallbackImg(state.detailModal.productName, state.detailModal.productCategory);
      lbImg.onerror = () => {
        lbImg.onerror = null;
        lbImg.src = getProductFallbackImg(state.detailModal.productName, state.detailModal.productCategory);
      };
      lbImg.src = src;
      lbImg.alt = state.detailModal.productName || "Ảnh sản phẩm";
    }
    if (lbCounter) {
      lbCounter.textContent = imgs.length ? `${idx + 1}/${imgs.length}` : "1/1";
      lbCounter.style.display = hasMulti ? "" : "none";
    }
    if (lbPrev) lbPrev.style.display = hasMulti ? "" : "none";
    if (lbNext) lbNext.style.display = hasMulti ? "" : "none";
  }

  function openGalleryLightbox() {
    const lb = document.getElementById("galleryLightbox");
    if (!lb) return;
    initGalleryLightboxOnce();
    syncLightboxView();
    lb.classList.add("open");
    lb.setAttribute("aria-hidden", "false");
  }

  function closeGalleryLightbox() {
    const lb = document.getElementById("galleryLightbox");
    if (!lb) return;
    lb.classList.remove("open");
    lb.setAttribute("aria-hidden", "true");
  }

  function initGalleryLightboxOnce() {
    if (galleryLightboxBound) return;
    galleryLightboxBound = true;

    const lb = document.getElementById("galleryLightbox");
    document.getElementById("lightboxCloseBtn")?.addEventListener("click", closeGalleryLightbox);
    document.getElementById("lightboxPrevBtn")?.addEventListener("click", (e) => {
      e.stopPropagation();
      state.detailModal.setGalleryIndex?.((state.detailModal.imageIndex || 0) - 1);
    });
    document.getElementById("lightboxNextBtn")?.addEventListener("click", (e) => {
      e.stopPropagation();
      state.detailModal.setGalleryIndex?.((state.detailModal.imageIndex || 0) + 1);
    });
    lb?.addEventListener("click", (e) => {
      if (e.target === lb) closeGalleryLightbox();
    });

    document.addEventListener("keydown", (e) => {
      if (document.getElementById("reviewPlayer")?.open) return;
      const lightboxOpen = Boolean(lb && lb.classList.contains("open"));

      if (lightboxOpen) {
        if (e.key === "ArrowLeft" && (state.detailModal.images || []).length >= 2) {
          e.preventDefault();
          state.detailModal.setGalleryIndex?.((state.detailModal.imageIndex || 0) - 1);
        } else if (e.key === "ArrowRight" && (state.detailModal.images || []).length >= 2) {
          e.preventDefault();
          state.detailModal.setGalleryIndex?.((state.detailModal.imageIndex || 0) + 1);
        }
        return;
      }

      const page = document.getElementById("productDetailPage");
      if (!page?.classList.contains("open") || !page.contains(document.activeElement)) return;
      const tag = (document.activeElement?.tagName || "").toUpperCase();
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || document.activeElement?.isContentEditable) {
        return;
      }
      if ((state.detailModal.images || []).length < 2) return;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        state.detailModal.setGalleryIndex?.((state.detailModal.imageIndex || 0) - 1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        state.detailModal.setGalleryIndex?.((state.detailModal.imageIndex || 0) + 1);
      }
    });
  }

  const DEFAULT_SEO = {
    title: "Đức Anh Tech — Phụ Kiện Công Nghệ, Gear Gaming & Setup AI Thủ Đức",
    description: "Đức Anh Tech — Bàn phím cơ, chuột gaming, âm thanh, sạc nhanh GaN, phụ kiện setup tối giản. Giao 2H tùy khu vực TP.HCM & trải nghiệm trực tiếp tại Cửa hàng Thủ Đức.",
    image: "/store/images/banner-phim-co.jpg",
  };

  let detailPageSession = null;
  let detailRequest = null;

  function usesCleanProductUrls() {
    return location.protocol !== "file:" && location.pathname.startsWith("/store/");
  }

  function slugifyProductName(name) {
    return String(name || "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "san-pham";
  }

  function getProductDetailUrl(productOrId) {
    const product = typeof productOrId === "object" && productOrId
      ? productOrId
      : state.productCacheById.get(Number(productOrId));
    const productId = Number(product?.id ?? productOrId);
    if (!usesCleanProductUrls()) return `#san-pham-${productId}`;
    if (typeof product?.url === "string" && product.url.startsWith("/store/san-pham/")) {
      return product.url;
    }
    if (product?.name) {
      return `/store/san-pham/${slugifyProductName(product.name)}-${productId}`;
    }
    return `/store/san-pham/${productId}`;
  }

  function getProductIdFromLocation() {
    const pathMatch = /^\/store\/san-pham\/(?:.+-)?(\d+)\/?$/.exec(location.pathname);
    if (pathMatch) {
      const id = Number(pathMatch[1]);
      if (Number.isSafeInteger(id) && id > 0) return id;
    }
    const hashId = Number(/^#san-pham-(\d+)$/.exec(location.hash)?.[1]);
    return Number.isSafeInteger(hashId) && hashId > 0 ? hashId : null;
  }

  function upsertHeadMeta(selector, attrName, attrValue, content) {
    let el = document.head.querySelector(selector);
    if (!el) {
      el = document.createElement("meta");
      el.setAttribute(attrName, attrValue);
      document.head.appendChild(el);
    }
    el.setAttribute("content", content);
  }

  function upsertCanonicalLink(href) {
    let link = document.head.querySelector('link[rel="canonical"]');
    if (!link) {
      link = document.createElement("link");
      link.setAttribute("rel", "canonical");
      document.head.appendChild(link);
    }
    link.setAttribute("href", href);
  }

  function resolveSeoImageUrl(rawImage) {
    const raw = String(rawImage || "").trim();
    if (!raw) return usesCleanProductUrls() ? `${location.origin}${DEFAULT_SEO.image}` : DEFAULT_SEO.image;
    if (/^https?:\/\//i.test(raw)) return raw;
    if (raw.startsWith("/")) return location.origin && location.protocol !== "file:" ? `${location.origin}${raw}` : raw;
    if (usesCleanProductUrls()) return `${location.origin}/store/${raw.replace(/^\.\//, "")}`;
    return raw;
  }

  function syncDocumentSeo(product) {
    const cleanUrls = usesCleanProductUrls();
    const homeHref = cleanUrls ? `${location.origin}/store/` : location.href.split("#")[0];
    if (!product) {
      document.title = DEFAULT_SEO.title;
      upsertHeadMeta('meta[name="description"]', "name", "description", DEFAULT_SEO.description);
      upsertCanonicalLink(homeHref);
      upsertHeadMeta('meta[property="og:type"]', "property", "og:type", "website");
      upsertHeadMeta('meta[property="og:title"]', "property", "og:title", DEFAULT_SEO.title);
      upsertHeadMeta('meta[property="og:description"]', "property", "og:description", DEFAULT_SEO.description);
      upsertHeadMeta('meta[property="og:url"]', "property", "og:url", homeHref);
      upsertHeadMeta('meta[property="og:image"]', "property", "og:image", resolveSeoImageUrl(DEFAULT_SEO.image));
      upsertHeadMeta('meta[name="twitter:title"]', "name", "twitter:title", DEFAULT_SEO.title);
      upsertHeadMeta('meta[name="twitter:description"]', "name", "twitter:description", DEFAULT_SEO.description);
      upsertHeadMeta('meta[name="twitter:image"]', "name", "twitter:image", resolveSeoImageUrl(DEFAULT_SEO.image));
      return;
    }

    const sku = detailSpecValue(product.sku) || `DAT-${String(product.id || 0).padStart(2, "0")}`;
    const priceText = formatVND(product.price);
    const title = `${product.name} (${sku}) — ${priceText} | Đức Anh Tech`;
    const policy = getDetailPolicy(product);
    const descParts = [
      String(product.description || "").trim() || (Array.isArray(product.specs) ? product.specs.slice(0, 3).join(", ") : ""),
      `Giá ${priceText}${policy?.title ? `, ${policy.title}` : ""} tại Đức Anh Tech Thủ Đức.`,
    ].filter(Boolean);
    const rawDesc = descParts.join(" ").replace(/\s+/g, " ").trim();
    const description = rawDesc.length > 160 ? `${rawDesc.slice(0, 159).replace(/\s+\S*$/, "")}…` : rawDesc;
    const productUrl = getProductDetailUrl(product);
    const canonicalHref = cleanUrls ? `${location.origin}${productUrl}` : new URL(productUrl, location.href).href;
    const imageUrl = resolveSeoImageUrl(product.image || product.image_url || product.images?.[0]);

    if (cleanUrls && detailPageSession && location.pathname !== productUrl) {
      history.replaceState(history.state, "", productUrl);
    }

    document.title = title;
    upsertHeadMeta('meta[name="description"]', "name", "description", description);
    upsertCanonicalLink(canonicalHref);
    upsertHeadMeta('meta[property="og:type"]', "property", "og:type", "product");
    upsertHeadMeta('meta[property="og:title"]', "property", "og:title", title);
    upsertHeadMeta('meta[property="og:description"]', "property", "og:description", description);
    upsertHeadMeta('meta[property="og:url"]', "property", "og:url", canonicalHref);
    upsertHeadMeta('meta[property="og:image"]', "property", "og:image", imageUrl);
    upsertHeadMeta('meta[name="twitter:title"]', "name", "twitter:title", title);
    upsertHeadMeta('meta[name="twitter:description"]', "name", "twitter:description", description);
    upsertHeadMeta('meta[name="twitter:image"]', "name", "twitter:image", imageUrl);
  }

  function setProductDetailOpen(page, isOpen) {
    page.classList.toggle("open", isOpen);
    document.body.classList.toggle("product-detail-open", isOpen);
    page.dispatchEvent(new Event("detailvisibilitychange"));
    syncStorePageInert();
    syncPageScrollLock();
  }

  function syncStorePageInert() {
    const detail = document.getElementById("productDetailPage");
    const detailOpen = detail.classList.contains("open");
    const compareOpen = !document.getElementById("aiCompareModal").hidden;
    detail.inert = !detailOpen || compareOpen;
    document.querySelectorAll("#siteHeaderWrap, #top, .site-footer").forEach((element) => {
      element.inert = detailOpen || compareOpen;
    });
    document.getElementById("compareFloatingBar").inert = compareOpen;
    document.querySelectorAll(".floating-actions").forEach((element) => {
      element.inert = compareOpen;
    });
  }

  function closeProductDetail(afterClose) {
    if (!detailPageSession || detailPageSession.closing) return;
    detailPageSession.closing = true;
    detailPageSession.afterClose = afterClose;
    history.back();
  }

  function syncProductDetailHistory() {
    const productId = getProductIdFromLocation();
    if (productId && history.state?.productDetail) {
      if (detailPageSession && state.detailModal.productId === productId) return;
      renderProductDetailPage(productId);
      return;
    }
    if (!detailPageSession) return;

    const { scrollY, trigger, afterClose } = detailPageSession;
    const page = document.getElementById("productDetailPage");
    const returnFocus = page.contains(document.activeElement) || document.activeElement === document.body;
    detailPageSession = null;
    detailRequest?.abort();
    closeGalleryLightbox();
    document.getElementById("reviewPlayer")?.close();
    setProductDetailOpen(page, false);
    syncDocumentSeo(null);

    // Wait for history traversal to restore scroll before opening the next dialog.
    setTimeout(() => {
      if (detailPageSession) return;
      window.scrollTo({ top: scrollY, behavior: "instant" });
      if (afterClose) afterClose();
      else if (returnFocus) trigger?.focus({ preventScroll: true });
    }, 0);
  }

  function initProductDetailPage() {
    document.getElementById("detailBackBtn")?.addEventListener("click", () => closeProductDetail());
    document.getElementById("detailCloseBtn")?.addEventListener("click", () => closeProductDetail());
    document.getElementById("detailCartBtn")?.addEventListener("click", openCartDrawer);
    document.getElementById("detailBreadcrumb")?.addEventListener("click", (event) => {
      const crumb = event.target.closest("[data-detail-category]");
      if (crumb) closeProductDetail(() => filterByCategoryAndScroll(crumb.dataset.detailCategory));
    });
    window.addEventListener("popstate", syncProductDetailHistory);

    const productId = getProductIdFromLocation();
    if (!productId) return;
    if (!history.state?.productDetail) {
      const homeUrl = usesCleanProductUrls()
        ? "/store/"
        : (() => { const u = new URL(location.href); u.hash = ""; return u; })();
      history.replaceState(history.state, "", homeUrl);
    }
    openProductDetail(productId);
  }

  function openProductDetail(productId, chatEventId) {
    productId = Number(productId);
    if (!Number.isSafeInteger(productId) || productId <= 0 || detailPageSession?.closing) return;
    const fromCompare = Boolean(history.state?.compareView);
    if (fromCompare && compareSession?.closing) return;
    if (fromCompare || getProductIdFromLocation() !== productId || !history.state?.productDetail) {
      const historyState = { ...history.state, productDetail: { scrollY: detailPageSession?.scrollY ?? window.scrollY } };
      const url = getProductDetailUrl(productId);
      delete historyState.compareView;
      if (detailPageSession && !fromCompare) history.replaceState(historyState, "", url);
      else history.pushState(historyState, "", url);
    }
    if (fromCompare) hideComparePage();
    const rendered = renderProductDetailPage(productId, chatEventId);
    if (fromCompare) document.getElementById("detailBackBtn").focus({ preventScroll: true });
    return rendered;
  }
  window.openProductDetail = openProductDetail;

  function renderProductDetailBreadcrumb(product) {
    const breadcrumb = document.getElementById("detailBreadcrumb");
    const name = escapeHtml(product?.name || "Chi tiết sản phẩm");
    const category = product?.category;
    breadcrumb.innerHTML = `
      <button type="button" class="bc-item" data-detail-category="all">Trang chủ</button>
      <span class="bc-sep" aria-hidden="true">/</span>
      ${category ? `
        <button type="button" class="bc-cat" data-detail-category="${escapeHtml(category)}" title="${escapeHtml(product.category_name || category)}">
          ${escapeHtml(product.category_name || category)}
        </button>
        <span class="bc-sep" aria-hidden="true">/</span>
      ` : ""}
      <span class="bc-current" aria-current="page" title="${name}">${name}</span>
    `;
  }

  async function renderProductDetailPage(productId, chatEventId) {
    const page = document.getElementById("productDetailPage");
    const body = document.getElementById("productDetailBody");
    if (!page || !body) return;

    const isOpening = !detailPageSession;
    if (isOpening) {
      detailPageSession = {
        scrollY: history.state?.productDetail?.scrollY ?? window.scrollY,
        trigger: document.activeElement,
      };
      setProductDetailOpen(page, true);
    }
    detailRequest?.abort();
    detailRequest = new AbortController();
    const { signal } = detailRequest;
    state.detailModal.productId = productId;
    state.detailModal.qty = 1;
    state.detailModal.rating = 5;

    closeGalleryLightbox();
    renderProductDetailBreadcrumb();
    body.innerHTML = `<div style="padding:48px 20px; text-align:center; color:var(--text-muted); font-size:0.92rem;">Đang tải dữ liệu từ Đức Anh Tech...</div>`;
    page.scrollTop = 0;
    if (isOpening) document.getElementById("detailBackBtn")?.focus({ preventScroll: true });
    window.lucide?.createIcons?.();

    try {
      const res = await fetch(`${API_BASE}/api/products/${productId}`, { signal });
      if (!res.ok) throw new Error("Không tìm thấy sản phẩm!");
      const product = await res.json();
      if (signal.aborted) return;
      state.productCacheById.set(product.id, product);
      syncDocumentSeo(product);
      renderProductDetailBody(product, chatEventId);
      syncMobileBuyBar(page, signal);
      initDetailDelivery(signal);
      recordChatInteraction(chatEventId, product.id, "view");
      trackFunnelEvent("view_product", { product_id: product.id });
    } catch (err) {
      if (signal.aborted) return;
      body.innerHTML = `<div style="padding:36px; text-align:center; color:var(--accent); font-weight:700;">${escapeHtml(err.message)}</div>`;
    }
  }

  // Keep quick actions available while the main purchase buttons are off screen.
  function syncMobileBuyBar(page, signal) {
    const bar = page.querySelector("#mobileBuyBar");
    const actions = page.querySelector(".detail-action-tier2");
    if (!bar || !actions) return;
    bar.hidden = false;
    let observer;
    if ("IntersectionObserver" in window) {
      const header = page.querySelector(".detail-page-header");
      const threshold = 0.88;
      observer = new IntersectionObserver(([entry]) => {
        if (!signal.aborted) bar.hidden = entry.intersectionRatio >= threshold;
      }, {root: page, rootMargin: `-${header.offsetHeight}px 0px 0px`, threshold});
      observer.observe(actions);
    }
    signal.addEventListener("abort", () => {
      observer?.disconnect();
      bar.hidden = true;
    }, {once: true});
  }

  function renderProductInsight(product) {
    const insight = window.productInsight?.(product);
    const summary = insight || String(product.description || "").trim().split(/(?<=[.!?])\s+/)[0]
      || getProductHighlights(product).join(" · ");
    if (!summary) return "";

    const labels = new Map([
      ["hoc-tap", "Học tập"], ["gaming-pc", "Gaming PC"],
      ["game-mobile", "Game di động"], ["stream", "Livestream"]
    ]);
    const uses = [...new Set(getDetailTextList(product.use_cases).map(key => labels.get(key)).filter(Boolean))];
    return `
      <section class="product-insight" aria-labelledby="insightTitle">
        <h3 id="insightTitle"><i data-lucide="file-text" aria-hidden="true"></i>
          ${insight ? "AI nhận xét nhanh" : "Tóm tắt sản phẩm"}
        </h3>
        <p>${escapeHtml(summary)}</p>
        ${uses.length ? `<div class="insight-uses">Phù hợp với ${uses.map(label => `<span>${label}</span>`).join("")}</div>` : ""}
      </section>`;
  }

  function getDeviceCheckPlaceholder(p) {
    const text = `${p?.name || ""} ${p?.category_name || ""}`.toLowerCase();
    if (/giá treo màn hình|arm màn hình|tay nâng màn hình/.test(text)) {
      return "Nhập thông số màn hình (vd: 27 inch, 5kg, VESA 100x100)";
    }
    if (/đèn treo màn hình|light bar/.test(text)) {
      return "Nhập loại màn hình đang dùng (vd: Màn hình phẳng 27 inch, màn cong)";
    }
    if (/củ sạc|sạc dự phòng/.test(text)) {
      return "VD: Sạc được laptop USB-C PD 65W không?";
    }
    if (p?.category === "sac-nhanh-cap") {
      return "Nhập máy cần sạc (vd: iPhone 13, iPhone 15 Pro, MacBook M2)";
    }
    if (p?.category === "mobile-gaming") {
      return "Nhập điện thoại (vd: iPhone 15 Pro, Galaxy S24, Xiaomi 14)";
    }
    if (p?.category === "am-thanh") {
      return "Nhập thiết bị (vd: iPhone 15, PC Windows, PS5, jack 3.5mm)";
    }
    if (p?.category === "ban-phim-co" || p?.category === "chuot-lot-chuot" || /webcam/.test(text)) {
      return "Nhập máy đang dùng (vd: MacBook Air M2, Laptop Windows, iPad)";
    }
    return "Nhập thiết bị & cổng đang có (vd: MacBook Air M2, Laptop USB-C)";
  }

  function renderProductDetailBody(p, chatEventId) {
    const body = document.getElementById("productDetailBody");
    if (!body) return;

    renderProductDetailBreadcrumb(p);
    const policy = getDetailPolicy(p);

    const disc = calcDiscountPercent(p.price, p.original_price);
    const saveAmount = p.original_price > p.price ? Number(p.original_price) - Number(p.price) : 0;
    const selection = colorSelection(p, {}, true);
    state.detailModal.colorIds = selection.ids;
    const stockNum = Number(selection.stock) || 0;
    const outOfStock = stockNum <= 0;
    const lowStock = stockNum > 0 && stockNum < 5;
    const stockClass = outOfStock ? "out-stock" : lowStock ? "low-stock" : "in-stock";
    const stockLabel = outOfStock ? "Tạm hết hàng" :
      p.component_ids?.length ? `Ghép được ${stockNum} bộ` : `Còn ${stockNum} sản phẩm`;
    const skuCode = detailSpecValue(p.sku) || `DAT-${String(p.id || 0).padStart(2, "0")}`;

    const isCompared = state.compareList.some((c) => c.id === p.id);
    const reviews = Array.isArray(p.reviews) ? p.reviews : [];
    const reviewCount = Number(p.review_count || reviews.length || 0);
    const ratingAvg = Number(p.rating_avg || 0);
    const roundedStars = Math.max(0, Math.min(5, Math.round(ratingAvg)));
    const hasToken = Boolean(getAuthToken());
    const specs = getProductHighlights(p);
    const askAiTemplate = document.getElementById("detailAskAiTemplate");

    // Phân bố sao 5★ -> 1★ tính theo mảng reviews thực tế
    const starCounts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    reviews.forEach((rv) => {
      const s = Math.max(1, Math.min(5, Math.round(Number(rv.rating) || 5)));
      starCounts[s] += 1;
    });
    const ratingBarsHtml = [5, 4, 3, 2, 1]
      .map((star) => {
        const count = starCounts[star];
        const pct = reviews.length ? Math.round((count / reviews.length) * 100) : 0;
        return `
          <div class="rating-bar-row">
            <span class="rating-bar-label">${star}<span class="star-tiny">★</span></span>
            <div class="rating-bar-track" aria-label="${star} sao: ${pct}%">
              <div class="rating-bar-fill" style="width: ${pct}%;"></div>
            </div>
            <span class="rating-bar-pct">${pct}%</span>
          </div>
        `;
      })
      .join("");

    const gallerySources = Array.isArray(selection.images)
      ? selection.images
      : [p.image_url || p.image, ...(Array.isArray(p.gallery_images) ? p.gallery_images : [])];
    const galleryImages = [...new Set(gallerySources.map((url) => typeof url === "string" ? url.trim() : "").filter(Boolean))].slice(0, 3);
    const hasVideo = /^[\w-]{11}$/.test(p.video_id || "");
    const hasMultipleImages = galleryImages.length >= 2 || p.colors?.length > 1;
    const galleryThumbnails = images => images.map((imgUrl, idx) => `
      <button
        type="button"
        class="gallery-thumb-btn ${idx === 0 ? "active" : ""}"
        data-gallery-idx="${idx}"
        aria-label="Xem ảnh ${idx + 1}"
        aria-selected="${idx === 0 ? "true" : "false"}"
      >
        <img
          src="${escapeHtml(imgUrl)}"
          alt="${escapeHtml(p.name)} - ảnh ${idx + 1}"
          data-name="${escapeHtml(p.name)}"
          data-cat="${escapeHtml(p.category || "")}"
          onerror="this.onerror=null;this.src=window.getProductFallbackImg(this.dataset.name,this.dataset.cat)"
        />
      </button>
    `).join("");
    const initialSrc = galleryImages[0] || "";
    state.detailModal.images = galleryImages;
    state.detailModal.imageIndex = 0;
    state.detailModal.productName = p.name || "";
    state.detailModal.productCategory = p.category || "";
    state.detailModal.productPrice = Number(p.price) || 0;

    body.innerHTML = `
      <div class="detail-grid">
        <!-- Ảnh, cam kết và nhận xét sản phẩm -->
        <div class="detail-left">
          <div class="detail-img-box" id="detailImgBox" title="Bấm để phóng to ảnh">
            <img
              id="detailMainImg"
              src="${escapeHtml(initialSrc)}"
              alt="${escapeHtml(p.name)}"
              data-name="${escapeHtml(p.name)}"
              data-cat="${escapeHtml(p.category || "")}"
              onerror="this.onerror=null;this.src=window.getProductFallbackImg(this.dataset.name,this.dataset.cat)"
            />
            ${disc > 0 ? `<span class="discount-badge">-${disc}%</span>` : ""}
            ${
              hasMultipleImages
                ? `
              <button type="button" class="gallery-nav-btn gallery-prev" id="detailGalleryPrev" aria-label="Ảnh trước">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <polyline points="15 18 9 12 15 6"></polyline>
                </svg>
              </button>
              <button type="button" class="gallery-nav-btn gallery-next" id="detailGalleryNext" aria-label="Ảnh tiếp theo">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <polyline points="9 18 15 12 9 6"></polyline>
                </svg>
              </button>
              <span class="gallery-counter" id="detailGalleryCounter">1/${galleryImages.length}</span>
            `
                : ""
            }
          </div>

          ${hasVideo ? `
            <dialog id="reviewPlayer" aria-labelledby="reviewTitle">
              <div class="review-bar">
                <strong id="reviewTitle">Review · ${escapeHtml(p.name)}</strong>
                <a href="https://youtu.be/${p.video_id}" target="_blank" rel="noopener">YouTube ↗</a>
                <button type="button" autofocus aria-label="Đóng video">×</button>
              </div>
            </dialog>
          ` : ""}
          ${
            hasMultipleImages || hasVideo
              ? `
            <div class="gallery-thumbs" id="detailGalleryThumbs" role="tablist" aria-label="Ảnh thu nhỏ sản phẩm">
              ${galleryThumbnails(galleryImages)}
              ${hasVideo ? `
                <button type="button" id="reviewToggle" aria-haspopup="dialog" aria-controls="reviewPlayer"
                        aria-label="Xem video review" title="Xem video review">
                  <img src="https://i.ytimg.com/vi/${p.video_id}/mqdefault.jpg" alt="" loading="lazy"
                       onerror="this.hidden=true" />
                  <span aria-hidden="true">▶</span>
                </button>
              ` : ""}
            </div>
          `
              : ""
          }

          <div class="detail-commitments">
            <div class="detail-commit-card">
              <span class="detail-commit-icon" aria-hidden="true">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
                  <path d="m9 12 2 2 4-4"></path>
                </svg>
              </span>
              <div class="detail-commit-text">
                <strong>${escapeHtml(policy.title)}</strong>
                <span>${p.component_ids?.length ? "Theo từng sản phẩm" : p.warranty ? "Tra cứu bằng mã đơn" : "Liên hệ để xác nhận"}</span>
              </div>
            </div>

            ${outOfStock ? `<div class="detail-commit-card">
              <span class="detail-commit-icon" aria-hidden="true">
                <i data-lucide="bell" width="16" height="16" aria-hidden="true"></i>
              </span>
              <div class="detail-commit-text">
                <strong>Tạm hết hàng</strong>
                <span>Đăng ký báo hàng</span>
              </div>
            </div>` : ""}

            <div class="detail-commit-card">
              <span class="detail-commit-icon" aria-hidden="true">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M3 9l2-5h14l2 5"></path>
                  <path d="M3 9v11a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1V9"></path>
                  <path d="M9 21V13h6v8"></path>
                </svg>
              </span>
              <div class="detail-commit-text">
                <strong>Cửa hàng Thủ Đức</strong>
                <span>Mở cửa 08:00 – 21:00</span>
              </div>
            </div>

            <div class="detail-commit-card">
              <span class="detail-commit-icon" aria-hidden="true">
                <i data-lucide="badge-check" width="16" height="16" aria-hidden="true"></i>
              </span>
              <div class="detail-commit-text">
                <strong>Hàng chính hãng</strong>
                <span>Kiểm tra trước khi nhận</span>
              </div>
            </div>
          </div>
          ${renderProductInsight(p)}
        </div>

        <!-- Thông tin mua hàng và mã giảm giá -->
        <div class="detail-order">
          <div class="detail-right">
            <div class="detail-header-block">
              <h2 class="detail-name">${escapeHtml(p.name)}</h2>
              <div class="detail-meta-row">
                ${
                  reviewCount > 0
                    ? `<span class="detail-meta-rating" id="detailJumpReviews" title="Xem đánh giá khách hàng">
                  <strong>★ ${ratingAvg.toFixed(1)}</strong>
                  <span>(${reviewCount} đánh giá)</span>
                </span>`
                    : `<span class="detail-meta-rating detail-meta-rating--empty" id="detailJumpReviews" title="Xem đánh giá khách hàng">
                  <span>Chưa có đánh giá</span>
                </span>`
                }
                <span class="detail-meta-sep" aria-hidden="true">•</span>
                <span class="detail-sku">SKU: ${escapeHtml(skuCode)}</span>
                <span class="detail-meta-sep" aria-hidden="true">•</span>
                <span class="detail-stock-badge ${stockClass}" aria-live="polite">
                  <span class="stock-dot" aria-hidden="true"></span>
                  ${stockLabel}
                </span>
              </div>
            </div>

            ${storeTools.detail(p, policy.title)}
            <div class="detail-price-box">
              <span class="price-current">${formatVND(p.price)}</span>
              ${p.original_price > p.price ? `<span class="price-original">${formatVND(p.original_price)}</span>` : ""}
              ${saveAmount > 0 ? `<span class="detail-save-badge">Tiết kiệm ${formatVND(saveAmount)}</span>` : ""}
            </div>

            ${renderColorChoices(p, selection.ids)}
            ${outOfStock ? "" : document.getElementById("detailDeliveryTemplate").innerHTML}

            ${
              specs.length
                ? `
              <div class="detail-spec-grid">
                ${specs
                  .map(
                    (s) => `
                  <div class="detail-spec-card">
                    <i data-lucide="${getSpecIcon(s)}" class="detail-spec-icon" width="14" height="14" aria-hidden="true"></i>
                    <span class="detail-spec-text">${escapeHtml(s)}</span>
                  </div>
                `
                  )
                  .join("")}
              </div>
            `
                : ""
            }

            <div class="detail-actions-wrap">
              <!-- Tầng 1: Số lượng, So sánh AI và Hỏi AI -->
              <div class="detail-action-tier1">
                <div class="detail-qty-group" role="group" aria-labelledby="detailQtyLabel">
                  <span class="detail-qty-label" id="detailQtyLabel">Số lượng</span>
                  <div class="qty-stepper">
                    <button type="button" id="detailQtyDec" aria-label="Giảm">−</button>
                    <span id="detailQtyVal">${state.detailModal.qty}</span>
                    <button type="button" id="detailQtyInc" aria-label="Tăng">+</button>
                  </div>
                </div>

                <button type="button" id="detailCompareBtn" class="detail-btn-compare ${isCompared ? "active" : ""}">
                  ${renderCompareBtnContent(isCompared)}
                </button>
                ${askAiTemplate?.innerHTML || ""}
              </div>

              <!-- Tầng 2: 2 nút chính cỡ lớn -->
              <div class="detail-action-tier2">
                <button type="button" id="detailAddCartBtn" class="detail-btn-cart" ${outOfStock ? "disabled" : ""}>
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <circle cx="9" cy="21" r="1"></circle>
                    <circle cx="20" cy="21" r="1"></circle>
                    <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
                  </svg>
                  <span>Thêm vào giỏ</span>
                </button>

                <button type="button" id="detailBuyNowBtn" class="detail-btn-buy" ${outOfStock ? "disabled" : ""}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>
                  </svg>
                  <span class="detail-btn-buy-text">
                    <strong>Mua ngay</strong>
                    <small>${outOfStock ? "Tạm hết hàng" : "Giao tận nơi hoặc nhận tại quầy"}</small>
                  </span>
                </button>
              </div>
            </div>
          </div>
          ${document.getElementById("detailPromoTemplate").innerHTML}
        </div>

        <div class="detail-support">
          <details class="assist">
            <summary>
              <i data-lucide="cable" width="16" height="16" aria-hidden="true"></i>
              Kiểm tra tương thích thiết bị
            </summary>
            <form id="deviceForm">
              <input name="device" required minlength="2" maxlength="180" aria-label="Tên thiết bị hoặc câu hỏi tương thích" placeholder="${escapeHtml(getDeviceCheckPlaceholder(p))}">
              <button class="special-cta">Kiểm tra</button>
              <output aria-live="polite"></output>
              <details class="device-specs" hidden>
                <summary>Thông số đã đối chiếu</summary>
                <ul></ul>
              </details>
            </form>
          </details>

          ${document.getElementById("detailPoliciesTemplate").innerHTML}
        </div>
      </div>

      <!-- KHU VỰC ĐÁNH GIÁ & BÌNH LUẬN CHUYÊN NGHIỆP -->
      <div class="reviews-section" id="detailReviewsSection">
        <h3 class="reviews-section-title">Đánh giá &amp; Nhận xét khách hàng</h3>

        ${reviewCount > 0 ? `<div class="reviews-overview">
          <div class="reviews-score-col">
            <div class="reviews-score-big">${ratingAvg.toFixed(1)} <span>/ 5</span></div>
            <div class="reviews-stars-display" aria-label="${ratingAvg.toFixed(1)} trên 5 sao">
              ${"★".repeat(roundedStars)}${"☆".repeat(5 - roundedStars)}
            </div>
            <div class="reviews-count-text">${reviewCount} lượt nhận xét thực tế</div>
          </div>

          <div class="rating-bars-col">
            ${ratingBarsHtml}
          </div>
        </div>` : ""}

        <div class="review-form">
          ${
            hasToken
              ? `
            <div class="review-form-head">
              <span class="review-form-title">Viết đánh giá của bạn</span>
              <div class="review-star-wrap">
                <div class="star-picker" id="detailStarPicker" role="radiogroup" aria-label="Chọn số sao">
                  ${[1, 2, 3, 4, 5]
                    .map(
                      (n) =>
                        `<button type="button" class="star-pick-btn ${n <= state.detailModal.rating ? "active" : ""}" data-star="${n}" aria-label="${n} sao">★</button>`
                    )
                    .join("")}
                </div>
                <span class="star-rating-label" id="detailStarLabel">${RATING_LABELS[state.detailModal.rating] || "Tuyệt vời"}</span>
              </div>
            </div>
            <textarea id="reviewCommentInput" class="review-textarea" placeholder="Chia sẻ trải nghiệm thực tế của bạn về thiết kế, hiệu năng và độ hoàn thiện..."></textarea>
            <div class="review-form-footer">
              <button type="button" id="submitReviewBtn" class="btn-primary" style="height:38px; font-size:0.85rem;">Gửi đánh giá</button>
            </div>
          `
              : `
            <div class="review-login-cta">
              <p>Đăng nhập tài khoản Đức Anh Tech để gửi đánh giá &amp; nhận huy hiệu <strong>✓ Đã mua hàng</strong>.</p>
              <button type="button" id="loginToReviewBtn" class="btn-primary" style="height:38px; font-size:0.84rem;">Đăng nhập để viết đánh giá</button>
            </div>
          `
          }
        </div>

        <div class="review-list">
          ${
            reviews.length
              ? reviews
                  .map((rv) => {
                    const rvStars = Math.max(1, Math.min(5, Math.round(Number(rv.rating) || 5)));
                    return `
              <div class="review-item">
                <div class="review-avatar" aria-hidden="true">${escapeHtml(getInitials(rv.user_name))}</div>
                <div class="review-item-content">
                  <div class="review-item-top">
                    <div class="review-author-wrap">
                      <span class="review-author-name">${escapeHtml(rv.user_name)}</span>
                      ${rv.is_verified_purchase ? `<span class="verified-badge">✓ Đã mua hàng</span>` : ""}
                    </div>
                    <span class="review-date">${formatDateVN(rv.created_at)}</span>
                  </div>
                  <div class="review-stars-row" aria-label="${rvStars} sao">
                    ${"★".repeat(rvStars)}${"☆".repeat(5 - rvStars)}
                  </div>
                  <p class="review-comment">${escapeHtml(rv.comment || "Khách hàng hài lòng với sản phẩm.")}</p>
                </div>
              </div>
            `;
                  })
                  .join("")
              : `
            <div class="review-empty-state">
              <div class="review-empty-icon" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                  <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
                </svg>
              </div>
              <strong>Chưa có đánh giá nào cho sản phẩm này</strong>
              <p>Hãy là người đầu tiên chia sẻ trải nghiệm thực tế để giúp cộng đồng chọn gear chuẩn hơn!</p>
            </div>
          `
          }
        </div>
      </div>
    `;
    renderProductInfo(body, p, skuCode);
    loadPublicVouchers();
    window.lucide?.createIcons?.();

    // Gallery & Lightbox interactions
    initGalleryLightboxOnce();
    // Size the gallery once so its controls stay in place when switching photos.
    const mainImg = document.getElementById("detailMainImg");
    mainImg.addEventListener("load", () => {
      if (mainImg.naturalWidth >= mainImg.naturalHeight * 1.6) {
        mainImg.closest(".detail-img-box").classList.add("is-landscape");
      }
    }, { once: true });
    const player = document.getElementById("reviewPlayer");
    if (player) {
      const stopVideo = () => player.querySelector("iframe")?.remove();
      document.getElementById("reviewToggle").addEventListener("click", () => {
        if (player.open) return;
        stopVideo();
        const frame = document.createElement("iframe");
        frame.title = "Video review " + p.name;
        frame.src = "https://www.youtube-nocookie.com/embed/" + p.video_id + "?autoplay=1&rel=0";
        frame.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
        frame.allowFullscreen = true;
        frame.referrerPolicy = "strict-origin-when-cross-origin";
        player.append(frame);
        player.showModal();
      });
      player.querySelector("button").addEventListener("click", () => player.close());
      player.addEventListener("click", (e) => {
        if (e.target === player) player.close();
      });
      player.addEventListener("close", () => {
        if (!player.open) stopVideo();
      });
    }
    const setGalleryIndex = (nextIdx, scroll = true) => {
      const imgs = state.detailModal.images || [];
      if (!imgs.length) return;
      const total = imgs.length;
      const idx = ((nextIdx % total) + total) % total;
      state.detailModal.imageIndex = idx;

      mainImg.onerror = () => {
        mainImg.onerror = null;
        mainImg.src = getProductFallbackImg(state.detailModal.productName, state.detailModal.productCategory);
      };
      mainImg.src = imgs[idx];
      if (typeof mainImg.animate === "function") {
        mainImg.animate([{ opacity: 0.4 }, { opacity: 1 }], { duration: 180, easing: "ease-out" });
      }
      const counter = document.getElementById("detailGalleryCounter");
      if (counter) counter.textContent = `${idx + 1}/${total}`;

      document.querySelectorAll("#detailGalleryThumbs .gallery-thumb-btn").forEach((btn, i) => {
        const isActive = i === idx;
        btn.classList.toggle("active", isActive);
        btn.setAttribute("aria-selected", isActive ? "true" : "false");
        if (isActive && scroll) {
          btn.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
        }
      });

      const lb = document.getElementById("galleryLightbox");
      if (lb && lb.classList.contains("open")) {
        syncLightboxView();
      }
    };
    state.detailModal.setGalleryIndex = setGalleryIndex;

    document.getElementById("detailGalleryPrev")?.addEventListener("click", (e) => {
      e.stopPropagation();
      setGalleryIndex((state.detailModal.imageIndex || 0) - 1);
    });
    document.getElementById("detailGalleryNext")?.addEventListener("click", (e) => {
      e.stopPropagation();
      setGalleryIndex((state.detailModal.imageIndex || 0) + 1);
    });
    document.getElementById("detailGalleryThumbs")?.addEventListener("click", e => {
      const thumb = e.target.closest("[data-gallery-idx]");
      if (thumb) setGalleryIndex(Number(thumb.dataset.galleryIdx));
    });
    document.getElementById("detailImgBox")?.addEventListener("click", (e) => {
      if (e.target.closest(".gallery-nav-btn")) return;
      openGalleryLightbox();
    });

    // Scroll mượt xuống khu vực đánh giá khi bấm vào điểm sao ở meta row
    document.getElementById("detailJumpReviews")?.addEventListener("click", () => {
      document.getElementById("detailReviewsSection")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });

    // Bind stepper & CTA
    let maxQty = Math.max(1, stockNum || 1);
    const toggleGallery = () => {
      const multiple = state.detailModal.images.length > 1;
      for (const el of body.querySelectorAll(".gallery-nav-btn, .gallery-counter")) el.hidden = !multiple;
      const strip = document.getElementById("detailGalleryThumbs");
      if (strip) strip.hidden = !multiple && !hasVideo;
    };
    toggleGallery();
    bindColorChoices(body, p, selection.ids, next => {
      state.detailModal.colorIds = next.ids;
      maxQty = next.stock;
      state.detailModal.qty = Math.min(maxQty, state.detailModal.qty);
      document.getElementById("detailQtyVal").textContent = String(state.detailModal.qty);
      const badge = body.querySelector(".detail-stock-badge");
      badge.className = "detail-stock-badge " + (maxQty < 5 ? "low-stock" : "in-stock");
      badge.innerHTML = '<span class="stock-dot" aria-hidden="true"></span>' +
        (p.component_ids?.length ? `Ghép được ${maxQty} bộ` : `Còn ${maxQty} sản phẩm`);
      const mobileStock = document.querySelector("#mobileBuyBar .mbb-stock");
      if (mobileStock) mobileStock.textContent = `Còn ${maxQty} sp`;
      if (p.colors?.length) {
        state.detailModal.images = next.images;
        const strip = document.getElementById("detailGalleryThumbs");
        strip.querySelectorAll(".gallery-thumb-btn").forEach(el => el.remove());
        strip.insertAdjacentHTML("afterbegin", galleryThumbnails(next.images));
        mainImg.alt = p.name + " · " + next.label;
        toggleGallery();
        setGalleryIndex(0, false);
      }
      updateDetailDeliveryFees();
      renderDetailPromoVouchers();
    });

    window.bindDeviceCheck(API_BASE, p.id);
    document.getElementById("detailQtyDec")?.addEventListener("click", () => {
      state.detailModal.qty = Math.max(1, state.detailModal.qty - 1);
      document.getElementById("detailQtyVal").textContent = String(state.detailModal.qty);
      updateDetailDeliveryFees();
      renderDetailPromoVouchers();
    });
    document.getElementById("detailQtyInc")?.addEventListener("click", () => {
      state.detailModal.qty = Math.min(maxQty, state.detailModal.qty + 1);
      document.getElementById("detailQtyVal").textContent = String(state.detailModal.qty);
      updateDetailDeliveryFees();
      renderDetailPromoVouchers();
    });

    const detailOwner = getStoredUser()?.id;
    document.getElementById("detailHoldBtn")?.addEventListener("click", async event => {
      const trigger = event.currentTarget;
      trigger.disabled = true;
      const refreshed = await storeTools.refresh();
      trigger.disabled = false;
      if (!trigger.isConnected || !detailPageSession || detailPageSession.closing) return;
      if (!refreshed) return showToast("Chưa kiểm tra được tồn kho. Vui lòng thử lại.", "error");
      const picker = document.getElementById("holdProduct");
      picker.value = String(p.id);
      if (!picker.value) {
        showToast("Sản phẩm vừa hết hàng.", "error");
        loadProducts();
        return renderProductDetailPage(p.id, chatEventId);
      }
      storeTools.holdColors(state.detailModal.colorIds);
      closeProductDetail(() => openShowroomInfoModal("booking", { stockChecked: true }));
    });
    const addDetailItem = (buyNow = false) => addToCart(p, state.detailModal.qty,
      detailOwner == null || detailOwner === getStoredUser()?.id ? chatEventId : undefined, buyNow, state.detailModal.colorIds);
    const triggerDetailBuyNow = () => {
      if (detailPageSession?.closing || outOfStock) return;
      if (!addDetailItem(true)) return;
      closeProductDetail(() => window.openCheckoutModal());
    };
    document.getElementById("detailAddCartBtn")?.addEventListener("click", () => {
      addDetailItem();
    });
    document.getElementById("detailBuyNowBtn")?.addEventListener("click", triggerDetailBuyNow);

    // Thanh mua hàng cố định trên điện thoại (Sticky Mobile Buy Bar)
    const mobileBar = document.getElementById("mobileBuyBar");
    if (mobileBar) {
      const origHtml = p.original_price && Number(p.original_price) > Number(p.price)
        ? `<span class="mbb-orig">${formatVND(p.original_price)}</span>`
        : `<span class="mbb-stock ${outOfStock ? "is-out" : ""}">${outOfStock ? "Tạm hết hàng" : `Còn ${stockNum} sp`}</span>`;
      mobileBar.innerHTML = `
        <div class="mbb-price-col">
          <strong class="mbb-price">${formatVND(p.price)}</strong>
          ${origHtml}
        </div>
        <div class="mbb-actions">
          <button type="button" id="mobileAddCartBtn" class="mbb-btn-cart" ${outOfStock ? "disabled" : ""} aria-label="Thêm vào giỏ hàng">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="9" cy="21" r="1"></circle>
              <circle cx="20" cy="21" r="1"></circle>
              <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
            </svg>
            <span>Thêm giỏ</span>
          </button>
          <button type="button" id="mobileBuyNowBtn" class="mbb-btn-buy" ${outOfStock ? "disabled" : ""}>
            ${outOfStock ? "Hết hàng" : "Mua ngay"}
          </button>
        </div>
      `;
      mobileBar.querySelector("#mobileAddCartBtn")?.addEventListener("click", () => addDetailItem());
      mobileBar.querySelector("#mobileBuyNowBtn")?.addEventListener("click", triggerDetailBuyNow);
    }
    document.getElementById("detailCompareBtn")?.addEventListener("click", (event) => {
      toggleCompareProduct(p);
      const selected = state.compareList.some((c) => c.id === p.id);
      const compareBtn = event.currentTarget;
      compareBtn.classList.toggle("active", selected);
      compareBtn.innerHTML = renderCompareBtnContent(selected);
      window.lucide?.createIcons?.();
    });
    document.getElementById("detailAskAiBtn")?.addEventListener("click", () => {
      if (typeof window.askDatAboutProduct !== "function") {
        showToast("Trợ lý AI chưa sẵn sàng. Vui lòng thử lại.", "error");
        return;
      }

      closeProductDetail(() => {
        const question = `Tư vấn chi tiết giúp mình về sản phẩm ${p.name} (giá ${formatVND(p.price)}), sản phẩm này có điểm mạnh gì và phù hợp với nhu cầu nào?`;
        window.askDatAboutProduct(question, p.id);
      });
    });

    // Bind Review Form
    document.getElementById("loginToReviewBtn")?.addEventListener("click", () => {
      closeProductDetail(() => window.openAuthModal("login", { returnToProductId: p.id }));
    });

    const starBtns = Array.from(document.querySelectorAll("#detailStarPicker .star-pick-btn"));
    const starLabelEl = document.getElementById("detailStarLabel");
    const syncStars = (previewVal = 0) => {
      const target = previewVal || state.detailModal.rating;
      starBtns.forEach((s) => {
        const val = Number(s.dataset.star);
        s.classList.toggle("active", val <= state.detailModal.rating);
        s.classList.toggle("hovered", previewVal > 0 && val <= previewVal);
      });
      if (starLabelEl) starLabelEl.textContent = RATING_LABELS[target] || "";
    };

    starBtns.forEach((btn) => {
      btn.addEventListener("mouseenter", () => syncStars(Number(btn.dataset.star)));
      btn.addEventListener("mouseleave", () => syncStars(0));
      btn.addEventListener("click", () => {
        state.detailModal.rating = Number(btn.dataset.star);
        syncStars(0);
      });
    });

    document.getElementById("submitReviewBtn")?.addEventListener("click", async () => {
      const comment = (document.getElementById("reviewCommentInput")?.value || "").trim();
      const token = getAuthToken();
      if (!token) {
        window.openAuthModal();
        return;
      }
      const btn = document.getElementById("submitReviewBtn");
      btn.disabled = true;
      btn.textContent = "Đang gửi...";
      try {
        const res = await fetch(`${API_BASE}/api/products/${p.id}/reviews`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            rating: state.detailModal.rating,
            comment,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || "Không gửi được đánh giá!");
        showToast("Cảm ơn bạn đã gửi đánh giá!", "success");

        // Cập nhật điểm sao ngoài trang chủ ngay lập tức
        const cached = state.products.find((item) => item.id === p.id);
        if (cached) {
          cached.rating_avg = data.rating_avg;
          cached.review_count = data.review_count;
          renderProductsGrid(isDefaultFeaturedView());
        }
        if (detailPageSession && state.detailModal.productId === p.id) await openProductDetail(p.id, chatEventId);
      } catch (err) {
        showToast(err.message, "error");
        btn.disabled = false;
        btn.textContent = "Gửi đánh giá";
      }
    });
  }

  // ==========================================================================
  // Featured collections and setup presets
  // ==========================================================================
  function filterByCategoryAndScroll(categoryCode) {
    if (!categoryCode) return;
    const searchInput = document.getElementById("globalSearchInput");
    const searchClear = document.getElementById("searchClearBtn");
    state.filters.category = categoryCode;
    state.filters.search = "";
    state.filters.showAll = false;
    if (searchInput) searchInput.value = "";
    if (searchClear) searchClear.classList.remove("visible");
    renderCategoryBar();
    loadProducts();
    scrollToElementSmooth("#catalog");
  }

  function initHero() {
    const root = document.getElementById("heroMainSlider");
    const stage = document.getElementById("heroSlidesStage");
    if (!root || !stage) return;
    const slides = Array.from(stage.querySelectorAll(".hero-slide"));
    const tabs = Array.from(root.querySelectorAll("[data-hero-tab]"));
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let index = 0;
    let hovered = false;
    let timer;
    let touch;

    function schedule() {
      clearTimeout(timer);
      if (motion.matches || hovered || touch || document.hidden || root.querySelector(":focus-visible")) return;
      timer = setTimeout(() => show(index + 1), 7000);
    }

    function show(next) {
      index = (next + slides.length) % slides.length;
      slides.forEach((slide, i) => {
        slide.classList.toggle("is-active", i === index);
        slide.inert = i !== index;
        tabs[i].setAttribute("aria-pressed", String(i === index));
      });
      schedule();
    }

    document.getElementById("heroMainPrev").addEventListener("click", () => show(index - 1));
    document.getElementById("heroMainNext").addEventListener("click", () => show(index + 1));
    tabs.forEach((tab, i) => {
      tab.addEventListener("click", () => show(i));
      tab.addEventListener("keydown", (e) => {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
        e.preventDefault();
        show(i + (e.key === "ArrowRight" ? 1 : -1));
        tabs[index].focus();
      });
    });

    root.addEventListener("pointerenter", (e) => {
      if (e.pointerType === "mouse") {
        hovered = true;
        schedule();
      }
    });
    root.addEventListener("pointerleave", (e) => {
      if (e.pointerType === "mouse") {
        hovered = false;
        schedule();
      }
    });
    root.addEventListener("focusin", schedule);
    root.addEventListener("focusout", () => queueMicrotask(schedule));
    document.addEventListener("visibilitychange", schedule);
    motion.addEventListener("change", schedule);

    stage.addEventListener("touchstart", (e) => {
      touch = e.touches.length === 1 ? e.touches[0] : null;
      clearTimeout(timer);
    }, {passive: true});
    stage.addEventListener("touchcancel", () => { touch = null; schedule(); }, {passive: true});
    stage.addEventListener("touchend", (e) => {
      const end = e.changedTouches[0];
      if (touch && end) {
        const dx = end.clientX - touch.clientX;
        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(end.clientY - touch.clientY)) {
          show(index + (dx < 0 ? 1 : -1));
        }
      }
      touch = null;
      schedule();
    }, {passive: true});

    stage.querySelectorAll("[data-hero-action=category]").forEach((btn) => {
      btn.addEventListener("click", () => filterByCategoryAndScroll(btn.dataset.category));
    });
    document.querySelectorAll(".budget-presets [data-budget]").forEach((btn) => {
      btn.addEventListener("click", () => openAiSetupModal(Number(btn.dataset.budget), btn.dataset.need, true));
    });
    document.getElementById("heroBuildSetup").addEventListener("click", () => openAiSetupModal());
    show(0);
  }

  // ==========================================================================
  // AI SETUP BUILDER MODAL (MỨC 2 — 2 CỘT RỘNG THOÁNG)
  // ==========================================================================
  const AI_USECASE_MAP = {
    "hoc-tap": "hoc-tap",
    "học tập": "hoc-tap",
    "hoc tap": "hoc-tap",
    "gaming-pc": "gaming-pc",
    "gaming pc": "gaming-pc",
    "game-mobile": "game-mobile",
    "game mobile": "game-mobile",
    "mobile gaming": "game-mobile",
    stream: "stream",
    streaming: "stream",
  };

  function normalizeAiUseCase(raw) {
    const key = String(raw || "").trim().toLowerCase();
    return AI_USECASE_MAP[key] || "gaming-pc";
  }

  function syncAiBuilderControlsUI() {
    const slider = document.getElementById("aiBudgetSlider");
    const display = document.getElementById("aiBudgetDisplay");
    const chipsWrap = document.getElementById("aiUseCaseChips");

    if (slider && display) {
      const min = Number(slider.min) || 500000;
      const max = Number(slider.max) || 8000000;
      const clamped = Math.min(max, Math.max(min, Number(state.aiBuilder.budget) || 2500000));
      state.aiBuilder.budget = clamped;
      slider.value = String(clamped);
      const pct = Math.min(100, Math.max(0, ((clamped - min) / (max - min)) * 100));
      display.textContent = formatVND(clamped);
      slider.style.background = `linear-gradient(to right, #E11D48 ${pct}%, var(--slider-track, #CBD5E1) ${pct}%)`;
    }

    if (chipsWrap) {
      chipsWrap.querySelectorAll(".ai-chip").forEach((chip) => {
        chip.classList.toggle("active", chip.dataset.usecase === state.aiBuilder.use_case);
      });
    }
  }

  function renderAiGuideState() {
    const body = document.getElementById("aiComboBody");
    if (!body) return;
    body.innerHTML = `
      <div class="ai-guide-card">
        <div class="ai-guide-head">
          <span class="ai-guide-icon" aria-hidden="true">${SVG_ICONS.zap}</span>
          <div>
            <h4>3 bước phối góc máy chuẩn gu</h4>
            <p>Chỉ lấy sản phẩm đang có sẵn trong kho Đức Anh Tech</p>
          </div>
        </div>
        <ol class="ai-guide-steps">
          <li class="ai-guide-step">
            <span class="ai-guide-step-num">1</span>
            <div>
              <strong>Kéo chọn mức ngân sách dự kiến</strong>
              <span>Từ 500.000₫ đến 8.000.000₫ — AI cam kết tổng combo không vượt ngân sách bạn chọn.</span>
            </div>
          </li>
          <li class="ai-guide-step">
            <span class="ai-guide-step-num">2</span>
            <div>
              <strong>Chọn đúng nhu cầu sử dụng chính</strong>
              <span>Học tập, Gaming PC, Game Mobile hoặc Stream để AI cân đối ưu tiên từng món gear.</span>
            </div>
          </li>
          <li class="ai-guide-step">
            <span class="ai-guide-step-num">3</span>
            <div>
              <strong>Bấm "Khởi tạo cấu hình AI" &amp; chốt giỏ</strong>
              <span>Xem giải thích phối đồ chi tiết rồi thêm trọn bộ vào giỏ hàng chỉ bằng 1 chạm.</span>
            </div>
          </li>
        </ol>
      </div>
    `;
  }

  function openAiSetupModal(budget, need, autoRun = false) {
    if (budget !== undefined && budget !== null && !Number.isNaN(Number(budget))) {
      state.aiBuilder.budget = Number(budget);
    }
    if (need !== undefined && need !== null && String(need).trim() !== "") {
      state.aiBuilder.use_case = normalizeAiUseCase(need);
    }

    syncAiBuilderControlsUI();
    openModal("aiComboModal");

    if (autoRun) {
      runAISetupBuilder();
    } else if (state.aiBuilder.lastCombo) {
      renderAIComboModal(state.aiBuilder.lastCombo);
    } else {
      renderAiGuideState();
    }
  }
  window.openAiSetupModal = openAiSetupModal;

  function initAISetupBuilder() {
    const slider = document.getElementById("aiBudgetSlider");
    const chipsWrap = document.getElementById("aiUseCaseChips");
    const buildBtn = document.getElementById("aiBuildBtn");

    if (slider) {
      slider.addEventListener("input", () => {
        state.aiBuilder.budget = Number(slider.value);
        syncAiBuilderControlsUI();
      });
    }

    if (chipsWrap) {
      chipsWrap.querySelectorAll(".ai-chip").forEach((chip) => {
        chip.addEventListener("click", () => {
          state.aiBuilder.use_case = chip.dataset.usecase || "gaming-pc";
          syncAiBuilderControlsUI();
        });
      });
    }

    if (buildBtn) {
      buildBtn.addEventListener("click", runAISetupBuilder);
    }

    document.getElementById("aiOpenSavedComboBtn")?.addEventListener("click", () => {
      const saved = loadSavedAiCombo();
      if (!saved) {
        showToast("Chưa có bộ setup nào được lưu.", "info");
        return;
      }
      const hydrated = hydrateAiComboFromIds(saved.ids, saved.budget, saved.use_case, saved.reason);
      if (!hydrated) {
        showToast("Các sản phẩm trong bộ đã lưu hiện không còn trong danh mục.", "warning");
        return;
      }
      state.aiBuilder.budget = hydrated.budget;
      state.aiBuilder.use_case = hydrated.use_case;
      state.aiBuilder.lastCombo = hydrated;
      syncAiBuilderControlsUI();
      renderAIComboModal(hydrated);
    });

    window.addEventListener("dat-account", refreshSavedAiComboBtn);
    refreshSavedAiComboBtn();
    syncAiBuilderControlsUI();
    renderAiGuideState();
  }

  function savedAiComboKey() {
    return "dat_saved_ai_combo_" + (getStoredUser()?.id ?? "guest");
  }

  function loadSavedAiCombo() {
    try {
      const raw = JSON.parse(localStorage.getItem(savedAiComboKey()));
      if (!raw || !Array.isArray(raw.ids) || !raw.ids.length) return null;
      return raw;
    } catch { return null; }
  }

  function refreshSavedAiComboBtn() {
    const btn = document.getElementById("aiOpenSavedComboBtn");
    if (!btn) return;
    const saved = loadSavedAiCombo();
    if (!saved) {
      btn.hidden = true;
      return;
    }
    btn.hidden = false;
    btn.textContent = `Mở bộ đã lưu (${saved.ids.length} món · ${formatVND(saved.total_price || 0)})`;
  }

  function hydrateAiComboFromIds(ids, budget, useCase, reason) {
    const products = ids
      .map((id) => state.productCacheById.get(Number(id)) || state.products.find((p) => Number(p.id) === Number(id)))
      .filter(Boolean);
    if (!products.length) return null;
    const totalPrice = products.reduce((sum, p) => sum + Number(p.price || 0), 0);
    return {
      products,
      total_price: totalPrice,
      budget: Number(budget) || Math.max(1000000, Math.ceil(totalPrice / 250000) * 250000),
      use_case: useCase || state.aiBuilder.use_case || "hoc-tap",
      reason: reason || "Bộ góc máy được mở từ link chia sẻ / bộ đã lưu của bạn.",
    };
  }

  let sharedComboChecked = false;
  function maybeOpenSharedAiCombo() {
    if (sharedComboChecked) return;
    const params = new URLSearchParams(location.search);
    const rawIds = params.get("combo");
    if (!rawIds) {
      sharedComboChecked = true;
      return;
    }
    const ids = [...new Set(rawIds.split(",").map((s) => Number(s.trim())).filter((n) => Number.isSafeInteger(n) && n > 0))];
    if (!ids.length) {
      sharedComboChecked = true;
      return;
    }
    const hydrated = hydrateAiComboFromIds(
      ids,
      params.get("budget"),
      params.get("use"),
      "Bộ setup được chia sẻ qua liên kết — bạn có thể đổi từng món hoặc thêm trọn bộ vào giỏ hàng."
    );
    if (!hydrated) return;
    sharedComboChecked = true;
    state.aiBuilder.budget = hydrated.budget;
    state.aiBuilder.use_case = hydrated.use_case;
    state.aiBuilder.lastCombo = hydrated;
    syncAiBuilderControlsUI();
    openModal("aiComboModal");
    renderAIComboModal(hydrated);
  }

  async function runAISetupBuilder() {
    const btn = document.getElementById("aiBuildBtn");
    const body = document.getElementById("aiComboBody");
    if (!btn) return;
    const origHtml = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = `<span class="spinner"></span><span>Đức Anh Tech AI đang phối góc máy...</span>`;

    if (body) {
      body.innerHTML = `
        <div class="ai-loading-box">
          <span class="spinner" aria-hidden="true"></span>
          <strong>Đức Anh Tech AI đang phân tích kho hàng &amp; phối combo...</strong>
          <span>Ngân sách ${formatVND(state.aiBuilder.budget)} • Đang chọn 2–4 phụ kiện tương thích nhất</span>
        </div>
      `;
    }

    try {
      const res = await fetch(`${API_BASE}/api/ai/setup-builder`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          budget: state.aiBuilder.budget,
          use_case: state.aiBuilder.use_case,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "AI chưa thể thiết kế combo lúc này!");

      state.aiBuilder.lastCombo = data;
      (data.products || []).forEach((p) => state.productCacheById.set(p.id, p));
      renderAIComboModal(data);
      openModal("aiComboModal");
    } catch (err) {
      showToast(err.message, "error");
      if (state.aiBuilder.lastCombo) {
        renderAIComboModal(state.aiBuilder.lastCombo);
      } else {
        renderAiGuideState();
      }
    } finally {
      btn.disabled = false;
      btn.innerHTML = origHtml;
    }
  }

  function renderAIComboModal(data) {
    const body = document.getElementById("aiComboBody");
    if (!body) return;
    const products = (data.products || []).slice();
    const totalPrice = products.reduce((sum, p) => sum + Number(p.price || 0), 0);
    data.total_price = totalPrice;
    const budget = Number(data.budget || 0);
    const diff = budget - totalPrice;
    const allCatalog = state.products.length ? state.products : [...state.productCacheById.values()];
    const selectedIds = new Set(products.map((p) => Number(p.id)));
    const saved = loadSavedAiCombo();
    const isCurrentlySaved = Boolean(
      saved && saved.ids.length === products.length && saved.ids.every((id, i) => Number(id) === Number(products[i].id))
    );

    body.innerHTML = `
      <div class="ai-reason-box">
        <strong>Nhận xét từ Đức Anh Tech AI:</strong><br/>
        ${escapeHtml(data.reason || "Bộ phụ kiện tối ưu trong ngân sách của bạn.")}
      </div>

      <div class="ai-combo-list">
        ${products
          .map((p, idx) => {
            const alternatives = allCatalog
              .filter((cand) =>
                cand.category === p.category &&
                cand.category !== "combo-setup" &&
                (Number(cand.id) === Number(p.id) || (Number(cand.stock) > 0 && !selectedIds.has(Number(cand.id))))
              )
              .sort((a, b) => Number(a.price) - Number(b.price));
            return `
          <div class="ai-combo-item">
            <img
              src="${escapeHtml(p.image || "")}"
              alt="${escapeHtml(p.name)}"
              data-name="${escapeHtml(p.name)}"
              data-cat="${escapeHtml(p.category || "")}"
              onerror="this.onerror=null;this.src=window.getProductFallbackImg(this.dataset.name,this.dataset.cat)"
            />
            <div class="ai-combo-info">
              <h4 data-combo-detail="${p.id}">${escapeHtml(p.name)}</h4>
              <div class="product-specs">
                ${getProductHighlights(p).map((s) => `<span class="spec-pill">${escapeHtml(s)}</span>`).join("")}
              </div>
              ${alternatives.length > 1 ? `
                <select class="ai-combo-swap" data-swap-index="${idx}" aria-label="Đổi sản phẩm cùng danh mục">
                  ${alternatives.map((alt) => `
                    <option value="${alt.id}" ${Number(alt.id) === Number(p.id) ? "selected" : ""}>
                      ${Number(alt.id) === Number(p.id) ? "Đang chọn: " : "Đổi sang: "}${escapeHtml(alt.name)} (${formatVND(alt.price)})
                    </option>
                  `).join("")}
                </select>
              ` : ""}
            </div>
            <div style="text-align:right; flex-shrink:0;">
              <div style="font-weight:800; color:var(--accent);">${formatVND(p.price)}</div>
              <div style="font-size:0.75rem; color:var(--success);">Còn ${p.stock} món</div>
            </div>
          </div>
        `;
          })
          .join("")}
      </div>

      <div class="ai-combo-footer">
        <div>
          <div style="font-size:0.82rem; color:var(--text-muted);">Tổng tiền thực tế (${products.length} sản phẩm)</div>
          <div style="font-size:1.45rem; font-weight:800; color:var(--accent);">${formatVND(totalPrice)}</div>
          ${budget > 0 ? (diff >= 0
            ? `<div style="font-size:0.78rem; color:var(--success);">Tiết kiệm ${formatVND(diff)} so với ngân sách ${formatVND(budget)}</div>`
            : `<div style="font-size:0.78rem; color:var(--accent);">Vượt ngân sách ${formatVND(-diff)} (ngân sách ${formatVND(budget)})</div>`
          ) : ""}
        </div>
        <div class="ai-combo-actions">
          <button type="button" id="saveComboBtn" class="ai-combo-sub-btn">
            ${isCurrentlySaved ? "Đã lưu bộ ✓" : "Lưu bộ này"}
          </button>
          <button type="button" id="shareComboBtn" class="ai-combo-sub-btn">
            Sao chép link
          </button>
          <button type="button" id="addAllComboBtn" class="btn-primary" style="padding:0 22px;">
            Thêm trọn bộ vào giỏ hàng
          </button>
        </div>
      </div>
    `;

    body.querySelectorAll("[data-combo-detail]").forEach((el) => {
      el.addEventListener("click", () => {
        closeModal("aiComboModal");
        openProductDetail(Number(el.dataset.comboDetail));
      });
    });

    body.querySelectorAll("[data-swap-index]").forEach((sel) => {
      sel.addEventListener("change", () => {
        const idx = Number(sel.dataset.swapIndex);
        const nextId = Number(sel.value);
        const replacement = allCatalog.find((c) => Number(c.id) === nextId);
        if (!replacement) return;
        const nextProducts = products.slice();
        nextProducts[idx] = replacement;
        const updated = {
          ...data,
          products: nextProducts,
          total_price: nextProducts.reduce((sum, item) => sum + Number(item.price || 0), 0),
        };
        state.aiBuilder.lastCombo = updated;
        renderAIComboModal(updated);
      });
    });

    document.getElementById("saveComboBtn")?.addEventListener("click", () => {
      const payload = {
        ids: products.map((p) => Number(p.id)),
        total_price: totalPrice,
        budget,
        use_case: data.use_case || state.aiBuilder.use_case,
        reason: data.reason || "",
        saved_at: Date.now(),
      };
      localStorage.setItem(savedAiComboKey(), JSON.stringify(payload));
      refreshSavedAiComboBtn();
      const saveBtn = document.getElementById("saveComboBtn");
      if (saveBtn) saveBtn.textContent = "Đã lưu bộ ✓";
      showToast("Đã lưu bộ setup! Bạn có thể mở lại bất cứ lúc nào.", "success");
    });

    document.getElementById("shareComboBtn")?.addEventListener("click", async () => {
      const base = usesCleanProductUrls() ? `${location.origin}/store/` : location.href.split(/[?#]/)[0];
      const q = new URLSearchParams();
      q.set("combo", products.map((p) => p.id).join(","));
      if (budget > 0) q.set("budget", String(budget));
      if (data.use_case || state.aiBuilder.use_case) q.set("use", data.use_case || state.aiBuilder.use_case);
      const shareUrl = `${base}?${q.toString()}`;
      const ok = await copyToClipboardQuick(shareUrl);
      showToast(ok ? "Đã sao chép link bộ setup! Gửi cho bạn bè để mở ngay." : `Link bộ setup: ${shareUrl}`, ok ? "success" : "info");
    });

    document.getElementById("addAllComboBtn")?.addEventListener("click", () => {
      products.forEach((p) => addToCart(p, 1));
      closeModal("aiComboModal");
      openCartDrawer();
    });
  }

  // ==========================================================================
  // SHOP THE SETUP HOTSPOTS
  // ==========================================================================
  function initSetupHotspots() {
    document.querySelectorAll("[data-setup-name]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const targetName = btn.dataset.setupName;
        const name = targetName.toLowerCase();
        const matches = (product) => product.category !== "combo-setup" && product.name.toLowerCase().includes(name);
        const cached = Array.from(state.productCacheById.values()).find(matches);
        if (cached) {
          openProductDetail(cached.id);
          return;
        }
        try {
          const res = await fetch(`${API_BASE}/api/products?search=${encodeURIComponent(targetName)}`);
          if (!res.ok) throw new Error("Product search failed");
          const product = (await res.json()).find(matches);
          if (product) {
            state.productCacheById.set(product.id, product);
            openProductDetail(product.id);
          } else {
            showToast(`Không tìm thấy "${targetName}" trong kho.`, "error");
          }
        } catch (_) {
          showToast("Không thể kết nối máy chủ!", "error");
        }
      });
    });
  }

  // ==========================================================================
  // SO SÁNH AI (AI SPEC BATTLE)
  // ==========================================================================
  const COMPARE_STORAGE_KEY = "dat_compare_list";
  let compareRequest;
  let compareSession;

  function openComparePage(view) {
    const page = document.getElementById("aiCompareModal");
    if (page.hidden) {
      history.pushState({ ...history.state, compareView: view }, "", location.href);
    } else {
      history.replaceState({ ...history.state, compareView: view }, "", location.href);
    }
    showComparePage();
  }

  function showComparePage() {
    const page = document.getElementById("aiCompareModal");
    if (page.hidden) {
      compareSession = { trigger: document.activeElement };
      page.hidden = false;
      syncStorePageInert();
      syncPageScrollLock();
    }
    page.scrollTop = 0;
    window.lucide?.createIcons?.();
    document.getElementById("compareBackBtn").focus({ preventScroll: true });
  }

  function closeComparePage() {
    if (!compareSession || compareSession.closing) return;
    compareSession.closing = true;
    history.back();
  }

  function syncCompareHistory() {
    const view = history.state?.compareView;
    if (view) {
      showComparePage();
      if (view.baseProduct) renderCompareQuickPick(view.baseProduct);
      else loadAIComparison(view.ids);
      return;
    }
    if (!compareSession) return;
    const trigger = hideComparePage();
    const fallback = document.querySelector("#productDetailPage.open #detailCompareBtn") || document.getElementById("runCompareBtn");
    (trigger?.isConnected && trigger !== document.body ? trigger : fallback)?.focus({ preventScroll: true });
  }

  function hideComparePage() {
    const trigger = compareSession?.trigger;
    const page = document.getElementById("aiCompareModal");
    compareSession = null;
    compareRequest?.abort();
    page.hidden = true;
    if (page.inert) window.closeDatChat?.();
    document.getElementById("aiCompareStatus").textContent = "";
    syncStorePageInert();
    syncPageScrollLock();
    return trigger;
  }

  function initComparePage() {
    const page = document.getElementById("aiCompareModal");
    document.getElementById("compareBackBtn").addEventListener("click", closeComparePage);
    document.getElementById("compareCloseBtn").addEventListener("click", closeComparePage);
    document.addEventListener("keydown", (event) => {
      if (event.key !== "Tab" || page.hidden || page.inert || document.querySelector(".modal-backdrop.open, #cartDrawer.open, #addressDrawer.open")) return;
      const stops = [...page.querySelectorAll("button:not(:disabled), [tabindex='0']")].filter((stop) => !stop.closest("[hidden]"));
      const first = stops[0];
      const last = stops.at(-1);
      const active = document.activeElement;
      if (!page.contains(active) || active === (event.shiftKey ? first : last)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    });
    window.addEventListener("popstate", syncCompareHistory);
    syncCompareHistory();
  }

  function normalizeCompareText(value) {
    return String(value || "")
      .normalize("NFC")
      .trim()
      .toLowerCase();
  }

  function getProductCompareGroup(product) {
    if (!product) return { key: "other", label: "Sản phẩm" };
    const cat = normalizeCompareText(product.category);
    const catName = String(product.category_name || "").trim();
    const catNameLower = normalizeCompareText(catName);
    const name = normalizeCompareText(product.name);
    const hasAny = (keywords) => keywords.some((kw) => name.includes(kw));

    // 1. Combo & Setup
    if (
      cat === "combo-setup" ||
      catNameLower.includes("combo") ||
      /^(?:combo|bộ|bo|set)\s/.test(name)
    ) {
      return { key: "combo", label: "Combo & Setup" };
    }

    // 2. Bao ngón tay chơi game
    if (hasAny(["bao ngón", "bao ngon", "bao tay", "găng tay", "gang tay", "túi thấm mồ hôi", "tui tham mo hoi"])) {
      return { key: "finger_sleeve", label: "Bao ngón tay chơi game" };
    }

    // 3. Sò lạnh tản nhiệt
    if (hasAny(["sò lạnh", "so lanh", "quạt tản nhiệt", "quat tan nhiet", "tản nhiệt điện thoại", "tan nhiet dien thoai", "funcooler"])) {
      return { key: "cooler", label: "Sò lạnh tản nhiệt" };
    }

    // 4. Tay cầm & Nút bắn (tránh nhầm "Rapid Trigger" của bàn phím cơ)
    const isKeyboardName = hasAny(["bàn phím", "ban phim", "keyboard"]);
    if (
      hasAny(["tay cầm", "tay cam", "gamepad", "nút bắn", "nut ban"]) ||
      (!isKeyboardName && name.includes("trigger"))
    ) {
      return { key: "gamepad", label: "Tay cầm & Nút bắn" };
    }

    // 5. Pin dự phòng (ưu tiên trước Cáp sạc vì có mẫu tích hợp cáp)
    if (hasAny(["pin dự phòng", "pin du phong", "sạc dự phòng", "sac du phong", "powerbank", "power bank"])) {
      return { key: "powerbank", label: "Pin dự phòng" };
    }

    // 6. Cáp sạc (tách riêng khỏi củ sạc và Mobile Gaming)
    if (hasAny(["cáp", "cap sac", "dây sạc", "day sac", "cable"])) {
      return { key: "cable", label: "Cáp sạc" };
    }

    // 7. Củ sạc nhanh
    if (hasAny(["củ sạc", "cu sac", "trạm sạc", "tram sac", "sạc nhanh", "sac nhanh", "adapter"]) || /\bgan\d*\b/.test(name)) {
      return { key: "charger", label: "Củ sạc nhanh" };
    }

    // 8. Lót chuột
    if (hasAny(["lót chuột", "lot chuot", "pad chuột", "pad chuot", "mousepad", "deskmat"])) {
      return { key: "mousepad", label: "Lót chuột" };
    }

    // 9. Chuột gaming
    if (hasAny(["chuột", "chuot", "mouse"])) {
      return { key: "mouse", label: "Chuột gaming" };
    }

    // 10. Kê tay bàn phím (tránh nhầm với bàn phím cơ)
    if (hasAny(["kê tay", "ke tay", "wrist rest"])) {
      return { key: "wrist_rest", label: "Kê tay bàn phím" };
    }

    // 11. Bàn phím cơ / Keycap / Switch
    if (isKeyboardName) {
      return { key: "keyboard", label: "Bàn phím cơ" };
    }
    if (name.includes("keycap")) {
      return { key: "keycap", label: "Keycap" };
    }
    if (name.includes("switch")) {
      return { key: "switch", label: "Switch phím cơ" };
    }

    // 12. Tai nghe
    if (hasAny(["tai nghe", "headset", "earbuds", "in-ear", "iem", "buds"])) {
      return { key: "headset", label: "Tai nghe" };
    }

    // 13. Webcam (ưu tiên trước Micro vì Webcam có thể ghi "Dual Mic")
    if (hasAny(["webcam", "camera livestream"])) {
      return { key: "webcam", label: "Webcam" };
    }

    // 14. Micro thu âm
    if (hasAny(["micro", "mic "]) || name.endsWith(" mic")) {
      return { key: "microphone", label: "Micro thu âm" };
    }

    // 15. Loa
    if (hasAny(["loa", "speaker"])) {
      return { key: "speaker", label: "Loa" };
    }

    // 16. Đèn Setup
    if (hasAny(["đèn", "den ", "light bar", "lightbar"])) {
      return { key: "lighting", label: "Đèn Setup" };
    }

    // 17. Arm & Giá đỡ
    if (hasAny(["arm", "tay nâng", "tay nang", "giá đỡ", "gia do", "giá treo", "đế dựng", "kệ màn hình", "ke man hinh", "kệ đặt màn hình", "ke dat man hinh", "desk shelf", "stand"])) {
      return { key: "mount", label: "Arm & Giá đỡ" };
    }

    // 18. Hub & Cổng chuyển
    if (hasAny(["hub", "dock", "chuyển đổi", "chuyen doi", "đầu chuyển", "dau chuyen"])) {
      return { key: "hub", label: "Hub & Cổng chuyển" };
    }

    // 19. Túi đựng / Ốp / Miếng dán / Kính cường lực
    if (hasAny(["túi đựng", "tui dung", "túi chống sốc", "tui chong soc"])) {
      return { key: "bag", label: "Túi đựng phụ kiện" };
    }
    if (hasAny(["ốp lưng", "op lung", "ốp ", "op "])) {
      return { key: "case", label: "Ốp bảo vệ" };
    }
    if (hasAny(["miếng dán", "mieng dan", "kính cường lực", "kinh cuong luc"])) {
      return { key: "screen_protector", label: "Miếng dán & Cường lực" };
    }

    // Fallback theo category nếu không khớp từ khóa nào
    if (cat === "ban-phim-co" || catNameLower.includes("bàn phím")) {
      return { key: "keyboard", label: "Bàn phím cơ" };
    }
    if (cat === "chuot-lot-chuot" || catNameLower.includes("chuột")) {
      return { key: "mouse", label: "Chuột gaming" };
    }
    if (cat === "am-thanh" || catNameLower.includes("âm thanh")) {
      return { key: "headset", label: "Tai nghe" };
    }
    if (cat === "sac-nhanh-cap" || catNameLower.includes("sạc")) {
      return { key: "charger", label: "Củ sạc nhanh" };
    }

    return { key: cat || "other", label: catName || cat || "Sản phẩm" };
  }

  function sanitizeCompareList(restore = false) {
    let hadMismatch = false;
    try {
      const saved = localStorage.getItem(COMPARE_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        const valid = Array.isArray(parsed) && parsed.length <= 3 &&
          parsed.every((item) => Number.isSafeInteger(item?.id) && item.id > 0 && typeof item.name === "string") &&
          new Set(parsed.map((item) => item.id)).size === parsed.length;
        const baseKey = valid ? getProductCompareGroup(parsed[0]).key : null;
        if (!valid || parsed.some((item) => getProductCompareGroup(item).key !== baseKey)) {
          localStorage.removeItem(COMPARE_STORAGE_KEY);
          hadMismatch = true;
        } else if (restore) {
          state.compareList = parsed;
        }
      }
    } catch {
      localStorage.removeItem(COMPARE_STORAGE_KEY);
    }

    if (state.compareList.length > 1) {
      const baseKey = getProductCompareGroup(state.compareList[0]).key;
      const isConsistent = state.compareList.every(
        (item) => getProductCompareGroup(item).key === baseKey
      );
      if (!isConsistent) {
        state.compareList = [];
        try {
          localStorage.removeItem(COMPARE_STORAGE_KEY);
        } catch {}
        hadMismatch = true;
      }
    }
    return !hadMismatch;
  }

  function getSameGroupCompareSuggestions(baseProduct, limit = 5) {
    if (!baseProduct) return [];
    const baseGroup = getProductCompareGroup(baseProduct);
    const pool = Array.from(state.productCacheById.values());
    const candidates = pool.filter(
      (p) =>
        p &&
        p.id !== baseProduct.id &&
        getProductCompareGroup(p).key === baseGroup.key
    );
    // Ưu tiên sản phẩm còn hàng lên trước
    candidates.sort((a, b) => {
      const aIn = Number(a.stock) > 0 ? 1 : 0;
      const bIn = Number(b.stock) > 0 ? 1 : 0;
      if (aIn !== bIn) return bIn - aIn;
      return Math.abs((a.price || 0) - (baseProduct.price || 0)) - Math.abs((b.price || 0) - (baseProduct.price || 0));
    });
    return candidates.slice(0, limit);
  }

  function toggleCompareProduct(product) {
    sanitizeCompareList();
    const idx = state.compareList.findIndex((p) => p.id === product.id);
    if (idx >= 0) {
      state.compareList.splice(idx, 1);
    } else {
      const targetGroup = getProductCompareGroup(product);
      if (state.compareList.length === 0) {
        const pool = Array.from(state.productCacheById.values());
        if (pool.length > 0) {
          const sameGroupCount = pool.filter(
            (p) => p && getProductCompareGroup(p).key === targetGroup.key
          ).length;
          if (sameGroupCount < 2) {
            showToast(
              `Hiện Đức Anh Tech chỉ có 1 mẫu thuộc nhóm "${targetGroup.label}", chưa có sản phẩm cùng loại khác để so sánh.`,
              "info"
            );
            return;
          }
        }
      }
      if (state.compareList.length >= 1) {
        const activeGroup = getProductCompareGroup(state.compareList[0]);
        if (activeGroup.key !== targetGroup.key) {
          showToast(
            `Chỉ có thể so sánh sản phẩm cùng loại! Bạn đang chọn nhóm "${activeGroup.label}" — hãy chọn thêm ${activeGroup.label} khác hoặc xóa món cũ để so sánh ${targetGroup.label}.`,
            "error"
          );
          return;
        }
      }
      if (state.compareList.length >= 3) {
        showToast("Chỉ chọn tối đa 3 sản phẩm cùng loại để so sánh AI!", "error");
        return;
      }
      state.compareList.push(product);
    }
    syncCompareSelection();
  }

  function syncCompareSelection() {
    try {
      if (state.compareList.length) {
        localStorage.setItem(COMPARE_STORAGE_KEY, JSON.stringify(state.compareList));
      } else {
        localStorage.removeItem(COMPARE_STORAGE_KEY);
      }
    } catch {}
    renderCompareFloatingBar();
    renderProductsGrid(isDefaultFeaturedView());
  }

  function renderCompareFloatingBar() {
    const bar = document.getElementById("compareFloatingBar");
    const itemsWrap = document.getElementById("compareBarItems");
    const runBtn = document.getElementById("runCompareBtn");
    if (!bar || !itemsWrap || !runBtn) return;

    if (!state.compareList.length) {
      bar.classList.remove("visible");
      return;
    }

    bar.classList.add("visible");
    const count = state.compareList.length;
    runBtn.disabled = false;
    runBtn.classList.toggle("is-waiting", count < 2);
    runBtn.textContent =
      count < 2 ? "Chọn thêm món" : `So sánh ngay (${count})`;

    const activeGroup = getProductCompareGroup(state.compareList[0]);

    itemsWrap.innerHTML =
      `<span class="compare-group-badge" title="Nhóm đang so sánh">${escapeHtml(activeGroup.label)}</span>` +
      state.compareList
        .map(
          (p) => `
      <div class="compare-mini-chip">
        <span title="${escapeHtml(p.name)}">${escapeHtml(p.name)}</span>
        <button type="button" data-remove-compare="${p.id}" aria-label="Bỏ chọn">&times;</button>
      </div>
    `
        )
        .join("") +
      (count === 1
        ? `<span class="compare-placeholder-slot">+ Chọn thêm 1–2 món cùng loại</span>`
        : "");

    itemsWrap.querySelectorAll("[data-remove-compare]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = Number(btn.dataset.removeCompare);
        state.compareList = state.compareList.filter((p) => p.id !== id);
        syncCompareSelection();
      });
    });
  }

  function openCompareQuickPickModal(baseProduct) {
    const { id, name, category, category_name } = baseProduct;
    openComparePage({ baseProduct: { id, name, category, category_name } });
    renderCompareQuickPick(baseProduct);
  }

  function renderCompareQuickPick(baseProduct) {
    const body = document.getElementById("aiCompareBody");
    if (!body) return;
    compareRequest?.abort();
    document.getElementById("compareAskAi").hidden = true;
    document.getElementById("aiCompareStatus").textContent = "";
    const group = getProductCompareGroup(baseProduct);
    const suggestions = getSameGroupCompareSuggestions(baseProduct, 5);

    body.innerHTML = `
      <div class="compare-quick-modal">
        <p class="compare-quick-modal-desc">
          Bạn đang chọn <strong>${escapeHtml(baseProduct.name)}</strong> (nhóm <strong>${escapeHtml(group.label)}</strong>).
          Chọn nhanh 1 sản phẩm cùng loại bên dưới để bắt đầu <strong>AI Spec Battle</strong>:
        </p>
        ${
          suggestions.length
            ? `<div class="compare-quick-grid">
                ${suggestions
                  .map(
                    (s) => `
                  <button type="button" class="compare-quick-card" data-modal-pick-id="${s.id}">
                    <img
                      src="${escapeHtml(s.image || "")}"
                      alt="${escapeHtml(s.name)}"
                      data-name="${escapeHtml(s.name)}"
                      data-cat="${escapeHtml(s.category || "")}"
                      onerror="this.onerror=null;this.src=window.getProductFallbackImg(this.dataset.name,this.dataset.cat)"
                    />
                    <div class="compare-quick-card-info">
                      <strong>${escapeHtml(s.name)}</strong>
                      <span>${formatVND(s.price)}</span>
                    </div>
                  </button>
                `
                  )
                  .join("")}
              </div>`
            : `<div style="padding:24px; text-align:center; color:var(--text-muted);">Hiện chưa có thêm sản phẩm cùng nhóm "${escapeHtml(group.label)}" trong danh sách đang tải.</div>`
        }
      </div>
    `;

    body.querySelectorAll("[data-modal-pick-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const prod = state.productCacheById.get(Number(btn.dataset.modalPickId));
        const base = state.productCacheById.get(baseProduct.id) || state.compareList.find((item) => item.id === baseProduct.id);
        if (!prod || !base) return;
        state.compareList = [base];
        toggleCompareProduct(prod);
        if (state.compareList.length === 2) {
          runAICompare();
        }
      });
    });
  }

  async function runAICompare() {
    if (!sanitizeCompareList()) {
      renderCompareFloatingBar();
      renderProductsGrid(isDefaultFeaturedView());
      showToast("Đã tự động xóa dữ liệu so sánh cũ không cùng loại. Vui lòng chọn lại 2 sản phẩm cùng nhóm!", "info");
      return;
    }

    if (state.compareList.length === 1) {
      openCompareQuickPickModal(state.compareList[0]);
      return;
    }

    if (state.compareList.length < 2 || state.compareList.length > 3) return;

    const g1 = getProductCompareGroup(state.compareList[0]);
    const hasMismatch = state.compareList.some(
      (p) => getProductCompareGroup(p).key !== g1.key
    );
    if (hasMismatch) {
      state.compareList = [];
      try {
        localStorage.removeItem(COMPARE_STORAGE_KEY);
      } catch {}
      renderCompareFloatingBar();
      renderProductsGrid(isDefaultFeaturedView());
      showToast("Chỉ có thể so sánh sản phẩm cùng loại! Dữ liệu lệch nhóm đã được xóa.", "error");
      return;
    }

    const ids = state.compareList.map((product) => product.id);
    openComparePage({ ids });
    await loadAIComparison(ids);
  }

  async function loadAIComparison(ids, remainingProducts = []) {
    const body = document.getElementById("aiCompareBody");
    const status = document.getElementById("aiCompareStatus");
    if (!body) return;
    compareRequest?.abort();
    const request = new AbortController();
    compareRequest = request;
    document.getElementById("compareAskAi").hidden = true;
    body.innerHTML = `${remainingProducts.length ? renderCompareCards(remainingProducts) : ""}
      <div class="compare-message" aria-hidden="true">
        <div class="spinner"></div>
        <p>Đang đối chiếu thông số và phân tích sản phẩm…</p>
      </div>
    `;
    if (remainingProducts.length) bindCompareCards(body, remainingProducts);
    status.textContent = "Đang đối chiếu thông số và phân tích sản phẩm.";

    try {
      const res = await fetch(`${API_BASE}/api/ai/compare`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ product_ids: ids }),
        signal: request.signal,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Không thể so sánh sản phẩm!");
      if (request.signal.aborted) return;
      renderAICompareModal(data);
      status.textContent = "Đã có bảng thông số và kết quả so sánh.";
    } catch (err) {
      if (request.signal.aborted) return;
      status.textContent = err.message;
      const message = body.querySelector(".compare-message");
      if (message) message.textContent = err.message;
      else body.insertAdjacentHTML("beforeend", `<p class="compare-message" aria-hidden="true">${escapeHtml(err.message)}</p>`);
    } finally {
      if (compareRequest === request) compareRequest = null;
    }
  }

  function renderCompareSpecTable(rows, products, groupKey) {
    rows = rows.map((row) => {
      if (row.key !== "warranty") return row;
      return {
        ...row,
        cells: row.cells.map((cell, index) => {
          const product = products[index];
          const value = product.warranty || cell.value || getDetailPolicy(product).term;
          return { ...cell, value };
        }),
      };
    }).filter((row) => row.cells.filter((cell) => !cell.value).length < 2);
    if (!rows.length) return "";
    return `
      <section class="compare-specs${products.length === 3 ? " compare-specs--3" : ""}" aria-labelledby="compareSpecsTitle">
        <h4 id="compareSpecsTitle">Bảng đối chiếu thông số</h4>
        <div class="compare-spec-scroll" tabindex="0" role="region" aria-labelledby="compareSpecsTitle">
          <table aria-labelledby="compareSpecsTitle">
            <thead>
              <tr>
                <th scope="col">Tiêu chí</th>
                ${products.map((product) => `<th scope="col">${escapeHtml(product.compare_name || product.name)}</th>`).join("")}
              </tr>
            </thead>
            <tbody>
              ${rows.map((row) => `
                <tr>
                  <th scope="row">${escapeHtml(row.label)}</th>
                  ${row.cells.map((cell) => `<td>
                      ${cell.value ? escapeHtml(cell.value) : '<span class="compare-spec-missing">Chưa cập nhật</span>'}
                      ${cell.advantage ? `<span class="compare-advantage">${escapeHtml(cell.advantage)}</span>` : ""}
                    </td>`).join("")}
                </tr>`).join("")}
            </tbody>
          </table>
        </div>
      </section>
    `;
  }

  function renderCompareCards(products) {
    return `
      <div class="compare-grid compare-grid--${products.length}">
        ${products
          .map(
            (p) => `
          <article class="compare-col">
            <button type="button" class="compare-card-remove" data-compare-remove="${Number(p.id)}" aria-label="Gỡ ${escapeHtml(p.name)} khỏi so sánh">&times;</button>
            <img class="compare-product-image"
              src="${escapeHtml(p.image || "")}"
              alt="${escapeHtml(p.name)}"
              data-name="${escapeHtml(p.name)}"
              data-cat="${escapeHtml(p.category || "")}"
              onerror="this.onerror=null;this.src=window.getProductFallbackImg(this.dataset.name,this.dataset.cat)"
            />
            <div class="compare-card-info">
              <h4 title="${escapeHtml(p.name)}">${escapeHtml(p.name)}</h4>
              <div class="compare-card-meta">
                <strong>${formatVND(p.price)}</strong>
                <span>${p.review_count > 0 ? `★ ${Number(p.rating_avg).toFixed(1)} (${Number(p.review_count)})` : "Chưa có đánh giá"}</span>
              </div>
              <div class="compare-card-actions">
                <button type="button" class="btn-primary" data-compare-add="${Number(p.id)}" ${p.stock <= 0 ? "disabled" : ""}>
                  ${p.stock > 0 ? "Thêm vào giỏ" : "Hết hàng"}
                </button>
                <button type="button" class="btn-outline" data-compare-detail="${Number(p.id)}">Xem chi tiết</button>
              </div>
            </div>
          </article>
        `
          )
          .join("")}
        ${products.length === 2 ? '<span class="compare-vs" aria-hidden="true">VS</span>' : ""}
      </div>
    `;
  }

  function renderCompareScores(rows, products) {
    if (!rows.length) return "";
    return `
      <section class="compare-scores" aria-labelledby="compareScoresTitle">
        <h4 id="compareScoresTitle">Chấm điểm theo tiêu chí (AI Score)</h4>
        <p class="compare-score-note">Điểm tham khảo theo thông số và giá bán.</p>
        <ul class="compare-score-legend">
          ${products.map((p, index) => `<li class="compare-series-${index}"><span aria-hidden="true"></span>${escapeHtml(p.compare_name || p.name)}</li>`).join("")}
        </ul>
        <div class="compare-score-grid">
          ${rows.map((row) => {
            const scores = new Map(row.scores.map(({ product_id, value }) => [product_id, value]));
            return `
              <div class="compare-score-criterion">
                <h5>${escapeHtml(row.label)}</h5>
                ${products.map((p, index) => {
                  const value = scores.get(p.id);
                  const name = escapeHtml(p.compare_name || p.name);
                  const known = Number.isFinite(value) && value >= 0 && value <= 10;
                  return `
                    <div class="compare-score-line compare-series-${index}">
                      <span class="sr-only">${name}</span>
                      <span class="compare-score-track" aria-hidden="true">
                        ${known ? `<span style="width: ${value * 10}%"></span>` : ""}
                      </span>
                      <span class="compare-score-value">${known ? `${value.toFixed(1)}/10` : "Thiếu dữ liệu"}</span>
                    </div>`;
                }).join("")}
              </div>`;
          }).join("")}
        </div>
      </section>`;
  }

  function renderCompareAskAi(products) {
    const section = document.getElementById("compareAskAi");
    const chips = document.getElementById("compareAskChips");
    const main = document.getElementById("compareAskMain");
    const byPrice = [...products].sort((a, b) => a.price - b.price);
    const [cheapest] = byPrice;
    const priciest = byPrice.at(-1);
    const shortName = (p) => p.compare_name || p.name;
    const names = products.map(shortName).join(", ");
    const questions = [
      "Mẫu nào đáng mua nhất trong tầm giá?",
      cheapest.price < priciest.price
        ? `Nên chọn ${shortName(cheapest)} hay bù tiền lên ${shortName(priciest)}?`
        : "Cùng tầm giá, nên chọn mẫu nào?",
      "So sánh độ bền & trải nghiệm thực tế",
    ];
    function ask(question, trigger) {
      if (!window.askDatAboutComparison) {
        showToast("Trợ lý AI chưa sẵn sàng. Vui lòng thử lại.", "error");
        return;
      }
      const details = products.map((p) => `- ${p.name}: ${formatVND(p.price)}`).join("\n");
      window.askDatAboutComparison(`${question}\n\nCác mẫu mình đang so sánh:\n${details}`, products.map((p) => p.id), trigger);
    }

    chips.replaceChildren(...questions.map((question) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "compare-ask-chip";
      button.textContent = question;
      button.setAttribute("aria-haspopup", "dialog");
      button.setAttribute("aria-controls", "datChatWindow");
      button.setAttribute("aria-label", `${question} — ${names}`);
      button.addEventListener("click", () => ask(question, button));
      return button;
    }));
    main.textContent = `Hỏi AI về ${products.length} mẫu này`;
    main.onclick = () => ask("Tư vấn giúp mình nên chọn mẫu nào và vì sao.", main);
    section.hidden = false;
  }

  function renderAICompareModal(data) {
    const body = document.getElementById("aiCompareBody");
    if (!body) return;
    const products = data.products || state.compareList;
    const rows = data.spec_rows || [];
    const scores = data.score_rows || [];
    const analysis = data.analysis;
    const reasonsByProduct = new Map(analysis?.recommendations?.map(({ product_id, reasons }) => [product_id, reasons]));
    const verdictProducts = products.filter((product) => reasonsByProduct.get(product.id)?.length);

    body.innerHTML = `
      ${renderCompareCards(products)}

      <div class="compare-results${rows.length || scores.length ? " compare-results--with-specs" : ""}">
        ${rows.length || scores.length ? `<div class="compare-results-specs">
          ${renderCompareSpecTable(rows, products, data.group?.key)}
          ${renderCompareScores(scores, products)}
        </div>` : ""}
        <section class="ai-verdict-box" aria-labelledby="compareVerdictTitle">
          <h4 id="compareVerdictTitle"><i data-lucide="sparkles" aria-hidden="true"></i>Phán quyết từ Đức Anh Tech AI</h4>
          <p class="compare-verdict-source">Đánh giá tổng hợp bởi Đức Anh Tech AI</p>
          ${analysis ? `
            <div class="compare-verdict-summary">
              <h5>Điểm khác biệt cốt lõi</h5>
              <p>${escapeHtml(analysis.difference)}</p>
            </div>
            ${verdictProducts.length ? `<div class="compare-verdict-options">
              ${verdictProducts.map((p) => `
                <div class="compare-verdict-option">
                  <h5>Chọn ${escapeHtml(p.compare_name || p.name)} nếu</h5>
                  <ul>${reasonsByProduct.get(p.id).map((reason) => `<li>${escapeHtml(reason)}</li>`).join("")}</ul>
                </div>`).join("")}
            </div>` : ""}
            <div class="compare-verdict-tip">
              <h5>Gợi ý chốt đơn</h5>
              <p>${escapeHtml(analysis.purchase_tip)}</p>
            </div>` : `
            <p>${escapeHtml(data.verdict || "")}</p>
            ${data.highlights?.length ? `<ul>${data.highlights.map((highlight) => `<li>${escapeHtml(highlight)}</li>`).join("")}</ul>` : ""}
          `}
        </section>
      </div>
    `;

    bindCompareCards(body, products);
    renderCompareAskAi(products);
    window.lucide?.createIcons?.();
  }

  function bindCompareCards(body, products) {
    body.querySelectorAll("[data-compare-remove]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const remaining = products.filter((p) => p.id !== Number(btn.dataset.compareRemove));
        state.compareList = remaining;
        syncCompareSelection();
        if (remaining.length === 1) {
          openCompareQuickPickModal(remaining[0]);
        } else {
          const ids = remaining.map((p) => p.id);
          openComparePage({ ids });
          loadAIComparison(ids, remaining);
        }
      });
    });
    body.querySelectorAll("[data-compare-add]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pid = Number(btn.dataset.compareAdd);
        const prod = products.find((p) => p.id === pid);
        if (prod) addToCart(prod, 1);
      });
    });
    body.querySelectorAll("[data-compare-detail]").forEach((btn) => {
      btn.addEventListener("click", () => openProductDetail(Number(btn.dataset.compareDetail)));
    });
  }

  // ==========================================================================
  // SMART SEARCH DROPDOWN & BỘ LỌC TÁCH 2 MÉP
  // ==========================================================================
  const TRENDING_SEARCH_KEYWORDS = [
    "Aula F75",
    "Chuột PAW3395",
    "Sò lạnh từ tính",
    "Sạc nhanh GaN",
    "Giá treo màn hình",
    "Bàn phím Nhôm CNC",
  ];

  const SMART_SEARCH_SHORTCUTS = [
    {
      id: "combo-ai",
      icon: "gift",
      label: "Combo & Setup AI ưu đãi",
      action: "category",
      category: "combo-setup",
    },
    {
      id: "top-kb",
      icon: "flame",
      label: "Top Bàn phím cơ bán chạy",
      action: "category",
      category: "ban-phim-co",
    },
    {
      id: "mobile-gaming",
      icon: "zap",
      label: "Phụ kiện Mobile Gaming",
      action: "category",
      category: "mobile-gaming",
    },
    {
      id: "ai-builder",
      icon: "sparkles",
      label: "AI Thiết kế góc máy 3 giây",
      action: "ai-builder",
    },
  ];

  function getRecentSearches() {
    try {
      const raw = localStorage.getItem(RECENT_SEARCH_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(parsed)) return [];
      return parsed
        .map((item) => String(item || "").trim())
        .filter(Boolean)
        .slice(0, 5);
    } catch (_) {
      return [];
    }
  }

  function saveRecentSearch(keyword) {
    const clean = String(keyword || "").trim();
    if (!clean) return getRecentSearches();
    const list = getRecentSearches().filter(
      (item) => item.toLowerCase() !== clean.toLowerCase()
    );
    list.unshift(clean);
    const next = list.slice(0, 5);
    try {
      localStorage.setItem(RECENT_SEARCH_STORAGE_KEY, JSON.stringify(next));
    } catch (_) {
      // Bỏ qua nếu trình duyệt chặn storage
    }
    return next;
  }

  function removeRecentSearch(keyword) {
    const clean = String(keyword || "").trim().toLowerCase();
    const next = getRecentSearches().filter((item) => item.toLowerCase() !== clean);
    try {
      localStorage.setItem(RECENT_SEARCH_STORAGE_KEY, JSON.stringify(next));
    } catch (_) {
      // Bỏ qua
    }
    return next;
  }

  function clearAllRecentSearches() {
    try {
      localStorage.removeItem(RECENT_SEARCH_STORAGE_KEY);
    } catch (_) {
      // Bỏ qua
    }
  }

  function scrollToElementSmooth(selector) {
    const el = document.querySelector(selector);
    if (!el) return;
    const headerHeight = document.getElementById("siteHeaderWrap")?.offsetHeight || 72;
    const top = el.getBoundingClientRect().top + window.scrollY - headerHeight - 12;
    window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
  }

  function initFiltersAndSearch() {
    // 1. Smart Search Dropdown & Debounced global search
    const searchWrap = document.getElementById("headerSearchWrap");
    const searchInput = document.getElementById("globalSearchInput");
    const searchClear = document.getElementById("searchClearBtn");
    const dropdown = document.getElementById("smartSearchDropdown");
    const productsTitle = document.getElementById("ssdProductsTitle");
    const productListEl = document.getElementById("ssdProductList");
    const viewAllBtn = document.getElementById("ssdViewAllBtn");
    const recentSection = document.getElementById("ssdRecentSection");
    const recentListEl = document.getElementById("ssdRecentList");
    const clearRecentBtn = document.getElementById("ssdClearRecentBtn");
    const trendingChipsEl = document.getElementById("ssdTrendingChips");
    const shortcutsGridEl = document.getElementById("ssdShortcutsGrid");

    let gridDebounceTimer = null;
    let dropdownDebounceTimer = null;
    let smartSearchReqId = 0;
    let isDropdownOpen = false;
    let featuredFetchPromise = null;

    function openSmartSearch() {
      if (!dropdown) return;
      if (!isDropdownOpen) {
        isDropdownOpen = true;
        dropdown.classList.add("open");
        dropdown.setAttribute("aria-hidden", "false");
        if (searchInput) searchInput.setAttribute("aria-expanded", "true");
      }
      renderRecentSearchesUI();
      const val = (searchInput?.value || "").trim();
      if (!val) {
        renderFeaturedInDropdown();
      } else {
        fetchDropdownSearchResults(val);
      }
    }

    function closeSmartSearch() {
      if (!dropdown || !isDropdownOpen) return;
      isDropdownOpen = false;
      dropdown.classList.remove("open");
      dropdown.setAttribute("aria-hidden", "true");
      if (searchInput) searchInput.setAttribute("aria-expanded", "false");
    }

    function applySearchToMainGrid(keyword, { scroll = false } = {}) {
      clearTimeout(gridDebounceTimer);
      state.filters.search = String(keyword || "").trim();
      state.filters.showAll = false;
      loadProducts();
      if (scroll) {
        scrollToElementSmooth("#catalog");
      }
    }

    function renderDropdownProducts(products, emptyText = "Không tìm thấy sản phẩm phù hợp") {
      if (!productListEl) return;
      if (!Array.isArray(products) || !products.length) {
        productListEl.innerHTML = `<div class="ssd-state-msg">${escapeHtml(emptyText)}</div>`;
        return;
      }

      productListEl.innerHTML = products
        .slice(0, 6)
        .map((p) => {
          const hasOrig = Number(p.original_price) > Number(p.price);
          return `
            <button type="button" class="ssd-product-item" data-ssd-product-id="${p.id}">
              <img
                class="ssd-product-thumb"
                src="${escapeHtml(p.image || "")}"
                alt="${escapeHtml(p.name)}"
                loading="lazy"
                data-name="${escapeHtml(p.name)}"
                data-cat="${escapeHtml(p.category || "")}"
                onerror="this.onerror=null;this.src=window.getProductFallbackImg(this.dataset.name,this.dataset.cat)"
              />
              <div class="ssd-product-info">
                <p class="ssd-product-name">${escapeHtml(p.name)}</p>
                <div class="ssd-product-prices">
                  <span class="ssd-price-current">${formatVND(p.price)}</span>
                  ${hasOrig ? `<span class="ssd-price-original">${formatVND(p.original_price)}</span>` : ""}
                </div>
              </div>
            </button>
          `;
        })
        .join("");

      productListEl.querySelectorAll("[data-ssd-product-id]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const id = Number(btn.dataset.ssdProductId);
          closeSmartSearch();
          if (id) window.openProductDetail(id);
        });
      });
    }

    async function ensureFeaturedProducts() {
      if (state.featuredProducts.length) return state.featuredProducts;
      if (!featuredFetchPromise) {
        featuredFetchPromise = fetch(`${API_BASE}/api/products?featured=true`)
          .then((res) => (res.ok ? res.json() : []))
          .then((list) => {
            if (Array.isArray(list)) {
              list.forEach((p) => state.productCacheById.set(p.id, p));
              state.featuredProducts = list.slice(0, 6);
            }
            return state.featuredProducts;
          })
          .catch(() => [])
          .finally(() => {
            featuredFetchPromise = null;
          });
      }
      return featuredFetchPromise;
    }

    async function renderFeaturedInDropdown() {
      if (productsTitle) productsTitle.textContent = "Sản phẩm nổi bật";
      if (viewAllBtn) viewAllBtn.hidden = true;

      if (state.featuredProducts.length) {
        renderDropdownProducts(state.featuredProducts.slice(0, 6));
        return;
      }

      if (productListEl) {
        productListEl.innerHTML = `<div class="ssd-state-msg">Đang tải sản phẩm nổi bật...</div>`;
      }
      const list = await ensureFeaturedProducts();
      if ((searchInput?.value || "").trim() === "") {
        renderDropdownProducts(list.slice(0, 6), "Chưa có sản phẩm nổi bật");
      }
    }

    window.__refreshSmartSearchFeatured = () => {
      if (isDropdownOpen && !(searchInput?.value || "").trim()) {
        renderFeaturedInDropdown();
      }
    };

    async function fetchDropdownSearchResults(query) {
      const clean = String(query || "").trim();
      if (!clean) {
        renderFeaturedInDropdown();
        return;
      }

      const reqId = ++smartSearchReqId;
      if (productsTitle) productsTitle.textContent = `Kết quả cho "${clean}"`;
      if (viewAllBtn) viewAllBtn.hidden = true;
      if (productListEl) {
        productListEl.innerHTML = `<div class="ssd-state-msg">Đang tìm kiếm...</div>`;
      }

      try {
        const res = await fetch(`${API_BASE}/api/products?search=${encodeURIComponent(clean)}`);
        if (!res.ok) throw new Error("Lỗi tìm kiếm");
        const list = await res.json();
        if (reqId !== smartSearchReqId) return;

        const results = Array.isArray(list) ? list : [];
        results.forEach((p) => state.productCacheById.set(p.id, p));
        renderDropdownProducts(results.slice(0, 6), "Không tìm thấy sản phẩm phù hợp");

        if (viewAllBtn) {
          if (results.length > 0) {
            viewAllBtn.hidden = false;
            viewAllBtn.dataset.query = clean;
            viewAllBtn.innerHTML = `<span>Xem tất cả ${results.length} kết quả cho "${escapeHtml(clean)}"</span>${SVG_ICONS.arrowRight}`;
          } else {
            viewAllBtn.hidden = true;
          }
        }
      } catch (_) {
        if (reqId !== smartSearchReqId) return;
        if (productListEl) {
          productListEl.innerHTML = `<div class="ssd-state-msg">Không thể tải kết quả tìm kiếm</div>`;
        }
        if (viewAllBtn) viewAllBtn.hidden = true;
      }
    }

    function renderRecentSearchesUI() {
      if (!recentSection || !recentListEl) return;
      const items = getRecentSearches();
      if (!items.length) {
        recentSection.hidden = true;
        recentListEl.innerHTML = "";
        return;
      }

      recentSection.hidden = false;
      recentListEl.innerHTML = items
        .map(
          (kw) => `
          <div class="ssd-recent-row">
            <button type="button" class="ssd-recent-select" data-recent-kw="${escapeHtml(kw)}">
              ${SVG_ICONS.clock}
              <span class="ssd-recent-text">${escapeHtml(kw)}</span>
            </button>
            <button type="button" class="ssd-recent-remove" data-remove-recent="${escapeHtml(kw)}" title="Xóa từ khóa" aria-label="Xóa ${escapeHtml(kw)}">
              ${SVG_ICONS.closeSm}
            </button>
          </div>
        `
        )
        .join("");

      recentListEl.querySelectorAll("[data-recent-kw]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          const kw = btn.dataset.recentKw || "";
          if (!kw || !searchInput) return;
          searchInput.value = kw;
          if (searchClear) searchClear.classList.add("visible");
          saveRecentSearch(kw);
          renderRecentSearchesUI();
          applySearchToMainGrid(kw, { scroll: true });
          closeSmartSearch();
        });
      });

      recentListEl.querySelectorAll("[data-remove-recent]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          removeRecentSearch(btn.dataset.removeRecent || "");
          renderRecentSearchesUI();
        });
      });
    }

    function renderTrendingChipsUI() {
      if (!trendingChipsEl) return;
      trendingChipsEl.innerHTML = TRENDING_SEARCH_KEYWORDS.map(
        (kw) => `
          <button type="button" class="ssd-trend-chip" data-trend-kw="${escapeHtml(kw)}">
            ${SVG_ICONS.trendingUp}
            <span>${escapeHtml(kw)}</span>
          </button>
        `
      ).join("");

      trendingChipsEl.querySelectorAll("[data-trend-kw]").forEach((chip) => {
        chip.addEventListener("click", () => {
          const kw = chip.dataset.trendKw || "";
          if (!kw || !searchInput) return;
          searchInput.value = kw;
          if (searchClear) searchClear.classList.add("visible");
          saveRecentSearch(kw);
          renderRecentSearchesUI();
          applySearchToMainGrid(kw, { scroll: true });
          closeSmartSearch();
        });
      });
    }

    function renderShortcutsUI() {
      if (!shortcutsGridEl) return;
      shortcutsGridEl.innerHTML = SMART_SEARCH_SHORTCUTS.map(
        (sc) => `
          <button type="button" class="ssd-shortcut-item" data-shortcut-id="${escapeHtml(sc.id)}">
            <span class="ssd-shortcut-icon" aria-hidden="true">${SVG_ICONS[sc.icon] || ""}</span>
            <span>${escapeHtml(sc.label)}</span>
          </button>
        `
      ).join("");

      shortcutsGridEl.querySelectorAll("[data-shortcut-id]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const sc = SMART_SEARCH_SHORTCUTS.find((item) => item.id === btn.dataset.shortcutId);
          if (!sc) return;
          closeSmartSearch();

          if (sc.action === "category") {
            state.filters.category = sc.category;
            state.filters.search = "";
            state.filters.showAll = false;
            if (searchInput) searchInput.value = "";
            if (searchClear) searchClear.classList.remove("visible");
            renderCategoryBar();
            loadProducts();
            scrollToElementSmooth("#catalog");
          } else if (sc.action === "ai-builder") {
            openAiSetupModal();
          }
        });
      });
    }

    renderTrendingChipsUI();
    renderShortcutsUI();
    renderRecentSearchesUI();

    if (clearRecentBtn) {
      clearRecentBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        clearAllRecentSearches();
        renderRecentSearchesUI();
      });
    }

    if (viewAllBtn) {
      viewAllBtn.addEventListener("click", () => {
        const kw = viewAllBtn.dataset.query || (searchInput?.value || "").trim();
        if (!kw) return;
        saveRecentSearch(kw);
        renderRecentSearchesUI();
        applySearchToMainGrid(kw, { scroll: true });
        closeSmartSearch();
      });
    }

    if (searchInput) {
      if (searchClear) searchClear.classList.toggle("visible", searchInput.value.length > 0);

      searchInput.addEventListener("focus", () => {
        openSmartSearch();
      });

      searchInput.addEventListener("click", () => {
        openSmartSearch();
      });

      searchInput.addEventListener("input", () => {
        const val = searchInput.value.trim();
        state.filters.showAll = false;
        if (searchClear) searchClear.classList.toggle("visible", searchInput.value.length > 0);
        if (!isDropdownOpen) openSmartSearch();

        // Live search trong dropdown (debounce 250ms)
        clearTimeout(dropdownDebounceTimer);
        if (!val) {
          smartSearchReqId++;
          renderFeaturedInDropdown();
        } else {
          dropdownDebounceTimer = setTimeout(() => {
            fetchDropdownSearchResults(val);
          }, 250);
        }

        // Giữ nguyên tìm kiếm chính trên lưới sản phẩm (debounce 300ms)
        clearTimeout(gridDebounceTimer);
        gridDebounceTimer = setTimeout(() => {
          state.filters.search = val;
          loadProducts();
        }, 300);
      });

      searchInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          clearTimeout(dropdownDebounceTimer);
          const val = searchInput.value.trim();
          if (val) {
            saveRecentSearch(val);
            renderRecentSearchesUI();
          }
          applySearchToMainGrid(val, { scroll: true });
          closeSmartSearch();
          searchInput.blur();
        } else if (e.key === "Escape") {
          closeSmartSearch();
          searchInput.blur();
        }
      });
    }

    if (searchClear && searchInput) {
      searchClear.addEventListener("click", (e) => {
        e.stopPropagation();
        clearTimeout(gridDebounceTimer);
        clearTimeout(dropdownDebounceTimer);
        smartSearchReqId++;
        searchInput.value = "";
        searchClear.classList.remove("visible");
        state.filters.search = "";
        state.filters.showAll = false;
        loadProducts();
        searchInput.focus();
        openSmartSearch();
      });
    }

    // Đóng dropdown khi click ra ngoài vùng tìm kiếm hoặc nhấn Esc
    document.addEventListener("click", (e) => {
      if (!isDropdownOpen || !searchWrap) return;
      if (!searchWrap.contains(e.target)) {
        closeSmartSearch();
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && isDropdownOpen) {
        closeSmartSearch();
      }
    });

    // 2. Use-case filter chips (left side)
    if (window.createSpecFilters) {
      specFilters = window.createSpecFilters({
        onChange: () => {
          state.filters.showAll = false;
          renderProductsGrid(isDefaultFeaturedView());
        },
        escapeHtml,
      });
    }
    document.querySelectorAll("#useCaseFilterBar .usecase-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        document.querySelectorAll("#useCaseFilterBar .usecase-chip").forEach((c) => c.classList.remove("active"));
        chip.classList.add("active");
        state.filters.use_case = chip.dataset.filterUc || "";
        loadProducts();
      });
    });

    // 3 & 4. Custom Dropdowns (Price range & Sort)
    const allCustomDropdowns = Array.from(document.querySelectorAll(".custom-dropdown"));

    function closeAllCustomDropdowns(exceptEl = null) {
      allCustomDropdowns.forEach((dd) => {
        if (dd !== exceptEl) {
          dd.classList.remove("open");
          const trig = dd.querySelector(".cd-trigger");
          if (trig) trig.setAttribute("aria-expanded", "false");
        }
      });
    }

    function initCustomDropdown(dropdownId, onChange) {
      const dd = document.getElementById(dropdownId);
      if (!dd) return null;
      const trigger = dd.querySelector(".cd-trigger");
      const labelEl = dd.querySelector(".cd-label");
      const options = Array.from(dd.querySelectorAll(".cd-option"));

      function setValue(val, triggerCallback = false) {
        dd.dataset.value = val;
        options.forEach((opt) => {
          const isMatch = (opt.dataset.value || "") === val;
          opt.classList.toggle("selected", isMatch);
          opt.setAttribute("aria-selected", isMatch ? "true" : "false");
          if (isMatch && labelEl) {
            const textEl = opt.querySelector(".cd-option-text");
            labelEl.textContent = textEl ? textEl.textContent.trim() : opt.textContent.trim();
          }
        });
        if (triggerCallback && typeof onChange === "function") {
          onChange(val);
        }
      }

      trigger?.addEventListener("click", (e) => {
        e.stopPropagation();
        const isOpen = dd.classList.contains("open");
        closeAllCustomDropdowns(isOpen ? null : dd);
        if (!isOpen) {
          dd.classList.add("open");
          trigger.setAttribute("aria-expanded", "true");
        }
      });

      options.forEach((opt) => {
        opt.addEventListener("click", (e) => {
          e.stopPropagation();
          const val = opt.dataset.value || "";
          setValue(val, true);
          dd.classList.remove("open");
          trigger?.setAttribute("aria-expanded", "false");
        });
      });

      return {
        reset: () => setValue("", false),
        setValue,
      };
    }

    const priceDropdown = initCustomDropdown("priceRangeDropdown", (val) => {
      if (!val) {
        state.filters.min_price = "";
        state.filters.max_price = "";
      } else {
        const [minP, maxP] = val.split("-");
        state.filters.min_price = minP || "";
        state.filters.max_price = maxP || "";
      }
      loadProducts();
    });

    const sortDropdown = initCustomDropdown("sortDropdown", (val) => {
      state.filters.sort = val;
      loadProducts();
    });

    document.addEventListener("click", (e) => {
      if (!e.target.closest(".custom-dropdown")) {
        closeAllCustomDropdowns();
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeAllCustomDropdowns();
      }
    });

    // 5. Expand or collapse the product list
    document.getElementById("loadMoreBtn")?.addEventListener("click", () => {
      state.filters.showAll = !state.filters.showAll;
      renderProductsGrid(isDefaultFeaturedView());
      if (!state.filters.showAll) {
        const heading = document.getElementById("catalogHeading");
        if (heading) {
          heading.style.scrollMarginTop = `${(document.getElementById("siteHeaderWrap")?.offsetHeight || 0) + 12}px`;
          heading.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }
    });

    // 6. Logo reset home
    document.getElementById("brandHomeBtn")?.addEventListener("click", (e) => {
      e.preventDefault();
      state.filters = {
        category: "all",
        use_case: "",
        min_price: "",
        max_price: "",
        search: "",
        sort: "",
        showAll: false,
      };
      if (searchInput) searchInput.value = "";
      if (searchClear) searchClear.classList.remove("visible");
      if (priceDropdown) priceDropdown.reset();
      if (sortDropdown) sortDropdown.reset();
      specFilters?.resetAll();
      document.querySelectorAll("#useCaseFilterBar .usecase-chip").forEach((c) => {
        c.classList.toggle("active", !c.dataset.filterUc);
      });
      renderCategoryBar();
      loadProducts();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  // ==========================================================================
  // CHẶNG 3 — 1. HỆ THỐNG TÀI KHOẢN, OTP GMAIL & HỒ SƠ CÁ NHÂN
  // ==========================================================================
  const authState = {
    returnToProductId: null,
    pendingCheckout: false,
    pendingAction: null,
    context: "default",
    mode: "login",
    forgotEmail: "",
    otpCountdown: 0,
    otpTimerId: null,
  };

  function setInlineMsg(elId, message = "") {
    const el = document.getElementById(elId);
    if (!el) return;
    if (message) {
      el.textContent = message;
      el.classList.add("visible");
    } else {
      el.textContent = "";
      el.classList.remove("visible");
    }
  }

  function readMobile(input, onError) {
    const phone = input.value.replace(/[\s.()\-]+/g, "").replace(/^\+?840?/, "0");
    if (/^0[35789][0-9]{8}$/.test(phone)) return phone;
    onError("Nhập số di động Việt Nam hợp lệ, ví dụ 0912 345 678 hoặc +84 912 345 678.");
    input.focus();
    return "";
  }

  function clearAuthMessages() {
    [
      "loginErrorBox",
      "loginSuccessBox",
      "registerErrorBox",
      "forgotStep1Error",
      "forgotStep2Error",
    ].forEach((id) => setInlineMsg(id, ""));
  }

  function updateAuthContextUI(mode) {
    const titleEl = document.getElementById("authModalTitle");
    const descEl = document.getElementById("authModalDesc");
    const segTabs = document.getElementById("authSegmentedTabs");
    const tabLogin = document.getElementById("authTabLogin");
    const tabRegister = document.getElementById("authTabRegister");
    const backCartBtn = document.getElementById("authBackToCartBtn");
    const footerArea = document.getElementById("authFooterArea");
    const isCheckoutGate = Boolean(authState.pendingCheckout);
    document.getElementById("guestChoice").hidden = !isCheckoutGate || mode === "forgot";
    const isTrackOrderGate =
      !isCheckoutGate &&
      (authState.context === "track_order" || authState.pendingAction === "open_orders");

    if (segTabs) {
      segTabs.style.display = mode === "forgot" ? "none" : "flex";
    }
    if (tabLogin && tabRegister) {
      const isReg = mode === "register";
      tabLogin.classList.toggle("active", !isReg);
      tabLogin.setAttribute("aria-selected", String(!isReg));
      tabRegister.classList.toggle("active", isReg);
      tabRegister.setAttribute("aria-selected", String(isReg));
    }

    if (mode === "forgot") {
      if (titleEl) titleEl.textContent = "Khôi phục mật khẩu";
      if (descEl) {
        descEl.textContent = "Nhập email đăng ký để nhận mã xác thực OTP 6 số và đặt lại mật khẩu mới.";
      }
    } else if (mode === "register") {
      if (titleEl) {
        titleEl.textContent = isCheckoutGate
          ? "Đăng ký để tiếp tục đặt hàng"
          : isTrackOrderGate
            ? "Đăng ký để tra cứu đơn hàng"
            : "Đăng ký Đức Anh Tech";
      }
      if (descEl) {
        descEl.textContent = isCheckoutGate
          ? "Giỏ hàng vẫn được giữ nguyên. Tạo tài khoản nhanh để hoàn tất đơn hàng và theo dõi giao nhận."
          : isTrackOrderGate
            ? "Xem trạng thái giao hàng 2H, lịch sử mua sắm và quản lý đơn hàng của bạn tại Đức Anh Tech."
            : "Tạo tài khoản thành viên để theo dõi đơn hàng đã đặt, quản lý đơn và nhận ưu đãi.";
      }
    } else {
      if (titleEl) {
        titleEl.textContent = isCheckoutGate
          ? "Thanh toán với tài khoản"
          : isTrackOrderGate
            ? "Đăng nhập để tra cứu đơn hàng"
            : "Đăng nhập Đức Anh Tech";
      }
      if (descEl) {
        descEl.textContent = isCheckoutGate
          ? "Đăng nhập để dùng địa chỉ đã lưu và xem lịch sử mua hàng."
          : isTrackOrderGate
            ? "Xem trạng thái giao hàng 2H, lịch sử mua sắm và quản lý đơn hàng của bạn tại Đức Anh Tech."
            : "Theo dõi đơn hàng đã đặt, quản lý đơn và nhận huy hiệu Đã mua hàng.";
      }
    }

    if (backCartBtn) {
      if (isCheckoutGate) {
        backCartBtn.textContent = "Quay lại giỏ hàng";
        backCartBtn.style.display = "inline-block";
      } else if (isTrackOrderGate) {
        backCartBtn.textContent = "Đóng lại";
        backCartBtn.style.display = "inline-block";
      } else {
        backCartBtn.style.display = "none";
      }
    }
    if (footerArea) {
      footerArea.style.display = "flex";
    }
  }

  function switchAuthView(mode) {
    clearAuthMessages();
    authState.mode = mode;
    const loginForm = document.getElementById("loginForm");
    const registerForm = document.getElementById("registerForm");
    const forgotPanel = document.getElementById("forgotPwdPanel");

    loginForm?.classList.remove("active");
    registerForm?.classList.remove("active");
    forgotPanel?.classList.remove("active");

    if (mode === "forgot") {
      forgotPanel?.classList.add("active");
      setForgotStep(1);
    } else if (mode === "register") {
      registerForm?.classList.add("active");
    } else {
      loginForm?.classList.add("active");
    }

    updateAuthContextUI(mode);
  }

  function setForgotStep(step) {
    const panes = [
      document.getElementById("forgotStep1Form"),
      document.getElementById("forgotStep2Form"),
      document.getElementById("forgotStep3Pane"),
    ];
    const badges = [
      document.getElementById("otpStepBadge1"),
      document.getElementById("otpStepBadge2"),
      document.getElementById("otpStepBadge3"),
    ];
    panes.forEach((p, idx) => p?.classList.toggle("active", idx + 1 === step));
    badges.forEach((b, idx) => {
      if (!b) return;
      b.classList.remove("active", "done");
      if (idx + 1 < step) b.classList.add("done");
      else if (idx + 1 === step) b.classList.add("active");
    });
  }

  function startOtpCountdown() {
    clearInterval(authState.otpTimerId);
    authState.otpCountdown = 60;
    const resendBtn = document.getElementById("resendOtpBtn");
    const updateLabel = () => {
      if (!resendBtn) return;
      if (authState.otpCountdown > 0) {
        resendBtn.disabled = true;
        resendBtn.textContent = `Gửi lại mã (${authState.otpCountdown}s)`;
      } else {
        resendBtn.disabled = false;
        resendBtn.textContent = "Gửi lại mã";
      }
    };
    updateLabel();
    authState.otpTimerId = setInterval(() => {
      authState.otpCountdown -= 1;
      updateLabel();
      if (authState.otpCountdown <= 0) {
        clearInterval(authState.otpTimerId);
      }
    }, 1000);
  }

  function openAuthModal(tab = "login", options = {}) {
    authState.returnToProductId = options.returnToProductId || null;
    const isCheckoutGate = Boolean(options.checkoutGate || options.mode === "checkout_gate");
    const isTrackOrderGate = Boolean(
      options.trackOrderGate || options.context === "track_order" || options.mode === "track_order"
    );
    authState.pendingCheckout = isCheckoutGate;
    authState.pendingAction = options.pendingAction || (isTrackOrderGate ? "open_orders" : null);
    authState.context = isCheckoutGate
      ? "checkout_gate"
      : isTrackOrderGate
        ? "track_order"
        : "default";
    switchAuthView(tab === "register" ? "register" : tab === "forgot" ? "forgot" : "login");

    // Điền sẵn email/SĐT nếu người dùng đã chọn "Ghi nhớ đăng nhập" trước đó
    const savedId = localStorage.getItem("dat_remember_identifier");
    const loginIdInput = document.getElementById("loginIdentifier");
    if (savedId && loginIdInput && !loginIdInput.value) {
      loginIdInput.value = savedId;
    }

    openModal("authModal");
    window.lucide?.createIcons?.();
    setTimeout(() => {
      if (tab === "register") document.getElementById("regFullName")?.focus();
      else if (tab === "forgot") document.getElementById("forgotEmailInput")?.focus();
      else document.getElementById("loginIdentifier")?.focus();
    }, 80);
  }
  window.openAuthModal = openAuthModal;

  function onAuthSuccess(token, user, toastText) {
    const shouldOpenCheckout = authState.pendingCheckout;
    const pendingAction = authState.pendingAction;
    const targetProductId = authState.returnToProductId;
    authState.pendingCheckout = false;
    authState.pendingAction = null;
    authState.context = "default";
    authState.returnToProductId = null;

    // Giữ nguyên hoàn toàn giỏ hàng localStorage (dat_cart) khi đăng nhập
    saveAuthSession(token, user);
    refreshAuthHeader();
    closeModal("authModal");
    showToast(toastText, "success");

    if (shouldOpenCheckout) {
      openCheckoutModal();
    } else if (pendingAction?.claim) {
      claimVerifiedOrder(pendingAction.claim);
    } else if (pendingAction === "open_orders") {
      openTrackOrderModal("my-orders");
    } else if (targetProductId) {
      openProductDetail(targetProductId);
    }
  }

  function initPasswordToggles() {
    document.querySelectorAll("[data-toggle-pwd]").forEach((btn) => {
      btn.setAttribute("aria-pressed", "false");
      btn.addEventListener("click", () => {
        const input = document.getElementById(btn.dataset.togglePwd);
        if (!input) return;
        const isHidden = input.type === "password";
        input.type = isHidden ? "text" : "password";
        btn.setAttribute("aria-pressed", String(isHidden));
      });
    });
  }

  function initAuthSystem() {
    initPasswordToggles();

    document.getElementById("authTabLogin")?.addEventListener("click", () => {
      switchAuthView("login");
      setTimeout(() => document.getElementById("loginIdentifier")?.focus(), 60);
    });

    document.getElementById("authTabRegister")?.addEventListener("click", () => {
      switchAuthView("register");
      setTimeout(() => document.getElementById("regFullName")?.focus(), 60);
    });

    document.getElementById("authBackToCartBtn")?.addEventListener("click", () => {
      authState.pendingCheckout = false;
      authState.pendingAction = null;
      authState.context = "default";
      closeModal("authModal");
    });

    document.getElementById("openForgotPwdBtn")?.addEventListener("click", () => {
      const prefill = (document.getElementById("loginIdentifier")?.value || "").trim();
      if (prefill.includes("@")) {
        const forgotInput = document.getElementById("forgotEmailInput");
        if (forgotInput) forgotInput.value = prefill;
      }
      switchAuthView("forgot");
    });

    document.getElementById("backToLoginBtn")?.addEventListener("click", () => {
      clearInterval(authState.otpTimerId);
      switchAuthView("login");
    });

    document.querySelectorAll(".auth-hotline-link").forEach((link) => {
      link.addEventListener("click", async (e) => {
        const isMobile =
          /Android|iPhone|iPad|iPod|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
          (navigator.maxTouchPoints > 1 && window.matchMedia?.("(pointer: coarse)")?.matches);
        if (isMobile) return;

        e.preventDefault();
        const phoneNumber = "0385133564";
        try {
          if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(phoneNumber);
          } else {
            const ta = document.createElement("textarea");
            ta.value = phoneNumber;
            ta.setAttribute("readonly", "");
            ta.style.position = "fixed";
            ta.style.opacity = "0";
            document.body.appendChild(ta);
            ta.select();
            document.execCommand("copy");
            document.body.removeChild(ta);
          }
          showToast("Đã sao chép Hotline: 0385 133 564", "success");
        } catch {
          showToast("Hotline hỗ trợ: 0385 133 564", "info");
        }
      });
    });

    // 1. Đăng nhập
    document.getElementById("loginForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      setInlineMsg("loginErrorBox", "");
      setInlineMsg("loginSuccessBox", "");

      const identifier = (document.getElementById("loginIdentifier")?.value || "").trim();
      const password = (document.getElementById("loginPassword")?.value || "").trim();
      const rememberMe = Boolean(document.getElementById("loginRememberMe")?.checked);
      if (!identifier || !password) {
        setInlineMsg("loginErrorBox", "Vui lòng nhập Số điện thoại/Email và mật khẩu!");
        return;
      }

      const btn = document.getElementById("loginSubmitBtn");
      btn.disabled = true;
      btn.textContent = "Đang đăng nhập...";

      try {
        const res = await fetch(`${API_BASE}/api/auth/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ identifier, password }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || "Đăng nhập thất bại!");

        if (rememberMe) {
          localStorage.setItem("dat_remember_identifier", identifier);
        } else {
          localStorage.removeItem("dat_remember_identifier");
        }

        document.getElementById("loginForm").reset();
        const rememberCheckbox = document.getElementById("loginRememberMe");
        if (rememberCheckbox) rememberCheckbox.checked = rememberMe;
        onAuthSuccess(data.token || data.access_token, data.user, `Chào mừng ${data.user.full_name} trở lại!`);
      } catch (err) {
        setInlineMsg("loginErrorBox", err.message);
      } finally {
        btn.disabled = false;
        btn.textContent = "Đăng nhập";
      }
    });

    // 2. Đăng ký
    document.getElementById("registerForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      setInlineMsg("registerErrorBox", "");

      const full_name = (document.getElementById("regFullName")?.value || "").trim();
      const email = (document.getElementById("regEmail")?.value || "").trim();
      const phone = readMobile(document.getElementById("regPhone"), msg => setInlineMsg("registerErrorBox", msg));
      if (!phone) return;
      const password = (document.getElementById("regPassword")?.value || "").trim();

      if (!full_name || !email || !password) {
        setInlineMsg("registerErrorBox", "Vui lòng điền đầy đủ Họ tên, Email, SĐT và Mật khẩu!");
        return;
      }
      if (password.length < 6) {
        setInlineMsg("registerErrorBox", "Mật khẩu phải có ít nhất 6 ký tự!");
        return;
      }

      const btn = document.getElementById("registerSubmitBtn");
      btn.disabled = true;
      btn.textContent = "Đang tạo tài khoản...";

      try {
        const res = await fetch(`${API_BASE}/api/auth/register`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ full_name, email, phone, password }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || "Đăng ký thất bại!");

        document.getElementById("registerForm").reset();
        onAuthSuccess(data.token || data.access_token, data.user, "Đăng ký tài khoản thành công!");
      } catch (err) {
        setInlineMsg("registerErrorBox", err.message);
      } finally {
        btn.disabled = false;
        btn.textContent = "Tạo tài khoản";
      }
    });

    // 3. Quên mật khẩu OTP — Bước 1: Gửi mã OTP
    async function requestOtpEmail(email) {
      const res = await fetch(`${API_BASE}/api/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Không thể gửi mã OTP!");
      return data;
    }

    document.getElementById("forgotStep1Form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      setInlineMsg("forgotStep1Error", "");

      const email = (document.getElementById("forgotEmailInput")?.value || "").trim().toLowerCase();
      if (!email || !email.includes("@")) {
        setInlineMsg("forgotStep1Error", "Vui lòng nhập địa chỉ email hợp lệ!");
        return;
      }

      const btn = document.getElementById("forgotSendOtpBtn");
      btn.disabled = true;
      btn.textContent = "Đang gửi mã OTP...";

      try {
        const data = await requestOtpEmail(email);
        authState.forgotEmail = data.email || email;
        const emailDisplay = document.getElementById("forgotEmailDisplay");
        if (emailDisplay) emailDisplay.textContent = authState.forgotEmail;
        document.getElementById("forgotStep2Form")?.reset();
        setInlineMsg("forgotStep2Error", "");
        setForgotStep(2);
        startOtpCountdown();
        showToast("Đã gửi mã OTP 6 số tới email của bạn!", "success");
        setTimeout(() => document.getElementById("forgotOtpInput")?.focus(), 80);
      } catch (err) {
        setInlineMsg("forgotStep1Error", err.message);
      } finally {
        btn.disabled = false;
        btn.textContent = "Gửi mã OTP";
      }
    });

    // Gửi lại mã OTP (sau 60 giây)
    document.getElementById("resendOtpBtn")?.addEventListener("click", async () => {
      if (!authState.forgotEmail || authState.otpCountdown > 0) return;
      setInlineMsg("forgotStep2Error", "");
      const btn = document.getElementById("resendOtpBtn");
      btn.disabled = true;
      btn.textContent = "Đang gửi lại...";
      try {
        await requestOtpEmail(authState.forgotEmail);
        startOtpCountdown();
        showToast("Đã gửi lại mã OTP mới tới Gmail của bạn!", "success");
      } catch (err) {
        setInlineMsg("forgotStep2Error", err.message);
        btn.disabled = false;
        btn.textContent = "Gửi lại mã";
      }
    });

    // Bước 2: Xác thực OTP (/api/auth/verify-otp) & Đặt lại mật khẩu (/api/auth/reset-password)
    document.getElementById("forgotStep2Form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      setInlineMsg("forgotStep2Error", "");

      const otp_code = (document.getElementById("forgotOtpInput")?.value || "").replace(/\D/g, "").trim();
      const new_password = (document.getElementById("forgotNewPwd")?.value || "").trim();
      const confirm_password = (document.getElementById("forgotConfirmPwd")?.value || "").trim();

      if (otp_code.length !== 6) {
        setInlineMsg("forgotStep2Error", "Mã OTP phải gồm đúng 6 chữ số!");
        return;
      }
      if (new_password.length < 6) {
        setInlineMsg("forgotStep2Error", "Mật khẩu mới phải có ít nhất 6 ký tự!");
        return;
      }
      if (new_password !== confirm_password) {
        setInlineMsg("forgotStep2Error", "Xác nhận mật khẩu mới không khớp!");
        return;
      }

      const btn = document.getElementById("forgotResetSubmitBtn");
      btn.disabled = true;
      btn.textContent = "Đang xác thực OTP...";

      try {
        // Kiểm tra OTP hợp lệ trước qua /api/auth/verify-otp
        const verifyRes = await fetch(`${API_BASE}/api/auth/verify-otp`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: authState.forgotEmail, otp_code }),
        });
        const verifyData = await verifyRes.json();
        if (!verifyRes.ok) throw new Error(verifyData.detail || "Mã OTP không hợp lệ!");

        btn.textContent = "Đang đặt lại mật khẩu...";
        const resetRes = await fetch(`${API_BASE}/api/auth/reset-password`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: authState.forgotEmail,
            otp_code,
            new_password,
          }),
        });
        const resetData = await resetRes.json();
        if (!resetRes.ok) throw new Error(resetData.detail || "Không thể đặt lại mật khẩu!");

        clearInterval(authState.otpTimerId);
        setForgotStep(3);
        showToast("Đổi mật khẩu thành công!", "success");

        // Bước 3: Tự động quay về tab Đăng nhập & điền sẵn email vừa khôi phục
        const recoveredEmail = authState.forgotEmail;
        setTimeout(() => {
          switchAuthView("login");
          const loginIdInput = document.getElementById("loginIdentifier");
          if (loginIdInput) loginIdInput.value = recoveredEmail;
          setInlineMsg("loginSuccessBox", "Đổi mật khẩu thành công! Vui lòng đăng nhập bằng mật khẩu mới.");
          document.getElementById("loginPassword")?.focus();
        }, 1600);
      } catch (err) {
        setInlineMsg("forgotStep2Error", err.message);
      } finally {
        btn.disabled = false;
        btn.textContent = "Xác nhận đổi mật khẩu";
      }
    });
  }

  // --- MODAL HỒ SƠ CÁ NHÂN & ĐỔI MẬT KHẨU ---
  let profileAddressDraft = null;
  let profileLoadController = null;

  async function openProfileModal() {
    const token = getAuthToken();
    if (!token) {
      openAuthModal("login");
      return;
    }

    setInlineMsg("profileErrorBox", "");
    setInlineMsg("profileSuccessBox", "");
    setInlineMsg("chgPwdErrorBox", "");
    setInlineMsg("chgPwdSuccessBox", "");
    document.getElementById("changePasswordForm")?.reset();
    profileAddressDraft = null;

    const user = getStoredUser();
    const fields = [
      [document.getElementById("profileEmail"), "email"],
      [document.getElementById("profileFullName"), "full_name"],
      [document.getElementById("profilePhone"), "phone"],
    ];
    fields.forEach(([input, key]) => { input.value = user?.[key] || ""; });

    renderProfileAddressBox();
    openModal("profileModal");
    window.lucide?.createIcons?.();

    profileLoadController?.abort();
    const controller = new AbortController();
    profileLoadController = controller;
    try {
      const res = await fetch(`${API_BASE}/api/auth/me`, {
        headers: getAuthHeaders(),
        signal: controller.signal,
      });
      if (res.ok) {
        const data = await res.json();
        if (controller.signal.aborted || token !== getAuthToken()) return;
        const fresh = data.user || data;
        saveAuthSession(token, fresh);
        fields.forEach(([input, key]) => {
          if (input.value === (user?.[key] || "")) input.value = fresh[key] || "";
        });
        renderProfileAddressBox();
        refreshAuthHeader();
      }
    } catch (_) {
      // Dùng dữ liệu local nếu mạng chậm
    }
  }
  window.openProfileModal = openProfileModal;

  function renderProfileAddressBox() {
    renderAddressBox(
      "profileAddressTrigger", "profileUsePreMergerBtn",
      profileAddressDraft || getDefaultAddress(getStoredUser()), "Thêm địa chỉ giao hàng"
    );
  }

  function initProfileModal() {
    const editAddress = (event, mode) => openAddressDrawer(
      event.currentTarget, profileAddressDraft || getDefaultAddress(getStoredUser()), (address) => {
        profileAddressDraft = address;
        setInlineMsg("profileSuccessBox", "");
        renderProfileAddressBox();
      }, mode
    );
    document.getElementById("profileAddressTrigger")?.addEventListener("click", editAddress);
    document.getElementById("profileUsePreMergerBtn")?.addEventListener("click", (e) => editAddress(e, "pre"));

    document.getElementById("profileUpdateForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      setInlineMsg("profileErrorBox", "");
      setInlineMsg("profileSuccessBox", "");

      const full_name = (document.getElementById("profileFullName")?.value || "").trim();
      const phone = readMobile(document.getElementById("profilePhone"), msg => setInlineMsg("profileErrorBox", msg));
      if (!phone) return;
      if (!full_name) {
        setInlineMsg("profileErrorBox", "Họ tên và số điện thoại không được để trống!");
        return;
      }

      const btn = document.getElementById("profileSaveBtn");
      const token = getAuthToken();
      if (btn.disabled || !token) return;
      profileLoadController?.abort();
      const draft = profileAddressDraft;
      const payload = { full_name, phone };
      if (draft) {
        const { province, district, ward, street, deliveryNote, useOldAddress, fullAddress } = draft;
        payload.address = fullAddress;
        payload.address_details = { province, district, ward, street, deliveryNote, useOldAddress };
      }
      btn.disabled = true;
      btn.textContent = "Đang lưu...";

      try {
        const res = await fetch(`${API_BASE}/api/auth/profile`, {
          method: "PUT",
          headers: getAuthHeaders({ "Content-Type": "application/json" }),
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || "Không thể cập nhật hồ sơ!");

        if (token !== getAuthToken()) return;
        saveAuthSession(token, data.user);
        refreshAuthHeader();
        if (profileAddressDraft === draft) profileAddressDraft = null;
        renderProfileAddressBox();
        setInlineMsg("profileSuccessBox", "Cập nhật hồ sơ thành công!");
        showToast("Đã lưu thông tin hồ sơ!", "success");
      } catch (err) {
        setInlineMsg("profileErrorBox", err.message);
      } finally {
        btn.disabled = false;
        btn.textContent = "Lưu thông tin";
      }
    });

    document.getElementById("changePasswordForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      setInlineMsg("chgPwdErrorBox", "");
      setInlineMsg("chgPwdSuccessBox", "");

      const current_password = (document.getElementById("chgCurrentPwd")?.value || "").trim();
      const new_password = (document.getElementById("chgNewPwd")?.value || "").trim();
      const confirm_password = (document.getElementById("chgConfirmPwd")?.value || "").trim();

      if (!current_password || !new_password) {
        setInlineMsg("chgPwdErrorBox", "Vui lòng nhập đầy đủ mật khẩu hiện tại và mật khẩu mới!");
        return;
      }
      if (new_password.length < 6) {
        setInlineMsg("chgPwdErrorBox", "Mật khẩu mới phải có ít nhất 6 ký tự!");
        return;
      }
      if (new_password !== confirm_password) {
        setInlineMsg("chgPwdErrorBox", "Xác nhận mật khẩu mới không khớp!");
        return;
      }

      const btn = document.getElementById("chgPwdSubmitBtn");
      btn.disabled = true;
      btn.textContent = "Đang cập nhật...";

      try {
        const res = await fetch(`${API_BASE}/api/auth/change-password`, {
          method: "PUT",
          headers: getAuthHeaders({ "Content-Type": "application/json" }),
          body: JSON.stringify({ current_password, new_password }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || "Đổi mật khẩu thất bại!");

        document.getElementById("changePasswordForm").reset();
        setInlineMsg("chgPwdSuccessBox", "Đổi mật khẩu thành công!");
        showToast("Đã cập nhật mật khẩu mới!", "success");
      } catch (err) {
        setInlineMsg("chgPwdErrorBox", err.message);
      } finally {
        btn.disabled = false;
        btn.textContent = "Cập nhật mật khẩu";
      }
    });
  }

  // ==========================================================================
  // CHẶNG 3 — 2. LUỒNG THANH TOÁN O2O, SIDE DRAWER ĐỊA CHỈ & VIETQR ĐỘNG
  // ==========================================================================
  const SHOWROOM_ADDRESS = "Cửa hàng Đức Anh Tech — 128 Võ Văn Ngân, P. Bình Thọ, TP. Thủ Đức, TP.HCM";

  let checkoutOtp, lookupOtp;
  let verifiedOrder = null;

  function orderHeaders(id, extra = {}) {
    if (verifiedOrder && verifiedOrder.id === Number(id)) {
      return { ...extra, "X-Guest-Token": verifiedOrder.token };
    }
    return getAuthHeaders(extra);
  }

  function saveGuestButton(id) {
    if (verifiedOrder?.id !== Number(id)) return "";
    return `<button class="guest-save" type="button" data-save-order="${Number(id)}">Lưu đơn này vào tài khoản →</button>`;
  }

  async function claimVerifiedOrder(access) {
    try {
      const res = await fetch(API_BASE + "/api/guest/claim", {
        method: "POST", headers: getAuthHeaders({ "X-Guest-Token": access.token }),
      });
      const data = await res.json();
      if (!res.ok) throw Error(data.detail || "Chưa lưu được đơn vào tài khoản.");
      verifiedOrder = null;
      showToast("Đã lưu đơn " + access.code + " vào tài khoản.", "success");
      openTrackOrderModal("my-orders", access.code);
    } catch (err) {
      showToast(err.message, "error");
      openTrackOrderModal("guest", access.code);
    }
  }

  const checkoutState = {
    guest: false,
    delivery_method: "delivery",
    shipping_type: "express_2h",
    fastDeliveryDate: null,
    payment_method: "cod",
    selectedAddress: null,
    voucher_code: null,
    discount_amount: 0,
    lastValidatedSubtotal: null,
    revalidatingVoucher: false,
  };

  let publicVouchersCache = [];
  let voucherRequest = 0;

  async function copyVoucherCode(code) {
    const value = String(code || "").trim();
    if (!value) return false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        await navigator.clipboard.writeText(value);
        showToast(`Đã sao chép mã ${value}`, "success");
        return true;
      }
    } catch (_) {
      // Fallback bên dưới
    }
    try {
      const ta = document.createElement("textarea");
      ta.value = value;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      showToast(`Đã sao chép mã ${value}`, "success");
      return true;
    } catch (_) {
      showToast("Không thể sao chép tự động, vui lòng sao chép thủ công.", "error");
      return false;
    }
  }

  function calcVoucherEffectiveDiscount(v, price) {
    const safePrice = Math.max(0, Number(price) || 0);
    const val = Math.max(0, Number(v?.discount_value) || 0);
    if (String(v?.discount_type || "fixed").toLowerCase() === "percent") {
      const pctDiscount = Math.floor((safePrice * val) / 100);
      const maxDisc = v?.max_discount != null ? Math.max(0, Number(v.max_discount) || 0) : null;
      return maxDisc != null ? Math.min(pctDiscount, maxDisc) : pctDiscount;
    }
    return safePrice > 0 ? Math.min(val, safePrice) : val;
  }

  function pickDetailPromoVouchers(vouchers, productPrice) {
    if (!Array.isArray(vouchers) || !vouchers.length) return [];
    const price = Math.max(0, Number(productPrice) || 0);

    const eligible = [];
    const upcoming = [];
    vouchers.forEach((v, idx) => {
      const minOrder = Math.max(0, Number(v.min_order_value) || 0);
      const item = {
        v,
        idx,
        minOrder,
        effectiveDiscount: calcVoucherEffectiveDiscount(v, price),
        shortfall: Math.max(0, minOrder - price),
      };
      if (price >= minOrder) eligible.push(item);
      else upcoming.push(item);
    });

    eligible.sort(
      (a, b) =>
        b.effectiveDiscount - a.effectiveDiscount ||
        b.minOrder - a.minOrder ||
        a.idx - b.idx
    );
    upcoming.sort(
      (a, b) =>
        a.shortfall - b.shortfall ||
        b.effectiveDiscount - a.effectiveDiscount ||
        a.idx - b.idx
    );

    return [...eligible, ...upcoming].slice(0, 2).map((item) => item.v);
  }

  function renderDetailPromoVouchers(container, productPrice) {
    const target = container || document.getElementById("detailPromoVouchers");
    if (!target) return;
    const price = productPrice !== undefined ? Number(productPrice) || 0 : Number(state.detailModal.productPrice) || 0;
    const safePublicVouchers = Array.isArray(publicVouchersCache)
      ? publicVouchersCache.filter((v) => !(v && v.allowed_email && String(v.allowed_email).trim()))
      : [];
    const amount = price * Math.max(1, state.detailModal.qty || 1);
    const activeVouchers = pickDetailPromoVouchers(safePublicVouchers, amount);
    target.closest(".detail-promo-card").hidden = !activeVouchers.length;
    target.innerHTML = activeVouchers
      .map((v) => {
        const code = String(v.code || "").trim();
        const discountText = formatVoucherDiscountShort(v) || v.title || "";
        const minOrder = Math.max(0, Number(v.min_order_value) || 0);
        const minOrderText = minOrder > 0 ? `Đơn từ ${minOrder.toLocaleString("vi-VN")}đ` : "Mọi đơn hàng";
        const remaining = minOrder - amount;
        const status = remaining > 0 ? `Còn thiếu ${formatVND(remaining)}` : "Đủ giá trị tối thiểu";
        const metaText = `${minOrderText} · ${status}`;
        return `
          <div class="detail-voucher-pill">
            <div class="detail-voucher-main">
              <span class="detail-voucher-code">${escapeHtml(code)}</span>
              <strong>${escapeHtml(discountText)}</strong>
              <span class="detail-voucher-desc">${escapeHtml(metaText)}</span>
            </div>
            <button type="button" class="detail-voucher-copy-btn" data-copy-voucher="${escapeHtml(code)}">Sao chép</button>
          </div>
        `;
      })
      .join("");

    target.querySelectorAll("[data-copy-voucher]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const code = btn.getAttribute("data-copy-voucher");
        if (!code) return;
        const ok = await copyVoucherCode(code);
        if (!ok) return;
        btn.textContent = "Đã chép ✓";
        btn.classList.add("is-copied");
        clearTimeout(btn._copyResetTimer);
        btn._copyResetTimer = setTimeout(() => {
          btn.textContent = "Sao chép";
          btn.classList.remove("is-copied");
        }, 1500);
      });
    });
  }

  function formatVoucherDiscountShort(v) {
    if (!v) return "";
    if (v.discount_type === "percent") {
      const maxPart = v.max_discount ? ` (tối đa ${Number(v.max_discount).toLocaleString("vi-VN")}đ)` : "";
      return `Giảm ${Number(v.discount_value)}%${maxPart}`;
    }
    return `Giảm ${Number(v.discount_value).toLocaleString("vi-VN")}đ`;
  }

  function syncMarqueeDuration() {
    const track = document.querySelector(".top-announcement-bar .marquee-track");
    const firstGroup = track?.querySelector(".marquee-group");
    if (!track || !firstGroup) return;
    const width = firstGroup.scrollWidth || 0;
    if (width <= 0) return;
    // Giữ tốc độ đọc ổn định ~55px/giây dù có thêm nhiều voucher động
    const durationSec = Math.max(24, Math.round(width / 55));
    track.style.setProperty("--marquee-duration", `${durationSec}s`);
  }

  let marqueeCopyBound = false;
  function bindMarqueeVoucherCopy() {
    if (marqueeCopyBound) return;
    const bar = document.querySelector(".top-announcement-bar");
    if (!bar) return;
    marqueeCopyBound = true;
    bar.addEventListener("click", async (e) => {
      const btn = e.target.closest("[data-marquee-copy]");
      if (!btn) return;
      const code = btn.getAttribute("data-marquee-copy");
      if (!code) return;
      const ok = await copyVoucherCode(code);
      if (!ok) return;
      const matchingBtns = bar.querySelectorAll(`[data-marquee-copy="${CSS.escape(code)}"]`);
      matchingBtns.forEach((el) => {
        const tag = el.querySelector(".marquee-code-tag");
        el.classList.add("is-copied");
        if (tag) tag.textContent = "Đã chép ✓";
        clearTimeout(el._copyResetTimer);
        el._copyResetTimer = setTimeout(() => {
          el.classList.remove("is-copied");
          if (tag) tag.textContent = code;
        }, 1500);
      });
    });
  }

  function updateAnnouncementBarWithVouchers(vouchers) {
    bindMarqueeVoucherCopy();
    const groups = document.querySelectorAll(".top-announcement-bar .marquee-group");
    if (!groups.length) return;
    const safeVouchers = Array.isArray(vouchers)
      ? vouchers.filter((v) => v && v.code && !(v.allowed_email && String(v.allowed_email).trim()))
      : [];

    groups.forEach((group) => {
      const isDuplicate = group.getAttribute("aria-hidden") === "true";
      group.querySelectorAll(".marquee-voucher-dynamic").forEach((el) => el.remove());
      if (!safeVouchers.length) return;
      safeVouchers.forEach((v) => {
        const code = String(v.code || "").trim();
        const discountText = formatVoucherDiscountShort(v);
        const minOrder = Math.max(0, Number(v.min_order_value) || 0);
        const minText = minOrder > 0 ? ` (đơn từ ${minOrder.toLocaleString("vi-VN")}đ)` : "";

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "marquee-item marquee-voucher-btn marquee-voucher-dynamic";
        btn.setAttribute("data-marquee-copy", code);
        btn.title = `Bấm để sao chép mã ${code}`;
        if (isDuplicate) btn.tabIndex = -1;
        btn.innerHTML = `<span>Nhập mã</span><span class="marquee-code-tag">${escapeHtml(code)}</span><span>${escapeHtml(discountText)}${escapeHtml(minText)}</span>`;

        const dot = document.createElement("span");
        dot.className = "marquee-dot marquee-voucher-dynamic";
        dot.setAttribute("aria-hidden", "true");
        group.appendChild(btn);
        group.appendChild(dot);
      });
    });

    requestAnimationFrame(syncMarqueeDuration);
  }

  requestAnimationFrame(syncMarqueeDuration);

  async function loadPublicVouchers() {
    const request = ++voucherRequest;
    let vouchers = [];
    try {
      const res = await fetch(`${API_BASE}/api/vouchers/public`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) vouchers = data.filter(v => v?.code && !v.allowed_email);
      }
    } catch (_) {
      // Do not advertise stale codes if the promotion service is unavailable.
    }
    if (request !== voucherRequest) return;
    publicVouchersCache = vouchers;
    updateAnnouncementBarWithVouchers(vouchers);
    renderCheckoutPublicVouchers(cartSubtotal(getCart()));
    renderDetailPromoVouchers();
  }

  function ensurePublicVouchersContainer() {
    let container = document.getElementById("coPublicVouchers");
    if (container) return container;
    const voucherBox = document.querySelector("#checkoutModal .co-voucher-box");
    if (!voucherBox) return null;
    container = document.createElement("div");
    container.id = "coPublicVouchers";
    container.className = "co-public-vouchers";
    voucherBox.appendChild(container);
    return container;
  }

  function renderCheckoutPublicVouchers(subtotal) {
    const container = ensurePublicVouchersContainer();
    if (!container) return;
    if (!Array.isArray(publicVouchersCache) || !publicVouchersCache.length) {
      container.innerHTML = "";
      container.style.display = "none";
      return;
    }

    container.style.display = "flex";
    const cardsHtml = publicVouchersCache
      .map((v) => {
        const minOrder = Number(v.min_order_value || 0);
        const eligible = subtotal >= minOrder;
        const shortfall = Math.max(0, minOrder - subtotal);
        const isApplied = checkoutState.voucher_code === v.code;
        const minLabel = minOrder > 0 ? `Đơn từ ${minOrder.toLocaleString("vi-VN")}đ` : "Mọi đơn hàng";
        return `
          <div class="co-voucher-card ${eligible ? "" : "is-ineligible"} ${isApplied ? "is-applied" : ""}">
            <div class="co-voucher-card-info">
              <div class="co-voucher-card-top">
                <span class="co-voucher-card-title">${escapeHtml(v.title || "Ưu đãi dịp lễ")}</span>
                <span class="co-voucher-card-code">${escapeHtml(v.code)}</span>
              </div>
              <div class="co-voucher-card-meta">
                <strong>${escapeHtml(formatVoucherDiscountShort(v))}</strong> · <span>${escapeHtml(minLabel)}</span>
              </div>
              ${
                !eligible
                  ? `<div class="co-voucher-card-shortfall">Mua thêm ${shortfall.toLocaleString("vi-VN")}đ để dùng</div>`
                  : ""
              }
            </div>
            <button
              type="button"
              class="co-voucher-use-btn"
              data-use-voucher="${escapeHtml(v.code)}"
              ${eligible ? "" : "disabled"}
            >
              ${isApplied ? "Đang dùng" : "Dùng"}
            </button>
          </div>
        `;
      })
      .join("");

    container.innerHTML = `
      <div class="co-public-vouchers-title">Mã ưu đãi đang mở</div>
      <div class="co-public-vouchers-list">${cardsHtml}</div>
    `;

    container.querySelectorAll("[data-use-voucher]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const code = btn.getAttribute("data-use-voucher");
        if (!code) return;
        const inputEl = document.getElementById("coVoucherInput");
        if (inputEl) inputEl.value = code;
        applyCheckoutVoucher(code);
      });
    });
  }

  function resetCheckoutVoucher() {
    checkoutState.voucher_code = null;
    checkoutState.discount_amount = 0;
    checkoutState.lastValidatedSubtotal = null;
    const inputEl = document.getElementById("coVoucherInput");
    const feedbackEl = document.getElementById("coVoucherFeedback");
    const discountLine = document.getElementById("coDiscountLine");
    if (inputEl) inputEl.value = "";
    if (feedbackEl) feedbackEl.innerHTML = "";
    if (discountLine) discountLine.style.display = "none";
  }

  function renderCheckoutVoucherPill() {
    const feedbackEl = document.getElementById("coVoucherFeedback");
    if (!feedbackEl || !checkoutState.voucher_code) return;
    const amtText = Number(checkoutState.discount_amount || 0).toLocaleString("vi-VN");
    feedbackEl.innerHTML = `
      <span class="co-voucher-pill">
        <span>✓ ${escapeHtml(checkoutState.voucher_code)} (-${amtText}đ)</span>
        <button type="button" class="co-voucher-remove-btn" id="coVoucherRemoveBtn" aria-label="Gỡ mã giảm giá" title="Gỡ mã giảm giá">&times;</button>
      </span>
    `;
    document.getElementById("coVoucherRemoveBtn")?.addEventListener("click", () => {
      resetCheckoutVoucher();
      updateCheckoutSummaryUI();
    });
  }

  async function applyCheckoutVoucher(overrideCode = null) {
    const inputEl = document.getElementById("coVoucherInput");
    const feedbackEl = document.getElementById("coVoucherFeedback");
    const applyBtn = document.getElementById("coVoucherApplyBtn");
    if (!inputEl || !feedbackEl) return;

    const code = String(overrideCode !== null ? overrideCode : inputEl.value).trim().toUpperCase();
    inputEl.value = code;

    if (!code) {
      checkoutState.voucher_code = null;
      checkoutState.discount_amount = 0;
      checkoutState.lastValidatedSubtotal = null;
      feedbackEl.innerHTML = `<span class="co-voucher-error">Vui lòng nhập mã giảm giá.</span>`;
      updateCheckoutSummaryUI();
      return;
    }

    const cart = getCart();
    const subtotal = cartSubtotal(cart);
    const phone = (document.getElementById("coPhone")?.value || "").trim();
    const email = (document.getElementById("coEmail")?.value || "").trim();

    if (applyBtn) applyBtn.disabled = true;
    try {
      const res = await fetch(`${API_BASE}/api/vouchers/validate`, {
        method: "POST",
        headers: getAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          code,
          subtotal,
          phone: phone || null,
          email: email || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.valid) {
        checkoutState.voucher_code = data.code || code;
        checkoutState.discount_amount = Number(data.discount_amount) || 0;
        checkoutState.lastValidatedSubtotal = subtotal;
        renderCheckoutVoucherPill();
        updateCheckoutSummaryUI();
      } else {
        checkoutState.voucher_code = null;
        checkoutState.discount_amount = 0;
        checkoutState.lastValidatedSubtotal = null;
        const msg = data.message || data.detail || "Mã giảm giá không hợp lệ hoặc đã hết hạn.";
        feedbackEl.innerHTML = `<span class="co-voucher-error">${escapeHtml(msg)}</span>`;
        updateCheckoutSummaryUI();
      }
    } catch (_) {
      checkoutState.voucher_code = null;
      checkoutState.discount_amount = 0;
      checkoutState.lastValidatedSubtotal = null;
      feedbackEl.innerHTML = `<span class="co-voucher-error">Không thể kiểm tra mã giảm giá lúc này. Vui lòng thử lại.</span>`;
      updateCheckoutSummaryUI();
    } finally {
      if (applyBtn) applyBtn.disabled = false;
    }
  }

  async function revalidateCheckoutVoucher(subtotal) {
    if (!checkoutState.voucher_code || checkoutState.revalidatingVoucher) return;
    checkoutState.revalidatingVoucher = true;
    const code = checkoutState.voucher_code;
    const phone = (document.getElementById("coPhone")?.value || "").trim();
    const email = (document.getElementById("coEmail")?.value || "").trim();
    try {
      const res = await fetch(`${API_BASE}/api/vouchers/validate`, {
        method: "POST",
        headers: getAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          code,
          subtotal,
          phone: phone || null,
          email: email || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.valid) {
        checkoutState.voucher_code = data.code || code;
        checkoutState.discount_amount = Number(data.discount_amount) || 0;
        checkoutState.lastValidatedSubtotal = subtotal;
        renderCheckoutVoucherPill();
      } else {
        checkoutState.voucher_code = null;
        checkoutState.discount_amount = 0;
        checkoutState.lastValidatedSubtotal = null;
        const feedbackEl = document.getElementById("coVoucherFeedback");
        if (feedbackEl) {
          const msg = data.message || data.detail || "Mã giảm giá không còn đủ điều kiện áp dụng.";
          feedbackEl.innerHTML = `<span class="co-voucher-error">${escapeHtml(msg)}</span>`;
        }
      }
    } catch (_) {
      // Giữ nguyên nếu mất mạng tạm thời
    } finally {
      checkoutState.revalidatingVoucher = false;
      updateCheckoutSummaryUI();
    }
  }

  const addrDrawerState = {
    areaOnly: false,
    owner: null,
    trigger: null,
    onConfirm: null,
    mode: "post", // "post" (34 tỉnh - 2 cấp) | "pre" (63 tỉnh - 3 cấp)
    step: "province", // "province" | "district" | "ward" | "street"
    province: null,
    district: null,
    ward: null,
    street: "",
    deliveryNote: "",
    searchQuery: "",
    currentItems: [],
    isLoading: false,
    loadToken: 0,
  };

  const CHEVRON_RIGHT_SVG = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"></polyline></svg>`;

  function calcShippingFee(subtotal, deliveryMethod = "delivery") {
    return deliveryMethod === "pickup" || subtotal >= FREESHIP_THRESHOLD ? 0 : DELIVERY_FEE;
  }

  function getDefaultAddress(user) {
    const fullAddress = user?.address?.trim();
    if (!fullAddress) return null;

    const details = user.address_details;
    if (details?.province && details.ward && details.street && (!details.useOldAddress || details.district)) {
      return { ...details, fullAddress };
    }
    return { fullAddress };
  }

  // Only a chosen area is carried to the next product or the checkout form.
  // A house number and delivery notes must never be inferred from this choice.
  let selectedDeliveryArea = null;
  let deliveryOwner = getStoredUser()?.id;
  function syncDeliveryOwner() {
    const owner = getStoredUser()?.id;
    if (deliveryOwner !== owner) {
      selectedDeliveryArea = null;
      document.getElementById("coNote").value = "";
    }
    deliveryOwner = owner;
  }
  window.addEventListener("dat-account", syncDeliveryOwner);
  window.addEventListener("storage", event => {
    if (!event.key || event.key === "dat_user" || event.key === "user") syncDeliveryOwner();
  });

  function deliveryAreaLine(address) {
    return [address.ward?.name, address.useOldAddress && address.district?.name, address.province?.name]
      .filter(Boolean).join(", ");
  }

  function currentDeliveryAddress(user = getAuthToken() ? getStoredUser() : null) {
    const saved = getDefaultAddress(user);
    if (!selectedDeliveryArea) return saved;
    if (saved?.ward && deliveryAreaLine(saved) === deliveryAreaLine(selectedDeliveryArea)) return saved;
    return selectedDeliveryArea;
  }

  async function deliveryQuote(address, signal) {
    const res = await fetch(`${API_BASE}/api/delivery/express`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({shipping_address: address}), signal: signal || AbortSignal.timeout?.(10000),
    });
    return res.ok ? res.json() : null;
  }

  const shortDeliveryDate = iso => iso.slice(8, 10) + "/" + iso.slice(5, 7);

  function formatDeliveryDistance(quote) {
    if (quote?.distance_km == null) return "";
    const km = Number(quote.distance_km);
    if (!Number.isFinite(km)) return "";
    return km < 1 ? "< 1 km" : `~${km.toFixed(1).replace(".", ",")} km`;
  }

  // Server deadlines include the Vietnam time offset and the exact local date.
  function fastShippingOption(quote) {
    const type = quote?.fast_type || (quote?.available ? "express_2h" : null);
    const by = quote?.delivery_by || quote?.express_by;
    if (!type || (type === "express_morning" && !by)) return null;
    const morning = type === "express_morning";
    const estimate = by
      ? `Dự kiến trước ${by.slice(11, 16)} ${morning ? "ngày " + shortDeliveryDate(by) : "hôm nay"}`
      : "Trong vòng 2 giờ kể từ khi đặt hàng";
    return {type, title: quote.fast_label || "Hỏa tốc 2H", estimate, date: by?.slice(0, 10)};
  }

  function updateDetailDeliveryFees() {
    const preview = document.getElementById("detailDelivery");
    if (!preview || !detailPageSession) return;
    // Match Buy now: keep a larger quantity already in the cart, never add it twice.
    const cart = getCart();
    const detail = state.detailModal;
    const line = cart.find(item => cartKey(item.id, item.colorIds) === cartKey(detail.productId, detail.colorIds));
    const extra = Math.max(0, detail.qty - (line?.quantity || 0));
    const fee = calcShippingFee(cartSubtotal(cart) + extra * detail.productPrice);
    for (const badge of preview.querySelectorAll(".delivery-fee")) {
      badge.textContent = fee ? formatVND(fee) : "Miễn phí";
      badge.classList.toggle("is-free", fee === 0);
      badge.title = cart.length ? "Phí dự kiến khi mua ngay cùng các món trong giỏ" : "Phí giao hàng dự kiến";
    }
  }

  function initDetailDelivery(signal) {
    const preview = document.getElementById("detailDelivery");
    if (!preview) return;
    const trigger = preview.querySelector("#detailAreaBtn");
    const express = preview.querySelector("#detailExpress");
    const expressTime = preview.querySelector("#detailExpressTime");
    const standardTime = preview.querySelector("#detailStandardTime");
    let request = 0;
    let timer;
    const expressTitle = express.querySelector("strong");
    async function refresh(changed = false) {
      clearTimeout(timer);
      if (signal.aborted || (document.hidden && !changed)) return;
      const version = ++request;
      const address = currentDeliveryAddress();
      const region = address && deliveryAreaLine(address);
      const label = region ? region.replace("TP. Hồ Chí Minh", "TP.HCM")
        : address ? "địa chỉ mặc định" : "Dự kiến nhận hàng";
      preview.querySelector("#detailAreaLabel").textContent = address ? "Giao đến " + label : label;
      preview.querySelector("#detailAreaAction").textContent = address ? "Thay đổi" : "Chọn khu vực";
      if (changed) {
        expressTitle.textContent = "Hỏa tốc 2H";
        express.classList.remove("is-available", "is-unavailable");
        express.querySelector(".delivery-fee").hidden = true;
        expressTime.textContent = address ? "Đang kiểm tra…" : "Chọn khu vực để kiểm tra";
      }
      const quote = await deliveryQuote(region || address?.fullAddress || "", signal).catch(() => null);
      if (signal.aborted || version !== request) return;
      const fast = address && fastShippingOption(quote);
      expressTitle.textContent = fast?.title || "Hỏa tốc 2H";
      express.classList.toggle("is-available", Boolean(fast));
      express.classList.toggle("is-unavailable", Boolean(address && !fast));
      express.querySelector(".delivery-fee").hidden = !fast;
      const dist = formatDeliveryDistance(quote);
      const limit = Number(quote?.max_radius_km);
      if (fast) {
        expressTime.textContent = dist ? `${fast.estimate} · Cách ${dist}` : fast.estimate;
      } else if (address) {
        expressTime.textContent = !quote ? "Chưa kiểm tra được giờ giao"
          : quote.in_zone ? quote.reason
          : dist && Number.isFinite(limit) ? `Cách ${dist} · Ngoài bán kính ${limit} km`
          : "Ngoài khu vực giao nhanh";
      } else {
        expressTime.textContent = "Chọn khu vực để kiểm tra";
      }
      standardTime.textContent = quote?.standard_from && quote?.standard_to
        ? `Dự kiến ${shortDeliveryDate(quote.standard_from)} – ${shortDeliveryDate(quote.standard_to)} · 2–4 ngày`
        : "Dự kiến 2–4 ngày";
      const nextChange = quote?.refresh_after_ms || 60000;
      const refreshIn = fast?.type === "express_2h" ? Math.min(60000 - Date.now() % 60000, nextChange) : nextChange;
      if (!document.hidden) timer = setTimeout(refresh, refreshIn);
    }

    trigger.addEventListener("click", () => {
      openAddressDrawer(trigger, currentDeliveryAddress(), area => {
        selectedDeliveryArea = area;
        refresh(true);
      }, undefined, {areaOnly: true});
    });
    signal.addEventListener("abort", () => {
      clearTimeout(timer);
      if (addrDrawerState.trigger === trigger) closeAddressDrawer();
    }, {once: true});
    document.addEventListener("visibilitychange", () => refresh(), {signal});
    window.addEventListener("dat-account", () => refresh(true), {signal});
    updateDetailDeliveryFees();
    refresh(true);
  }


  function renderCheckoutAddressBox() {
    renderAddressBox(
      "coAddressTrigger", "coUsePreMergerBtn",
      checkoutState.selectedAddress, "Thêm địa chỉ nhận hàng *"
    );
  }

  function renderAddressBox(triggerId, preMergerButtonId, addr, placeholder) {
    const trigger = document.getElementById(triggerId);
    const contentEl = trigger?.querySelector(".co-addr-trigger-content");
    const actionEl = trigger?.querySelector(".co-addr-trigger-action");
    if (!trigger || !contentEl || !actionEl) return;

    document.getElementById(preMergerButtonId)?.setAttribute("aria-pressed", String(Boolean(addr?.useOldAddress)));
    trigger.classList.toggle("has-address", Boolean(addr));
    if (!addr) {
      contentEl.innerHTML = `<span class="co-addr-placeholder">${escapeHtml(placeholder)}</span>`;
      actionEl.innerHTML = CHEVRON_RIGHT_SVG;
      return;
    }

    const adminLine = deliveryAreaLine(addr);
    contentEl.innerHTML = `
      <span class="co-addr-line-main">${escapeHtml(addr.street || addr.fullAddress || "Thêm số nhà, tên đường *")}</span>
      ${adminLine ? `<span class="co-addr-line-sub">${escapeHtml(adminLine)}</span>` : ""}
      ${addr.deliveryNote ? `<span class="co-addr-line-note">Ghi chú: ${escapeHtml(addr.deliveryNote)}</span>` : ""}
    `;
    actionEl.innerHTML = `<span>${addr.fullAddress ? "Thay đổi" : "Bổ sung"}</span>${CHEVRON_RIGHT_SVG}`;
  }

  let shippingRequest = 0;
  let shippingTimer;
  let shippingPending = false;
  let shippingExpires = 0;

  function stopShippingCheck() {
    ++shippingRequest;
    clearTimeout(shippingTimer);
    shippingExpires = 0;
    shippingPending = false;
    checkoutState.fastDeliveryDate = null;
  }

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && shippingExpires && Date.now() >= shippingExpires) {
      applyCheckoutShippingByAddress();
    }
  });

  async function applyCheckoutShippingByAddress(autoSelectDefault = false) {
    stopShippingCheck();
    const request = shippingRequest;
    const hint = document.getElementById("expressHint");
    const notice = document.getElementById("coShipNeedAddrNotice");
    const list = document.getElementById("coShipSpeedList");
    const expressItem = document.getElementById("coShipExpressItem");
    const expressRadio = expressItem.querySelector("input");
    const standardItem = document.getElementById("coShipStandardItem");
    const standardRadio = standardItem.querySelector("input");
    const addr = checkoutState.selectedAddress;
    const pickup = checkoutState.delivery_method === "pickup";
    hint.hidden = true;
    notice.style.display = addr?.fullAddress ? "none" : "flex";
    list.style.display = "none";
    if (pickup || !addr?.fullAddress) {
      checkoutState.shipping_type = pickup ? "showroom_thuduc" : "standard";
      updateCheckoutSummaryUI();
      return;
    }

    // Refresh at midnight, opening and cutoff without overriding a manual standard choice.
    const preferFast = autoSelectDefault || checkoutState.shipping_type !== "standard";
    shippingPending = true;
    hint.hidden = false;
    hint.textContent = "Đang kiểm tra giờ giao và khu vực nhận hàng…";
    updateCheckoutSummaryUI();

    const quote = await deliveryQuote(addr.fullAddress).catch(() => null);
    if (request !== shippingRequest) return;
    shippingPending = false;
    const fast = fastShippingOption(quote);
    checkoutState.fastDeliveryDate = fast?.date;
    checkoutState.shipping_type = fast && preferFast ? fast.type : "standard";
    list.style.display = "flex";
    expressItem.style.display = fast ? "flex" : "none";
    expressRadio.disabled = !fast;
    hint.hidden = Boolean(fast);
    if (fast) {
      const dist = formatDeliveryDistance(quote);
      const baseText = fast.type === "express_morning"
        ? fast.estimate : "Trong vòng 2 giờ kể từ khi đặt hàng";
      expressItem.dataset.shipOption = expressRadio.value = fast.type;
      expressItem.querySelector("strong").textContent = fast.title;
      expressItem.querySelector("small").textContent = dist ? `${baseText} · Cách cửa hàng ${dist}` : baseText;
    } else {
      hint.textContent = quote?.reason || "Chưa kiểm tra được giao nhanh. Bạn vẫn có thể chọn giao tiêu chuẩn.";
    }
    const standard = checkoutState.shipping_type === "standard";
    expressRadio.checked = !standard;
    standardRadio.checked = standard;
    expressItem.classList.toggle("active", !standard);
    standardItem.classList.toggle("active", standard);

    if (quote?.refresh_after_ms > 0) {
      shippingExpires = Date.now() + quote.refresh_after_ms;
      shippingTimer = setTimeout(() => applyCheckoutShippingByAddress(), quote.refresh_after_ms);
    }
    updateCheckoutSummaryUI();
  }

  function updateCheckoutSummaryUI() {
    const cart = getCart();
    const warnings = cartStockWarnings(cart);
    const blocked = warnings.some(Boolean);
    const confirmButton = document.getElementById("confirmOrderBtn");
    confirmButton.disabled = shippingPending || cartRefreshing || !!confirmButton.dataset.sending || blocked || !cart.length;
    document.getElementById("editCartStockBtn").hidden = !blocked;
    const itemsList = document.getElementById("coItemsList");
    const subtotalEl = document.getElementById("coSubtotalDisplay");
    const shipFeeEl = document.getElementById("coShipFeeDisplay");
    const grandEl = document.getElementById("coGrandTotalDisplay");
    const expressLbl = document.getElementById("coExpressFeeLabel");
    const standardLbl = document.getElementById("coStandardFeeLabel");

    const subtotal = cartSubtotal(cart);
    const deliveryFee = calcShippingFee(subtotal);
    const shipFee = calcShippingFee(subtotal, checkoutState.delivery_method);
    const shippingNotice = document.getElementById("coShipNeedAddrText");
    if (shippingNotice) {
      const incomplete = checkoutState.selectedAddress && !checkoutState.selectedAddress.fullAddress;
      const prompt = incomplete ? "Bổ sung số nhà, tên đường" : "Chọn địa chỉ nhận hàng";
      shippingNotice.textContent = (deliveryFee === 0 ? "Đơn hàng được miễn phí vận chuyển. " : "")
        + prompt + " để xem các hình thức giao hàng.";
    }

    let discountAmount = 0;
    if (checkoutState.voucher_code) {
      if (
        checkoutState.lastValidatedSubtotal !== null &&
        checkoutState.lastValidatedSubtotal !== subtotal &&
        !checkoutState.revalidatingVoucher
      ) {
        revalidateCheckoutVoucher(subtotal);
      }
      discountAmount = Math.min(Number(checkoutState.discount_amount) || 0, subtotal);
    }

    renderCheckoutPublicVouchers(subtotal);

    const grandTotal = Math.max(0, subtotal - discountAmount) + shipFee;

    const discountLine = document.getElementById("coDiscountLine");
    const discountLabel = document.getElementById("coDiscountLabel");
    const discountDisplay = document.getElementById("coDiscountDisplay");
    if (discountLine) {
      if (discountAmount > 0 && checkoutState.voucher_code) {
        discountLine.style.display = "flex";
        if (discountLabel) discountLabel.textContent = `Giảm giá (${checkoutState.voucher_code})`;
        if (discountDisplay) discountDisplay.textContent = `-${discountAmount.toLocaleString("vi-VN")}đ`;
      } else {
        discountLine.style.display = "none";
      }
    }

    const feeLabel = deliveryFee === 0 ? "Miễn phí" : formatVND(deliveryFee);
    if (expressLbl) expressLbl.textContent = feeLabel;
    if (standardLbl) standardLbl.textContent = feeLabel;
    if (subtotalEl) subtotalEl.textContent = formatVND(subtotal);
    if (shipFeeEl) {
      shipFeeEl.textContent = shipFee === 0 ? "Miễn phí" : formatVND(shipFee);
      shipFeeEl.classList.toggle("is-free", shipFee === 0);
    }
    checkoutState.expectedTotal = grandTotal;
    if (grandEl) grandEl.textContent = formatVND(grandTotal);

    if (itemsList) {
      itemsList.innerHTML = cart
        .map(
          (item, i) => `
        <div class="co-item-row">
          <img
            src="${escapeHtml(item.image || "")}"
            alt="${escapeHtml(item.name)}"
            data-name="${escapeHtml(item.name)}"
            data-cat="${escapeHtml(item.category || "")}"
            onerror="this.onerror=null;this.src=window.getProductFallbackImg(this.dataset.name,this.dataset.cat)"
          />
          <div class="co-item-meta">
            <div class="co-item-name" title="${escapeHtml(item.name)}">${escapeHtml(item.name)}</div>
            ${item.colorLabel ? `<div class="color-caption">Màu · ${escapeHtml(item.colorLabel)}</div>` : ""}
            <div class="co-item-qty">SL: ${item.quantity} × ${formatVND(item.price)}</div>
            ${renderCartWarning(warnings[i])}
          </div>
          <div class="co-item-price">${formatVND(item.price * item.quantity)}</div>
        </div>
      `
        )
        .join("");
    }
  }

  function applyCheckoutDeliveryUI() {
    const isPickup = checkoutState.delivery_method === "pickup";
    document.querySelectorAll("#checkoutModal .co-radio-pill[data-delivery]").forEach((label) => {
      const active = label.dataset.delivery === checkoutState.delivery_method;
      label.classList.toggle("active", active);
      const radio = label.querySelector('input[type="radio"]');
      if (radio) radio.checked = active;
    });
    const delFields = document.getElementById("coDeliveryFields");
    const pickupNotice = document.getElementById("coPickupNotice");
    if (delFields) delFields.style.display = isPickup ? "none" : "block";
    if (pickupNotice) pickupNotice.style.display = isPickup ? "block" : "none";
    renderCheckoutAddressBox();
    applyCheckoutShippingByAddress(false);
  }

  function applyCheckoutPaymentUI() {
    document.querySelectorAll("#checkoutModal [data-payment]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.payment === checkoutState.payment_method);
    });
  }

  // --- SIDE DRAWER ĐỊA CHỈ (GEARVN STYLE) ---
  function updateAddrConfirmState() {
    const btn = document.getElementById("addrConfirmBtn");
    if (!btn) return;
    const hasAdmin =
      Boolean(addrDrawerState.province) &&
      (addrDrawerState.mode === "post" || Boolean(addrDrawerState.district)) &&
      Boolean(addrDrawerState.ward);
    const hasStreet = addrDrawerState.street.trim().length > 0;
    btn.disabled = !(hasAdmin && hasStreet);
  }

  function renderAddrStepTimeline() {
    const wrap = document.getElementById("addrStepTimeline");
    if (!wrap) return;

    const completedRows = [];
    if (addrDrawerState.province && addrDrawerState.step !== "province") {
      completedRows.push({
        targetStep: "province",
        value: addrDrawerState.province.name,
      });
    }
    if (addrDrawerState.mode === "pre" && addrDrawerState.district && addrDrawerState.step !== "province" && addrDrawerState.step !== "district") {
      completedRows.push({
        targetStep: "district",
        value: addrDrawerState.district.name,
      });
    }
    if (addrDrawerState.ward && addrDrawerState.step === "street") {
      completedRows.push({
        targetStep: "ward",
        value: addrDrawerState.ward.name,
      });
    }

    const currentLabelMap = {
      province: "Chọn tỉnh/thành phố",
      district: "Chọn quận/huyện",
      ward: "Chọn phường/xã",
      street: "Nhập số nhà, tên đường",
    };

    wrap.innerHTML = `
      <div class="addr-timeline">
        ${completedRows
          .map(
            (row) => `
          <button type="button" class="addr-timeline-item done" data-jump-step="${row.targetStep}">
            <span class="addr-timeline-dot" aria-hidden="true"></span>
            <span class="addr-timeline-text">
              <span class="addr-timeline-val">${escapeHtml(row.value)}</span>
              <span class="addr-timeline-change">Đổi</span>
            </span>
          </button>
        `
          )
          .join("")}
        <div class="addr-timeline-current">
          <span class="addr-current-radio" aria-hidden="true"></span>
          <span>${currentLabelMap[addrDrawerState.step] || "Chọn tỉnh/thành phố"}</span>
        </div>
      </div>
    `;

    wrap.querySelectorAll("[data-jump-step]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.dataset.jumpStep;
        if (target === "province") {
          addrDrawerState.district = null;
          addrDrawerState.ward = null;
          goToAddrStep("province");
        } else if (target === "district") {
          addrDrawerState.ward = null;
          goToAddrStep("district");
        } else if (target === "ward") {
          goToAddrStep("ward");
        }
      });
    });
  }

  function renderAddrManualFallback() {
    const box = document.getElementById("addrManualFallback");
    if (!box) return;

    if (addrDrawerState.step !== "ward" && addrDrawerState.step !== "district") {
      box.style.display = "none";
      box.innerHTML = "";
      return;
    }

    const isDistrict = addrDrawerState.step === "district";
    const labelText = isDistrict
      ? "Không tìm thấy quận/huyện? Nhập trực tiếp:"
      : "Không tìm thấy phường/xã? Nhập trực tiếp:";
    const placeholder = isDistrict ? "VD: Quận Thủ Đức, Huyện Bình Chánh..." : "VD: Phường Bình Thọ, Xã An Phú...";

    box.style.display = "block";
    box.innerHTML = `
      <div class="addr-manual-label">${labelText}</div>
      <div class="addr-manual-row">
        <input type="text" id="addrManualInput" class="form-input" placeholder="${placeholder}" value="${escapeHtml(addrDrawerState.searchQuery)}" />
        <button type="button" id="addrManualApplyBtn" class="addr-manual-apply-btn">Dùng tên này</button>
      </div>
    `;

    const applyManual = () => {
      const val = (document.getElementById("addrManualInput")?.value || "").trim();
      if (!val) {
        showToast(isDistrict ? "Vui lòng nhập tên quận/huyện!" : "Vui lòng nhập tên phường/xã!", "error");
        return;
      }
      if (isDistrict) {
        addrDrawerState.district = { code: `manual-d-${Date.now()}`, name: val, fromApi: false };
        addrDrawerState.ward = null;
        goToAddrStep("ward");
      } else {
        addrDrawerState.ward = { code: `manual-w-${Date.now()}`, name: val };
        goToAddrStep("street");
      }
    };

    document.getElementById("addrManualApplyBtn")?.addEventListener("click", applyManual);
    document.getElementById("addrManualInput")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        applyManual();
      }
    });
  }

  function renderAddrGridList() {
    const grid = document.getElementById("addrGridList");
    if (!grid) return;

    if (addrDrawerState.isLoading) {
      grid.innerHTML = `<div class="addr-loading-state">Đang tải danh sách hành chính...</div>`;
      return;
    }

    const normQuery = window.VietnamAddresses
      ? window.VietnamAddresses.normalizeVi(addrDrawerState.searchQuery)
      : addrDrawerState.searchQuery.trim().toLowerCase();

    const filtered = !normQuery
      ? addrDrawerState.currentItems
      : addrDrawerState.currentItems.filter((item) => {
          const normName = window.VietnamAddresses
            ? window.VietnamAddresses.normalizeVi(item.name)
            : String(item.name || "").toLowerCase();
          return normName.includes(normQuery);
        });

    if (!filtered.length) {
      grid.innerHTML = `<div class="addr-empty-state">Không tìm thấy kết quả khớp với "${escapeHtml(addrDrawerState.searchQuery)}".</div>`;
      renderAddrManualFallback();
      return;
    }

    const selectedObj =
      addrDrawerState.step === "province"
        ? addrDrawerState.province
        : addrDrawerState.step === "district"
          ? addrDrawerState.district
          : addrDrawerState.ward;

    grid.innerHTML = filtered
      .map((item, idx) => {
        const isSelected = selectedObj && selectedObj.name === item.name;
        return `
          <button type="button" class="addr-grid-item ${isSelected ? "selected" : ""}" data-addr-idx="${idx}">
            ${escapeHtml(item.name)}
          </button>
        `;
      })
      .join("");

    grid.querySelectorAll(".addr-grid-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        const picked = filtered[Number(btn.dataset.addrIdx)];
        if (!picked) return;
        if (addrDrawerState.step === "province") {
          addrDrawerState.province = picked;
          addrDrawerState.district = null;
          addrDrawerState.ward = null;
          goToAddrStep(addrDrawerState.mode === "post" ? "ward" : "district");
        } else if (addrDrawerState.step === "district") {
          addrDrawerState.district = picked;
          addrDrawerState.ward = null;
          goToAddrStep("ward");
        } else if (addrDrawerState.step === "ward") {
          addrDrawerState.ward = picked;
          goToAddrStep("street");
        }
      });
    });

    renderAddrManualFallback();
  }

  async function goToAddrStep(step) {
    if (step === "street" && addrDrawerState.areaOnly) return confirmAddressFromDrawer();
    const token = ++addrDrawerState.loadToken;
    addrDrawerState.step = step;
    addrDrawerState.searchQuery = "";
    const searchInput = document.getElementById("addrSearchInput");
    const clearBtn = document.getElementById("addrSearchClearBtn");
    const searchWrap = document.getElementById("addrSearchWrap");
    const listSection = document.getElementById("addrListSection");
    const streetSection = document.getElementById("addrStreetSection");
    const bodyEl = document.getElementById("addrDrawerBody");

    if (searchInput) searchInput.value = "";
    if (clearBtn) clearBtn.classList.remove("visible");

    renderAddrStepTimeline();
    updateAddrConfirmState();

    if (step === "street") {
      if (searchWrap) searchWrap.style.display = "none";
      if (listSection) listSection.style.display = "none";
      if (streetSection) streetSection.style.display = "flex";
      const streetInput = document.getElementById("addrStreetInput");
      const noteInput = document.getElementById("addrDeliveryNoteInput");
      if (streetInput) streetInput.value = addrDrawerState.street;
      if (noteInput) noteInput.value = addrDrawerState.deliveryNote;
      streetInput?.focus();
      return;
    }

    if (searchWrap) searchWrap.style.display = "block";
    if (listSection) listSection.style.display = "block";
    if (streetSection) streetSection.style.display = "none";
    if (bodyEl) bodyEl.scrollTop = 0;

    const VA = window.VietnamAddresses;
    if (!VA) return;

    addrDrawerState.isLoading = true;
    addrDrawerState.currentItems = [];
    renderAddrGridList();

    try {
      let items = [];
      if (step === "province") {
        items = addrDrawerState.mode === "post" ? VA.getPostMergerProvinces() : VA.getPreMergerProvinces();
      } else if (step === "district") {
        items = await VA.getPreMergerDistricts(addrDrawerState.province);
      } else if (step === "ward") {
        items =
          addrDrawerState.mode === "post"
            ? await VA.getPostMergerWards(addrDrawerState.province)
            : await VA.getPreMergerWards(addrDrawerState.province, addrDrawerState.district);
      }
      if (token !== addrDrawerState.loadToken) return;
      addrDrawerState.currentItems = items;
    } finally {
      if (token === addrDrawerState.loadToken) {
        addrDrawerState.isLoading = false;
        renderAddrGridList();
      }
    }
  }

  function syncAddrDrawerTabs() {
    document.querySelectorAll("#addressDrawer .addr-tab-btn").forEach((btn) => {
      const active = btn.dataset.addrMode === addrDrawerState.mode;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", String(active));
    });
  }

  function openAddressDrawer(trigger, existing, onConfirm, preferredMode, {areaOnly = false} = {}) {
    addrDrawerState.areaOnly = areaOnly;
    const existingMode = existing?.useOldAddress ? "pre" : "post";
    addrDrawerState.mode = preferredMode || existingMode;
    addrDrawerState.trigger = trigger;
    addrDrawerState.owner = trigger.closest(".modal-backdrop, #productDetailPage");
    addrDrawerState.onConfirm = onConfirm;

    const drawer = document.getElementById("addressDrawer");
    drawer.querySelector(".addr-drawer-footer").style.display = areaOnly ? "none" : "";
    document.getElementById("addressDrawerTitle").textContent = areaOnly
      ? "Chọn khu vực giao hàng"
      : addrDrawerState.owner?.id === "profileModal"
        ? "Địa chỉ giao hàng mặc định"
        : "Thêm địa chỉ nhận hàng";
    document.getElementById("addressDrawerBackdrop")?.classList.add("open");
    drawer.classList.add("open");
    drawer.setAttribute("aria-hidden", "false");
    document.getElementById("closeAddressDrawerBtn")?.focus();
    if (addrDrawerState.owner) addrDrawerState.owner.inert = true;
    syncAddrDrawerTabs();

    addrDrawerState.street = areaOnly ? "" : existing?.street || "";
    addrDrawerState.deliveryNote = areaOnly ? "" : existing?.deliveryNote || "";
    if (existing?.province && existingMode === addrDrawerState.mode) {
      addrDrawerState.province = existing.province;
      addrDrawerState.district = existing.district || null;
      addrDrawerState.ward = existing.ward;
      goToAddrStep(areaOnly ? "ward" : "street");
    } else {
      addrDrawerState.province = null;
      addrDrawerState.district = null;
      addrDrawerState.ward = null;
      goToAddrStep("province");
    }

    if (window.VietnamAddresses && typeof window.VietnamAddresses.preloadPostMerger === "function") {
      window.VietnamAddresses.preloadPostMerger();
    }

    window.lucide?.createIcons?.();
  }

  function closeAddressDrawer() {
    const { owner, trigger } = addrDrawerState;
    addrDrawerState.loadToken++;
    addrDrawerState.areaOnly = false;
    addrDrawerState.owner = null;
    addrDrawerState.trigger = null;
    addrDrawerState.onConfirm = null;
    if (owner) {
      owner.inert = false;
      if (owner.classList.contains("open")) trigger?.focus();
    }
    document.getElementById("addressDrawerBackdrop")?.classList.remove("open");
    document.getElementById("addressDrawer")?.classList.remove("open");
    document.getElementById("addressDrawer")?.setAttribute("aria-hidden", "true");
  }

  function confirmAddressFromDrawer() {
    const street = addrDrawerState.street.trim();
    const deliveryNote = addrDrawerState.deliveryNote.trim();
    if (!addrDrawerState.province || !addrDrawerState.ward || (!addrDrawerState.areaOnly && !street)) return;
    if (addrDrawerState.mode === "pre" && !addrDrawerState.district) return;

    const parts = [
      street,
      addrDrawerState.ward.name,
      addrDrawerState.mode === "pre" ? addrDrawerState.district.name : "",
      addrDrawerState.province.name,
    ].filter(Boolean);

    const baseAddress = parts.join(", ");
    const fullAddress = deliveryNote ? `${baseAddress} (${deliveryNote})` : baseAddress;
    const address = {
      useOldAddress: addrDrawerState.mode === "pre",
      province: addrDrawerState.province,
      district: addrDrawerState.mode === "pre" ? addrDrawerState.district : null,
      ward: addrDrawerState.ward,
      street,
      deliveryNote,
      fullAddress: addrDrawerState.areaOnly ? "" : fullAddress,
    };

    const onConfirm = addrDrawerState.onConfirm;
    closeAddressDrawer();
    onConfirm?.(address);
  }

  function openCheckoutModal(asGuest = false) {
    const cart = getCart();
    if (!cart.length) {
      showToast("Giỏ hàng đang trống! Hãy thêm sản phẩm trước khi thanh toán.", "error");
      return;
    }
    trackFunnelEvent("begin_checkout");

    const token = getAuthToken();
    if (!token && asGuest !== true) {
      openAuthModal("login", { checkoutGate: true });
      return;
    }

    const formView = document.getElementById("checkoutFormView");
    const successView = document.getElementById("checkoutSuccessView");
    const titleEl = document.getElementById("checkoutModalTitle");
    if (formView) formView.style.display = "grid";
    if (successView) {
      successView.style.display = "none";
      successView.innerHTML = "";
    }
    if (titleEl) titleEl.textContent = "Thanh toán — Đức Anh Tech";
    setInlineMsg("checkoutErrorBox", "");

    checkoutState.guest = !token;
    checkoutOtp.reset();
    document.getElementById("guestCheckoutOtp").hidden = !checkoutState.guest;
    document.getElementById("coEmail").required = checkoutState.guest;
    document.querySelector('label[for="coEmail"]').textContent = checkoutState.guest
      ? "Email nhận mã OTP và xác nhận đơn *" : "Email (nhận xác nhận đơn hàng)";
    const user = token ? getStoredUser() : null;
    const accountHint = document.getElementById("checkoutAccountHint");
    if (user) {
      document.getElementById("coName").value = user.full_name || "";
      document.getElementById("coPhone").value = user.phone || "";
      document.getElementById("coEmail").value = user.email || "";
      if (accountHint) {
        accountHint.textContent = `Đặt hàng với tài khoản: ${user.full_name || user.email || "Thành viên"}`;
      }
    } else {
      for (const id of ["coName","coPhone","coEmail","coNote"]) document.getElementById(id).value = "";
      accountHint.textContent = "Mua không cần đăng nhập";
    }

    checkoutState.delivery_method = "delivery";
    checkoutState.selectedAddress = currentDeliveryAddress(user);
    checkoutState.shipping_type = "express_2h";
    checkoutState.payment_method = "cod";
    resetCheckoutVoucher();

    if (window.VietnamAddresses && typeof window.VietnamAddresses.preloadPostMerger === "function") {
      window.VietnamAddresses.preloadPostMerger();
    }

    applyCheckoutDeliveryUI();
    applyCheckoutPaymentUI();
    loadPublicVouchers();
    openModal("checkoutModal");
    refreshCartProducts();
    window.lucide?.createIcons?.();
  }
  window.openCheckoutModal = openCheckoutModal;

  const VIETQR_CONFIG = {
    bankId: "MB",
    bankDisplay: "MB Bank - Ngân hàng Quân Đội",
    accountNo: "0385133564",
    accountName: "NGUYEN DUC ANH",
    template: "compact2",
  };

  function buildVietQRUrl(orderCode, amount) {
    const transferNote = `DATech ${orderCode}`;
    const safeAmount = Math.max(0, Math.round(Number(amount) || 0));
    return `https://img.vietqr.io/image/${VIETQR_CONFIG.bankId}-${VIETQR_CONFIG.accountNo}-${VIETQR_CONFIG.template}.png?amount=${safeAmount}&addInfo=${encodeURIComponent(transferNote)}&accountName=NGUYEN%20DUC%20ANH`;
  }

  function parseVietQRDetails(vietqrUrl, orderCode, amount) {
    const fallbackUrl = buildVietQRUrl(orderCode, amount);
    const info = {
      bank: VIETQR_CONFIG.bankDisplay,
      accountNo: VIETQR_CONFIG.accountNo,
      accountName: VIETQR_CONFIG.accountName,
      addInfo: `DATech ${orderCode}`,
      amount: Math.max(0, Math.round(Number(amount) || 0)),
      qrUrl: vietqrUrl || fallbackUrl,
    };
    if (!vietqrUrl) return info;
    try {
      const url = new URL(vietqrUrl);
      const match = url.pathname.match(/\/image\/([^-]+)-([^-]+)-/);
      if (match) {
        info.bank = match[1].toUpperCase() === "MB" ? VIETQR_CONFIG.bankDisplay : match[1];
        info.accountNo = match[2];
      }
      if (url.searchParams.get("accountName")) info.accountName = url.searchParams.get("accountName");
      if (url.searchParams.get("addInfo")) info.addInfo = url.searchParams.get("addInfo");
      if (url.searchParams.get("amount")) info.amount = Number(url.searchParams.get("amount")) || info.amount;
    } catch (_) {
      // Giữ giá trị mặc định
    }
    return info;
  }

  async function copyToClipboardQuick(text) {
    const value = String(text || "");
    if (!value) return false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        await navigator.clipboard.writeText(value);
        showToast("Đã sao chép", "success");
        return true;
      }
    } catch (_) {
      // Fallback bên dưới
    }
    try {
      const ta = document.createElement("textarea");
      ta.value = value;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      showToast("Đã sao chép", "success");
      return true;
    } catch (_) {
      showToast("Không thể sao chép tự động, vui lòng sao chép thủ công.", "error");
      return false;
    }
  }

  function renderVietQRCardHtml(orderCode, amount, vietqrUrl) {
    const qrInfo = parseVietQRDetails(vietqrUrl, orderCode, amount);
    const copyIconSvg = `
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
      </svg>
    `;
    return `
      <div class="vietqr-card">
        <div class="vietqr-img-wrap">
          <img src="${escapeHtml(qrInfo.qrUrl)}" alt="Mã VietQR thanh toán đơn ${escapeHtml(orderCode)}" loading="lazy" />
        </div>
        <div class="vietqr-info-list">
          <div style="font-weight:800; color:var(--accent); font-size:0.94rem;">Quét mã VietQR để thanh toán ngay</div>
          <div class="vietqr-info-row">
            <span>Ngân hàng</span>
            <strong>${escapeHtml(qrInfo.bank)}</strong>
          </div>
          <div class="vietqr-info-row">
            <span>Số tài khoản</span>
            <span class="vietqr-val-copy">
              <strong>${escapeHtml(qrInfo.accountNo)}</strong>
              <button
                type="button"
                class="vietqr-copy-btn"
                data-vietqr-copy="${escapeHtml(qrInfo.accountNo)}"
                title="Sao chép số tài khoản"
                aria-label="Sao chép số tài khoản ${escapeHtml(qrInfo.accountNo)}"
              >${copyIconSvg}</button>
            </span>
          </div>
          <div class="vietqr-info-row">
            <span>Chủ tài khoản</span>
            <strong>${escapeHtml(qrInfo.accountName)}</strong>
          </div>
          <div class="vietqr-info-row">
            <span>Số tiền</span>
            <strong style="color:var(--accent);">${formatVND(qrInfo.amount)}</strong>
          </div>
          <div class="vietqr-info-row" style="border-bottom:none;">
            <span>Nội dung CK</span>
            <span class="vietqr-val-copy">
              <strong>${escapeHtml(qrInfo.addInfo)}</strong>
              <button
                type="button"
                class="vietqr-copy-btn"
                data-vietqr-copy="${escapeHtml(qrInfo.addInfo)}"
                title="Sao chép nội dung chuyển khoản"
                aria-label="Sao chép nội dung chuyển khoản ${escapeHtml(qrInfo.addInfo)}"
              >${copyIconSvg}</button>
            </span>
          </div>
        </div>
      </div>
    `;
  }

  function bindVietQRCopyButtons(rootEl) {
    if (!rootEl) return;
    rootEl.querySelectorAll("[data-vietqr-copy]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const text = btn.getAttribute("data-vietqr-copy") || "";
        const ok = await copyToClipboardQuick(text);
        if (ok) {
          btn.classList.add("copied");
          setTimeout(() => btn.classList.remove("copied"), 1400);
        }
      });
    });
  }

  let vietqrPollingTimer = null;

  function stopVietQRPolling() {
    if (vietqrPollingTimer) {
      clearInterval(vietqrPollingTimer);
      vietqrPollingTimer = null;
    }
  }

  async function fetchPaymentStatus(orderId) {
    const response = await fetch(`${API_BASE}/api/orders/${orderId}/payment-status`, {
      headers: orderHeaders(orderId), cache: "no-store",
    });
    if (!response.ok) throw new Error("Không thể kiểm tra trạng thái thanh toán. Vui lòng thử lại.");
    return response.json();
  }

  function showCancelledVietQR(orderCode, status) {
    stopVietQRPolling();
    document.getElementById("checkoutModalTitle").textContent = "Đơn hàng đã hủy";
    const note = status.refunded ? "Cửa hàng đã hoàn tiền."
      : status.payment_status === "paid" ? "Cửa hàng đã nhận tiền và sẽ xử lý hoàn tiền."
      : status.payment_status === "pending_verification" ? "Cửa hàng sẽ kiểm tra khoản bạn đã báo chuyển."
      : "Nếu đã chuyển tiền, vui lòng liên hệ cửa hàng để đối soát.";
    document.getElementById("checkoutSuccessView").innerHTML = `
      <h3 role="alert">Đơn ${escapeHtml(orderCode)} đã hủy. Vui lòng không chuyển tiền.</h3>
      <p>${note}</p>
      <button id="viewCancelledOrder" type="button" class="btn-primary">Xem đơn hàng</button>`;
    document.getElementById("viewCancelledOrder").onclick = () => {
      closeModal("checkoutModal");
      openTrackOrderModal("lookup", orderCode);
    };
  }

  function renderVietQRPaidScreen(successView, orderCode, totalAmount, fastLabel) {
    stopVietQRPolling();
    const titleEl = document.getElementById("checkoutModalTitle");
    if (titleEl) titleEl.textContent = "Thanh toán thành công!";

    successView.innerHTML = `
      <div class="vietqr-paid-screen">
        <div class="vietqr-paid-icon" aria-hidden="true">✓</div>
        <h3 class="vietqr-paid-title">Thanh toán thành công!</h3>
        <p style="margin:0 0 14px; font-size:0.9rem; color:var(--text-secondary);">
          Đức Anh Tech đã nhận được khoản thanh toán <strong>${formatVND(totalAmount)}</strong>.
          ${escapeHtml(fastLabel || "Đơn hàng của bạn đang được xử lý!")}
        </p>
        <div class="co-order-code-box">
          <span style="font-size:0.84rem; color:var(--text-secondary);">Mã đơn hàng:</span>
          <span class="co-order-code-val">${escapeHtml(orderCode)}</span>
        </div>
        <div class="co-success-actions" style="margin-top:18px;">
          <button type="button" id="trackPaidOrderBtn" class="btn-primary">Theo dõi đơn hàng</button>
          <button type="button" id="continueShopPaidBtn" class="btn-outline">Tiếp tục mua sắm</button>
        </div>
      </div>
    `;

    document.getElementById("trackPaidOrderBtn")?.addEventListener("click", () => {
      closeModal("checkoutModal");
      window.openTrackOrderModal("lookup", orderCode);
    });
    document.getElementById("continueShopPaidBtn")?.addEventListener("click", () => {
      closeModal("checkoutModal");
    });
  }

  function pickupNotice(order) {
    if (!order.pickup_expires_at || (order.payment_status && order.payment_status !== "unpaid")) {
      return "Nhận tại cửa hàng Thủ Đức. Vui lòng liên hệ cửa hàng để hẹn giờ nhận.";
    }
    const deadline = new Date(order.pickup_expires_at).toLocaleString("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh", dateStyle: "short", timeStyle: "short",
    });
    const reminder = order.payment_method === "vietqr" ? " Nếu đã chuyển tiền, hãy báo chuyển khoản ngay." : "";
    return `Giữ hàng tại Thủ Đức đến ${deadline}. Đơn chưa thanh toán sẽ tự hủy khi hết hạn.${reminder}`;
  }

  function renderCheckoutSuccess(orderData, customerEmail) {
    stopShippingCheck();
    stopVietQRPolling();
    const formView = document.getElementById("checkoutFormView");
    const successView = document.getElementById("checkoutSuccessView");
    const titleEl = document.getElementById("checkoutModalTitle");
    if (!successView) return;

    if (formView) formView.style.display = "none";
    successView.style.display = "block";

    const orderId = orderData.order_id || orderData.id;
    const orderCode = orderData.order_code || `DA${1000 + (orderId || 0)}`;
    const isVietQR = orderData.payment_method === "vietqr";
    let currentPayStatus = orderData.payment_status || "unpaid";

    if (isVietQR && currentPayStatus === "paid") {
      renderVietQRPaidScreen(successView, orderCode, orderData.total_amount, orderData.fast_label);
      return;
    }

    if (titleEl) {
      titleEl.textContent = isVietQR ? "Thanh toán chuyển khoản VietQR" : "Đặt hàng thành công!";
    }

    const vietqrUrl = isVietQR ? (orderData.vietqr_url || buildVietQRUrl(orderCode, orderData.total_amount)) : null;

    const renderVietQRStatusSection = (ps) => {
      if (ps === "pending_verification") {
        return `
          <div class="vietqr-status-bar status-pending">
            <span class="vietqr-pulse-dot" aria-hidden="true"></span>
            <span>Đã báo chuyển khoản — Đức Anh Tech đang kiểm tra giao dịch MB Bank (1–3 phút)</span>
          </div>
          <div class="vietqr-actions-bar">
            <button type="button" id="payLaterOrdersBtn" class="btn-primary">Xem đơn hàng của tôi</button>
            <button type="button" id="continueShopBtn" class="btn-outline">Tiếp tục mua sắm</button>
          </div>
        `;
      }
      return `
        <div class="vietqr-status-bar status-unpaid">
          <span class="vietqr-pulse-dot" aria-hidden="true"></span>
          <span>Đang chờ thanh toán... (Hệ thống tự cập nhật khi shop xác nhận)</span>
        </div>
        <div class="vietqr-actions-bar">
          <button type="button" id="confirmTransferBtn" class="btn-primary">Tôi đã chuyển khoản</button>
          <button type="button" id="payLaterOrdersBtn" class="btn-outline">Thanh toán sau (Xem đơn hàng)</button>
        </div>
      `;
    };

    successView.innerHTML = `
      <div class="co-success-badge">✓</div>
      <h3 style="margin:0 0 6px; font-size:1.3rem;">Cảm ơn bạn đã đặt hàng tại Đức Anh Tech!</h3>
      <p id="checkoutDeliveryNotice" style="margin:0; font-size:0.88rem; color:var(--text-secondary);">
        ${
          orderData.delivery_method === "pickup"
            ? pickupNotice(orderData)
            : escapeHtml(orderData.fast_label || "Đội ngũ Đức Anh Tech sẽ xác nhận và giao hàng nhanh nhất đến bạn.")
        }
      </p>

      <div class="co-order-code-box">
        <span style="font-size:0.84rem; color:var(--text-secondary);">Mã đơn hàng:</span>
        <span class="co-order-code-val">${escapeHtml(orderCode)}</span>
        <button type="button" id="copyOrderCodeBtn" class="btn-outline" style="height:32px; padding:0 11px; font-size:0.78rem;">
          Copy mã đơn
        </button>
      </div>

      ${isVietQR && currentPayStatus === "unpaid" ? renderVietQRCardHtml(orderCode, orderData.total_amount, vietqrUrl) : ""}
      ${isVietQR ? `<div id="vietqrStatusSection">${renderVietQRStatusSection(currentPayStatus)}</div>` : ""}

      <div class="co-email-notice">
        ${verifiedOrder?.id === orderId
          ? "Lưu mã đơn để tra cứu bằng OTP qua email đặt hàng."
          : (
          customerEmail
            ? `Email nhận xác nhận đơn hàng <strong>${escapeHtml(customerEmail)}</strong>.`
            : `Hãy lưu lại mã đơn <strong>${escapeHtml(orderCode)}</strong> để tra cứu trạng thái bất cứ lúc nào.`)
        }
      </div>
      ${!isVietQR ? saveGuestButton(orderId) : ""}

      ${
        isVietQR
          ? ""
          : `
        <div class="co-success-actions">
          <button type="button" id="trackThisOrderBtn" class="btn-primary">Tra cứu đơn hàng này</button>
          <button type="button" id="continueShopBtn" class="btn-outline">Tiếp tục mua sắm</button>
        </div>
      `
      }
    `;

    bindVietQRCopyButtons(successView);

    const showPendingTransfer = () => {
      successView.querySelector(".vietqr-card")?.remove();
      if (orderData.delivery_method === "pickup") {
        successView.querySelector("#checkoutDeliveryNotice").textContent =
          "Cửa hàng Thủ Đức đang giữ hàng trong lúc kiểm tra giao dịch.";
      }
      const sec = document.getElementById("vietqrStatusSection");
      if (sec) {
        sec.innerHTML = renderVietQRStatusSection(currentPayStatus);
        bindVietQRActionButtons();
      }
    };

    document.getElementById("copyOrderCodeBtn")?.addEventListener("click", () => {
      copyToClipboardQuick(orderCode);
    });

    const bindVietQRActionButtons = () => {
      document.getElementById("confirmTransferBtn")?.addEventListener("click", async () => {
        const btn = document.getElementById("confirmTransferBtn");
        if (!btn || !orderId) return;
        btn.disabled = true;
        btn.textContent = "Đang gửi xác nhận...";
        try {
          const resp = await fetch(`${API_BASE}/api/orders/${orderId}/confirm-transfer`, {
            method: "POST",
            headers: orderHeaders(orderId, { "Content-Type": "application/json" }),
          });
          const res = await resp.json().catch(() => ({}));
          if (!btn.isConnected) return;
          if (!resp.ok) {
            throw new Error(res.detail || res.message || `Lỗi ${resp.status}`);
          }
          currentPayStatus = res.payment_status || "pending_verification";
          if (currentPayStatus === "paid") {
            renderVietQRPaidScreen(successView, orderCode, orderData.total_amount, orderData.fast_label);
            return;
          }
          showPendingTransfer();
          showToast(res.message || "Đã báo chuyển khoản! Shop đang kiểm tra giao dịch.", "success");
        } catch (err) {
          btn.disabled = false;
          btn.textContent = "Tôi đã chuyển khoản";
          showToast(err.message || "Không thể gửi xác nhận chuyển khoản.", "error");
        }
      });

      document.getElementById("payLaterOrdersBtn")?.addEventListener("click", () => {
        closeModal("checkoutModal");
        window.openTrackOrderModal("lookup", orderCode);
      });

      document.getElementById("continueShopBtn")?.addEventListener("click", () => {
        closeModal("checkoutModal");
      });
    };

    if (isVietQR) {
      bindVietQRActionButtons();

      // Polling trạng thái thanh toán mỗi 3 giây khi Modal VietQR đang mở
      if (orderId) {
        let checking = false;
        const timer = setInterval(async () => {
          if (checking || timer !== vietqrPollingTimer) return;
          const modalEl = document.getElementById("checkoutModal");
          if (!modalEl || !modalEl.classList.contains("open")) {
            stopVietQRPolling();
            return;
          }
          checking = true;
          try {
            const st = await fetchPaymentStatus(orderId);
            if (timer !== vietqrPollingTimer) return;
            if (st.status === "cancelled") {
              showCancelledVietQR(orderCode, st);
            } else if (st.payment_status === "paid") {
              renderVietQRPaidScreen(successView, st.order_code || orderCode, st.total_amount || orderData.total_amount, orderData.fast_label);
              showToast(`Đơn hàng ${st.order_code || orderCode} đã thanh toán thành công!`, "success");
            } else if (st.payment_status === "pending_verification" && currentPayStatus === "unpaid") {
              currentPayStatus = st.payment_status;
              showPendingTransfer();
            }
          } catch (_) {
            // Bỏ qua lỗi mạng tạm thời trong lúc polling
          } finally {
            checking = false;
          }
        }, 3000);
        vietqrPollingTimer = timer;
      }
    } else {
      document.getElementById("trackThisOrderBtn")?.addEventListener("click", () => {
        closeModal("checkoutModal");
        window.openTrackOrderModal("lookup", orderCode);
      });

      document.getElementById("continueShopBtn")?.addEventListener("click", () => {
        closeModal("checkoutModal");
      });
    }
  }

  function openVietQRRescanModal(ord) {
    if (!ord) return;
    closeModal("trackOrderModal");
    openModal("checkoutModal");
    renderCheckoutSuccess(
      {
        order_id: ord.id,
        order_code: ord.order_code || `DA${1000 + ord.id}`,
        delivery_method: ord.delivery_method,
        fast_label: ord.fast_label,
        pickup_expires_at: ord.pickup_expires_at,
        payment_method: "vietqr",
        payment_status: ord.payment_status || "unpaid",
        total_amount: ord.total_amount,
        vietqr_url: ord.vietqr_url || buildVietQRUrl(ord.order_code || `DA${1000 + ord.id}`, ord.total_amount),
      },
      ord.customer_email || ""
    );
  }

  function initCheckoutModal() {
    checkoutOtp = window.installGuestOtp(document.getElementById("guestCheckoutOtp"),
      document.getElementById("coEmail"), document.getElementById("coPhone"), {readMobile});
    document.getElementById("guestCheckoutBtn").addEventListener("click", () => {
      closeModal("authModal");
      openCheckoutModal(true);
      document.getElementById("coName").focus();
    });
    document.addEventListener("click", event => {
      const button = event.target.closest("[data-save-order]");
      if (!button || verifiedOrder?.id !== Number(button.dataset.saveOrder)) return;
      const access = verifiedOrder;
      closeModal("checkoutModal");
      closeModal("trackOrderModal");
      if (getAuthToken()) return claimVerifiedOrder(access);
      openAuthModal("register", {pendingAction: {claim: access}});
      document.getElementById("regEmail").value = access.email;
      document.getElementById("loginIdentifier").value = access.email;
      document.getElementById("authModalDesc").textContent = "Đăng ký hoặc đăng nhập bằng email đặt hàng để lưu đơn " + access.code + ".";
    });
    document.getElementById("editCartStockBtn").addEventListener("click", () => {
      closeModal("checkoutModal");
      openCartDrawer();
    });
    // 1. Radio chuyển đổi Giao hàng tận nơi / Nhận tại cửa hàng
    document.querySelectorAll('#checkoutModal input[name="coDeliveryMethod"]').forEach((radio) => {
      radio.addEventListener("change", () => {
        checkoutState.delivery_method = radio.value;
        applyCheckoutDeliveryUI();
      });
    });

    // 2. Mở Side Drawer địa chỉ
    const editAddress = (event, mode) => openAddressDrawer(
      event.currentTarget, checkoutState.selectedAddress, (address) => {
        checkoutState.selectedAddress = address;
        setInlineMsg("checkoutErrorBox", "");
        renderCheckoutAddressBox();
        applyCheckoutShippingByAddress(true);
      }, mode
    );
    document.getElementById("coAddressTrigger")?.addEventListener("click", editAddress);
    document.getElementById("coUsePreMergerBtn")?.addEventListener("click", (e) => editAddress(e, "pre"));

    // 3. Sự kiện bên trong Side Drawer
    document.getElementById("closeAddressDrawerBtn")?.addEventListener("click", closeAddressDrawer);
    document.getElementById("addressDrawerBackdrop")?.addEventListener("click", closeAddressDrawer);

    document.querySelectorAll("#addressDrawer .addr-tab-btn").forEach((tab) => {
      tab.addEventListener("click", () => {
        const nextMode = tab.dataset.addrMode;
        if (nextMode === addrDrawerState.mode) return;
        addrDrawerState.mode = nextMode;
        addrDrawerState.province = null;
        addrDrawerState.district = null;
        addrDrawerState.ward = null;
        syncAddrDrawerTabs();
        goToAddrStep("province");
      });
    });

    const searchInput = document.getElementById("addrSearchInput");
    const searchClearBtn = document.getElementById("addrSearchClearBtn");
    searchInput?.addEventListener("input", () => {
      addrDrawerState.searchQuery = searchInput.value || "";
      if (searchClearBtn) searchClearBtn.classList.toggle("visible", Boolean(addrDrawerState.searchQuery.trim()));
      renderAddrGridList();
    });
    searchClearBtn?.addEventListener("click", () => {
      addrDrawerState.searchQuery = "";
      if (searchInput) searchInput.value = "";
      searchClearBtn.classList.remove("visible");
      renderAddrGridList();
      searchInput?.focus();
    });
    document.getElementById("addrSearchIconBtn")?.addEventListener("click", () => {
      searchInput?.focus();
    });

    document.getElementById("addrStreetInput")?.addEventListener("input", (e) => {
      addrDrawerState.street = e.target.value || "";
      updateAddrConfirmState();
    });
    document.getElementById("addrDeliveryNoteInput")?.addEventListener("input", (e) => {
      addrDrawerState.deliveryNote = e.target.value || "";
    });
    document.getElementById("addrConfirmBtn")?.addEventListener("click", confirmAddressFromDrawer);

    // 4. Chọn tốc độ giao hàng (khi đã chọn địa chỉ TP.HCM)
    document.querySelectorAll('input[name="coShippingType"]').forEach((radio) => {
      radio.addEventListener("change", () => {
        if (radio.disabled) return;
        checkoutState.shipping_type = radio.value;
        document.querySelectorAll(".ship-speed-item").forEach((el) => {
          el.classList.toggle("active", el.dataset.shipOption === radio.value);
        });
        updateCheckoutSummaryUI();
      });
    });

    // 5. Phương thức thanh toán
    document.querySelectorAll("#checkoutModal [data-payment]").forEach((btn) => {
      btn.addEventListener("click", () => {
        checkoutState.payment_method = btn.dataset.payment;
        applyCheckoutPaymentUI();
      });
    });

    // 6. Submit đặt hàng -> POST /api/orders (không sửa Backend)
    document.getElementById("coVoucherApplyBtn")?.addEventListener("click", () => {
      applyCheckoutVoucher();
    });
    document.getElementById("coVoucherInput")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        applyCheckoutVoucher();
      }
    });
    ["coPhone", "coEmail"].forEach((fieldId) => {
      document.getElementById(fieldId)?.addEventListener("change", () => {
        if (!checkoutState.voucher_code) return;
        const subtotal = cartSubtotal(getCart());
        revalidateCheckoutVoucher(subtotal);
      });
    });

    document.getElementById("checkoutFormView")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      setInlineMsg("checkoutErrorBox", "");

      const cart = getCart();
      if (!cart.length) {
        setInlineMsg("checkoutErrorBox", "Giỏ hàng đang trống!");
        return;
      }
      if (cartRefreshing || cartStockWarnings(cart).some(Boolean)) {
        updateCheckoutSummaryUI();
        return;
      }

      const customer_name = (document.getElementById("coName")?.value || "").trim();
      const customer_phone = readMobile(document.getElementById("coPhone"), msg => setInlineMsg("checkoutErrorBox", msg));
      if (!customer_phone) return;
      const customer_email = (document.getElementById("coEmail")?.value || "").trim();
      const note = (document.getElementById("coNote")?.value || "").trim();

      if (!customer_name) {
        setInlineMsg("checkoutErrorBox", "Vui lòng nhập đầy đủ Họ tên và Số điện thoại người nhận!");
        return;
      }

      if (shippingPending) {
        setInlineMsg("checkoutErrorBox", "Vui lòng đợi kiểm tra khung giờ giao hàng.");
        return;
      }
      let shipping_address = SHOWROOM_ADDRESS;
      let shipping_type = "showroom_thuduc";
      if (checkoutState.delivery_method === "delivery") {
        if (!checkoutState.selectedAddress || !checkoutState.selectedAddress.fullAddress) {
          setInlineMsg("checkoutErrorBox", "Vui lòng thêm địa chỉ nhận hàng trước khi đặt hàng!");
          document.getElementById("coAddressTrigger")?.focus();
          return;
        }
        shipping_address = checkoutState.selectedAddress.fullAddress;
        shipping_type = checkoutState.shipping_type;
      }

      const buyerId = getStoredUser()?.id;
      const btn = document.getElementById("confirmOrderBtn");
      if (btn.dataset.sending) return;
      btn.dataset.sending = "1";
      btn.disabled = true;
      btn.textContent = "Đang xử lý đơn hàng...";

      try {
        const body = JSON.stringify({
            customer_name,
            customer_phone,
            customer_email,
            delivery_method: checkoutState.delivery_method,
            shipping_type,
            expected_delivery_date: shipping_type.startsWith("express_") ? checkoutState.fastDeliveryDate : undefined,
            shipping_address,
            payment_method: checkoutState.payment_method,
            expected_total: checkoutState.expectedTotal,
            voucher_code: checkoutState.voucher_code || null,
            note,
            items: cart.map((item) => ({
              product_id: item.id,
              color_ids: item.colorIds || {},
              quantity: item.quantity,
              chat_event_id: item.chatOwner === (buyerId ?? null) ? item.chatEventId : undefined,
            })),
        });
        const guestToken = checkoutState.guest ? await checkoutOtp.verify() : null;
        const headers = guestToken ? { "X-Guest-Token": guestToken } : getAuthHeaders();
        const res = await fetch(API_BASE + (guestToken ? "/api/guest/orders" : "/api/orders"), {
          method: "POST", headers: { ...headers, "Content-Type": "application/json" }, body,
        });
        const data = await res.json();
        if (res.status === 401 && guestToken) {
          checkoutOtp.reset();
          throw Error(data.detail || "Vui lòng xác minh lại email.");
        }
        if (res.status === 401) {
          clearAuthSession();
          refreshAuthHeader();
          closeModal("checkoutModal");
          openAuthModal("login", { checkoutGate: true });
          showToast(data.detail || "Vui lòng đăng nhập để tiếp tục đặt hàng", "error");
          return;
        }
        if (!res.ok) {
          if ([400, 404, 409].includes(res.status)) await refreshCartProducts();
          const errMsg = data.detail || data.message || "Đặt hàng thất bại!";
          if (shipping_type.startsWith("express_") && /giao nhanh|giao 2h/i.test(errMsg)) {
            await applyCheckoutShippingByAddress();
          }
          if (
            checkoutState.voucher_code &&
            /ưu đãi|mã giảm giá|voucher|chào mừng/i.test(errMsg)
          ) {
            checkoutState.voucher_code = null;
            checkoutState.discount_amount = 0;
            checkoutState.lastValidatedSubtotal = null;
            const feedbackEl = document.getElementById("coVoucherFeedback");
            if (feedbackEl) {
              feedbackEl.innerHTML = `<span class="co-voucher-error">${escapeHtml(errMsg)}</span>`;
            }
            updateCheckoutSummaryUI();
          }
          showToast(errMsg, "error");
          throw new Error(errMsg);
        }

        if (guestToken) {
          verifiedOrder = {token: guestToken, id: data.order_id, code: data.order_code, email: customer_email};
          checkoutOtp.reset();
        }
        // Xóa các món vừa đặt khỏi giỏ hàng & đồng bộ tồn kho ngoài trang chủ
        trackFunnelEvent("purchase", { order_id: data.order_id });
        document.getElementById("coNote").value = "";
        resetFunnelSession();
        resetCheckoutVoucher();
        saveCart([]);
        loadProducts();
        storeTools.refresh();
        if (data.voucher_code) loadPublicVouchers();
        showToast(`Đặt hàng thành công! Mã đơn: ${data.order_code}`, "success");
        renderCheckoutSuccess(data, customer_email);
      } catch (err) {
        setInlineMsg("checkoutErrorBox", err.message);
      } finally {
        delete btn.dataset.sending;
        btn.disabled = shippingPending || cartRefreshing || cartStockWarnings(getCart()).some(Boolean);
        btn.textContent = "Xác nhận Đặt hàng";
      }
    });
  }

  // ==========================================================================
  // Đơn thành viên và tra cứu từng đơn khách
  // ==========================================================================
  const trackState = {
    orders: [],
    statusFilter: "all",
    searchQuery: "",
  };

  function renderOrderItemWarranty(item) {
    const w = item?.warranty;
    if (w && typeof w === "object" && w.label) {
      const st = ["active", "expired", "pending", "void", "policy"].includes(w.status) ? w.status : "policy";
      return `<span class="order-item-warranty-wrap"><span class="order-item-warranty is-${st}"><span class="warranty-dot" aria-hidden="true"></span>${escapeHtml(w.label)}</span></span>`;
    }
    const fallback = typeof w === "string" ? w : item?.warranty_snapshot;
    return fallback ? `<span class="order-item-warranty-wrap"><small class="order-item-warranty is-policy">${escapeHtml(fallback)}</small></span>` : "";
  }

  function renderOrderTimeline(order) {
    if (order.status === "cancelled") {
      return `<div class="order-cancelled-banner">✕ Đơn hàng này đã bị hủy.</div>`;
    }

    const isPickup = order.delivery_method === "pickup";
    const isPaid = order.payment_status === "paid";
    const pickupCompletedLabel = isPaid ? "Khách đã nhận hàng" : "Khách đã nhận & Thanh toán";
    const steps = isPickup
      ? [
          { key: "pending", label: "Chờ xác nhận" },
          { key: "confirmed", label: "Đã giữ hàng tại Cửa hàng" },
          { key: "completed", label: pickupCompletedLabel },
        ]
      : [
          { key: "pending", label: "Chờ xác nhận" },
          { key: "confirmed", label: "Đang đóng gói" },
          { key: "shipping", label: "Đang giao hàng" },
          { key: "completed", label: "Hoàn thành" },
        ];

    const rankMapPickup = { pending: 0, confirmed: 1, shipping: 1, completed: 2 };
    const rankMapDelivery = { pending: 0, confirmed: 1, shipping: 2, completed: 3 };
    const currentIdx = isPickup
      ? (rankMapPickup[order.status] ?? 0)
      : (rankMapDelivery[order.status] ?? 0);

    return `
      <div class="order-timeline">
        ${steps
          .map((st, idx) => {
            const cls = idx < currentIdx ? "done" : idx === currentIdx ? "current" : "";
            return `
              <div class="timeline-step ${cls}">
                <div class="timeline-dot">${idx < currentIdx ? "✓" : idx + 1}</div>
                <div class="timeline-label">${st.label}</div>
              </div>
            `;
          })
          .join("")}
      </div>
    `;
  }

  function updateOrderStatusCounts() {
    const counts = {
      all: trackState.orders.length,
      pending: 0,
      confirmed: 0,
      shipping: 0,
      completed: 0,
      cancelled: 0,
      service: 0,
    };
    trackState.orders.forEach((ord) => {
      if (Object.prototype.hasOwnProperty.call(counts, ord.status)) {
        counts[ord.status] += 1;
      }
      if (ord.service_status || ord.refunded) {
        counts.service += 1;
      }
    });
    document.querySelectorAll("#orderStatusTabs [data-status-count]").forEach((badge) => {
      const key = badge.dataset.statusCount;
      badge.textContent = String(counts[key] ?? 0);
    });
  }

  function getFilteredOrders() {
    const status = trackState.statusFilter;
    const q = String(trackState.searchQuery || "").trim().toLowerCase();

    return trackState.orders.filter((ord) => {
      if (status === "service") {
        if (!ord.service_status && !ord.refunded) return false;
      } else if (status !== "all" && ord.status !== status) {
        return false;
      }
      if (!q) return true;
      const code = String(ord.order_code || `DA${1000 + ord.id}`).toLowerCase();
      if (code.includes(q)) return true;
      return (ord.items || []).some((it) =>
        String(it.product_name || "").toLowerCase().includes(q)
      );
    });
  }

  function syncOrderFilterControls() {
    document.querySelectorAll("#orderStatusTabs .order-status-tab").forEach((tab) => {
      const isActive = tab.dataset.orderStatus === trackState.statusFilter;
      tab.classList.toggle("active", isActive);
      tab.setAttribute("aria-selected", String(isActive));
    });
    const input = document.getElementById("trackQueryInput");
    if (input && input.value !== trackState.searchQuery) {
      input.value = trackState.searchQuery;
    }
    const clearBtn = document.getElementById("trackQueryClearBtn");
    if (clearBtn) {
      clearBtn.classList.toggle("visible", Boolean(trackState.searchQuery.trim()));
    }
  }

  function renderTrackOrdersList() {
    const listEl = document.getElementById("trackOrdersList");
    if (!listEl) return;
    updateOrderStatusCounts();

    // Empty state khi tài khoản chưa có đơn nào
    if (!trackState.orders.length) {
      listEl.innerHTML = `
        <div class="orders-empty-state">
          <div class="orders-empty-icon" aria-hidden="true">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
              <polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline>
              <line x1="12" y1="22.08" x2="12" y2="12"></line>
            </svg>
          </div>
          <h4 class="orders-empty-title">Bạn chưa có đơn hàng nào</h4>
          <p class="orders-empty-desc">
            Khám phá hàng loạt sản phẩm công nghệ chính hãng, giao 2H tùy khu vực tại TP.HCM và bảo hành chuẩn Đức Anh Tech.
          </p>
          <button type="button" id="exploreProductsFromOrdersBtn" class="btn-primary orders-empty-btn">
            Khám phá sản phẩm ngay
          </button>
        </div>
      `;
      document.getElementById("exploreProductsFromOrdersBtn")?.addEventListener("click", () => {
        closeModal("trackOrderModal");
        const catalogEl = document.getElementById("catalog");
        if (catalogEl) {
          catalogEl.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
      return;
    }

    const filteredOrders = getFilteredOrders();
    if (!filteredOrders.length) {
      const qText = trackState.searchQuery.trim();
      listEl.innerHTML = `
        <div class="orders-empty-state">
          <div class="orders-empty-icon" aria-hidden="true">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
          </div>
          <h4 class="orders-empty-title">Không tìm thấy đơn hàng phù hợp</h4>
          <p class="orders-empty-desc">
            ${
              qText
                ? `Không có đơn hàng nào khớp với từ khóa "<strong>${escapeHtml(qText)}</strong>" trong mục đã chọn.`
                : "Bạn chưa có đơn hàng nào ở trạng thái này."
            }
          </p>
          <button type="button" id="resetOrderFiltersBtn" class="btn-outline orders-empty-btn">
            Xem tất cả đơn hàng
          </button>
        </div>
      `;
      document.getElementById("resetOrderFiltersBtn")?.addEventListener("click", () => {
        trackState.statusFilter = "all";
        trackState.searchQuery = "";
        syncOrderFilterControls();
        renderTrackOrdersList();
      });
      return;
    }

    listEl.innerHTML = filteredOrders
      .map((ord) => {
        const isPickup = ord.delivery_method === "pickup";
        const isPending = ord.status === "pending";
        const isCancelled = ord.status === "cancelled";
        const isCompleted = ord.status === "completed";
        const schedule = !isCancelled && !isCompleted && ord.fast_label;
        const method = isPickup ? "Nhận tại Cửa hàng Thủ Đức"
          : schedule ? "Giao tận nơi"
          : ord.shipping_type === "express_morning" ? "Giao nhanh buổi sáng"
          : ord.shipping_type === "express_2h" ? "Hỏa tốc 2H" : "Giao tiêu chuẩn";
        const orderCode = ord.order_code || `DA${1000 + ord.id}`;
        const paymentStatus = ord.payment_status || "unpaid";
        const isVietQR = ord.payment_method === "vietqr";
        const canRescanVietQR = isVietQR && paymentStatus === "unpaid" && !isCancelled && !isCompleted;
        const payLabel = isVietQR ? "VietQR" : "COD / Tại quầy";

        const payStatusBadge = ord.refunded
          ? `<span class="order-badge">Đã hoàn tiền</span>`
          : isCancelled && paymentStatus === "paid"
          ? `<span class="order-badge pay-pending">Chờ hoàn tiền</span>`
          : paymentStatus === "paid" || (isCompleted && !isVietQR)
            ? `<span class="order-badge pay-paid">Đã thanh toán</span>`
            : paymentStatus === "pending_verification"
              ? `<span class="order-badge pay-pending">Chờ kiểm tra CK</span>`
              : `<span class="order-badge pay-unpaid">Chưa thanh toán</span>`;

        return `
        <article class="order-track-card" data-order-card-id="${ord.id}">
          <div class="order-track-head">
            <div>
              <span class="order-code-pill">${escapeHtml(orderCode)}</span>
              <span style="font-size:0.78rem; color:var(--text-muted); margin-left:8px;">${formatDateVN(ord.created_at)}</span>
            </div>
            <div class="order-badges">
              <span class="order-badge ${isPickup ? "pickup" : ""}">
                ${method}
              </span>
              <span class="order-badge">${payLabel}</span>
              ${payStatusBadge}
              ${isCancelled ? `<span class="order-badge cancelled">Đã hủy</span>` : ""}
            </div>
          </div>

          ${schedule ? `<p class="order-delivery-deadline">${escapeHtml(schedule)}</p>` : ""}
          ${renderOrderTimeline(ord)}
          ${isPickup && ["pending", "confirmed"].includes(ord.status) ? `<p>${escapeHtml(pickupNotice(ord))}</p>` : ""}
          ${saveGuestButton(ord.id)}
          ${storeTools.service(ord)}

          <div class="order-items-mini">
            ${(ord.items || [])
              .map((it) => {
                const itemName = it.product_name || "Sản phẩm";
                const thumbSrc = it.product_image || getProductFallbackImg(itemName);
                return `
              <div class="order-item-line">
                <div class="order-item-info">
                  <img
                    class="order-item-thumb"
                    src="${escapeHtml(thumbSrc)}"
                    alt="${escapeHtml(itemName)}"
                    data-name="${escapeHtml(itemName)}"
                    loading="lazy"
                    onerror="this.onerror=null;this.src=window.getProductFallbackImg(this.dataset.name)"
                  />
                  <span class="order-item-name">${escapeHtml(itemName)} <span class="order-item-qty">× ${it.quantity}</span>
                    ${it.returned_quantity ? `<small>Đã hoàn tiền ${Number(it.returned_quantity)} chiếc</small>` : ""}
                    ${renderOrderItemWarranty(it)}
                  </span>
                </div>
                <strong class="order-item-price">${formatVND(Number(it.price) * Number(it.quantity))}</strong>
              </div>
            `;
              })
              .join("")}
          </div>

          <div class="order-track-foot">
            <div style="font-size:0.86rem; display:flex; flex-direction:column; gap:2px;">
              ${
                Number(ord.discount_amount) > 0
                  ? `<div style="font-size:0.8rem; color:#059669; font-weight:600;">Giảm giá (${escapeHtml(ord.voucher_code || "Ưu đãi tự động")}): -${Number(ord.discount_amount).toLocaleString("vi-VN")}đ</div>`
                  : ""
              }
              <div>
                Tổng tiền: <strong style="font-size:1.05rem; color:var(--accent);">${formatVND(ord.total_amount)}</strong>
                ${ord.refunded_amount ? `<div>Đã hoàn ${formatVND(ord.refunded_amount)} · Còn lại ${formatVND(ord.total_amount-ord.refunded_amount)}</div>` : ""}
              </div>
            </div>
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
              ${
                canRescanVietQR
                  ? `<button type="button" class="btn-primary" style="height:34px; padding:0 12px; font-size:0.8rem;" data-rescan-vietqr="${ord.id}">
                      Quét lại mã VietQR
                    </button>`
                  : ""
              }
              ${
                isPending
                  ? `<button type="button" class="btn-outline" style="height:34px; padding:0 12px; font-size:0.8rem; border-color:var(--accent); color:var(--accent);" data-ask-cancel="${ord.id}">
                      Hủy đơn hàng
                    </button>`
                  : ""
              }
            </div>
          </div>

          ${
            isPending
              ? `
            <div class="cancel-confirm-bar" id="cancelConfirmBar-${ord.id}">
              <span>Bạn chắc chắn muốn hủy đơn <strong>${escapeHtml(orderCode)}</strong>?
                ${paymentStatus === "pending_verification" ? "Cửa hàng sẽ tiếp tục đối soát khoản bạn đã báo chuyển." : ""}</span>
              <div style="display:flex; gap:6px;">
                <button type="button" class="btn-outline" style="height:30px; padding:0 10px; font-size:0.78rem;" data-cancel-abort="${ord.id}">Quay lại</button>
                <button type="button" class="btn-primary" style="height:30px; padding:0 12px; font-size:0.78rem;" data-confirm-cancel="${ord.id}">Xác nhận hủy</button>
              </div>
            </div>
          `
              : ""
          }
        </article>
      `;
      })
      .join("");

    // Bind rescan VietQR modal button inside My Orders
    listEl.querySelectorAll("[data-rescan-vietqr]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const targetId = Number(btn.dataset.rescanVietqr);
        const targetOrd = filteredOrders.find((o) => Number(o.id) === targetId);
        if (!targetOrd) return;
        btn.disabled = true;
        try {
          const latest = await fetchPaymentStatus(targetId);
          if (!btn.isConnected || !document.getElementById("trackOrderModal").classList.contains("open")) return;
          Object.assign(targetOrd, latest);
          if (["cancelled", "completed"].includes(latest.status) || latest.payment_status !== "unpaid") {
            renderTrackOrdersList();
            showToast(latest.status === "cancelled" ? "Đơn đã hủy. Vui lòng không chuyển tiền." : "Trạng thái thanh toán đã thay đổi.");
            return;
          }
          openVietQRRescanModal(targetOrd);
        } catch (err) {
          showToast(err.message, "error");
        } finally {
          btn.disabled = false;
        }
      });
    });

    // Bind inline cancel confirmation
    listEl.querySelectorAll("[data-ask-cancel]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const bar = document.getElementById(`cancelConfirmBar-${btn.dataset.askCancel}`);
        if (bar) bar.classList.add("open");
      });
    });

    listEl.querySelectorAll("[data-cancel-abort]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const bar = document.getElementById(`cancelConfirmBar-${btn.dataset.cancelAbort}`);
        if (bar) bar.classList.remove("open");
      });
    });

    listEl.querySelectorAll("[data-confirm-cancel]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const orderId = Number(btn.dataset.confirmCancel);
        btn.disabled = true;
        btn.textContent = "Đang hủy...";
        try {
          const res = await fetch(`${API_BASE}/api/orders/${orderId}/cancel`, {
            method: "POST",
            headers: orderHeaders(orderId),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.detail || "Không thể hủy đơn hàng!");

          const target = trackState.orders.find((o) => o.id === orderId);
          if (target) {
            target.status = "cancelled";
            target.payment_status = data.payment_status ?? target.payment_status;
            target.vietqr_url = null;
            if (Array.isArray(target.items)) {
              target.items.forEach((it) => {
                if (it && typeof it.warranty === "object" && it.warranty !== null) {
                  it.warranty = {
                    ...it.warranty,
                    start_date: null,
                    expires_at: null,
                    status: "void",
                    remaining_days: null,
                    label: "Không áp dụng bảo hành (đơn đã hủy)",
                  };
                }
              });
            }
          }
          renderTrackOrdersList();
          loadProducts(); // Đồng bộ lại số tồn kho ngoài trang chủ
          storeTools.refresh();
          if (target?.voucher_code) loadPublicVouchers();
          const cancelledCode = target?.order_code ? ` ${target.order_code}` : "";
          showToast(`Đã hủy đơn hàng${cancelledCode} thành công!`, "success");
        } catch (err) {
          showToast(err.message, "error");
          btn.disabled = false;
          btn.textContent = "Xác nhận hủy";
        }
      });
    });
  }

  let ordersRequest = 0;
  async function fetchMyOrders() {
    const request = ++ordersRequest;
    const access = trackState.guest ? verifiedOrder : null;
    if (trackState.guest && !access) return;
    setInlineMsg("trackErrorBox", "");
    const list = document.getElementById("trackOrdersList");
    list.textContent = "Đang tải thông tin đơn hàng…";
    try {
      const res = await fetch(API_BASE + (access ? "/api/guest/order" : "/api/orders/my-orders"), {
        headers: access ? orderHeaders(access.id) : getAuthHeaders(), cache: "no-store",
      });
      const data = await res.json();
      if (request !== ordersRequest) return;
      if (res.status === 401) {
        if (access) {
          verifiedOrder = null;
          openTrackOrderModal("guest",access.code);
          setInlineMsg("trackErrorBox", "Phiên tra cứu hết hạn. Hãy xác minh email lại.");
        } else {
          clearAuthSession();
          refreshAuthHeader();
          closeModal("trackOrderModal");
          openAuthModal("login", {context:"track_order"});
        }
        return;
      }
      if (!res.ok || (access && !data.length)) throw Error(data.detail || "Không tải được đơn hàng.");
      trackState.orders = data;
      renderTrackOrdersList();
    } catch (err) {
      if (request !== ordersRequest) return;
      list.textContent = "";
      setInlineMsg("trackErrorBox", err.message);
    }
  }

  function openTrackOrderModal(mode = "my-orders", prefillQuery = "") {
    ordersRequest++;
    const resume = mode === "lookup" && prefillQuery && verifiedOrder?.code === prefillQuery;
    const guest = Boolean(resume || mode === "guest" || !getAuthToken());
    trackState.guest = guest;
    trackState.orders = [];
    trackState.statusFilter = "all";
    trackState.searchQuery = guest ? "" : String(prefillQuery || "").trim();
    syncOrderFilterControls();
    document.getElementById("trackOrdersList").textContent = "";
    document.getElementById("trackOrderModalTitle").textContent = guest ? "Tra cứu đơn khách" : "Đơn hàng của tôi";
    document.getElementById("trackOrderSubtitle").textContent = guest
      ? "Dành cho đơn mua không cần đăng nhập" : "Theo dõi đơn hàng và yêu cầu hỗ trợ";
    document.getElementById("switchOrderMode").textContent = !guest ? "Tra cứu đơn mua không đăng nhập →"
      : getAuthToken() ? "Xem đơn trong tài khoản →" : "Đăng nhập để xem đơn thành viên →";
    document.getElementById("otherGuestOrder").hidden = !resume;
    document.getElementById("guestLookup").hidden = !guest || Boolean(resume);
    document.getElementById("guestOrderCode").value = guest ? prefillQuery : "";
    document.getElementById("guestOrderEmail").value = "";
    lookupOtp.reset();
    document.getElementById("orderStatusTabs").hidden = guest;
    document.getElementById("trackSearchForm").hidden = guest;
    setInlineMsg("trackErrorBox", "");
    openModal("trackOrderModal");
    if (guest && !resume) document.getElementById("guestOrderCode").focus();
    else fetchMyOrders();
  }
  window.openTrackOrderModal = openTrackOrderModal;

  function initTrackOrderModal() {
    const orderCode = document.getElementById("guestOrderCode");
    const email = document.getElementById("guestOrderEmail");
    lookupOtp = window.installGuestOtp(document.getElementById("guestLookupOtp"), email, orderCode, {lookup:true});
    document.getElementById("switchOrderMode").onclick = () => {
      if (!trackState.guest) return openTrackOrderModal("guest");
      if (getAuthToken()) return openTrackOrderModal("my-orders");
      closeModal("trackOrderModal");
      openAuthModal("login", {context:"track_order"});
    };
    document.getElementById("otherGuestOrder").onclick = () => openTrackOrderModal("guest");
    document.getElementById("guestLookup").onsubmit = async event => {
      event.preventDefault();
      const button = event.currentTarget.querySelector("[type=submit]");
      if (button.disabled) return;
      button.disabled = true;
      const request = ++ordersRequest;
      setInlineMsg("trackErrorBox","");
      try {
        const token = await lookupOtp.verify();
        if (request !== ordersRequest) return;
        verifiedOrder = {token, id: lookupOtp.orderId, code: orderCode.value.trim().toUpperCase(), email:email.value.trim()};
        openTrackOrderModal("lookup", verifiedOrder.code);
      } catch (err) {
        if (request === ordersRequest) setInlineMsg("trackErrorBox", err.message);
      } finally {
        button.disabled = false;
      }
    };

    document.querySelectorAll("#orderStatusTabs .order-status-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        trackState.statusFilter = tab.dataset.orderStatus || "all";
        syncOrderFilterControls();
        renderTrackOrdersList();
      });
    });

    const queryInput = document.getElementById("trackQueryInput");
    const clearBtn = document.getElementById("trackQueryClearBtn");

    queryInput?.addEventListener("input", (e) => {
      trackState.searchQuery = e.target.value || "";
      if (clearBtn) clearBtn.classList.toggle("visible", Boolean(trackState.searchQuery.trim()));
      renderTrackOrdersList();
    });

    clearBtn?.addEventListener("click", () => {
      trackState.searchQuery = "";
      syncOrderFilterControls();
      renderTrackOrdersList();
      queryInput?.focus();
    });

    document.getElementById("trackSearchForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      renderTrackOrdersList();
    });
  }

  // ==========================================================================
  // MODALS O2O: GIAO HỎA TỐC 2H & SHOWROOM THỦ ĐỨC
  // ==========================================================================
  function getTodayLocalISO() {
    return new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
  }

  function syncVisitSlots(iso) {
    const slots = Array.from(document.querySelectorAll("#holdTimeSlotGroup [data-slot]"));
    const now = Date.now();
    for (const btn of slots) {
      const [from, to] = btn.dataset.slot.split(" – ").map(t => Date.parse(iso + "T" + t + ":00+07:00"));
      btn.disabled = to <= now || from >= now + 86400000;
    }
    const active = slots.find(b => !b.disabled && b.classList.contains("is-active")) || slots.find(b => !b.disabled);
    for (const btn of slots) {
      btn.classList.toggle("is-active", btn === active);
      btn.setAttribute("aria-pressed", String(btn === active));
    }
    document.getElementById("holdTimeSlot").value = active?.dataset.slot || "";
  }

  function formatISODateDDMMYYYY(isoStr) {
    if (!isoStr || typeof isoStr !== "string") return "--/--/----";
    const parts = isoStr.split("-");
    if (parts.length !== 3) return isoStr;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }

  const showroomDatePickerState = {
    initialized: false,
    isOpen: false,
    viewYear: new Date().getFullYear(),
    viewMonth: new Date().getMonth(),
  };

  function closeShowroomDatePicker() {
    const popover = document.getElementById("holdDatePopover");
    const trigger = document.getElementById("holdDateTrigger");
    if (!popover || !trigger) return;
    showroomDatePickerState.isOpen = false;
    popover.hidden = true;
    trigger.classList.remove("is-open");
    trigger.setAttribute("aria-expanded", "false");
  }

  function positionShowroomDatePicker() {
    const popover = document.getElementById("holdDatePopover");
    const trigger = document.getElementById("holdDateTrigger");
    if (!popover || !trigger || !showroomDatePickerState.isOpen) return;

    const rect = trigger.getBoundingClientRect();
    const popWidth = popover.offsetWidth || 284;
    const popHeight = popover.offsetHeight || 310;
    const margin = 12;
    const gap = 8;

    let left = rect.left;
    if (left + popWidth > window.innerWidth - margin) {
      left = window.innerWidth - popWidth - margin;
    }
    if (left < margin) {
      left = margin;
    }

    const spaceBelow = window.innerHeight - rect.bottom - margin;
    const spaceAbove = rect.top - margin;
    let top;
    if (spaceBelow >= popHeight + gap || spaceBelow >= spaceAbove) {
      top = Math.min(rect.bottom + gap, window.innerHeight - popHeight - margin);
    } else {
      top = Math.max(margin, rect.top - popHeight - gap);
    }

    popover.style.left = `${Math.round(left)}px`;
    popover.style.top = `${Math.round(top)}px`;
  }

  function renderShowroomDatePicker() {
    const dateInput = document.getElementById("holdDate");
    const monthLabel = document.getElementById("holdDateMonthLabel");
    const prevBtn = document.getElementById("holdDatePrevMonth");
    const gridEl = document.getElementById("holdDateGrid");
    if (!dateInput || !monthLabel || !prevBtn || !gridEl) return;

    const todayISO = getTodayLocalISO();
    const [todayY, todayM] = todayISO.split("-").map(Number);
    const selectedISO = dateInput.value || todayISO;
    const { viewYear, viewMonth } = showroomDatePickerState;

    monthLabel.textContent = `Tháng ${viewMonth + 1}, ${viewYear}`;
    const isAtCurrentMonth = viewYear < todayY || (viewYear === todayY && viewMonth <= todayM - 1);
    prevBtn.disabled = isAtCurrentMonth;

    const firstDayOfMonth = new Date(viewYear, viewMonth, 1);
    // Monday-first index: T2=0 .. CN=6
    const startOffset = (firstDayOfMonth.getDay() + 6) % 7;
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    const frag = document.createDocumentFragment();
    for (let i = 0; i < startOffset; i++) {
      const emptyCell = document.createElement("span");
      emptyCell.className = "o2o-dp-day is-empty";
      emptyCell.setAttribute("aria-hidden", "true");
      frag.appendChild(emptyCell);
    }

    const ymPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}`;
    for (let day = 1; day <= daysInMonth; day++) {
      const iso = `${ymPrefix}-${String(day).padStart(2, "0")}`;
      const isPast = iso < todayISO || Date.parse(iso) > Date.parse(todayISO) + 86400000;
      const isToday = iso === todayISO;
      const isSelected = iso === selectedISO;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "o2o-dp-day";
      btn.textContent = String(day);
      btn.dataset.iso = iso;
      btn.setAttribute("aria-label", formatISODateDDMMYYYY(iso));

      if (isPast) {
        btn.classList.add("is-disabled");
        btn.disabled = true;
        btn.setAttribute("aria-disabled", "true");
      }
      if (isToday) {
        btn.classList.add("is-today");
      }
      if (isSelected) {
        btn.classList.add("is-selected");
        btn.setAttribute("aria-selected", "true");
      }

      frag.appendChild(btn);
    }

    gridEl.innerHTML = "";
    gridEl.appendChild(frag);
  }

  function setShowroomDateValue(isoStr) {
    const dateInput = document.getElementById("holdDate");
    const displayEl = document.getElementById("holdDateDisplay");
    if (!dateInput) return;

    const todayISO = getTodayLocalISO();
    const safeISO = isoStr && isoStr >= todayISO ? isoStr : todayISO;
    dateInput.value = safeISO;
    syncVisitSlots(safeISO);
    if (displayEl) {
      displayEl.textContent = formatISODateDDMMYYYY(safeISO);
    }
    const [y, m] = safeISO.split("-").map(Number);
    if (y && m) {
      showroomDatePickerState.viewYear = y;
      showroomDatePickerState.viewMonth = m - 1;
    }
  }

  function openShowroomDatePicker() {
    const popover = document.getElementById("holdDatePopover");
    const trigger = document.getElementById("holdDateTrigger");
    const dateInput = document.getElementById("holdDate");
    if (!popover || !trigger || !dateInput) return;

    const currentVal = dateInput.value || getTodayLocalISO();
    const [y, m] = currentVal.split("-").map(Number);
    if (y && m) {
      showroomDatePickerState.viewYear = y;
      showroomDatePickerState.viewMonth = m - 1;
    }

    showroomDatePickerState.isOpen = true;
    renderShowroomDatePicker();
    popover.hidden = false;
    trigger.classList.add("is-open");
    trigger.setAttribute("aria-expanded", "true");
    positionShowroomDatePicker();
  }

  function initShowroomDatePicker() {
    if (showroomDatePickerState.initialized) return;
    const picker = document.getElementById("holdDatePicker");
    const trigger = document.getElementById("holdDateTrigger");
    const popover = document.getElementById("holdDatePopover");
    const prevBtn = document.getElementById("holdDatePrevMonth");
    const nextBtn = document.getElementById("holdDateNextMonth");
    const gridEl = document.getElementById("holdDateGrid");
    const todayBtn = document.getElementById("holdDateTodayBtn");

    if (!picker || !trigger || !popover || !prevBtn || !nextBtn || !gridEl || !todayBtn) return;
    showroomDatePickerState.initialized = true;

    trigger.addEventListener("click", (e) => {
      e.stopPropagation();
      if (showroomDatePickerState.isOpen) {
        closeShowroomDatePicker();
      } else {
        openShowroomDatePicker();
      }
    });

    prevBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (prevBtn.disabled) return;
      showroomDatePickerState.viewMonth -= 1;
      if (showroomDatePickerState.viewMonth < 0) {
        showroomDatePickerState.viewMonth = 11;
        showroomDatePickerState.viewYear -= 1;
      }
      renderShowroomDatePicker();
      positionShowroomDatePicker();
    });

    nextBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      showroomDatePickerState.viewMonth += 1;
      if (showroomDatePickerState.viewMonth > 11) {
        showroomDatePickerState.viewMonth = 0;
        showroomDatePickerState.viewYear += 1;
      }
      renderShowroomDatePicker();
      positionShowroomDatePicker();
    });

    gridEl.addEventListener("click", (e) => {
      const dayBtn = e.target.closest(".o2o-dp-day[data-iso]");
      if (!dayBtn || dayBtn.disabled || dayBtn.classList.contains("is-disabled")) return;
      setShowroomDateValue(dayBtn.dataset.iso);
      closeShowroomDatePicker();
    });

    todayBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      setShowroomDateValue(getTodayLocalISO());
      closeShowroomDatePicker();
    });

    document.addEventListener("click", (e) => {
      if (!showroomDatePickerState.isOpen) return;
      if (!picker.contains(e.target)) {
        closeShowroomDatePicker();
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && showroomDatePickerState.isOpen) {
        e.stopPropagation();
        closeShowroomDatePicker();
        trigger.focus();
      }
    }, true);

    window.addEventListener("resize", () => {
      if (showroomDatePickerState.isOpen) positionShowroomDatePicker();
    });

    window.addEventListener("scroll", () => {
      if (showroomDatePickerState.isOpen) positionShowroomDatePicker();
    }, true);
  }

  function syncShowroomDateInput() {
    const dateInput = document.getElementById("holdDate");
    if (!dateInput) return;
    const today = getTodayLocalISO();
    const afterClosing = Date.now() >= Date.parse(today+"T21:00:00+07:00");
    const earliest = afterClosing ? new Date(Date.parse(today)+86400000).toISOString().slice(0,10) : today;
    const nextVal = !dateInput.value || dateInput.value < earliest ? earliest : dateInput.value;
    setShowroomDateValue(nextVal);
  }

  function switchShowroomTab(tabName = "info", { stockChecked = false } = {}) {
    const target = tabName === "booking" ? "booking" : "info";
    const tabBtns = document.querySelectorAll("#showroomModal [data-showroom-tab]");
    const tabPanels = document.querySelectorAll("#showroomModal [data-showroom-panel]");

    closeShowroomDatePicker();

    tabBtns.forEach((btn) => {
      const isActive = btn.dataset.showroomTab === target;
      btn.classList.toggle("is-active", isActive);
      btn.setAttribute("aria-selected", isActive ? "true" : "false");
    });

    tabPanels.forEach((panel) => {
      const isActive = panel.dataset.showroomPanel === target;
      panel.hidden = !isActive;
    });

    if (target === "booking") {
      if (!stockChecked) storeTools.refresh();
      initShowroomDatePicker();
      syncShowroomDateInput();
    }
  }

  function openShowroomInfoModal(defaultTab = "info", options) {
    const feedbackEl = document.getElementById("showroomHoldFeedback");
    if (feedbackEl) {
      feedbackEl.hidden = true;
      feedbackEl.textContent = "";
      feedbackEl.classList.remove("is-success", "is-error");
    }
    switchShowroomTab(defaultTab, options);
    openModal("showroomModal");
  }

  function initO2OInfoModals() {
    const openFastBtn = document.getElementById("openFastDeliveryModalBtn");
    const openShowroomBtn = document.getElementById("openShowroomModalBtn");
    const fastCtaBtn = document.getElementById("fastDeliveryCtaBtn");
    const holdForm = document.getElementById("showroomHoldForm");
    const feedbackEl = document.getElementById("showroomHoldFeedback");
    const timeSlotGroup = document.getElementById("holdTimeSlotGroup");
    const timeSlotInput = document.getElementById("holdTimeSlot");

    initShowroomDatePicker();
    syncShowroomDateInput();

    document.querySelectorAll("#showroomModal [data-showroom-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        switchShowroomTab(btn.dataset.showroomTab || "info");
      });
    });

    if (timeSlotGroup) {
      timeSlotGroup.addEventListener("click", (e) => {
        const pill = e.target.closest(".o2o-time-pill");
        if (!pill) return;
        timeSlotGroup.querySelectorAll(".o2o-time-pill").forEach((btn) => {
          const active = btn === pill;
          btn.classList.toggle("is-active", active);
          btn.setAttribute("aria-pressed", active ? "true" : "false");
        });
        if (timeSlotInput) {
          timeSlotInput.value = pill.dataset.slot || pill.textContent.trim();
        }
      });
    }

    if (openFastBtn) {
      openFastBtn.addEventListener("click", () => openModal("fastDeliveryModal"));
    }

    if (openShowroomBtn) {
      openShowroomBtn.addEventListener("click", () => {
        openShowroomInfoModal("info");
      });
    }

    if (fastCtaBtn) {
      fastCtaBtn.addEventListener("click", () => {
        closeModal("fastDeliveryModal");
        const catalogEl = document.getElementById("catalog") || document.getElementById("productGrid");
        if (catalogEl) {
          catalogEl.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
    }

    if (holdForm) {
      holdForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const nameInput = document.getElementById("holdFullName");
        const phoneInput = document.getElementById("holdPhone");
        const productInput = document.getElementById("holdProduct");
        const dateInput = document.getElementById("holdDate");
        const submitBtn = holdForm.querySelector('button[type="submit"]');
        const submitLabel = submitBtn ? submitBtn.querySelector("span") : null;

        const fullName = (nameInput?.value || "").trim();
        const phone = (phoneInput?.value || "").trim();
        const product = (productInput?.value || "").trim();
        const visitDate = (dateInput?.value || "").trim();
        const activePill = timeSlotGroup?.querySelector(".o2o-time-pill.is-active");
        const timeSlot = (timeSlotInput?.value || activePill?.dataset.slot || "08:00 – 12:00").trim();

        const setFeedback = (msg, type) => {
          if (!feedbackEl) return;
          feedbackEl.textContent = msg;
          feedbackEl.classList.remove("is-success", "is-error");
          feedbackEl.classList.add(type === "success" ? "is-success" : "is-error");
          feedbackEl.hidden = false;
        };

        if (!fullName || !phone || !product) {
          setFeedback("Vui lòng nhập đầy đủ Họ tên, Số điện thoại và Tên món muốn test thử.", "error");
          showToast("Vui lòng điền đủ thông tin giữ hàng.", "error");
          return;
        }

        const missingColor = Array.from(holdForm.querySelectorAll("[data-color-part]"))
          .find(input => !input.value || input.selectedOptions[0]?.disabled);
        if (missingColor) {
          setFeedback("Hãy chọn màu còn hàng trước khi đăng ký giữ hàng.", "error");
          missingColor.focus();
          return;
        }

        const phoneDigits = readMobile(phoneInput, msg => setFeedback(msg, "error"));
        if (!phoneDigits) return;

        const todayISO = getTodayLocalISO();
        if (!visitDate || visitDate < todayISO) {
          setFeedback("Vui lòng chọn ngày dự kiến đến từ hôm nay trở đi.", "error");
          showToast("Ngày dự kiến đến không hợp lệ.", "error");
          const dateTrigger = document.getElementById("holdDateTrigger");
          if (dateTrigger) dateTrigger.focus();
          return;
        }

        if (!activePill || activePill.disabled) {
          setFeedback("Không còn khung giờ hợp lệ cho ngày này. Hãy chọn ngày khác.", "error");
          return;
        }
        const originalBtnText = submitLabel ? submitLabel.textContent : submitBtn?.textContent || "Xác nhận đặt lịch & Giữ hàng 24h";
        if (submitBtn) submitBtn.disabled = true;
        if (submitLabel) {
          submitLabel.textContent = "Đang gửi đăng ký...";
        } else if (submitBtn) {
          submitBtn.textContent = "Đang gửi đăng ký...";
        }

        try {
          const res = await fetch(`${API_BASE}/api/showroom/reserve`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              customer_name: fullName,
              phone: phoneDigits,
              product_id: Number(product),
              color_ids: storeTools.selectedHoldColors(),
              visit_date: visitDate,
              time_slot: timeSlot,
            }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) {
            if (res.status === 409) {
              storeTools.refresh();
              loadProducts();
            }
            throw new Error(data.detail || "Không thể đăng ký giữ hàng. Vui lòng thử lại!");
          }

          const code = data.code || `#SR-${String(data.id || 1).padStart(3, "0")}`;
          const successMsg =
            data.message ||
            `Đã đặt lịch & giữ hàng 24h thành công (Mã ${code}). Hẹn gặp bạn tại Cửa hàng Thủ Đức!`;
          setFeedback(successMsg + " Hết hạn lúc " + new Date(data.expires_at).toLocaleString("vi-VN", {
            timeZone: "Asia/Ho_Chi_Minh", dateStyle: "short", timeStyle: "short",
          }), "success");
          storeTools.refresh();
          loadProducts();
          showToast(successMsg, "success");
          holdForm.reset();
          storeTools.holdColors();
          initShowroomDatePicker();
          syncShowroomDateInput();
        } catch (err) {
          const errMsg = err?.message || "Lỗi kết nối máy chủ. Vui lòng thử lại sau!";
          setFeedback(errMsg, "error");
          showToast(errMsg, "error");
        } finally {
          if (submitBtn) submitBtn.disabled = false;
          if (submitLabel) {
            submitLabel.textContent = originalBtnText;
          } else if (submitBtn) {
            submitBtn.textContent = originalBtnText;
          }
        }
      });
    }
  }

  // ==========================================================================
  // FOOTER FLAGSHIP TECH BENTO — TƯƠNG TÁC & REAL-TIME
  // ==========================================================================
  function showWarrantyPolicy(product) {
    const dialog = document.getElementById("footerPolicyDialog");
    const card = document.getElementById("productPolicyCard");
    card.hidden = !product;
    if (product) {
      const parts = product.component_ids?.length ? product.warranty_parts : [product];
      card.querySelector("h3").textContent = product.component_ids?.length ? "Bảo hành từng món trong combo" : "Chính sách cho sản phẩm này";
      card.querySelector("dl").innerHTML = (parts || []).map(part => `
        <div>
          <dt>${escapeHtml(part.name)} · ${escapeHtml(part.sku)}</dt>
          <dd><strong>${escapeHtml(part.warranty ? getDetailPolicy(part).title : "Liên hệ cửa hàng để xác nhận thời hạn")}</strong></dd>
        </div>`).join("");
    }
    dialog.showModal();
    dialog.querySelector(".footer-policy-body").scrollTop = 0;
  }

  function initFooterBento() {
    document.getElementById("footerOpenPolicyBtn")?.addEventListener("click", () => showWarrantyPolicy());
    document.getElementById("footerOpenShowroomBtn")?.addEventListener("click", () => openShowroomInfoModal("booking"));
    document.getElementById("footerShowroomHoldBtn")?.addEventListener("click", () => openShowroomInfoModal("booking"));

    // 2. Nút sao chép Hotline 0385133564
    const copyHotlineBtn = document.getElementById("footerCopyHotlineBtn");
    if (copyHotlineBtn) {
      let copyTimer = null;
      const labelEl = copyHotlineBtn.querySelector(".footer-hotline-label");
      const defaultLabel = labelEl ? labelEl.textContent : "Hotline: 0385 133 564";

      copyHotlineBtn.addEventListener("click", async () => {
        const phone = copyHotlineBtn.dataset.phone || "0385133564";
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(phone);
          } else {
            const ta = document.createElement("textarea");
            ta.value = phone;
            ta.style.position = "fixed";
            ta.style.opacity = "0";
            document.body.appendChild(ta);
            ta.select();
            document.execCommand("copy");
            document.body.removeChild(ta);
          }
          if (labelEl) labelEl.textContent = "✓ Đã sao chép";
          copyHotlineBtn.classList.add("is-copied");
          showToast("Đã sao chép Hotline 0385 133 564 vào bộ nhớ tạm!", "success");
          clearTimeout(copyTimer);
          copyTimer = setTimeout(() => {
            if (labelEl) labelEl.textContent = defaultLabel;
            copyHotlineBtn.classList.remove("is-copied");
          }, 2000);
        } catch (_) {
          showToast("Số Hotline: 0385 133 564", "info");
        }
      });
    }

    // 3. Form nhận mã ưu đãi 50K (sinh mã ngẫu nhiên DA50-XXXX dùng 1 lần gắn email)
    const voucherForm = document.getElementById("footerVoucherForm");
    const voucherEmail = document.getElementById("footerVoucherEmail");
    const voucherMsg = document.getElementById("footerVoucherMsg");
    if (voucherForm && voucherEmail && voucherMsg) {
      voucherForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const email = voucherEmail.value.trim().toLowerCase();
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
          voucherMsg.className = "footer-voucher-msg is-error";
          voucherMsg.textContent = "Vui lòng nhập địa chỉ email hợp lệ để nhận mã.";
          voucherEmail.focus();
          return;
        }

        const submitBtn = voucherForm.querySelector('button[type="submit"]');
        const originalBtnText = submitBtn ? submitBtn.textContent : "";
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = "Đang tạo mã...";
        }
        voucherMsg.className = "footer-voucher-msg";
        voucherMsg.textContent = "";

        try {
          const res = await fetch(`${API_BASE}/api/newsletter/subscribe`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) {
            const errMsg = data.detail || data.message || "Không thể đăng ký nhận mã lúc này. Vui lòng thử lại.";
            voucherMsg.className = "footer-voucher-msg is-error";
            voucherMsg.textContent = errMsg;
            showToast(errMsg, "error");
            return;
          }

          const generatedCode = String(data.coupon_code || "").trim();
          const boundEmail = String(data.email || email).trim();
          voucherMsg.className = "footer-voucher-msg is-success";
          voucherMsg.innerHTML =
            'Chúc mừng! Mã giảm 50K của bạn là ' +
            `<button type="button" class="footer-voucher-code" id="footerCopyVoucherBtn" data-copy-code="${escapeHtml(generatedCode)}" title="Bấm để sao chép mã ${escapeHtml(generatedCode)}">` +
            `<span>${escapeHtml(generatedCode)}</span>` +
            '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
            '<rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>' +
            '<path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>' +
            "</svg>" +
            "</button>" +
            ` — Mã riêng dùng 1 lần cho email <strong>${escapeHtml(boundEmail)}</strong>, áp dụng đơn từ 500K.` +
            `<span class="footer-voucher-copied-hint" id="footerVoucherCopiedHint" style="display:none;">✓ Đã sao chép mã ${escapeHtml(generatedCode)}</span>`;
          voucherEmail.value = "";
          showToast(`Đã tạo mã ưu đãi ${generatedCode} thành công!`, "success");

          const copyBtn = document.getElementById("footerCopyVoucherBtn");
          const copiedHint = document.getElementById("footerVoucherCopiedHint");
          if (copyBtn) {
            copyBtn.addEventListener("click", async () => {
              const code = copyBtn.dataset.copyCode || generatedCode;
              try {
                if (navigator.clipboard && navigator.clipboard.writeText) {
                  await navigator.clipboard.writeText(code);
                } else {
                  const ta = document.createElement("textarea");
                  ta.value = code;
                  ta.style.position = "fixed";
                  ta.style.opacity = "0";
                  document.body.appendChild(ta);
                  ta.select();
                  document.execCommand("copy");
                  document.body.removeChild(ta);
                }
                showToast(`✓ Đã sao chép mã ${code}`, "success");
                if (copiedHint) {
                  copiedHint.style.display = "inline-block";
                  clearTimeout(copyBtn._copiedTimer);
                  copyBtn._copiedTimer = setTimeout(() => {
                    copiedHint.style.display = "none";
                  }, 2800);
                }
              } catch (_) {
                showToast(`Mã giảm giá của bạn: ${code}`, "info");
              }
            });
          }
        } catch (_) {
          const errMsg = "Không thể kết nối máy chủ để tạo mã ưu đãi. Vui lòng thử lại.";
          voucherMsg.className = "footer-voucher-msg is-error";
          voucherMsg.textContent = errMsg;
          showToast(errMsg, "error");
        } finally {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = originalBtnText;
          }
        }
      });
    }

    // 4. Trạng thái giờ mở cửa Showroom theo thời gian thực (08:00 - 21:00)
    const statusBadge = document.getElementById("footerShowroomStatusBadge");
    if (statusBadge) {
      const statusText = statusBadge.querySelector(".footer-status-text");
      const updateShowroomStatus = () => {
        const hour = new Date(Date.now() + 7 * 3600000).getUTCHours();
        const isOpen = hour >= 8 && hour < 21;
        statusBadge.classList.toggle("is-open", isOpen);
        statusBadge.classList.toggle("is-closed", !isOpen);
        if (statusText) {
          statusText.textContent = isOpen
            ? "Đang mở cửa • Đến 21:00"
            : "Tạm đóng cửa • Mở lúc 08:00";
        }
      };
      updateShowroomStatus();
      setInterval(updateShowroomStatus, 60000);
    }

    // 5. Link danh mục Khám phá -> lọc đúng danh mục & cuộn mượt lên #catalog
    document.querySelectorAll("[data-footer-cat]").forEach((link) => {
      link.addEventListener("click", (e) => {
        e.preventDefault();
        const cat = link.dataset.footerCat;
        if (!cat) return;
        state.filters.category = cat;
        state.filters.showAll = false;
        renderCategoryBar();
        loadProducts();
        const catalogEl = document.getElementById("catalog");
        if (catalogEl) {
          catalogEl.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
    });

    // 6. Link Hỗ trợ & Tiện ích
    document.getElementById("footerOpenFastDelivery")?.addEventListener("click", (e) => {
      e.preventDefault();
      openModal("fastDeliveryModal");
    });

    document.getElementById("footerOpenTrackOrder")?.addEventListener("click", (e) => {
      e.preventDefault();
      window.openTrackOrderModal("lookup");
    });

    document.getElementById("footerOpenCompare")?.addEventListener("click", (e) => {
      e.preventDefault();
      if (state.compareList.length >= 2) {
        runAICompare();
      } else {
        const catalogEl = document.getElementById("catalog");
        if (catalogEl) {
          catalogEl.scrollIntoView({ behavior: "smooth", block: "start" });
        }
        const msg =
          state.compareList.length === 1
            ? "Đã chọn 1 sản phẩm — hãy chọn thêm 1–2 sản phẩm cùng loại để AI so sánh!"
            : "Hãy chọn 2–3 sản phẩm cùng loại có nút So sánh để AI phân tích chi tiết!";
        showToast(msg, "info");
      }
    });

    document.querySelectorAll("#footerAiConsultBtn, #footerOpenAiChat").forEach((trigger) => {
      trigger.addEventListener("click", (e) => {
        e.preventDefault();
        if (typeof window.openDatChat === "function") {
          window.openDatChat();
        } else {
          document.getElementById("datChatToggleBtn")?.click();
        }
      });
    });

    document.getElementById("footerScrollTopBtn")?.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  // ==========================================================================
  // KHỞI TẠO ỨNG DỤNG
  // ==========================================================================
  let storeTools;
  document.addEventListener("DOMContentLoaded", () => {
    storeTools = window.installStoreTools({
      user:getStoredUser, open:openProductDetail, auth:orderHeaders, toast:showToast,
      reloadOrders:fetchMyOrders, money:formatVND, escape:escapeHtml, colorDropdowns
    });
    document.addEventListener("click", e => {
      if (e.target.closest("[data-shop-policy]")) showWarrantyPolicy(state.productCacheById.get(Number(state.detailModal.productId)));
    });
    initThemeToggle();
    initModalListeners();
    initProductDetailPage();
    initO2OInfoModals();
    initFooterBento();
    refreshAuthHeader();
    syncAuthSessionOnLoad();
    renderCartBadge();
    initFiltersAndSearch();
    initHero();
    initAISetupBuilder();
    initSetupHotspots();
    initAuthSystem();
    initProfileModal();
    initCheckoutModal();
    initTrackOrderModal();

    // Header & Cart Drawer buttons
    document.getElementById("openCartBtn")?.addEventListener("click", openCartDrawer);
    document.getElementById("closeCartBtn")?.addEventListener("click", closeCartDrawer);
    document.getElementById("cartDrawerBackdrop")?.addEventListener("click", closeCartDrawer);
    document.getElementById("continueShoppingBtn")?.addEventListener("click", closeCartDrawer);
    document.getElementById("clearCartBtn")?.addEventListener("click", () => {
      if (getCart().length && window.confirm("Xóa tất cả sản phẩm khỏi giỏ hàng?")) saveCart([]);
    });
    document.getElementById("cartDrawerBody")?.addEventListener("change", event => {
      if (event.target.matches("select[data-color-part]")) changeCartColor(event.target);
    });
    document.getElementById("cartDrawerBody")?.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-cart-action]");
      if (!button) return;
      const { cartAction, cartId } = button.dataset;
      if (cartAction === "add") {
        const product = state.productCacheById.get(Number(cartId));
        if (product && !getCart().some((item) => String(item.id) === cartId)) addToCart(product);
      } else if (cartAction === "remove") {
        removeCartItem(cartId);
      } else {
        updateCartItemQty(cartId, cartAction === "increase" ? 1 : -1);
      }
    });
    document.getElementById("cartDrawer")?.addEventListener("keydown", (event) => {
      if (event.key !== "Tab") return;
      const buttons = event.currentTarget.querySelectorAll("button:not([hidden]):enabled,select:enabled");
      const first = buttons[0];
      const last = buttons[buttons.length - 1];
      if (event.shiftKey ? document.activeElement !== first : document.activeElement !== last) return;
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    });
    document.getElementById("proceedCheckoutBtn")?.addEventListener("click", () => {
      closeCartDrawer();
      window.openCheckoutModal();
    });
    document.getElementById("trackOrderBtn")?.addEventListener("click", () => {
      window.openTrackOrderModal("lookup");
    });

    // Compare bar actions
    sanitizeCompareList(true);
    renderCompareFloatingBar();
    initComparePage();
    document.getElementById("runCompareBtn")?.addEventListener("click", runAICompare);
    document.getElementById("clearCompareBtn")?.addEventListener("click", () => {
      state.compareList = [];
      syncCompareSelection();
    });

    // Tải dữ liệu ban đầu từ Backend
    loadCategories();
    loadProducts();
    loadPublicVouchers();
  });
})();
