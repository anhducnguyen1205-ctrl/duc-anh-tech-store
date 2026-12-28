// Bộ lọc thông số riêng cho từng ngành hàng — thanh dropdown gọn 1 hàng theo chuẩn ThinkPro / GearVN.
window.createSpecFilters = function ({ onChange, escapeHtml }) {
  const esc = escapeHtml || ((s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])));

  function norm(str) {
    return String(str || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .toLowerCase();
  }

  function fullText(p) {
    const specs = Array.isArray(p.specs) ? p.specs.join(" ") : "";
    const tags = Array.isArray(p.tags) ? p.tags.join(" ") : "";
    return norm(`${p.name || ""} ${specs} ${tags}`);
  }

  function brandOf(p) {
    const tag = Array.isArray(p.tags) && p.tags[0] ? String(p.tags[0]).trim() : "";
    if (!tag || tag.includes("/")) return "";
    return tag;
  }

  function mouseWeight(p) {
    const specs = Array.isArray(p.specs) ? p.specs.join(" ") : "";
    const m = norm(specs).match(/trong luong:\s*(\d+)\s*g/);
    return m ? Number(m[1]) : null;
  }

  const has = (re) => (p) => re.test(fullText(p));

  const SCHEMAS = {
    "ban-phim-co": [
      { key: "brand", label: "Hãng", dynamicBrand: true },
      {
        key: "layout",
        label: "Bố cục",
        options: [
          { value: "68", label: "68%", match: has(/68%|68 phim/) },
          { value: "75", label: "75%", match: has(/75%/) },
          { value: "tkl", label: "TKL", match: has(/\btkl\b/) },
        ],
      },
      {
        key: "conn",
        label: "Kết nối",
        options: [
          { value: "wireless", label: "Không dây", match: has(/khong day|bluetooth|2\.4 ghz/) },
          { value: "wired", label: "Có dây", match: has(/co day/) },
        ],
      },
      {
        key: "feature",
        label: "Switch & Thiết kế",
        options: [
          { value: "hotswap", label: "Hot-swap", match: has(/hot-?swap/) },
          { value: "gasket", label: "Gasket mount", match: has(/gasket/) },
          { value: "cnc", label: "Nhôm CNC", match: has(/nhom cnc/) },
          { value: "rt", label: "Rapid Trigger", match: has(/rapid trigger/) },
        ],
      },
    ],
    "chuot-lot-chuot": [
      { key: "brand", label: "Hãng", dynamicBrand: true },
      {
        key: "kind",
        label: "Loại",
        options: [
          { value: "mouse", label: "Chuột", match: (p) => !norm(p.name).includes("lot chuot") },
          { value: "pad", label: "Lót chuột", match: (p) => norm(p.name).includes("lot chuot") },
        ],
      },
      {
        key: "conn",
        label: "Kết nối",
        options: [
          { value: "wireless", label: "Không dây", match: has(/khong day|lightspeed|2\.4 ghz|bluetooth|logi bolt/) },
          { value: "wired", label: "Có dây", match: has(/co day/) },
        ],
      },
      {
        key: "weight",
        label: "Trọng lượng",
        options: [
          { value: "light", label: "Siêu nhẹ ≤ 65g", match: (p) => { const w = mouseWeight(p); return w !== null && w <= 65; } },
          { value: "std", label: "Trên 65g", match: (p) => { const w = mouseWeight(p); return w !== null && w > 65; } },
        ],
      },
    ],
    "am-thanh": [
      { key: "brand", label: "Hãng", dynamicBrand: true },
      {
        key: "kind",
        label: "Loại thiết bị",
        options: [
          { value: "over", label: "Chụp tai", match: has(/chup tai|over-ear/) },
          { value: "inear", label: "Nhét tai", match: has(/nhet tai|in-ear|earbuds/) },
          { value: "mic", label: "Micro", match: has(/\bmicro\b.*dynamic|micro thu am/) },
          { value: "speaker", label: "Loa", match: has(/loa kiem am/) },
        ],
      },
      {
        key: "conn",
        label: "Kết nối",
        options: [
          { value: "wireless", label: "Không dây", match: has(/khong day|lightspeed|bluetooth/) },
          { value: "wired", label: "Có dây", match: has(/co day|3,5 mm|3\.5 mm|xlr|trs/) },
        ],
      },
    ],
    "sac-nhanh-cap": [
      { key: "brand", label: "Hãng", dynamicBrand: true },
      {
        key: "kind",
        label: "Loại",
        options: [
          { value: "charger", label: "Củ sạc", match: (p) => norm(p.name).includes("cu sac") },
          { value: "cable", label: "Cáp sạc", match: (p) => norm(p.name).includes("cap sac") },
          { value: "powerbank", label: "Sạc dự phòng", match: (p) => norm(p.name).includes("sac du phong") },
        ],
      },
      {
        key: "watt",
        label: "Công suất",
        options: [
          { value: "30w", label: "30W", match: has(/\b30\s*w\b/) },
          { value: "65w", label: "60W – 65W", match: has(/\b6[05]\s*w\b/) },
          { value: "100w", label: "100W", match: has(/\b100\s*w\b/) },
        ],
      },
      {
        key: "port",
        label: "Cổng & Công nghệ",
        options: [
          { value: "gan", label: "GaN", match: has(/\bgan\d?\b/) },
          { value: "multi", label: "Đa cổng (3 cổng)", match: has(/3 cong|2 usb-c \+ 1 usb-a/) },
          { value: "pd", label: "USB-C PD", match: has(/usb pd|\bpd\b/) },
        ],
      },
    ],
    "phu-kien-setup": [
      { key: "brand", label: "Hãng", dynamicBrand: true },
      {
        key: "kind",
        label: "Nhóm phụ kiện",
        options: [
          { value: "stand", label: "Giá đỡ / Đế laptop", match: has(/gia do laptop|de dung/) },
          { value: "arm", label: "Giá treo màn hình", match: has(/gia treo man hinh/) },
          { value: "desk", label: "Đèn & Kệ bàn", match: has(/den treo|ke man hinh/) },
          { value: "hubcam", label: "Hub & Webcam", match: has(/\bhub\b|webcam/) },
        ],
      },
      {
        key: "feature",
        label: "Chất liệu & Cổng",
        options: [
          { value: "alu", label: "Hợp kim nhôm", match: has(/hop kim nhom/) },
          { value: "usbc", label: "USB-C", match: has(/usb-c/) },
        ],
      },
    ],
    "mobile-gaming": [
      { key: "brand", label: "Hãng", dynamicBrand: true },
      {
        key: "kind",
        label: "Loại",
        options: [
          { value: "cooler", label: "Quạt sò lạnh", match: has(/quat tan nhiet|so lanh/) },
          { value: "pad", label: "Tay cầm", match: has(/tay cam/) },
          { value: "other", label: "Bao tay & Cáp chuyển", match: has(/bao tay|cap chuyen/) },
        ],
      },
      {
        key: "tech",
        label: "Kiểu gắn & Công nghệ",
        options: [
          { value: "mag", label: "Từ tính / Nam châm", match: has(/tu tinh|nam cham/) },
          { value: "clip", label: "Ngàm kẹp", match: has(/\bkep\b/) },
          { value: "hall", label: "Hall Effect", match: has(/hall effect/) },
        ],
      },
    ],
    "combo-setup": [
      {
        key: "conn",
        label: "Kết nối",
        options: [
          { value: "wireless", label: "Không dây", match: has(/khong day|bluetooth|2\.4 ghz|lightspeed/) },
          { value: "wired", label: "Có dây", match: has(/co day/) },
        ],
      },
      {
        key: "kind",
        label: "Nhóm combo",
        options: [
          { value: "gear", label: "Phím + Chuột", match: has(/ek87|aula f75|m71|huntsman|k2 pro/) },
          { value: "studio", label: "Mobile / Decor / Studio", match: has(/mobile gaming|decor|livestream/) },
        ],
      },
    ],
  };

  let currentCat = "all";
  let inStockOnly = false;
  let selected = {}; // { groupKey: Set<value> }
  let openGroupKey = null;

  function getGroups(cat, products) {
    const schema = SCHEMAS[cat];
    if (!schema) return [];
    return schema
      .map((g) => {
        if (g.dynamicBrand) {
          const counts = new Map();
          for (const p of products) {
            const b = brandOf(p);
            if (b) counts.set(b, (counts.get(b) || 0) + 1);
          }
          const options = Array.from(counts.keys())
            .sort((a, b) => a.localeCompare(b))
            .map((brand) => ({
              value: brand,
              label: brand,
              match: (p) => brandOf(p) === brand,
            }));
          return options.length > 1 ? { key: g.key, label: g.label, options } : null;
        }
        const validOpts = g.options.filter((opt) => products.some(opt.match));
        return validOpts.length ? { key: g.key, label: g.label, options: validOpts } : null;
      })
      .filter(Boolean);
  }

  function matchProduct(p, groups, ignoreGroupKey = null) {
    if (inStockOnly && (Number(p.stock) || 0) <= 0) return false;
    for (const g of groups) {
      if (g.key === ignoreGroupKey) continue;
      const set = selected[g.key];
      if (!set || !set.size) continue;
      const matched = g.options.some((opt) => set.has(opt.value) && opt.match(p));
      if (!matched) return false;
    }
    return true;
  }

  function activeSpecCount() {
    let n = 0;
    for (const set of Object.values(selected)) n += set.size;
    return n;
  }

  function syncInStockButton() {
    const btn = document.getElementById("inStockToggleBtn");
    if (!btn) return;
    btn.classList.toggle("active", inStockOnly);
    btn.setAttribute("aria-pressed", String(inStockOnly));
  }

  function closeMenus() {
    if (!openGroupKey) return;
    openGroupKey = null;
    document.querySelectorAll("#specFilterBar .spec-dd.open").forEach((el) => {
      el.classList.remove("open");
      el.querySelector(".spec-dd-trigger")?.setAttribute("aria-expanded", "false");
    });
  }

  const FILTER_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon></svg>`;
  const CHEVRON_SVG = `<svg class="spec-dd-chevron" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"></polyline></svg>`;

  function render(allProducts, category) {
    currentCat = category || "all";
    syncInStockButton();
    const bar = document.getElementById("specFilterBar");
    if (!bar) return;
    const groups = getGroups(currentCat, allProducts || []);
    if (!groups.length) {
      openGroupKey = null;
      bar.hidden = true;
      bar.innerHTML = "";
      return;
    }

    bar.hidden = false;
    const activeCount = activeSpecCount();

    const dropdownsHtml = groups
      .map((g) => {
        const set = selected[g.key] || new Set();
        const isOpen = openGroupKey === g.key;
        const chosenLabels = g.options.filter((o) => set.has(o.value)).map((o) => o.label);
        let btnText = g.label;
        if (chosenLabels.length === 1) btnText = `${g.label}: ${chosenLabels[0]}`;
        else if (chosenLabels.length > 1) btnText = `${g.label} (${chosenLabels.length})`;

        const chipsHtml = g.options
          .map((opt) => {
            const isActive = set.has(opt.value);
            const count = (allProducts || []).filter(
              (p) => matchProduct(p, groups, g.key) && opt.match(p)
            ).length;
            const disabled = !isActive && count === 0;
            return `<button type="button" class="spec-chip${isActive ? " active" : ""}" data-spec-group="${esc(g.key)}" data-spec-val="${esc(opt.value)}" aria-pressed="${isActive}"${disabled ? " disabled" : ""}><span>${esc(opt.label)}</span><span class="spec-chip-count">${count}</span></button>`;
          })
          .join("");

        return `
          <div class="spec-dd${isOpen ? " open" : ""}" data-spec-dd="${esc(g.key)}">
            <button type="button" class="spec-dd-trigger${chosenLabels.length ? " has-selection" : ""}" data-spec-toggle="${esc(g.key)}" aria-haspopup="true" aria-expanded="${isOpen}">
              <span>${esc(btnText)}</span>
              ${CHEVRON_SVG}
            </button>
            <div class="spec-dd-menu" role="group" aria-label="${esc(g.label)}">
              <div class="spec-dd-chips">${chipsHtml}</div>
              ${
                chosenLabels.length
                  ? `<div class="spec-dd-foot"><button type="button" class="spec-dd-reset" data-spec-clear-group="${esc(g.key)}">Bỏ chọn</button><button type="button" class="spec-dd-done" data-spec-close>Xong</button></div>`
                  : ""
              }
            </div>
          </div>`;
      })
      .join("");

    bar.innerHTML = `
      <span class="spec-bar-prefix">${FILTER_SVG}<span>Thông số:</span></span>
      <div class="spec-dd-list">${dropdownsHtml}</div>
      ${
        activeCount > 0
          ? `<button type="button" class="spec-filter-clear" id="specFilterClearBtn">× Xóa lọc (${activeCount})</button>`
          : ""
      }
    `;
  }

  document.addEventListener("click", (e) => {
    const stockBtn = e.target.closest("#inStockToggleBtn");
    if (stockBtn) {
      inStockOnly = !inStockOnly;
      syncInStockButton();
      onChange?.();
      return;
    }
    const clearBtn = e.target.closest("#specFilterClearBtn, [data-clear-spec-filters]");
    if (clearBtn) {
      selected = {};
      openGroupKey = null;
      if (clearBtn.hasAttribute("data-clear-all-stock")) inStockOnly = false;
      syncInStockButton();
      onChange?.();
      return;
    }
    const clearGroupBtn = e.target.closest("[data-spec-clear-group]");
    if (clearGroupBtn) {
      delete selected[clearGroupBtn.dataset.specClearGroup];
      onChange?.();
      return;
    }
    if (e.target.closest("[data-spec-close]")) {
      closeMenus();
      return;
    }
    const toggleBtn = e.target.closest("[data-spec-toggle]");
    if (toggleBtn) {
      e.stopPropagation();
      const key = toggleBtn.dataset.specToggle;
      const next = openGroupKey === key ? null : key;
      closeMenus();
      if (next) {
        openGroupKey = next;
        const wrap = toggleBtn.closest(".spec-dd");
        wrap?.classList.add("open");
        toggleBtn.setAttribute("aria-expanded", "true");
      }
      return;
    }
    const chip = e.target.closest("#specFilterBar .spec-chip");
    if (chip && !chip.disabled) {
      e.stopPropagation();
      const gk = chip.dataset.specGroup;
      const val = chip.dataset.specVal;
      if (!gk || !val) return;
      if (!selected[gk]) selected[gk] = new Set();
      if (selected[gk].has(val)) selected[gk].delete(val);
      else selected[gk].add(val);
      onChange?.();
      return;
    }
    if (!e.target.closest("#specFilterBar .spec-dd")) {
      closeMenus();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeMenus();
  });

  return {
    setCategory(cat) {
      if (cat !== currentCat) {
        currentCat = cat || "all";
        selected = {};
        openGroupKey = null;
      }
    },
    resetAll() {
      selected = {};
      openGroupKey = null;
      inStockOnly = false;
      syncInStockButton();
    },
    hasActive() {
      return inStockOnly || activeSpecCount() > 0;
    },
    apply(products, category) {
      const cat = category || currentCat;
      const groups = getGroups(cat, products || []);
      return (products || []).filter((p) => matchProduct(p, groups));
    },
    render,
  };
};
