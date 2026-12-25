# AM — Online Food Ordering System

A modern, mobile-friendly, **Render-deployable** online food ordering web application built with **HTML, Tailwind CSS, Vanilla JS, Node.js (Express 5), and SQLite (`sql.js`)**.

---

## Key Features

- **Brand Identity**: Custom **AM (Artisan Meals)** SVG monogram logo & favicon.
- **Theme**: **Light theme by default** with a zero-flash **Light / Dark mode toggle** persisted in `localStorage`.
- **Smooth UI/UX & Animations**: Scroll reveal transitions, hero floating badges, card zoom/lift effects, slide-over cart drawer with free-delivery progress bar, badge bounce, animated order stepper, and toast notifications.
- **User Accounts (SHA-256)**:
  - Registration fields: **Name**, **Email**, **Contact No. (MAX 10 digits, validated on both frontend & backend)**, **Address**, and **Password (salted SHA-256 hashed via Node `crypto` + verified with `timingSafeEqual`)**.
- **Admin Dashboard (`/admin`)**:
  - Default credentials:
    - **Email**: `admin@gmail.com`
    - **Password**: `Admin@123`
  - **Add / Delete Categories**
  - **Add / Edit Price / Toggle Availability / Delete Menu Items**
  - **Add / Toggle / Delete Discount Coupons** (`percent` or `flat`, minimum order, max cap, expiry date)
  - **View Orders & Update Fulfillment Status** (`Pending` → `Preparing` → `Out for Delivery` → `Delivered` / `Cancelled`)
  - **Place Orders (Admin POS)**: Create orders for walk-in, phone, or existing customers with live coupon & bill calculation.
- **SEO & Technical Blogs (`/blogs`)**:
  - Unique `title`, `meta description`, `meta keywords`, Open Graph & Twitter cards, canonical links, JSON-LD (`Restaurant`, `Blog`, `BlogPosting`, `BreadcrumbList`).
  - Dynamic `/sitemap.xml` and `/robots.txt`.
  - **3 Technical Blog Articles** with cover visuals served server-side at `/blogs/:slug` so Googlebot & Bingbot index full HTML immediately:
    1. *How We Built a Blazing-Fast Online Food Ordering System with Node.js & SQLite*
    2. *Technical SEO Playbook: Ranking Your Online Food Ordering Website on Google & Bing*
    3. *Designing a Mobile-First Light & Dark Food Ordering UI with Tailwind CSS*

---

## Local Setup

```bash
npm install
npm start
```

Open:
- Storefront: `http://localhost:3000`
- Technical Blogs: `http://localhost:3000/blogs`
- Customer Orders: `http://localhost:3000/orders`
- Admin Dashboard: `http://localhost:3000/admin`

If you modify Tailwind utility classes inside HTML/JS, rebuild the minified stylesheet:

```bash
npm run build:css
```

*(Compiled `public/css/output.css` is prebuilt so Render deployments work cleanly without extra build steps.)*

---

## Deploying to Vercel

This project includes [vercel.json](vercel.json), a serverless entrypoint (`api/index.js`), automatic `/tmp/am.sqlite` fallback when `VERCEL` is set, bundled `sql-wasm.wasm`, and stateless HMAC-SHA256 signed HttpOnly cookie sessions (`server/session.js`).

1. Push your repo to GitHub:
   ```bash
   git branch -M main
   git remote add origin https://github.com/<your-username>/<repo-name>.git
   git push -u origin main
   ```
2. Go to [vercel.com/new](https://vercel.com/new) and import your repository.
3. Add **Environment Variables** in Vercel Project Settings:
   - `NODE_ENV` = `production`
   - `SESSION_SECRET` = *(a long random string so all serverless instances verify the same login cookies)*
   - *(Optional)* `SITE_URL` = `https://your-project.vercel.app` (for canonical URLs and `sitemap.xml`)
4. Click **Deploy**.

> **Important Note on Vercel Data Persistence:** Vercel serverless functions use an ephemeral `/tmp` filesystem, so newly created orders/users/items work for the active warm instance and reset on cold starts/redeploys. For permanent production data on Vercel, migrate SQLite to a hosted DB (e.g., **Turso/LibSQL**, **Neon Postgres**, or **Supabase**) — or deploy to **Render** below with a Persistent Disk.

---

## Deploying to Render

This repository includes a ready-to-use `render.yaml` Blueprint.

1. Push this project to a GitHub or GitLab repository.
2. In **Render Dashboard**, click **New → Blueprint** (or **New → Web Service**).
3. Connect your repository. Render automatically detects:
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/api/health`
   - **Environment Variables**: `NODE_ENV=production`, auto-generated `SESSION_SECRET`, `DB_PATH=./data/am.sqlite`
4. Click **Apply / Deploy Web Service**.

> **Data Persistence Tip**: Render's Free tier uses an ephemeral filesystem (restarts reset SQLite data back to the seeded state). For permanent production order storage on Render, upgrade to a Starter plan and attach a **Persistent Disk** mounted at `/opt/render/project/src/data` (or point `DB_PATH` to your disk mount path).

---

## First-Month SEO Checklist (Google & Bing)

No website can guarantee a #1 search ranking within 30 days, because search engines weigh domain age, backlinks, competition, and local authority. To give AM the strongest possible start right after deploying to Render:

1. **Attach a custom domain** (e.g., `amartisanmeals.com`) and set `SITE_URL=https://yourdomain.com` in Render env vars so `sitemap.xml`, `robots.txt`, and canonical tags emit your production domain.
2. **Google Search Console**: Verify domain ownership, submit `https://yourdomain.com/sitemap.xml`, and click **Request Indexing** on `/`, `/blogs`, and each `/blogs/:slug` URL.
3. **Bing Webmaster Tools**: Import your verified site directly from Google Search Console and confirm sitemap indexing.
4. **Google Business Profile & Local Citations**: List your brand name, address, and website link for local food delivery searches.
5. **Keep Publishing**: Add 1–2 fresh blog posts per week answering real customer and technical search queries.
