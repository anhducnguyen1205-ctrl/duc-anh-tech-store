"""Local HTML + stubbed network, isolated headless Chrome profile."""
import re
import subprocess
import tempfile
from pathlib import Path
import shutil
import os

ROOT = Path("frontend")
BROWSER = shutil.which("google-chrome") or os.environ.get("CHROME_PATH",r"C:\Program Files\Google\Chrome\Application\chrome.exe")
STUB = """
window.errors = [];
window.onerror = m => errors.push(String(m));
window.onunhandledrejection = e => errors.push(String(e.reason));
const profile = {id:7,role:"admin",email:"test@example.test",full_name:"Demo"};
localStorage.setItem("dat_user", JSON.stringify(profile));
localStorage.setItem("dat_token","demo");
const demo = {id:1,sku:"DAT-01",warranty_months:24,warranty:"24 tháng",video_id:"abcdefghijk",images:["test.jpg","second.jpg","third.jpg"],name:"Keyboard Demo",description:"Bàn phím thử nghiệm.",price:400000,stock:3,category:"ban-phim-co",specs:[],reviews:[],use_cases:["hoc-tap"]};
const mouseDemo = {...demo,id:2,name:"Mouse Demo",colors:[
  {id:"white",name:"Trắng",stock:2,images:["white.jpg"]},
  {id:"purple",name:"Tím",stock:1,images:["purple.jpg"]}]};
const eventId="e93c01ef-6442-4311-a68a-bd9fb1f47aca";
const interactions=[];
const eveningQuote={available:false,in_zone:true,fast_type:"express_morning",fast_label:"Giao nhanh sáng mai",
 delivery_by:"2026-12-29T11:00:00+07:00",standard_from:"2026-12-30",standard_to:"2027-01-01"};
const chatStats={chats:8,suggested:4,clicked:3,viewed:2,added:2,converted:1,orders:1,completed:1,conversion_rate:25};
const fixtures = {
 "/api/auth/me":profile, "/api/categories":[{name:"Bàn phím",code:"ban-phim-co"}],
 "/api/delivery/express":{available:false,in_zone:false,reason:"Ngoài vùng giao nhanh"},
 "/api/admin/videos/search":{videos:[{id:"ABCDEFGHIJK",title:"Demo",channel:"Test",views:500}]},
 "/api/ai/compatibility":{source:"local",status:"need_more_info",status_label:"Cần xác nhận",answer:"Demo USB-C",specs:"USB-C • 65 W"},
 "/api/products":[demo,mouseDemo], "/api/products/1":demo, "/api/products/2":mouseDemo,
 "/api/admin/receipts":[{ref:"PN-001",supplier:"Đức Anh",full_name:"Demo",created_at:"2026-12-01T02:00:00Z",quantity:2,total:200000,items:[{product_id:1,product_name:demo.name,cost:100000,quantity:2}]}],
 "/api/admin/latest-costs":[{product_id:2,color_id:"purple",cost:160000},{product_id:2,color_id:"white",cost:130000}],
 "/api/admin/combo-costs":[{sku:"DAT-49",name:"Combo",price:990000,cost:785000}],
 "/api/admin/stock-profit":{covered:1,missing:1,revenue:750000,cost:500000},
 "/api/admin/dashboard":{"profit":{covered:1,missing:0,revenue:750000,cost:500000},
   revenue_by_day:[{label:"Test",revenue:750000,profit:250000}],
   kpi:{pending_revenue:50000,total_revenue:100000,low_stock_count:2,low_stock_color_count:2}},
 "/api/admin/operations":{sales:[{name:"Mouse",stock:2,sold:1}],requests:[],soon:[],actions:[],stock:[],chat:{total:5,fallback:2}},
 "/api/admin/orders":[{id:1,delivery_method:"pickup",status:"completed",payment_method:"cod",items:[]},
   {id:2,order_code:"DA1002",delivery_method:"pickup",status:"cancelled",payment_method:"vietqr",
    payment_status:"pending_verification",total_amount:400000,items:[]},
   {id:3,delivery_method:"delivery",status:"pending",payment_method:"cod",shipping_type:"express_morning",
    delivery_by:new Date(Date.now()+2500).toISOString(),
    fast_label:"Giao nhanh buổi sáng · Dự kiến trước 11:00 ngày 29/12/2026",total_amount:400000,items:[]}],
 "/api/orders/my-orders":[{id:1,order_code:"DA1001",delivery_method:"pickup",status:"pending",payment_method:"vietqr",
    payment_status:"unpaid",total_amount:400000,items:[],vietqr_url:"test.jpg",pickup_expires_at:"2027-02-01T13:00:00Z"},
   {id:2,order_code:"DA1002",status:"completed",payment_method:"cod",total_amount:540000,discount_amount:60000,
    items:[{id:7,product_name:"Mouse · Tím",quantity:2,price:200000},{id:8,product_name:"Mouse · Đen",quantity:1,price:200000}]}],
 "/api/orders/1/payment-status":{order_id:1,status:"pending",payment_status:"unpaid"},
 "/api/admin/reservations":[{id:1,product_name:"Mouse",status:"Hết hạn"}],
 "/api/chat":{reply:"Test reply",event_id:eventId,recommended_products:[demo]},
 "/api/admin/chat-conversion":{window_days:7,summary:chatStats,sources:[{...chatStats,source:"fallback"}],
   products:[{...chatStats,product_id:1,product_name:"Keyboard Demo <Test>"}]}
};
if(location.pathname.endsWith("admin.html")){
  fixtures["/api/products"]=[demo,{...demo,id:2,sku:"DAT-02",name:"Mouse Demo",stock:9,colors:[
    {id:"black",name:"Đen",stock:5},{id:"purple",name:"Tím",stock:4},{id:"white",name:"Trắng",stock:0}]},
    {...demo,id:3,sku:"DAT-49",name:"Combo",stock:0,component_ids:[1,2]},
    {...demo,id:4,sku:"DAT-04",name:"Headset",stock:5}];
}
window.fetch = async (url, options={}) => {
 const key = new URL(url,location.href).pathname;
 if(key==="/api/chat" && innerWidth>768){
    const lines=[{type:"delta",text:"Test reply"},{type:"done",...fixtures[key]}].map(x=>JSON.stringify(x)).join("\\n");
    return new Response(lines,{headers:{"Content-Type":"application/x-ndjson"}});
 }
 if(key==="/api/chat/"+eventId+"/interaction"){
    interactions.push(JSON.parse(options.body));
    return new Response("{}");
 }
 if(key==="/api/admin/chat-conversion"){
    window.reportPeriod=new URL(url,location.href).searchParams.get("period");
    if(window.reportPeriod==="7d")return new Response(JSON.stringify({window_days:7,summary:{...chatStats,suggested:0}}));
 }
 if(key==="/api/ai/setup-builder"){
    window.setupRequest=JSON.parse(options.body);
    return new Response(JSON.stringify({...window.setupRequest,products:[],total_price:0}));
 }
 if(key==="/api/orders" && options.method==="POST"){
    window.placedOrder=JSON.parse(options.body);
    if(placedOrder.shipping_type==="express_morning") return new Response(JSON.stringify({
      order_id:6,order_code:"DA1006",payment_method:"cod",delivery_method:"delivery",shipping_type:"express_morning",
      fast_label:"Giao nhanh buổi sáng · Dự kiến trước 11:00 ngày 29/12/2026",total_amount:425000}));
    return new Response(JSON.stringify({order_id:5,order_code:"DA1005",payment_method:"cod",total_amount:400000,
      delivery_method:"pickup",pickup_expires_at:"2027-02-01T13:00:00Z"}));
 }
 if(key==="/api/admin/orders/2/reconcile-transfer" && options.method==="PATCH"){
    window.reconciled=JSON.parse(options.body);
    return new Response(JSON.stringify({status:"cancelled",payment_status:window.reconciled.received?"paid":"unpaid"}));
 }
 if(key==="/api/admin/products/upload-image") return new Response(JSON.stringify({url:"images/products/black.jpg"}));
 if(key.startsWith("/api/admin/products/") && options.method==="PUT"){
    window.productUpdate=JSON.parse(options.body);
    return new Response(JSON.stringify({product:{...demo,...window.productUpdate}}));
 }
 if(key==="/api/admin/receipts" && options.method==="POST"){
   window.savedReceipt=JSON.parse(options.body);
   const mouse=fixtures["/api/products"][1];
   for(const line of savedReceipt.items.filter(i=>i.product_id===mouse.id)){
     mouse.colors.find(c=>c.id===line.color_id).stock+=line.quantity;
     mouse.stock+=line.quantity;
   }
   fixtures["/api/admin/dashboard"].kpi.low_stock_color_count=mouse.colors.filter(c=>c.stock<5).length;
   return new Response(JSON.stringify({id:2}));
 }
 if(key==="/api/orders/2/service" && options.method==="POST"){
   window.returnRequest=JSON.parse(options.body);
   return new Response(JSON.stringify({ok:true,refund_amount:180000}));
 }
 return new Response(JSON.stringify(fixtures[key] ?? []),{headers:{"Content-Type":"application/json"}});
};
"""
CHECKS = """
window.addEventListener("load",async ()=>{
 const wait = () => new Promise(resolve=>setTimeout(resolve,150));
 const elem = q=>document.querySelector(q);
 const waitForOpen = async selector=>{
   for(let i=0;i<20 && !elem(selector);i++) await new Promise(resolve=>setTimeout(resolve,50));
   if(!elem(selector)) throw Error("Opening "+selector+" at "+location.hash+" cart="+localStorage.getItem("dat_cart"));
 };
 const assert = (test,label)=>{if(!test) throw Error(label)};
 const result = document.createElement("output");
 result.id="test-output";
 try{
   await wait();
   assert(typeof window.lucide?.createIcons==="function" && elem("svg[data-lucide]"),"local icons");
   for (const theme of ["light","dark"]) {
     if (document.documentElement.dataset.theme !== theme) elem("#themeToggleBtn").click();
     await wait();
     assert(document.documentElement.dataset.theme === theme, "theme switch");
     const input = elem("#operationsBtn") ? elem("#productSearchInput") : elem("#loginIdentifier");
     const style = getComputedStyle(input);
     assert(getComputedStyle(input,"::placeholder").color !== style.backgroundColor,"placeholder");
     for (const button of document.querySelectorAll(".hero-slide button, .budget-feature button, .bento-o2o button")) {
       const bounds = button.getBoundingClientRect();
       const card = button.closest(".hero-slide,.budget-feature,.bento-o2o").getBoundingClientRect();
       assert(button.scrollWidth <= button.clientWidth + 1 && button.scrollHeight <= button.clientHeight + 1
         && bounds.top >= card.top - 1 && bounds.left >= card.left - 1
         && bounds.bottom <= card.bottom + 1 && bounds.right <= card.right + 1,"banner "+button.textContent);
     }
   }
   if(elem("#operationsBtn")){
     if(profile.role!=="admin"){
       const warehouse=profile.role==="warehouse";
       assert(elem(".tab-panel.active").id===(warehouse?"tab-retail":"tab-orders"),"staff tab");
       assert(!elem("#stockProfit") && Boolean(elem("#receiptForm"))===warehouse,"staff permissions");
       assert(Boolean(elem("#stockAlerts"))===warehouse,"warehouse alerts only");
       if(warehouse){
         elem("#stockAlerts summary").click();
         elem("[data-stock-add]").click();
         assert(elem(".stock-name").value.endsWith("Trắng") && !window.savedReceipt,"warehouse draft");
       }
       assert(elem("[data-tab=customers]").style.display==="none","restricted navigation");
       assert(!elem("[data-reconcile]"),"staff cannot reconcile");
       assert(elem("[data-tab=advice]").style.display==="none" && !window.reportPeriod,"staff report hidden");
     }else{
     assert(window.Chart?.getChart("revenueChart"), "local chart");
     elem("[data-tab=orders]").click();
     const sortOrders = elem("#orderSortFilter");
     sortOrders.value = "priority";
     sortOrders.dispatchEvent(new Event("change"));
     const firstOrder = () => elem("#ordersTableBody tr").dataset.orderId;
     assert(firstOrder()==="2" && !elem("#ordersTableBody .badge-overdue"), "upcoming delivery");
     elem('#ordersTableBody [data-order-id="3"] .js-view-order').click();
     assert(elem("#orderModal .order-overdue-note").hidden, "no premature warning");
     await new Promise(resolve=>setTimeout(resolve,2700));
     assert(firstOrder()==="3" && elem("#ordersTableBody .badge-overdue")
       && elem("#orderModal .badge-overdue").offsetWidth && !elem("#orderModal .order-overdue-note").hidden,
       "deadline updates table, priority and open details");
     elem('#orderModal [data-close-modal="orderModal"]').click();
     elem("#clearOrderFilters").click();
     elem("[data-tab=advice]").click();
     await wait();
     assert(window.reportPeriod==="30d" && elem("#adviceRate")?.textContent==="25%","conversion rate");
     assert(elem("#adviceReport").textContent.includes("Keyboard Demo <Test>") && !elem("#adviceReport test"),"escaped product");
     assert(elem("#adviceReport").scrollWidth<=elem("#adviceReport").clientWidth+1,"report width");
     elem('[data-period="7d"]').click();
     await wait();
     assert(elem(".advice-empty") && !elem("#adviceRate"),"empty period");
     elem('[data-period="all"]').click();
     await wait();
     assert(window.reportPeriod==="all" && elem("#adviceRate"),"all periods");
     assert(elem("#kpiLowStock").textContent==="2" && elem("#kpiStockBadge").textContent.includes("2 màu"),"stock KPI");
     elem("#kpiLowStockCard").click();
     await wait();
     assert(elem("#receiptForm") && !elem("#dealForm") && elem("#pageTitle").textContent==="Nhập kho","retail admin");
     assert(elem("#dashboardProfit").textContent.includes("33,33%"),"profit margin");
     assert(elem("#comboCosts").textContent.includes("205.000"),"combo profit");
     assert(elem("#profitNumbers").textContent.includes("250.000"),"gross profit");
     const setValue=(input,value)=>{ input.value=value; input.dispatchEvent(new Event("input",{bubbles:true})); };
     assert(elem("#stockAlerts").open && document.querySelectorAll(".stock-alert-row").length===3,"two colors and one plain item");
     assert(elem(".stock-alert-row").textContent.includes("Hết hàng") && !elem("#stockAlertList").textContent.includes("Combo"),"empty first and no kits");
     assert(elem("#stockAlertList").scrollWidth<=elem("#stockAlertList").clientWidth+1,"alert list width");
     setValue(elem("#findStockAlert"),"trang");
     assert(document.querySelectorAll(".stock-alert-row").length===1,"search by unaccented color");
     elem("[data-stock-add]").click();
     setValue(elem(".stock-qty"),"3");
     assert(elem("[data-stock-add]").textContent==="Xem dòng đã thêm","draft item indicator");
     elem("[data-stock-add]").click();
     assert(document.querySelectorAll(".stock-line").length===1 && elem(".stock-qty").value==="3"
       && elem(".stock-balance").textContent.includes("Trắng · Tồn 0 → 3"),"reuse selected color without resetting");
     elem("[data-tab=products]").click();
     elem("#lowStockFilterBtn").click();
     assert(document.querySelectorAll("#productsTableBody tr").length===2 && elem('[data-stock-alert="2"]').textContent.includes("2 màu"),"product filter includes low color");
     elem('[data-stock-alert="2"]').click();
     assert(elem("#findStockAlert").value==="DAT-02" && document.querySelectorAll(".stock-alert-row").length===2,"product scope");
     document.querySelectorAll("[data-stock-add]")[1].click();
     const draft=document.querySelectorAll(".stock-line");
     assert(draft.length===2 && draft[0].querySelector(".stock-qty").value==="3"
       && draft[1].querySelector(".stock-name").value.endsWith("Tím") && !window.savedReceipt,"two colors in draft");
     assert(draft[0].querySelector(".stock-balance").textContent.includes("130.000")
       && draft[1].querySelector(".stock-balance").textContent.includes("160.000"),"per-color last receipt cost");
     setValue(elem("#receiptForm [name=supplier]"),"Demo");
     draft.forEach(line=>setValue(line.querySelector(".stock-cost"),"100000"));
     elem("#receiptForm").requestSubmit();
     elem("#confirmOkBtn").click();
     await wait();
     assert(savedReceipt.items.map(i=>i.color_id).join(",")==="white,purple","correct color identifiers");
     assert(elem("#kpiStockBadge").textContent.includes("1 màu") && !elem("#stockAlertList").textContent.includes("Tím"),"updated after receipt");
     window.savedReceipt=null;
     elem("#lowStockFilterBtn").click();
     setValue(elem("#findReceipt"),"duc anh");
     assert(elem(".stock-entry summary").textContent.includes("PN-001"),"supplier filter");
     setValue(elem("#receiptForm [name=supplier]"),"Demo");
     elem("#addStockLine").click();
     const lines=document.querySelectorAll(".stock-line");
     assert(lines.length===2,"add stock line");
     lines.forEach((line,i)=>{
       setValue(line.querySelector(".stock-name"),elem("#stockProducts").options[i].value);
       setValue(line.querySelector(".stock-cost"),"100000");
       setValue(line.querySelector(".stock-qty"),String(i+1));
     });
     assert(elem("#stockAmount").textContent.includes("300.000"),"stock total");
     assert(elem("#receiptForm").scrollWidth<=elem("#receiptForm").clientWidth+1,"receipt width");
     elem("#receiptForm").requestSubmit();
     assert(elem("#confirmModalMessage").textContent.includes("300.000"),"confirm receipt");
     elem("#confirmCancelBtn").click();
     await wait();
     lines[1].querySelector(".stock-remove").click();
     assert(elem("#stockAmount").textContent.includes("100.000"),"remove line");
     assert(!window.savedReceipt,"cancel must not write");
     elem("#addStockLine").click();
     const second=document.querySelectorAll(".stock-line")[1];
     setValue(second.querySelector(".stock-name"),elem("#stockProducts").options[1].value);
     setValue(second.querySelector(".stock-cost"),"200000");
     elem("#receiptForm").requestSubmit();
     elem("#confirmOkBtn").click();
     await wait();
     assert(window.savedReceipt?.items.length===2 && window.savedReceipt.items[1].cost===200000,"save multiple lines");
     elem("[data-tab=products]").click();
     elem(".js-edit-product").click();
     assert(elem("#prodVideo").value.endsWith("abcdefghijk"),"video edit");
     assert(elem("#prodWarrantyDuration").value==="24" && elem("#prodWarrantyType").value==="months","warranty editor");
     elem("#findVideo").click();
     await wait();
     assert(elem("#videoPreview iframe")?.src.endsWith("ABCDEFGHIJK?rel=0"),"video preview");
     elem("#clearVideo").click();
     assert(!elem("#videoPreview iframe") && !elem("#prodVideo").value,"video clear");
     elem("#prodDescription").value="New description";
     elem("#productForm").requestSubmit();
     await wait();
     assert(window.productUpdate && !("stock" in productUpdate),"description edit preserves stock");
     assert(!("warranty_months" in productUpdate) && !("warranty_test_days" in productUpdate),"edit preserves warranty");
     elem(".js-edit-product").click();
     const initialStock=Number(elem("#prodStock").value);
     elem("#prodStock").value=String(initialStock+1);
     setValue(elem("#prodWarrantyType"),"days");
     elem("#prodWarrantyDuration").value="7";
     elem("#productForm").requestSubmit();
     await wait();
     assert(productUpdate.stock===initialStock+1 && productUpdate.expected_stock===initialStock,"stock edit includes original");
     assert(productUpdate.warranty_months===null && productUpdate.warranty_test_days===7,"test days replace months");
     elem(".js-edit-product").click();
     elem("#addProductColor").click();
     assert(elem("#prodStock").readOnly && elem("[data-color-stock]").value==="4","first color inherits inventory");
     setValue(elem("[data-color-name]"),"Trắng xanh");
     setValue(elem("[data-color-stock]"),"3");
     elem("#addProductColor").click();
     setValue(elem('[data-color-row="1"] [data-color-name]'),"Đen");
     setValue(elem('[data-color-row="1"] [data-color-stock]'),"1");
     elem("#productForm").requestSubmit();
     assert(!productUpdate.colors && elem("#productModal.open"),"require color photo");
     elem("#prodImageUrlInput").value="https://example.test/black.jpg";
     elem("#applyImageUrlBtn").click();
     await wait();
     elem("[data-edit-images]").click();
     assert(elem("#prodImageProgress").textContent==="3/3","return to original images");
     elem("#productForm").requestSubmit();
     await wait();
     assert(productUpdate.colors?.length===2 && productUpdate.colors[1].images[0]==="images/products/black.jpg"
       && productUpdate.colors[0].images.length===3 && productUpdate.expected_stock===4,"save two colors");
     elem("[data-tab=orders]").click();
     await wait();
     assert(elem('#ordersTableBody [data-order-id="3"]').textContent.includes("11:00 ngày 29/12/2026"),"morning handoff visible to staff");
     elem("[data-reconcile=received]").click();
     assert(elem("#confirmModalMessage").textContent.includes("hoàn tiền"),"check cancelled transfer");
     elem("#confirmOkBtn").click();
     await wait();
     assert(window.reconciled?.received && !elem("[data-reconcile]"),"admin reconciliation");
     assert(elem('#ordersTableBody [data-order-id="2"] .badge-pay-refund')?.textContent.includes("Cần hoàn tiền"),"refund badge");
     elem("#operationsBtn").click();
     await wait();
     assert(elem("#opsDialog").getBoundingClientRect().width <= innerWidth,"operations width");
     assert(elem("#opsContent").innerText.includes("5 lượt"),"metrics");
     assert(elem("#pendingRevenue").textContent.includes("50.000"),"pending");
     assert(elem(".js-order-status").disabled,"terminal order");
     assert(elem(".js-reservation-status").disabled,"expired");
     }
   }else{
     assert(!elem("#offers"),"no promotion bar");
     const tabs = [...document.querySelectorAll("[data-hero-tab]")];
     const slides = [...document.querySelectorAll(".hero-slide")];
     assert(slides.length===4 && tabs.length===slides.length,"featured collections");
     const checkSlide = index=>{
       assert(slides.every((slide,i)=>slide.inert===(i!==index)
         && slide.classList.contains("is-active")===(i===index)
         && tabs[i].getAttribute("aria-controls")===slide.id
         && tabs[i].getAttribute("aria-pressed")===String(i===index)), "active slide "+index);
       assert(getComputedStyle(elem(".hero-controls")).color===getComputedStyle(slides[index]).color,
         "controls follow slide text color "+index);
       assert(slides[index].querySelector(".hero-slide-content").getBoundingClientRect().bottom
         <=elem(".hero-controls").getBoundingClientRect().top,"banner overlap "+index);
     };
     tabs.forEach((tab,index)=>{tab.click();checkSlide(index)});
     const carousel = elem("#heroMainSlider");
     assert(carousel.querySelectorAll(".hero-nav button").length===2,"two carousel arrows");
     carousel.dispatchEvent(new PointerEvent("pointerenter",{pointerType:"mouse"}));
     elem("#heroMainNext").click();
     checkSlide(0);
     elem("#heroMainPrev").click();
     checkSlide(3);
     await new Promise(resolve=>setTimeout(resolve,7100));
     checkSlide(3);
     carousel.dispatchEvent(new PointerEvent("pointerleave",{pointerType:"mouse"}));
     await new Promise(resolve=>setTimeout(resolve,7100));
     checkSlide(0);
     tabs[3].dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowRight"}));
     checkSlide(0);
     assert(document.activeElement===tabs[0],"keyboard slide focus");
     elem("#heroBuildSetup").click();
     assert(elem("#aiComboModal.open") && !window.setupRequest,"custom budget");
     elem("#aiComboModal .modal-close").click();
     for(const [budget,need] of [[2000000,"hoc-tap"],[3500000,"gaming-pc"]]){
       elem('[data-budget="'+budget+'"]').click();
       await wait();
       assert(elem("#aiComboModal.open") && Number(elem("#aiBudgetSlider").value)===budget
         && elem("#aiUseCaseChips .ai-chip.active")?.dataset.usecase===need
         && window.setupRequest?.budget===budget && window.setupRequest.use_case===need,"preset "+need);
       elem("#aiComboModal .modal-close").click();
     }
     const search = elem("#globalSearchInput");
     search.focus();
     assert(elem("#smartSearchDropdown.open"),"text search");
     search.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape"}));
     assert(!elem("#smartSearchDropdown.open"),"close text search");
     assert(elem("#holdProduct").options.length===3,"product picker");
     elem("#datChatToggleBtn").click();
     elem("#datChatInput").value="xin chào";
     elem("#datChatForm").requestSubmit();
     await wait();
     assert(localStorage.getItem("dat_chat_7")?.includes("Test reply"),"chat history");
     elem(".chat-vote button").click();
     await wait();
     assert(elem(".chat-vote").innerText.includes("Cảm ơn"),"rating");
     elem(".dat-rec-btn.primary").click();
     assert(interactions.length===1 && interactions[0].action==="cart","direct chat add");
     assert(JSON.parse(localStorage.getItem("dat_cart"))[0].chatEventId===eventId,"direct cart link");
     localStorage.removeItem("dat_cart");
     elem(".dat-rec-btn:not(.primary)").click();
     await wait();
     assert(interactions[1]?.action==="view" && interactions[1].product_id===1,"chat detail view");
     assert(elem("[data-shop-policy]").textContent==="Bảo hành 24 tháng","term near price");
     elem("[data-shop-policy]").click();
     assert(elem("#footerPolicyDialog").open && elem("#productPolicyCard").innerText.includes("Bảo hành 24 tháng"),"specific policy");
     elem("#footerPolicyDialog").close();
     elem(".assist summary").click();
     assert(elem(".assist").open && elem("#deviceForm").offsetHeight, "show compatibility form");
     elem("#deviceForm [name=device]").value="Laptop USB-C";
     elem("#deviceForm").requestSubmit();
     await wait();
     assert(elem("#deviceForm output").textContent.includes("Demo USB-C"),"compatibility");
     assert(elem("#deviceForm output").dataset.status==="need_more_info"
       && !elem(".device-specs").open && !elem(".device-specs").hidden, "specs are separate from the verdict");
     elem(".device-specs summary").click();
     assert(elem(".device-specs").open && elem(".device-specs ul").innerText.includes("65 W"), "expand compatibility specs");
     elem("#deviceForm [name=device]").dispatchEvent(new Event("input"));
     assert(!elem("#deviceForm output").textContent && elem(".device-specs").hidden,"discard last verdict on input change");
     elem(".assist summary").click();
     const thumbs = elem("#detailGalleryThumbs").getBoundingClientRect();
     const firstThumb = elem("[data-gallery-idx]").getBoundingClientRect();
     const reviewThumb = elem("#reviewToggle").getBoundingClientRect();
     assert(Math.abs(firstThumb.width - firstThumb.height) < 2 && Math.abs(reviewThumb.height - firstThumb.height) < 2, "square thumbnails");
     assert(firstThumb.left >= thumbs.left - 1 && reviewThumb.right <= thumbs.right + 1
       && Math.abs(firstThumb.left - thumbs.left - (thumbs.right - reviewThumb.right)) < 2, "centered thumbnails");
     const commitments = elem(".detail-commitments").getBoundingClientRect();
     const summaryTitle=elem("#insightTitle").textContent.trim();
     assert(summaryTitle==="Tóm tắt sản phẩm", "fallback label "+summaryTitle);
     assert(elem(".product-insight").textContent.includes("Học tập"),"usage label");
     assert(elem(".product-insight").getBoundingClientRect().top >= commitments.bottom,"summary position");
     if (innerWidth <= 768) {
       assert(commitments.top > elem("#detailBuyNowBtn").getBoundingClientRect().bottom, "mobile commitments below purchase");
       assert(elem(".detail-price-box").getBoundingClientRect().top < innerHeight, "mobile price visible");
     } else {
       assert(commitments.top - thumbs.bottom <= 16, "commitments spacing");
     }
     assert(!!elem(".detail-page-tools #floatingActions") === (innerWidth <= 1350), "support placement");
     assert(!elem(".reviews-score-big") && !elem(".reviews-stars-display"),"no rating until first review");
     assert(elem(".detail-promo-card").hidden && !elem(".detail-promo-card").offsetHeight
       && !elem("[data-copy-voucher]"),"hide the whole promotion card when there are no vouchers");
     assert(elem(".detail-support .assist") && elem(".detail-support .detail-policies").offsetHeight,
       "compatibility and policies stay available without vouchers");
     assert(elem("#detailHoldBtn") && !elem("#productDetailBody").innerText.includes("Có máy mẫu"),"hold available");
     const deliveryBox = elem("#detailDelivery").getBoundingClientRect();
     assert(!elem(".detail-left").textContent.includes("2H") && document.querySelectorAll(".detail-commit-card").length===3
       && elem("#detailExpress").textContent.includes("Hỏa tốc 2H"), "one express offer below price");
     assert(deliveryBox.top >= elem(".detail-price-box").getBoundingClientRect().bottom
       && deliveryBox.bottom <= elem(".detail-actions-wrap").getBoundingClientRect().top,
       "delivery between price and quantity");
     const aboveSupport = innerWidth > 768 && innerWidth <= 900 ? ".product-insight" : "#detailBuyNowBtn";
     assert(elem(".assist").getBoundingClientRect().top >= elem(aboveSupport).getBoundingClientRect().bottom,
       "support follows the shorter column without a voucher card");
     assert(elem("#detailAreaBtn").offsetHeight>=44 && elem("#detailHoldBtn").offsetHeight>=44
       && elem("#detailDelivery").clientWidth===elem("#detailDelivery").scrollWidth, "delivery controls fit");
     const standardFee = elem("#detailStandardTime").parentElement.nextElementSibling;
     assert(elem("#detailAreaAction").innerText === "Chọn khu vực"
       && elem("#detailExpress .delivery-fee").hidden && standardFee.innerText === "25.000₫","delivery before area selection");
     elem("#detailQtyInc").click();
     assert(standardFee.innerText === "Miễn phí","shipping threshold on product");
     elem("#detailQtyDec").click();
     assert(standardFee.innerText === "25.000₫","shipping fee restored");
     elem("#datChatToggleBtn").click();
     assert(document.body.classList.contains("dat-chat-open"), "open chat from detail");
     elem("#datChatMinimizeBtn").click();
     assert(!elem("#reviewPlayer iframe"),"lazy video");
     elem("#reviewToggle").click();
     assert(elem("#reviewPlayer iframe")?.src.endsWith("abcdefghijk?autoplay=1&rel=0"),"video player");
     const dialog = elem("#reviewPlayer");
     const size = elem("#reviewPlayer iframe").getBoundingClientRect();
     const videoWidth = Math.min(innerWidth * .96, 1200, (innerHeight - 80) * 16/9);
     assert(dialog.open && Math.abs(size.width - videoWidth) < 1
       && Math.abs(size.height - size.width * 9/16) < 1 && dialog.offsetHeight <= innerHeight,"video size "+size.width+"x"+size.height);
     assert(elem("#detailImgBox").offsetWidth && elem("#reviewToggle img"),"gallery remains");
     elem("#reviewPlayer button").click();
     await wait();
     assert(!dialog.open && !elem("#reviewPlayer iframe"),"video stop");
     elem("#reviewToggle").click();
     dialog.click();
     assert(!dialog.open,"backdrop close");
     elem("[data-gallery-idx]").click();
     assert(elem("[data-list-action]").offsetWidth>0,"favorites visible");
     elem("[data-list-action]").click();
     assert(localStorage.getItem("dat_likes_7")==="[1]","like");
     assert(localStorage.getItem("dat_recent_7")==="[1]","recent");
     elem("[data-shop-policy]").click();
     assert(elem("#footerPolicyDialog").open,"policy");
     elem("#footerPolicyDialog").close();
     elem("#detailAddCartBtn").click();
     assert(interactions[2]?.action==="cart","detail cart link");
     elem("#detailBackBtn").click();
     await waitForOpen("#productDetailPage:not(.open)");
     assert(!elem("#productDetailPage.open") && elem("body > #floatingActions"), "restore support on home");
     demo.stock=0;
     window.openCartDrawer();
     await wait();
     assert(elem("[data-cart-action=increase]").disabled && elem("#proceedCheckoutBtn").disabled,"empty stock");
     assert(elem(".cart-stock-warning").innerText.includes("hết hàng"),"stock warning");
     elem("#closeCartBtn").click();
     demo.stock=3;
     window.openCartDrawer();
     await wait();
     assert(!elem("#proceedCheckoutBtn").disabled,"stock replenished");
     elem("[data-cart-action=increase]").click();
     demo.stock=1;
     localStorage.setItem("dat_user",JSON.stringify({...profile,address:"Phường Thủ Đức, TP.HCM"}));
     elem("#proceedCheckoutBtn").click();
     await wait();
     assert(elem("#confirmOrderBtn").disabled && !elem("#editCartStockBtn").hidden,"shortage in checkout");
     assert(elem("#coShipExpressItem input").disabled && elem("#coShipStandardItem input").checked
        && elem("#expressHint").textContent==="Ngoài vùng giao nhanh","no express when unavailable");
     fixtures["/api/delivery/express"]={available:true};
     elem("#editCartStockBtn").click();
     await wait();
     elem("[data-cart-action=decrease]").click();
     assert(!elem("#proceedCheckoutBtn").disabled,"correct quantity");
     elem("#proceedCheckoutBtn").click();
     await wait();
     assert(!elem("#coShipExpressItem input").disabled && elem("#coShipExpressItem input").checked
        && elem("#expressHint").hidden,"express when available");
     elem('[name=coDeliveryMethod][value=pickup]').click();
     elem("#coNote").value="Giao sau 18h";
     elem("#coPhone").value="abc";
     elem("#checkoutFormView").requestSubmit();
     await wait();
     assert(!window.placedOrder && elem("#checkoutErrorBox").textContent.includes("di động")
       && elem("#coNote").value==="Giao sau 18h","invalid phone blocked, draft kept");
     elem("#coPhone").value="+84 900-000-000";
     elem("#checkoutFormView").requestSubmit();
     await wait();
     assert(window.placedOrder?.customer_phone==="0900000000" && placedOrder.note==="Giao sau 18h"
       && !elem("#coNote").value,"normalize phone and clear completed note");
     assert(window.placedOrder?.items[0].chat_event_id===eventId,"referral at checkout");
     assert(elem("#checkoutDeliveryNotice").textContent.includes("20:00"),"pickup expiry in Vietnam");
     elem("#continueShopBtn").click();
     window.addToCart(demo,1);
     assert(!JSON.parse(localStorage.getItem("dat_cart"))[0].chatEventId && interactions.length===3,"ordinary add");
     window.openTrackOrderModal();
     await wait();
     const service=elem('[data-service="2"]');
     service.closest("details").open=true;
     const changeService=(input,value)=>{input.value=value;input.dispatchEvent(new Event("change",{bubbles:true}));};
     changeService(service.elements.kind,"refund");
     changeService(service.elements.refund_method,"store");
     service.querySelector("[data-return-all]").click();
     assert(service.querySelector(".refund-estimate").textContent.includes("540.000"),"whole order credit");
     service.querySelector("[data-return-all]").click();
     changeService(service.querySelector("[data-return-id='7']"),"1");
     assert(service.querySelector(".refund-estimate").textContent.includes("180.000"),"discounted line credit");
     service.elements.reason.value="Lỗi sản phẩm";
     service.requestSubmit();
     await wait();
     assert(window.returnRequest?.items.length===1 && returnRequest.items[0].order_item_id===7
       && returnRequest.items[0].quantity===1,"request selected color and quantity");
     elem("[data-rescan-vietqr]").click();
     await wait();
     assert(elem("#checkoutSuccessView .vietqr-card") && elem("#confirmTransferBtn"),"unpaid QR");
     fixtures["/api/orders/1/payment-status"].status="cancelled";
     await new Promise(resolve=>setTimeout(resolve,3100));
     assert(elem("#viewCancelledOrder") && !elem(".vietqr-card") && !elem("#confirmTransferBtn"),"cancelled QR removed");
     elem("#viewCancelledOrder").click();
     await wait();
     elem("[data-rescan-vietqr]").click();
     await wait();
     assert(!elem("[data-rescan-vietqr]") && !elem(".vietqr-card"),"stale QR blocked before reopening");
     fixtures["/api/orders/1/payment-status"].status="pending";
     fixtures["/api/orders/1/confirm-transfer"]={payment_status:"pending_verification"};
     window.openTrackOrderModal();
     await wait();
     elem("[data-rescan-vietqr]").click();
     await wait();
     elem("#confirmTransferBtn").click();
     await wait();
     assert(!elem(".vietqr-card") && !elem("#confirmTransferBtn") && elem("#vietqrStatusSection").textContent.includes("Đã báo"),"reported payment hides QR");
     assert(!elem("#checkoutDeliveryNotice").textContent.includes("tự hủy"),"reported transfer suspends expiry");
     elem('#checkoutModal [data-close-modal="checkoutModal"]').click();
     await wait();
     demo.stock=0;
     window.openProductDetail(1);
     await wait();
     assert(!elem("#detailDelivery") && !elem("#detailHoldBtn") && elem(".detail-commitments").textContent.includes("Đăng ký báo hàng") && elem("[data-list-action=alerts]") && elem("#detailBuyNowBtn").disabled,"out of stock has alerts only");
     demo.stock=3;
     demo.highlights=["USB-C","Bluetooth","Pin 250 giờ"];
     fixtures["/api/vouchers/public"]=[{code:"PUBLIC",discount_value:50000,min_order_value:500000},
       {code:"PRIVATE",discount_value:100000,allowed_email:"buyer@example.test"}];
     window.openProductDetail(1);
     await wait();
     assert(elem("[data-copy-voucher=PUBLIC]") && !elem("[data-copy-voucher=PRIVATE]")
       && elem("#detailPromoVouchers").textContent.includes("Còn thiếu 100.000"),"minimum spend and private codes");
     const support = elem(".detail-support").getBoundingClientRect();
     const promo = elem(".detail-promo-card").getBoundingClientRect();
     const insight = elem(".product-insight").getBoundingClientRect();
     assert(promo.height > 0 && promo.top >= elem(".detail-actions-wrap").getBoundingClientRect().bottom,
       "vouchers below purchase actions");
     assert(support.top >= insight.bottom && Math.abs(support.left - insight.left) < 1,
       "compatibility and policies below product insight");
     if (innerWidth > 900) {
       assert(support.right < promo.left && support.top - insight.bottom <= 16, "support fills the left column");
     } else if (innerWidth > 768) {
       assert(promo.top >= support.bottom && promo.width > support.width, "vouchers span both tablet columns");
     } else {
       assert(promo.bottom <= insight.top && support.bottom <= elem(".detail-product-info").getBoundingClientRect().top,
         "mobile purchase and vouchers before insight and policies");
     }
     let copiedCode;
     Object.defineProperty(navigator, "clipboard", { configurable:true, value:{ writeText:async code => { copiedCode = code; } } });
     elem("[data-copy-voucher=PUBLIC]").click();
     await wait();
     delete navigator.clipboard;
     assert(copiedCode === "PUBLIC" && elem("[data-copy-voucher=PUBLIC]").classList.contains("is-copied"), "copy voucher");
     elem("#detailQtyInc").click();
     assert(elem("#detailPromoVouchers").textContent.includes("Đủ giá trị tối thiểu"),"voucher updates with quantity");
     const pickArea = async name => {
       [...document.querySelectorAll("#addrGridList .addr-grid-item")].find(button=>button.textContent.includes(name)).click();
       await wait();
     };
     const highlights = elem(".detail-spec-grid").getBoundingClientRect();
     assert(elem("#detailDelivery").getBoundingClientRect().bottom <= highlights.top
       && highlights.bottom <= elem(".detail-actions-wrap").getBoundingClientRect().top,
       "highlights between delivery estimate and quantity");
     const previousProfile = localStorage.getItem("dat_user");
     fixtures["/api/delivery/express"]={available:true, in_zone:true, express_by:"2026-12-28T12:00:00+07:00",
       standard_from:"2026-12-30",standard_to:"2027-01-01"};
     elem("#detailAreaBtn").click();
     await pickArea("Hồ Chí Minh");
     await pickArea("Phường Thủ Đức");
     assert(!elem("#addressDrawer.open") && elem("#productDetailPage.open") && !elem("#productDetailPage").inert
       && elem("#detailExpressTime").textContent.includes("12:00 hôm nay")
       && elem("#detailStandardTime").textContent.includes("30/12 – 01/01"), "select ward to see both delivery estimates");
     fixtures["/api/delivery/express"]=eveningQuote;
     elem("#detailAreaBtn").click();
     await wait();
     await pickArea("Phường Thủ Đức");
     assert(elem("#detailExpress strong").textContent==="Giao nhanh sáng mai"
       && elem("#detailExpressTime").textContent.includes("11:00 ngày 29/12")
       && !elem("#detailExpress .delivery-fee").hidden,"evening product forecast");
     fixtures["/api/delivery/express"]={available:false,in_zone:false};
     elem("#detailAreaBtn").click();
     await wait();
     await pickArea("Phường Dĩ An");
     assert(elem("#detailExpressTime").textContent.includes("Ngoài khu vực") && elem("#detailExpress .delivery-fee").hidden
       && localStorage.getItem("dat_user") === previousProfile,"area change without overwriting profile");
     elem("#detailHoldBtn").click();
     await waitForOpen("#showroomModal.open");
     assert(elem("#showroomModal.open") && elem("#holdProduct").value==="1","reserve the current product");
     elem('#showroomModal [data-close-modal="showroomModal"]').click();
     const kit={...demo,id:3,name:"Combo",component_ids:[1,2],stock:3,category:"combo-setup"};
     fixtures["/api/products"].push(kit);
     window.addToCart(kit,3);
     window.openCartDrawer();
     await wait();
     assert(elem("#proceedCheckoutBtn").disabled && elem(".cart-stock-warning")?.textContent.includes("cho cả giỏ"),"shared component shortage");
     elem("#closeCartBtn").click();
     elem("#coNote").value="Ghi chú riêng";
     localStorage.clear();
     window.dispatchEvent(new Event("dat-account"));
     assert(!elem("#coNote").value, "clear note on account change");
     const cardAdd=id=>elem('#productGrid [data-product-id="'+id+'"] .btn-card-add');
     for(const id of [1,2]){
       assert(cardAdd(id).textContent.trim()==="Thêm giỏ" && cardAdd(id).querySelector("svg"),"matching cart buttons");
     }
     cardAdd(1).click();
     assert(window.getCart()[0]?.id===1 && !elem("#productDetailPage.open"),"direct add without color options");
     cardAdd(2).click();
     const colorDialog=elem("#quickColorDialog");
     assert(colorDialog.open && !elem("#productDetailPage.open") && window.getCart().length===1
       && colorDialog.scrollWidth<=colorDialog.clientWidth+1,"choose color without leaving grid");
     elem("#quickColorDialog .modal-close").click();
     assert(!colorDialog.open && window.getCart().length===1, "cancel quick add");
     cardAdd(2).click();
     assert(elem("#quickQtyDec").disabled && elem("#quickColorWarranty").textContent.includes("24 tháng")
       && elem('#quickColorOptions [data-color="purple"] small').textContent.includes("Chỉ còn 1"), "quick warranty and low stock");
     elem("#quickQtyInc").click();
     assert(elem("#quickQtyVal").textContent==="2" && elem("#quickQtyInc").disabled
       && elem("#quickColorTotal").textContent==="800.000₫", "quantity cap and subtotal");
     elem("#quickQtyDec").click();
     assert(elem("#quickColorTotal").textContent==="400.000₫","decrement subtotal");
     elem("#quickQtyInc").click();
     elem('#quickColorDialog [data-color="purple"]').click();
     assert(elem("#quickColorImage").getAttribute("src")==="purple.jpg" && elem("#quickQtyVal").textContent==="1"
       && elem("#quickQtyInc").disabled && elem("#quickColorTotal").textContent==="400.000₫","cap on color change");
     elem("#quickColorPreview").click();
     assert(elem("#quickColorZoom").open && elem("#quickZoomImage").src.endsWith("purple.jpg"),"zoom selected color");
     elem("#quickColorZoom").dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true,cancelable:true}));
     assert(colorDialog.open && !elem("#quickColorZoom").open && elem('#quickColorOptions [aria-pressed=true]').dataset.color==="purple",
       "escape closes only the image and keeps the chosen color");
     elem("#quickColorAdd").click();
     assert(window.getCart()[1]?.colorIds[2]==="purple" && !colorDialog.open && !elem("#cartDrawer.open"),"add selected color");
     cardAdd(2).click();
     elem('#quickColorDialog [data-color="purple"]').click();
     assert(elem("#quickColorAdd").disabled && !elem("#quickColorBuy").disabled,"reuse identical line for checkout");
     elem("#quickColorBuy").click();
     await waitForOpen("#authModal.open");
     assert(!colorDialog.open && window.getCart()[1].quantity===1,"buy now does not duplicate a color");
     elem("#authModal .auth-clean-close").click();
     window.saveCart([]);
     await wait();
     kit.color_parts=[{product_id:1,name:demo.name,colors:[{id:"blue",name:"Xanh",stock:3,images:["blue.jpg"]}]},
                      {product_id:2,name:mouseDemo.name,colors:mouseDemo.colors}];
     kit.price=650000;
     elem("#brandHomeBtn").click();
     await waitForOpen('#productGrid [data-product-id="3"] .btn-card-add');
     cardAdd(3).click();
     elem("#quickQtyInc").click();
     assert(elem("#quickColorSavings").textContent.includes("1.600.000") &&
       elem("#quickColorSavings").textContent.includes("300.000") &&
       elem("#quickColorTotal").textContent==="1.300.000₫","bundle retail sum and savings");
     elem('#quickColorOptions [data-color="purple"]').click();
     assert(elem("#quickColorImage").src.endsWith("purple.jpg") && elem("#quickQtyVal").textContent==="1"
       && elem("#quickColorParts").textContent.includes("Xanh") && elem("#quickColorParts").textContent.includes("Tím"),
       "combo selection includes fixed and selected colors");
     elem('#quickColorParts [data-preview-part="1"]').click();
     assert(elem("#quickColorZoom").open && elem("#quickZoomImage").src.endsWith("blue.jpg"),"zoom individual kit part");
     elem("#quickColorZoom .modal-close").click();
     elem('#quickColorOptions [data-color="white"]').click();
     elem("#quickQtyInc").click();
     elem("#quickColorAdd").click();
     assert(window.getCart()[0].quantity===2 && window.getCart()[0].colorIds[2]==="white","add two kits");
     cardAdd(2).click();
     assert(elem("#quickColorAdd").disabled && elem("#quickColorBuy").disabled,"retail color already used by kits");
     elem('#quickColorOptions [data-color="purple"]').click();
     assert(!elem("#quickColorAdd").disabled,"other color still available");
     elem("#quickColorDialog .modal-close").click();
     window.saveCart([]);
     cardAdd(2).click();
     elem("#quickQtyInc").click();
     elem("#quickColorBuy").click();
     await waitForOpen("#authModal.open");
     assert(window.getCart()[0].quantity===2 && window.getCart()[0].colorIds[2]==="white","quick buy keeps quantity");
     elem("#authModal .auth-clean-close").click();
     window.saveCart([]);
     await wait();
     demo.colors=[{id:"blue",name:"Trắng xanh",stock:2,images:demo.images},
        {id:"black",name:"Đen",stock:1,images:["black.jpg"]},{id:"red",name:"Đỏ",stock:0,images:["red.jpg"]}];
     window.openProductDetail(1);
     await waitForOpen('[data-color="black"]');
     elem('[data-color="black"]').click();
     elem("#detailHoldBtn").click();
     await waitForOpen("#showroomModal.open");
     assert(elem("#holdColors select")?.value==="black" && elem('#holdColors option[value="red"]').disabled,
       "hold keeps chosen color and disables sold-out colors");
     elem('#showroomModal [data-close-modal="showroomModal"]').click();
     for(let attempt=0;attempt<2;attempt++){
       window.openProductDetail(1);
       await wait();
       if(!attempt){
         assert(elem('[data-color="red"]').disabled && elem('[data-color="blue"]').getAttribute("aria-pressed")==="true","color defaults");
         elem("#detailAddCartBtn").click();
         elem("#detailQtyInc").click();
         elem('[data-color="black"]').click();
         assert(elem("#detailQtyVal").textContent==="1" && elem("#detailGalleryCounter").hidden &&
           document.querySelectorAll("[data-gallery-idx]").length===1 && elem("#detailMainImg").getAttribute("src")==="black.jpg","switch gallery and cap qty");
         elem("#detailAddCartBtn").click();
         window.openCartDrawer();
         await wait();
         assert(window.getCart().length===2 && elem("#cartDrawerBody .color-select"),"cart splits colors");
         elem("[data-cart-action=increase]").click();
         assert(window.getCart()[0].quantity===2 && window.getCart()[1].quantity===1,"stepper scoped by color");
         elem("[data-cart-action=remove]").click();
         assert(window.getCart()[0].colorIds[1]==="black","remove one color");
         const switchCartColor=value=>{
           const select=elem("#cartDrawerBody [data-color-part]");
           select.value=value;
           select.dispatchEvent(new Event("change",{bubbles:true}));
           assert(window.getCart()[0].colorIds[1]===value,"change color in cart "+value);
         };
         switchCartColor("blue");
         switchCartColor("black");
         elem("#closeCartBtn").click();
         elem('[data-color="blue"]').click();
         assert(!elem("#detailGalleryCounter").hidden && document.querySelectorAll("[data-gallery-idx]").length===3,"restore gallery");
         assert(elem("#detailAreaAction").textContent==="Chọn khu vực","no previous account area");
         elem("#detailAreaBtn").click();
         await pickArea("Hồ Chí Minh");
         await pickArea("Phường Thủ Đức");
       }
       elem('[data-color="black"]').click();
       elem("#detailBuyNowBtn").click();
       await waitForOpen("#authModal.open");
       assert(elem("#authModal.open") && JSON.parse(localStorage.getItem("dat_cart"))[0].quantity===1,"retry buy now "+attempt);
       if(!attempt) elem("#authModal .auth-clean-close").click();
       else elem("#guestCheckoutBtn").click();
       await wait();
     }
     await waitForOpen("#checkoutModal.open");
     elem("#coPhone").value="abc";
     elem("#guestCheckoutOtp button").click();
     assert(elem("#guestCheckoutOtp small").textContent.includes("di động"), "invalid guest contact before OTP");
     assert(elem("#coAddressTrigger").textContent.includes("Phường Thủ Đức") && !elem("#coShipSpeedList").offsetWidth
       && elem("#coShipNeedAddrText").textContent.includes("Bổ sung số nhà"),"guest area needs a street before shipping");
     elem("#coAddressTrigger").click();
     assert(elem("#addrStreetInput").offsetWidth && !elem("#addrStreetInput").value,"guest completes address");
     elem("#addrStreetInput").value="12 Đường A";
     elem("#addrStreetInput").dispatchEvent(new Event("input",{bubbles:true}));
     fixtures["/api/delivery/express"]={...eveningQuote,refresh_after_ms:350};
     elem("#addrConfirmBtn").click();
     await wait();
     assert(elem("#coShipSpeedList").offsetWidth && elem("#coAddressTrigger").textContent.includes("12 Đường A"),"shipping after street");
     const fastInput=elem("#coShipExpressItem input");
     assert(fastInput.checked && fastInput.value==="express_morning" && elem("#coShipExpressItem").textContent.includes("11:00 ngày 29/12")
       && elem("#coExpressFeeLabel").textContent===elem("#coStandardFeeLabel").textContent,"guest morning delivery selected with normal delivery fee");
     elem("#coShipStandardItem input").click();
     fixtures["/api/delivery/express"]={...eveningQuote,fast_label:"Giao nhanh sáng nay",refresh_after_ms:350};
     await wait(); await wait();
     assert(elem("#coShipExpressItem strong").textContent==="Giao nhanh sáng nay"
       && elem("#coShipStandardItem input").checked,"midnight preserves standard selection");
     fastInput.click();
     fixtures["/api/delivery/express"]={available:true,fast_type:"express_2h",fast_label:"Hỏa tốc 2H",delivery_by:"2026-12-29T10:00:00+07:00"};
     await wait(); await wait();
     assert(fastInput.value==="express_2h" && fastInput.checked && elem("#coShipExpressItem").classList.contains("active"),
       "automatic return to 2h at opening");
     elem('#checkoutModal [data-close-modal="checkoutModal"]').click();
     localStorage.setItem("dat_token","demo");
     localStorage.setItem("dat_user",JSON.stringify({...profile,address:"128 Võ Văn Ngân, TP. Thủ Đức, TP.HCM"}));
     window.dispatchEvent(new Event("dat-account"));
     fixtures["/api/delivery/express"]=eveningQuote;
     window.openCheckoutModal();
     await wait();
     elem("#coPhone").value="0900000000";
     elem("#checkoutFormView").requestSubmit();
     await wait();
     assert(placedOrder.items.length===1 && placedOrder.items[0].color_ids[1]==="black","checkout keeps color");
     assert(placedOrder.shipping_type==="express_morning" && placedOrder.expected_delivery_date==="2026-12-29"
       && elem("#checkoutDeliveryNotice").textContent.includes("11:00 ngày 29/12/2026"),"morning deadline at submit and confirmation");
   }
 }catch(e){errors.push(e.stack)}
 result.textContent=errors.length ? errors.join(" | ") : "PASS";
 document.body.append(result);
});
"""


def run(name,width,role="admin"):
    html = (ROOT/name).read_text("utf8")
    html = re.sub(r"<link\b[^>]*>|<script src=\"https[^>]*></script>", "", html)
    css = (ROOT/("styles.css" if name=="index.html" else "admin.css")).read_text("utf8")
    html = html.replace("</head>","<style>"+css+"</style></head>")
    html = html.replace("<head>",'<head><meta charset="utf-8"><script>'+STUB.replace('role:"admin"',f'role:"{role}"')+'</script>',1)
    html = re.sub(r'<script src="([^"]+)"[^>]*></script>',
                  lambda m:'<script>'+ (ROOT/m[1]).read_text("utf8")+'</script>',html)
    html = html.replace("</body>","<script>"+CHECKS+"</script></body>")
    with tempfile.TemporaryDirectory() as tmp:
        page = Path(tmp)/name
        page.write_text(html,"utf8")
        result = subprocess.run([BROWSER,"--headless","--disable-gpu","--disable-background-networking","--host-resolver-rules=MAP * ~NOTFOUND",
            "--no-first-run","--user-data-dir="+tmp+"/profile","--window-size="+str(width)+",900",
            "--virtual-time-budget=34000","--dump-dom",page.as_uri()],capture_output=True,
            encoding="utf8",errors="replace",timeout=35)
        found = re.search(r'<output id="test-output">(.*?)</output>',result.stdout,re.S)
        msg = found[1] if found else result.stderr[-500:]
        print(name,width,role,msg[:650])
        return msg=="PASS"


if __name__ == "__main__":
    checks = [run(page,width) for page in ("index.html","admin.html") for width in (390,1440)]
    checks.extend(run("admin.html",390,role) for role in ("sales","warehouse"))
    raise SystemExit(0 if all(checks) else 1)
