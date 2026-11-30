# Switching JubaConnect from Demo Mode to Real Production Data

JubaConnect is already a working full-stack platform (Next.js + Express + PostgreSQL/PostGIS + Socket.IO). Follow these steps to transition from `[DEMO]` test records to real Juba businesses, residents, and live operations.

---

## Step 1: Purge Demo Data & Create Your Real Super Admin

```bash
cd ~/jubaconnect

# 1. Preview what demo records will be removed (safe dry-run)
npm run db:purge-demo:preview

# 2. Remove ONLY [DEMO] records (keeps Juba City, 12 neighbourhoods, and all 25 categories)
npm run db:purge-demo

# 3. Bootstrap your real Super Admin account (replace email & password with your own!)
ADMIN_EMAIL="admin@yourdomain.com" ADMIN_PASSWORD="UseAStrongUniquePassword2026!" npm run db:seed:prod
```

*(Note: After purging demo data, remove or hide the demo quick-fill card on `frontend/src/app/auth/login/page.tsx` before launching publicly.)*

---

## Step 2: Configure Real Production Secrets (`backend/.env`)

Generate strong 64-character JWT secrets on Kali Linux:
```bash
openssl rand -hex 32
openssl rand -hex 32
```
Update `backend/.env`:
- `NODE_ENV=production`
- `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET` (your generated 64-char hex keys)
- `CORS_ORIGINS=https://jubaconnect.yourdomain.com`
- `DATABASE_URL` pointing to your managed PostgreSQL + PostGIS instance
- Optional external adapters as you acquire real credentials:
  - `CLOUDINARY_URL` (`STORAGE_PROVIDER=cloudinary`) for real business/product photo uploads
  - `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` for real email verification & password resets
  - `AI_PROVIDER=openai` (or `gemini`) + `AI_API_KEY` for live Juba AI Assistant RAG
  - `PAYMENT_PROVIDERS_ENABLED` + `PAYMENT_WEBHOOK_SECRET` when signing an agreement with a South Sudan mobile-money or card gateway

---

## Step 3: Onboard Real Juba Businesses & Providers

1. **Real Business Owners** register at `/auth/register?role=BUSINESS_OWNER` (or you onboard them via `/provider`):
   - Enter real business name, verified Juba street address & neighbourhood.
   - Click **Use Current GPS** while at the business (or enter verified latitude/longitude) so they appear on `/map`.
   - Publish real services, rooms, menus, products, or job postings.
   - Submit real South Sudan registration certificates for verification.
2. **You (Super Admin)** sign in at `/dashboard`:
   - Review and **Approve** verified businesses & independent providers in the **Verification Queue**.
   - Verify and publish **official Juba emergency contacts** (Police, Ambulance, Fire, Hospitals) via `PATCH /api/v1/admin/emergency/:id` only after confirming the active numbers directly.
   - Only mark a `GovernmentInstitution` as `isOfficiallyAuthorized = true` after receiving written authorization from that institution.

---

## Step 4: Deploy Live Over HTTPS

- **Frontend:** Deploy `frontend/` to Vercel / Netlify / VPS (`NEXT_PUBLIC_API_URL=https://api.yourdomain.com/api/v1`).
- **Backend:** Deploy `backend/` (`npm run build && npm start`) behind Nginx/Caddy with Let's Encrypt HTTPS on a VPS, Render, or Railway.
- **Database:** Managed PostgreSQL 16 + PostGIS with automated daily backups.
- **Android App:** Build `mobile/` with Expo EAS (`eas build -p android`) pointing to your live HTTPS API.
