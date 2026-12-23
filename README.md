# Fashion Shopping Store — Setup Guide

A ready-to-use clothing store with a hidden admin panel, UPI QR payments
(the QR amount fills automatically for every order), and an orders list.

## What is inside

| File | Purpose |
|---|---|
| `index.html` | The public store customers see |
| `admin.html` | Hidden admin panel (not linked anywhere on the store) |
| `assets/` | Store design, code and the 40 starter products |
| `netlify/functions/api.mjs` | Backend: saves products, settings and orders |
| `netlify.toml`, `package.json` | Netlify configuration (do not delete) |

## Step 1 — Upload to GitHub

1. Unzip this file on your computer.
2. Create a new repository on GitHub (for example `fashion-store`).
3. Upload **all the unzipped files and folders** to the repository
   (upload the files, not the ZIP itself). `index.html` must be at the
   top level of the repository.

## Step 2 — Deploy on Netlify

1. In Netlify, click **Add new site → Import an existing project → GitHub**
   and select your repository.
2. Build settings are read automatically from `netlify.toml`.
   Leave the build command empty and publish directory as `.` if asked.
3. Click **Deploy**. Wait until the deploy finishes.

## Step 3 — Set your admin password (important)

The admin panel will not open until you do this:

1. In Netlify, open your site → **Site configuration → Environment variables**.
2. Click **Add a variable**:
   - Key: `ADMIN_PASSWORD`
   - Value: your own strong password (only you should know it)
3. Go to **Deploys → Trigger deploy → Deploy site** so the password takes effect.

## Step 4 — Open the admin panel and set your UPI ID

1. Open `https://your-site-name.netlify.app/admin.html`
   (type this address yourself — there is no admin button on the store,
   so customers never see it).
2. Log in with your `ADMIN_PASSWORD`.
3. Go to **Store & UPI Settings** and fill:
   - Store name, tagline and announcement
   - **UPI ID** (example: `yourname@okhdfcbank`) and payee name
   - WhatsApp number with country code (example: `919876543210`)
   - Delivery charge and free-delivery limit
4. Scan the test QR on that page to confirm your UPI ID is correct.
5. Press **Save All Changes**.

## Step 5 — Edit products

In **Products** you can change every product's name, category, price, MRP,
stock, sizes, badge, description and photo. Paste any image link in
**Image URL** to show a real photo instead of the emoji. You can also add,
duplicate, hide (uncheck *Visible*) or delete products.
Always press **Save All Changes** — saved changes go live for all customers
immediately and stay saved even after redeploys (they are stored in
Netlify Blobs, not in the code).

## How orders and payment work

1. A customer adds products to the cart and fills delivery details.
2. A QR code is generated automatically with the **exact order total** and
   your UPI ID. The customer scans it with GPay / PhonePe / Paytm, or taps
   **Pay in UPI App** on their phone.
3. After paying, the customer taps **I Have Paid**. The order appears in
   **Admin → Orders** as *Payment claimed - verify*.
4. **Always verify the money in your UPI app or bank account before
   dispatching.** UPI QR payment cannot be confirmed automatically by the
   website. Then update the order status (Paid / Shipped / Delivered).

## Good to know

- Keep your admin password private. Anyone with it can change prices and
  your UPI ID.
- Do not share the `/admin.html` link with customers.
- The 40 starter products are samples — replace names, prices and photos
  with your real products before sharing the store link.
- If you change code files later, push to Git
- Hub and Netlify redeploys
  automatically. Your saved products, settings and orders are not lost.
