# JubaConnect – System Architecture & Technical Blueprint

**Platform:** JubaConnect – The All-in-One Smart City Platform  
**Primary City:** Juba City, South Sudan (multi-city extensible via `City` entity)  
**Slogan:** One City. One Platform. Every Service.

---

## 1. High-Level System Architecture

```mermaid
flowchart TB
    subgraph Clients["Client Layer"]
        WEB["Next.js Web App (SSR/CSR)\nReact + TypeScript + Tailwind"]
        MOB["Expo React Native App\nAndroid-first / iOS-ready"]
        ADM["Admin & Institutional Portal\nRBAC Protected"]
    end

    subgraph Edge["API Gateway & Security"]
        CORS["CORS + Helmet + Rate Limiter"]
        AUTH["JWT Auth + RBAC Guard"]
        WS["Socket.IO Real-Time Gateway"]
    end

    subgraph Core["Backend Services (Node.js + Express + TypeScript)"]
        S_AUTH["Auth & Identity Module"]
        S_DIR["City Directory & Search Module"]
        S_BOOK["Universal Booking Engine"]
        S_MKT["Marketplace & Food Orders"]
        S_TRANS["Transport & Mobility"]
        S_CIVIC["Gov, Emergency & City Reports"]
        S_PAY["Configurable Payment Adapter"]
        S_AI["Juba AI Assistant (RAG)"]
        S_ADM["Admin & Analytics"]
    end

    subgraph Data["Data & Infrastructure Layer"]
        PG[("PostgreSQL 16 + PostGIS\nPrisma ORM")]
        RD[("Redis 7\nCache, Sessions & Queues")]
        OBJ["Object Storage Adapter\n(Cloudinary / S3 / Local Fallback)"]
    end

    subgraph External["Configurable External Integrations"]
        MAPS["Maps Adapter\n(OpenStreetMap / Google Maps)"]
        PAY["Payment Providers\n(Cash / Bank / Mobile Money / Gateway)"]
        MSG["Notification Channels\n(SMTP Email / SMS / Push)"]
        LLM["AI Provider Adapter\n(OpenAI / Gemini / Local DB Search)"]
    end

    WEB & MOB & ADM --> CORS --> AUTH --> Core
    WEB & MOB --> WS --> Core
    Core --> PG & RD & OBJ
    S_DIR & S_TRANS --> MAPS
    S_PAY --> PAY
    S_CIVIC & S_BOOK --> MSG
    S_AI --> LLM
```

---

## 2. Multi-City Scalability Design

Every location-scoped entity (`Neighbourhood`, `ServiceLocation`, `Business`, `Property`, `Event`, `CityReport`, `GovernmentInstitution`, `EmergencyContact`, `PublicAnnouncement`) references a `City` record (seeded with **Juba, Central Equatoria, South Sudan**). Expanding JubaConnect to Wau, Malakal, Bor, Yei, or Torit requires only inserting new `City` and `Neighbourhood` records—no code or schema rewrite.

---

## 3. External APIs & Configurable Adapters

All external services follow an **Adapter Pattern** with environment-driven activation and clean manual/local fallbacks when API keys are not yet configured:

| Capability | Primary Provider | Fallback / Local Mode | Environment Variables |
| :--- | :--- | :--- | :--- |
| **Maps & Geocoding** | OpenStreetMap / Leaflet (zero key needed) or Google Maps | Neighbourhood & address filter; never fabricates coordinates | `MAPS_PROVIDER`, `GOOGLE_MAPS_API_KEY` |
| **Payments** | Configurable Webhook Adapters (Mobile Money, Card Gateway) | Cash on Delivery / Bank Transfer with manual receipt verification | `PAYMENT_PROVIDERS_ENABLED`, `PAYMENT_WEBHOOK_SECRET` |
| **Media & Document Storage** | Cloudinary / S3-compatible storage | Local secure upload directory (`backend/uploads/`) | `STORAGE_PROVIDER`, `CLOUDINARY_URL` |
| **AI Assistant (RAG)** | OpenAI / Gemini / Compatible LLM API | Grounded database retrieval search (zero hallucination) | `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL` |
| **Email & SMS** | SMTP (Nodemailer) / Africa's Talking or Twilio SMS | In-app notifications + server console logs for dev verification tokens | `SMTP_HOST`, `SMTP_USER`, `SMS_PROVIDER`, `SMS_API_KEY` |

---

## 4. Phased Delivery Roadmap & MVP Scope

### Phase 1: Foundation (Current Deliverable)
- Monorepo setup (`frontend/`, `backend/`, `mobile/`, `infrastructure/`, `docs/`).
- Complete normalized PostgreSQL + PostGIS schema (45+ relational models) via Prisma.
- Full JWT Authentication (access + refresh tokens), bcrypt hashing, RBAC (6 roles), email verification & password reset workflows, audit logging, rate limiting, Helmet/CORS.
- Responsive JubaConnect Homepage with 25 city service categories, global search & autocomplete, location/neighbourhood filters, featured `[DEMO]` services, visitor onboarding modal, language switcher (`EN / AR / Juba AR`), emergency centre access, role-aware dashboards, and mobile bottom navigation.
- Real-time Socket.IO notification server foundation & OpenAPI/Swagger documentation.
- Comprehensive seed script with clearly marked `[DEMO]` data & automated API test suite.

### Phase 2: Service Discovery & Interactive Map
- Interactive Leaflet/OpenStreetMap Juba city map with verified markers, distance calculations (PostGIS), category layers, and route links.
- Business & Independent Provider profile management, document verification upload workflow, and operating hours editor.

### Phase 3: Core Transactions
- Universal Booking Engine (hotels, taxis, medical appointments, venues, technicians).
- Marketplace cart, checkout, inventory tracking, and Food Ordering flow.
- Transport request dispatching and optional consented driver location updates.

### Phase 4: Civic, Financial & Community Modules
- Configurable payment workflows, receipts, refunds, and business earnings ledger.
- Verified reviews & ratings, in-app customer-provider messaging, Events & Job portals, Government directory, and Community City Reporting.

### Phase 5: Intelligence & Multilingual Expansion
- Juba AI Assistant with Retrieval-Augmented Generation grounded strictly in verified database listings.
- Verified English, Arabic, and Juba Arabic translations, personalized recommendations, and exportable admin analytics.

### Phase 6: Hardening, Mobile & Production Launch
- Full security audit, performance tuning, CI/CD, production deployment, and Expo Android APK/AAB build.
