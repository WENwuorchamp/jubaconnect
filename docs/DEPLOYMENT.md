# JubaConnect – Deployment & Operations Guide

## Recommended Production Topology

| Component | Recommended Target | Notes |
| :--- | :--- | :--- |
| **Frontend (Next.js)** | Vercel / Cloudflare / Docker | Set `NEXT_PUBLIC_API_URL=https://api.yourdomain.com/api/v1` |
| **Backend (Express + Socket.IO)** | Render / Railway / Ubuntu VPS | Run behind Nginx/Caddy with TLS (HTTPS) |
| **Database** | Managed PostgreSQL 16 with PostGIS | Enable automated daily backups + point-in-time recovery |
| **Cache / Queues** | Managed Redis 7 | Used for rate-limit store, caching, and background jobs |
| **Object Storage** | Cloudinary or S3-compatible bucket | Set `STORAGE_PROVIDER=cloudinary` and `CLOUDINARY_URL` |
| **Mobile App (Android-first)** | Expo EAS Build (`eas build -p android`) | Point `EXPO_PUBLIC_API_URL` to production HTTPS API |

## Pre-Production Security Checklist

1. Replace `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` with 64-byte cryptographically random secrets.
2. Set `NODE_ENV=production` and restrict `CORS_ORIGINS` strictly to your HTTPS web/mobile origins.
3. Enforce HTTPS with HSTS at the reverse proxy / CDN edge.
4. Remove or disable all seeded `[DEMO]` records and demo accounts before public launch.
5. Verify and approve all `EmergencyContact` records and `GovernmentInstitution` accounts via an authorized `ADMIN` account before setting `isPublished = true`.
6. Configure webhook signature verification (`PAYMENT_WEBHOOK_SECRET`) before enabling live mobile-money or card gateways. Never log or persist raw card numbers.
