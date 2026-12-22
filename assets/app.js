"use strict";
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const inr = n => "₹" + Number(n || 0).toLocaleString("en-IN");
let DATA = structuredClone(window.DEFAULT_DATA);
let category = "All", cart = [];
try { cart = JSON.parse(localStorage.getItem("cart") || "[]"); } catch (e) { cart = []; }
const settings = () => DATA.settings || {};
const products = () => (DATA.products || []).filter(p => p.active !== false);
const byId = id => (DATA.products || []).find(p => p.id === id);
function toast(msg){ const t=$("toast"); t.textContent=msg; t.hidden=false; setTimeout(()=>t.hidden=true,2600); }
function thumb(p, cls){
  const bg = `background:linear-gradient(140deg,hsl(${p.hue||220} 80% 88%),hsl(${(p.hue||220)+40} 80% 74%))`;
  const inner = p.image ? `<img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy" onerror="this.remove()">` : esc(p.emoji || "👕");
  return `<div class="${cls}" style="${bg}">${inner}</div>`;
}
async function load(){
  try {
    const r = await fetch("/api/store", {cache:"no-store"});
    if (r.ok) { const d = await r.json(); if (d && d.products) DATA = d; }
  } catch (e) { /* offline preview: use built-in catalogue */ }
  applySettings(); renderChips(); render(); renderCart();
}
function applySettings(){
  const s = settings();
  if (s.storeName){ document.title = s.storeName + " — Online Clothing Store";
    $("logo").innerHTML = esc(s.storeName.replace(/ Fashion$/,"")) + "<span>.</span>";
    $("footName").textContent = s.storeName; $("footName2").textContent = s.storeName; }
  if (s.tagline) $("heroTag").textContent = s.tagline;
  if (s.announcement) $("announce").textContent = s.announcement;
  if (s.whatsapp) $("footContact").textContent = "Questions? Message us on WhatsApp: +" + s.whatsapp;
  $("year").textContent = new Date().getFullYear();
}
function renderChips(){
  const cats = ["All", ...new Set(products().map(p => p.category).filter(Boolean))];
  $("chips").innerHTML = cats.map(c =>
    `<button class="chip ${c===category?"on":""}" data-cat="${esc(c)}">${esc(c)}</button>`).join("");
  document.querySelectorAll("[data-cat]").forEach(b => b.onclick = () => { category = b.dataset.cat; renderChips(); render(); });
}
function visible(){
  const q = $("search").value.trim().toLowerCase();
  let list = products().filter(p =>
    (category === "All" || p.category === category) &&
    (!q || (p.name + " " + p.category).toLowerCase().includes(q)));
  const s = $("sort").value;
  if (s === "low") list.sort((a,b)=>a.price-b.price);
  if (s === "high") list.sort((a,b)=>b.price-a.price);
  if (s === "discount") list.sort((a,b)=>(1-b.price/b.mrp)-(1-a.price/a.mrp));
  return list;
}
function render(){
  const list = visible();
  $("count").textContent = list.length + (list.length === 1 ? " product" : " products");
  $("empty").hidden = list.length > 0;
  $("grid").innerHTML = list.map(p => {
    const off = p.mrp > p.price ? Math.round((1 - p.price/p.mrp) * 100) : 0;
    return `<article class="card" data-open="${esc(p.id)}">
      <div class="thumb" style="background:linear-gradient(140deg,hsl(${p.hue||220} 80% 88%),hsl(${(p.hue||220)+40} 80% 74%))">
        ${p.image ? `<img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy" onerror="this.remove()">` : esc(p.emoji||"👕")}
        ${p.badge ? `<span class="badge">${esc(p.badge)}</span>` : ""}
        ${off ? `<span class="off">${off}% OFF</span>` : ""}
      </div>
      <div class="card-body"><div class="cat">${esc(p.category)}</div><h3>${esc(p.name)}</h3>
      <span class="price">${inr(p.price)}</span>${p.mrp>p.price?`<span class="mrp">${inr(p.mrp)}</span>`:""}
      <button class="btn" data-add="${esc(p.id)}">${Number(p.stock)===0?"Out of Stock":"Add to Cart"}</button></div></article>`;
  }).join("");
  document.querySelectorAll("[data-open]").forEach(el => el.onclick = e => {
    if (!e.target.closest("[data-add]")) openProduct(el.dataset.open);
  });
  document.querySelectorAll("[data-add]").forEach(b => b.onclick = () => {
    const p = byId(b.dataset.add);
    if (Number(p.stock) === 0) return toast("Sorry, this product is out of stock.");
    const sizes = String(p.sizes||"Free Size").split(",").map(x=>x.trim()).filter(Boolean);
    if (sizes.length > 1) return openProduct(p.id);
    addToCart(p.id, sizes[0] || "Free Size", 1);
  });
}
let selSize = "", selQty = 1, selId = "";
function openProduct(id){
  const p = byId(id); if (!p) return;
  selId = id; selQty = 1;
  const sizes = String(p.sizes||"Free Size").split(",").map(x=>x.trim()).filter(Boolean);
  selSize = sizes[0] || "Free Size";
  const off = p.mrp > p.price ? Math.round((1 - p.price/p.mrp) * 100) : 0;
  $("productDetail").innerHTML = `
    ${thumb(p,"pd-thumb")}
    <div class="cat" style="margin-top:16px">${esc(p.category)}</div>
    <h2>${esc(p.name)}</h2>
    <p style="margin:6px 0"><span class="price">${inr(p.price)}</span>
    ${p.mrp>p.price?`<span class="mrp">${inr(p.mrp)}</span> <b style="color:var(--ok)">${off}% OFF</b>`:""}</p>
    <p class="small">${esc(p.description||"")}</p>
    <label class="f">Select Size</label>
    <div class="sizes">${sizes.map(s=>`<button class="size ${s===selSize?"on":""}" data-size="${esc(s)}">${esc(s)}</button>`).join("")}</div>
    <div class="row"><span class="qty"><button id="qMinus">−</button><b id="qVal">1</b><button id="qPlus">+</button></span>
    <span class="small">${Number(p.stock)===0?"Out of stock":Number(p.stock)<=5?"Only "+p.stock+" left":"In stock"}</span></div>
    <button class="btn" id="pdAdd" style="width:100%;margin-top:18px" ${Number(p.stock)===0?"disabled":""}>Add to Cart — <span id="pdTotal">${inr(p.price)}</span></button>`;
  $("productModal").hidden = false;
  document.querySelectorAll("[data-size]").forEach(b => b.onclick = () => {
    selSize = b.dataset.size;
    document.querySelectorAll("[data-size]").forEach(x=>x.classList.toggle("on",x===b));
  });
  const upd = () => { $("qVal").textContent = selQty; $("pdTotal").textContent = inr(p.price*selQty); };
  $("qMinus").onclick = () => { selQty = Math.max(1, selQty-1); upd(); };
  $("qPlus").onclick = () => { selQty = Math.min(10, selQty+1); upd(); };
  $("pdAdd").onclick = () => { addToCart(selId, selSize, selQty); $("productModal").hidden = true; };
}
function saveCart(){ localStorage.setItem("cart", JSON.stringify(cart)); }
function addToCart(id, size, qty){
  const found = cart.find(i => i.id === id && i.size === size);
  if (found) found.qty = Math.min(10, found.qty + qty); else cart.push({id, size, qty});
  saveCart(); renderCart(); toast("Added to cart 🛒"); $("cartOverlay").hidden = false;
}
function totals(){
  let subtotal = 0;
  for (const i of cart){ const p = byId(i.id); if (p) subtotal += p.price * i.qty; }
  const s = settings();
  const delivery = subtotal === 0 ? 0 :
    (s.freeDeliveryAbove > 0 && subtotal >= s.freeDeliveryAbove ? 0 : Number(s.deliveryCharge||0));
  return {subtotal, delivery, total: subtotal + delivery};
}
function renderCart(){
  cart = cart.filter(i => byId(i.id));
  $("cartCount").textContent = cart.reduce((a,i)=>a+i.qty,0);
  if (!cart.length){
    $("cartItems").innerHTML = `<p class="empty">Your cart is empty.<br><br>🛍️</p>`;
    $("cartFoot").innerHTML = ""; return;
  }
  $("cartItems").innerHTML = cart.map((i,idx) => { const p = byId(i.id); return `
    <div class="cart-item">${thumb(p,"cart-thumb")}
      <div style="flex:1"><b>${esc(p.name)}</b>
      <div class="small">Size: ${esc(i.size)} · ${inr(p.price)}</div>
      <div class="row" style="margin-top:6px">
        <span class="qty"><button data-dec="${idx}">−</button><b>${i.qty}</b><button data-inc="${idx}">+</button></span>
        <b>${inr(p.price*i.qty)}</b></div>
      <button class="link" data-del="${idx}">Remove</button></div></div>`; }).join("");
  const t = totals(), s = settings();
  const away = s.freeDeliveryAbove > 0 && t.subtotal < s.freeDeliveryAbove
    ? `<div class="notice">Add ${inr(s.freeDeliveryAbove - t.subtotal)} more for FREE delivery 🚚</div>` : "";
  $("cartFoot").innerHTML = `${away}<div class="totals">
    <div class="row"><span>Subtotal</span><span>${inr(t.subtotal)}</span></div>
    <div class="row"><span>Delivery</span><span>${t.delivery===0?"FREE":inr(t.delivery)}</span></div>
    <div class="row grand"><span>Total</span><span>${inr(t.total)}</span></div></div>
    <button class="btn" id="checkoutBtn" style="width:100%">Proceed to Checkout →</button>`;
  document.querySelectorAll("[data-inc]").forEach(b=>b.onclick=()=>{cart[b.dataset.inc].qty=Math.min(10,cart[b.dataset.inc].qty+1);saveCart();renderCart();});
  document.querySelectorAll("[data-dec]").forEach(b=>b.onclick=()=>{const i=cart[b.dataset.dec];i.qty--;if(i.qty<1)cart.splice(b.dataset.dec,1);saveCart();renderCart();});
  document.querySelectorAll("[data-del]").forEach(b=>b.onclick=()=>{cart.splice(b.dataset.del,1);saveCart();renderCart();});
  $("checkoutBtn").onclick = openCheckout;
}
function openCheckout(){
  const t = totals();
  $("checkoutBody").innerHTML = `
    <h2>Checkout</h2><p class="small">Fill your delivery details and choose payment. Payment website par hi hoga; order details store ke WhatsApp par jayengi.</p>
    <label class="f">Full Name *</label><input class="f" id="cName" placeholder="Your full name">
    <label class="f">Mobile Number *</label><input class="f" id="cPhone" inputmode="tel" maxlength="13" placeholder="10-digit mobile number">
    <label class="f">Delivery Address *</label><textarea class="f" id="cAddr" rows="3" placeholder="House no, street, city, state"></textarea>
    <label class="f">PIN Code *</label><input class="f" id="cPin" inputmode="numeric" maxlength="6" placeholder="6-digit PIN code">
    <label class="f">Payment Method</label><select class="f" id="cPay"><option>UPI</option><option>Debit / Credit Card</option><option>Cash on Delivery</option></select><p class="small">Sample store: real payment nahi liya jata. Live store par payment website par hi complete hoga.</p><div class="totals">
      <div class="row"><span>Subtotal</span><span>${inr(t.subtotal)}</span></div>
      <div class="row"><span>Delivery</span><span>${t.delivery===0?"FREE":inr(t.delivery)}</span></div>
      <div class="row grand"><span>Total to Pay</span><span>${inr(t.total)}</span></div></div>
    <button class="btn" id="placeOrder" style="width:100%">Place Order &amp; Pay ${inr(t.total)}</button>`;
  $("cartOverlay").hidden = true; $("checkoutModal").hidden = false;
  $("placeOrder").onclick = placeOrder;
}
async function placeOrder(){
  const name=$("cName").value.trim(), phone=$("cPhone").value.replace(/\D/g,""),
        addr=$("cAddr").value.trim(), pin=$("cPin").value.trim();
  if (name.length<3) return toast("Please enter your full name.");
  if (!/^[6-9]\d{9}$/.test(phone.slice(-10))) return toast("Please enter a valid 10-digit mobile number.");
  if (addr.length<10) return toast("Please enter your full delivery address.");
  if (!/^\d{6}$/.test(pin)) return toast("Please enter a valid 6-digit PIN code.");
  const btn=$("placeOrder"); btn.disabled=true; btn.textContent="Placing your order...";
  const t=totals();
  let orderId="ORD"+Date.now().toString().slice(-8), total=t.total;
  try {
    const r=await fetch("/api/order",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({customer:{name,phone:phone.slice(-10),address:addr,pincode:pin},
        items:cart.map(i=>({id:i.id,size:i.size,qty:i.qty}))})});
    if (r.ok){ const d=await r.json(); if(d.orderId)orderId=d.orderId; if(d.total)total=d.total; }
  } catch(e){ /* keep local order id */ }
  showPayment({orderId,total,name,phone:phone.slice(-10),address:addr,pincode:pin,payment:document.getElementById("cPay")?document.getElementById("cPay").value:"UPI"});
}
function showPayment(o){
  const s=settings();
  const items=cart.map(i=>{const p=byId(i.id);return `• ${p?p.name:i.id} (${i.size}) x ${i.qty}`;}).join("\n");
  const msg=`New Order ${o.orderId}\n${items}\nTotal: ${inr(o.total)}\nPayment: ${o.payment} (website par)\nName: ${o.name}\nPhone: ${o.phone}\nAddress: ${o.address}, ${o.pincode}`;
  const wa=s.whatsapp?`https://wa.me/${s.whatsapp}?text=${encodeURIComponent(msg)}`:`https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`;
  $("checkoutBody").innerHTML=`<div class="success"><div class="big">🎉</div>
    <h2>Order Placed: ${esc(o.orderId)}</h2>
    <p>Total <b>${inr(o.total)}</b> • Payment: <b>${esc(o.payment)}</b></p>
    <p class="small" style="margin:10px 0">Payment website par hi hoga. Sample store me real payment nahi liya gaya. Neeche button dabate hi aapki saari details store ke WhatsApp number par chali jayengi, wahi se order complete hoga.</p>
    <a class="btn dark" target="_blank" rel="noopener" href="${wa}">Send Order Details on WhatsApp</a>
    <br><br><button class="btn ghost" data-close>Continue Shopping</button></div>`;
  cart=[];saveCart();renderCart();bindClose();
}
function bindClose(){
  document.querySelectorAll("[data-close]").forEach(b=>b.onclick=()=>{
    $("productModal").hidden=true;$("cartOverlay").hidden=true;$("checkoutModal").hidden=true;});
}
$("cartBtn").onclick=()=>{renderCart();$("cartOverlay").hidden=false;};
$("search").addEventListener("input",render);
$("sort").addEventListener("change",render);
document.querySelectorAll(".overlay").forEach(o=>o.addEventListener("click",e=>{if(e.target===o)o.hidden=true;}));
bindClose(); load();
