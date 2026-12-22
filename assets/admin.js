"use strict";
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const inr=n=>"₹"+Number(n||0).toLocaleString("en-IN");
let password=sessionStorage.getItem("adminPassword")||"";
let DATA=structuredClone(window.DEFAULT_DATA);
function toast(m){const t=$("toast");t.textContent=m;t.hidden=false;setTimeout(()=>t.hidden=true,2800);}
function msg(html,ok){$("msg").innerHTML=html?`<div class="${ok?"ok":"err"}">${html}</div>`:"";}
async function api(path,body){
  const r=await fetch(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body||{})});
  let d={}; try{d=await r.json();}catch(e){}
  if(!r.ok) throw new Error(d.error||("Request failed ("+r.status+"). Is the site deployed on Netlify with ADMIN_PASSWORD set?"));
  return d;
}
async function login(){
  password=$("password").value.trim();
  if(!password) return;
  $("loginBtn").disabled=true;$("loginBtn").textContent="Checking...";
  try{
    await api("/api/login",{password});
    sessionStorage.setItem("adminPassword",password);
    await loadData(); showDash();
  }catch(e){
    $("loginMsg").innerHTML=`<div class="err">${esc(e.message)}</div>`;
  }finally{$("loginBtn").disabled=false;$("loginBtn").textContent="Login";}
}
async function loadData(){
  const r=await fetch("/api/store",{cache:"no-store"});
  if(r.ok){const d=await r.json(); if(d&&d.products)DATA=d;
    if(d.storage==="memory") msg("⚠️ Warning: permanent storage is not connected, so saved changes may be lost. Deploy on Netlify (not just opening the file) to fix this.");
  }
}
function showDash(){
  $("loginBox").hidden=true;$("dash").hidden=false;$("savebar").hidden=false;
  renderSettings();renderProducts();
}
const SETTING_FIELDS=[
 ["storeName","Store Name","text","e.g. StyleKart Fashion"],
 ["tagline","Tagline","text","Shown on the home page banner"],
 ["announcement","Top Announcement Bar","text","e.g. Free delivery above ₹999"],
 ["upiId","UPI ID (for payments) *","text","e.g. yourname@okhdfcbank"],
 ["payeeName","Payee Name (shown in UPI app)","text","e.g. StyleKart Fashion"],
 ["whatsapp","WhatsApp Number (with country code)","text","e.g. 919876543210"],
 ["deliveryCharge","Delivery Charge (₹)","number","e.g. 49"],
 ["freeDeliveryAbove","Free Delivery Above (₹, 0 = never)","number","e.g. 999"]];
function renderSettings(){
  $("settingsForm").innerHTML=SETTING_FIELDS.map(([k,label,type,ph])=>`
    <div><label class="f">${label}</label>
    <input class="f" data-set="${k}" type="${type}" placeholder="${esc(ph)}" value="${esc(DATA.settings[k]??"")}"></div>`).join("");
  document.querySelectorAll("[data-set]").forEach(i=>i.oninput=()=>{
    DATA.settings[i.dataset.set]=i.type==="number"?Number(i.value||0):i.value.trim();
    renderTestQr();
  });
  renderTestQr();
}
function renderTestQr(){
  const s=DATA.settings,box=$("testQr");box.innerHTML="";
  if(!s.upiId){$("testUpi").textContent="No UPI ID entered yet";return;}
  $("testUpi").textContent=s.upiId;
  const q=new URLSearchParams({pa:s.upiId,pn:s.payeeName||s.storeName||"Store",am:"1.00",cu:"INR",tn:"UPI test"});
  try{new QRCode(box,{text:"upi://pay?"+q.toString(),width:190,height:190,correctLevel:QRCode.CorrectLevel.M});}
  catch(e){box.textContent="QR library could not load.";}
}
const PFIELDS=[
 ["name","Product Name","text"],["category","Category","text"],
 ["price","Selling Price (₹)","number"],["mrp","MRP (₹)","number"],
 ["stock","Stock","number"],["emoji","Emoji (if no photo)","text"],
 ["badge","Badge (e.g. Bestseller)","text"],["sizes","Sizes (comma separated)","text"],
 ["image","Image URL (photo link)","text"],["description","Description","text"]];
function renderProducts(){
  const q=($("pSearch").value||"").toLowerCase();
  $("pCount").textContent=DATA.products.length;
  $("productList").innerHTML=DATA.products.map((p,idx)=>{
    if(q&&!(p.name+" "+p.category).toLowerCase().includes(q))return"";
    return `<div class="prow">
    <div class="top"><div class="thumb2" style="background:linear-gradient(140deg,hsl(${p.hue||220} 80% 88%),hsl(${(p.hue||220)+40} 80% 74%))">${esc(p.emoji||"👕")}</div>
    <div style="flex:1"><b>${esc(p.name)}</b><div class="small">${esc(p.category)} · ${inr(p.price)} · Stock: ${esc(p.stock)}</div></div>
    <label class="small"><input type="checkbox" data-active="${idx}" ${p.active!==false?"checked":""}> Visible</label>
    <button class="btn ghost" data-dup="${idx}">Duplicate</button>
    <button class="btn ghost" data-del="${idx}" style="color:var(--acc)">Delete</button></div>
    <div class="fields">${PFIELDS.map(([k,label,type])=>`
      <div><label class="f">${label}</label>
      <input class="f" data-p="${idx}" data-k="${k}" type="${type}" value="${esc(p[k]??"")}"></div>`).join("")}
    </div></div>`;}).join("")||`<p class="empty">No product matches your search.</p>`;
  document.querySelectorAll("[data-p]").forEach(i=>i.oninput=()=>{
    const p=DATA.products[Number(i.dataset.p)];
    p[i.dataset.k]=i.type==="number"?Number(i.value||0):i.value;
  });
  document.querySelectorAll("[data-active]").forEach(c=>c.onchange=()=>{
    DATA.products[Number(c.dataset.active)].active=c.checked;});
  document.querySelectorAll("[data-del]").forEach(b=>b.onclick=()=>{
    if(confirm("Delete this product?")){DATA.products.splice(Number(b.dataset.del),1);renderProducts();}});
  document.querySelectorAll("[data-dup]").forEach(b=>b.onclick=()=>{
    const copy=structuredClone(DATA.products[Number(b.dataset.dup)]);
    copy.id="p"+Date.now();copy.name+=" (Copy)";DATA.products.unshift(copy);renderProducts();});
}
$("pSearch").addEventListener("input",renderProducts);
$("addProduct").onclick=()=>{
  DATA.products.unshift({id:"p"+Date.now(),name:"New Product",category:"Men",price:499,mrp:999,
    stock:25,emoji:"👕",hue:Math.floor(Math.random()*360),badge:"New",sizes:"S,M,L,XL",
    image:"",description:"Premium quality product with a comfortable fit.",active:true});
  $("pSearch").value="";renderProducts();window.scrollTo({top:0,behavior:"smooth"});
  toast("New product added — edit it, then Save.");
};
async function save(){
  const bad=DATA.products.find(p=>!String(p.name).trim()||Number(p.price)<=0);
  if(bad)return msg("Every product needs a name and a price above ₹0. Please fix: "+esc(bad.name||"(unnamed product)"));
  if(DATA.settings.upiId&&!/^[\w.\-]{2,}@[a-zA-Z]{2,}/.test(DATA.settings.upiId))
    return msg("The UPI ID looks incorrect. It should look like yourname@okhdfcbank or 9876543210@paytm.");
  $("saveBtn").disabled=true;$("saveBtn").textContent="Saving...";
  try{
    const d=await api("/api/save",{password,data:DATA});
    msg("✅ Saved! Your changes are now live for all customers."+
      (d.storage==="memory"?" ⚠️ But permanent storage is not connected — deploy on Netlify so changes are not lost.":""),true);
    toast("Saved ✅");
  }catch(e){msg(esc(e.message));}
  finally{$("saveBtn").disabled=false;$("saveBtn").textContent="💾 Save All Changes";}
}
$("saveBtn").onclick=save;
const STATUSES=["Payment pending","Payment claimed - verify","Paid / Confirmed","Shipped","Delivered","Cancelled"];
async function loadOrders(){
  $("orderList").innerHTML="<p class='small'>Loading orders...</p>";
  try{
    const d=await api("/api/orders",{password});
    if(!d.orders.length){$("orderList").innerHTML="<p class='empty'>No orders yet. 🧾</p>";return;}
    $("orderList").innerHTML=d.orders.map(o=>`<div class="order">
      <div class="row"><b>${esc(o.orderId)}</b><b>${inr(o.total)}</b></div>
      <div class="small">${esc(new Date(o.createdAt).toLocaleString("en-IN"))}</div>
      <p style="margin:8px 0">${o.items.map(i=>`• ${esc(i.name)} (${esc(i.size)}) x ${i.qty} — ${inr(i.price*i.qty)}`).join("<br>")}</p>
      <p class="small">Subtotal ${inr(o.subtotal)} · Delivery ${o.delivery===0?"FREE":inr(o.delivery)}</p>
      <p style="margin:8px 0"><b>${esc(o.customer.name)}</b> · 📞 ${esc(o.customer.phone)}<br>
      <span class="small">${esc(o.customer.address)} — ${esc(o.customer.pincode)}</span></p>
      <div class="row"><select class="f" style="max-width:280px" data-status="${esc(o.orderId)}">
        ${STATUSES.map(s=>`<option ${s===o.status?"selected":""}>${s}</option>`).join("")}</select>
      <a class="btn ghost" target="_blank" rel="noopener" href="https://wa.me/91${esc(o.customer.phone)}">WhatsApp Customer</a></div>
    </div>`).join("");
    document.querySelectorAll("[data-status]").forEach(sel=>sel.onchange=async()=>{
      try{await api("/api/order-status",{password,orderId:sel.dataset.status,status:sel.value});
        toast("Order status updated ✅");}catch(e){msg(esc(e.message));}
    });
  }catch(e){$("orderList").innerHTML=`<div class="err">${esc(e.message)}</div>`;}
}
$("refreshOrders").onclick=loadOrders;
document.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>{
  document.querySelectorAll("[data-tab]").forEach(x=>x.classList.toggle("on",x===b));
  ["products","settings","orders"].forEach(t=>$("tab-"+t).hidden=t!==b.dataset.tab);
  if(b.dataset.tab==="orders")loadOrders();
});
$("loginBtn").onclick=login;
$("password").addEventListener("keydown",e=>{if(e.key==="Enter")login();});
$("logoutBtn").onclick=()=>{sessionStorage.removeItem("adminPassword");location.reload();};
if(password){$("password").value=password;login();}
