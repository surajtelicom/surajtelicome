// Store backend for Netlify.
// Data (products, settings, orders) is saved in Netlify Blobs, so admin
// changes are live for every customer and survive redeploys.
// The admin password comes from the ADMIN_PASSWORD environment variable.
import seed from "./seed.js";

let memory = null; // fallback only when Blobs is unavailable (local preview)
let blobStore = null, blobTried = false;

async function store() {
  if (blobTried) return blobStore;
  blobTried = true;
  try {
    const { getStore } = await import("@netlify/blobs");
    blobStore = getStore({ name: "fashion-store", consistency: "strong" });
    await blobStore.get("__ping__"); // throws outside Netlify
  } catch (e) { blobStore = null; }
  return blobStore;
}
async function readData() {
  const s = await store();
  if (s) {
    const d = await s.get("data", { type: "json" });
    if (d && d.products) return { data: d, storage: "blobs" };
    return { data: structuredClone(seed), storage: "blobs" };
  }
  if (!memory) memory = { data: structuredClone(seed), orders: [] };
  return { data: memory.data, storage: "memory" };
}
async function writeData(data) {
  const s = await store();
  if (s) { await s.setJSON("data", data); return "blobs"; }
  if (!memory) memory = { data: structuredClone(seed), orders: [] };
  memory.data = data; return "memory";
}
async function readOrders() {
  const s = await store();
  if (s) return (await s.get("orders", { type: "json" })) || [];
  if (!memory) memory = { data: structuredClone(seed), orders: [] };
  return memory.orders;
}
async function writeOrders(orders) {
  const s = await store();
  if (s) { await s.setJSON("orders", orders.slice(0, 300)); return; }
  if (!memory) memory = { data: structuredClone(seed), orders: [] };
  memory.orders = orders.slice(0, 300);
}
const json = (obj, status = 200) => new Response(JSON.stringify(obj),
  { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

function checkPassword(body) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) return "ADMIN_PASSWORD is not set. In Netlify go to Site configuration > Environment variables, add ADMIN_PASSWORD with your chosen password, then redeploy the site.";
  if (!body || body.password !== expected) return "Wrong admin password.";
  return null;
}
const str = (v, max = 300) => String(v ?? "").slice(0, max);
const num = v => Math.max(0, Math.min(10000000, Number(v) || 0));
function sanitize(data) {
  const s = data.settings || {};
  return {
    settings: {
      storeName: str(s.storeName, 80), tagline: str(s.tagline, 160),
      announcement: str(s.announcement, 160), upiId: str(s.upiId, 80).trim(),
      payeeName: str(s.payeeName, 80), whatsapp: str(s.whatsapp, 20).replace(/\D/g, ""),
      deliveryCharge: num(s.deliveryCharge), freeDeliveryAbove: num(s.freeDeliveryAbove)
    },
    products: (Array.isArray(data.products) ? data.products : []).slice(0, 500).map((p, i) => ({
      id: str(p.id, 40) || "p" + i, name: str(p.name, 120), category: str(p.category, 60),
      price: num(p.price), mrp: num(p.mrp), stock: Math.floor(num(p.stock)),
      emoji: str(p.emoji, 8) || "👕", hue: Math.floor(num(p.hue)) % 360,
      badge: str(p.badge, 30), sizes: str(p.sizes, 120), image: str(p.image, 600),
      description: str(p.description, 600), active: p.active !== false
    })).filter(p => p.name && p.price > 0)
  };
}

export default async (req) => {
  const action = new URL(req.url).pathname.split("/").filter(Boolean).pop();
  try {
    if (req.method === "GET" && action === "store") {
      const { data, storage } = await readData();
      return json({ ...data, storage });
    }
    if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);
    const body = await req.json().catch(() => ({}));

    if (action === "login") {
      const err = checkPassword(body);
      return err ? json({ error: err }, 401) : json({ ok: true });
    }
    if (action === "save") {
      const err = checkPassword(body);
      if (err) return json({ error: err }, 401);
      if (!body.data || !Array.isArray(body.data.products))
        return json({ error: "Invalid store data." }, 400);
      const storage = await writeData(sanitize(body.data));
      return json({ ok: true, storage });
    }
    if (action === "order") {
      const { data } = await readData();
      const c = body.customer || {};
      const name = str(c.name, 80).trim(), phone = str(c.phone, 15).replace(/\D/g, "").slice(-10);
      const address = str(c.address, 400).trim(), pincode = str(c.pincode, 6).trim();
      if (name.length < 3 || !/^[6-9]\d{9}$/.test(phone) || address.length < 10 || !/^\d{6}$/.test(pincode))
        return json({ error: "Please fill valid delivery details." }, 400);
      const items = [];
      let subtotal = 0;
      for (const i of (Array.isArray(body.items) ? body.items : []).slice(0, 50)) {
        const p = data.products.find(x => x.id === i.id && x.active !== false);
        if (!p) continue;
        const qty = Math.max(1, Math.min(10, Math.floor(Number(i.qty) || 1)));
        items.push({ id: p.id, name: p.name, size: str(i.size, 30), qty, price: p.price });
        subtotal += p.price * qty;
      }
      if (!items.length) return json({ error: "Your cart is empty." }, 400);
      const s = data.settings;
      const delivery = s.freeDeliveryAbove > 0 && subtotal >= s.freeDeliveryAbove
        ? 0 : Number(s.deliveryCharge || 0);
      const order = {
        orderId: "ORD" + Date.now().toString().slice(-8),
        createdAt: new Date().toISOString(), status: "Payment pending",
        customer: { name, phone, address, pincode },
        items, subtotal, delivery, total: subtotal + delivery
      };
      const orders = await readOrders();
      orders.unshift(order);
      await writeOrders(orders);
      return json({ ok: true, orderId: order.orderId, total: order.total });
    }
    if (action === "order-paid") {
      const orders = await readOrders();
      const o = orders.find(x => x.orderId === body.orderId);
      if (o && o.status === "Payment pending") {
        o.status = "Payment claimed - verify";
        await writeOrders(orders);
      }
      return json({ ok: true });
    }
    if (action === "orders" || action === "order-status") {
      const err = checkPassword(body);
      if (err) return json({ error: err }, 401);
      const orders = await readOrders();
      if (action === "orders") return json({ orders });
      const o = orders.find(x => x.orderId === body.orderId);
      if (o) { o.status = str(body.status, 60); await writeOrders(orders); }
      return json({ ok: true });
    }
    return json({ error: "Unknown action." }, 404);
  } catch (e) {
    return json({ error: "Server error: " + (e && e.message ? e.message : "unknown") }, 500);
  }
};
