# Deploying JubaConnect Full-Stack on Render.com (Step-by-Step)

This guide deploys **all 3 tiers** of JubaConnect on Render over HTTPS:
1. **PostgreSQL Database** (`jubaconnect-db`)
2. **Backend REST + Socket.IO API** (`jubaconnect-api`)
3. **Frontend Next.js Web App** (`jubaconnect-web`)

---

## Step 1: Push Your Project to GitHub (from Kali Linux)

```bash
cd ~/jubaconnect
git init
git add .
git commit -m "JubaConnect Full-Stack Smart City Platform"
git branch -M main
# Create a new empty repo on github.com, then link and push:
git remote add origin https://github.com/YOUR_USERNAME/jubaconnect.git
git push -u origin main
```

*(Note: `.gitignore` already excludes `.env`, `.env.local`, and `node_modules/`, so no local secrets are ever pushed to GitHub.)*

---

## Step 2: One-Click Deploy via `render.yaml` Blueprint

1. Sign in to [https://dashboard.render.com](https://dashboard.render.com).
2. Click **New +** → **Blueprint**.
3. Connect your GitHub `jubaconnect` repository.
4. Render automatically reads `render.yaml` and prompts you for the 3 public URL variables:
   - On **`jubaconnect-api`**:
     - `FRONTEND_URL` = `https://jubaconnect-web.onrender.com` *(or your custom domain)*
     - `CORS_ORIGINS` = `https://jubaconnect-web.onrender.com`
   - On **`jubaconnect-web`**:
     - `NEXT_PUBLIC_API_URL` = `https://jubaconnect-api.onrender.com/api/v1`
5. Click **Apply**! Render will automatically:
   - Provision PostgreSQL (`jubaconnect-db`)
   - Generate strong random `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET`
   - Run `npx prisma migrate deploy` to create all 48 PostgreSQL tables
   - Build & start both the Express API and Next.js frontend with automatic HTTPS!

*(After `jubaconnect-api` finishes deploying, verify `https://jubaconnect-api.onrender.com/api/v1/health` returns `{"success":true,"data":{"database":"connected",...}}`.)*

---

## Step 3: Bootstrap Clean Real Production Data (ZERO Demo Listings!)

Once `jubaconnect-api` is live, open **Render Dashboard → `jubaconnect-api` → Shell** (or connect locally with your Render `External Database URL`) and run:

```bash
ADMIN_EMAIL="admin@yourdomain.com" ADMIN_PASSWORD="YourStrongPassword2026!" npm run prisma:seed:prod
```

This creates:
- Juba City + 12 real Juba Neighbourhoods
- All 25 City Service Categories + Subcategories + 6 Product Categories
- **Your real Super Admin account**
- **ZERO demo users and ZERO demo listings!**

---

## Step 4: Add Real Juba Businesses Instead of Demo Listings

1. **Option A — Business Self-Registration (Scalable):**
   - Any real hotel, clinic, restaurant, driver, shop, or technician opens `https://jubaconnect-web.onrender.com/auth/register?role=BUSINESS_OWNER` (or `?role=SERVICE_PROVIDER`).
   - They open **Provider Studio (`/provider`)** to:
     - Register their real business profile, address, neighbourhood, and click **Use Current GPS** to pin their exact location on `/map`.
     - Upload real service photos (JPG/PNG/WebP) and publish live **Services**, **Marketplace Products**, and **Job Openings** (`isDemo: false` automatically!).
     - Upload their real registration certificate / ID under **Request Official Verification**.
   - You sign in as **Super Admin** at `/dashboard` and click **Approve** in the **Verification Queue** — they instantly receive the verified blue badge!

2. **Option B — Admin-Assisted Onboarding:**
   - Sign in as your **Super Admin** account, open `/provider`, add real Juba businesses you've personally verified, pin their real GPS coordinates, publish their real services with photos, and verify official Juba emergency numbers in `/dashboard`.

---

## Important Production Tip for File Uploads on Render
Render's free filesystem is ephemeral (files in `backend/uploads/` reset on redeploy). Before onboarding hundreds of real businesses, either:
- Attach a **Render Persistent Disk** mounted at `/opt/render/project/src/backend/uploads`, **or**
- Set `STORAGE_PROVIDER=cloudinary` and add your free `CLOUDINARY_URL` to store all uploaded business photos & PDFs permanently on a global CDN.
