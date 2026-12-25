# Farmket

**Direct farm-to-buyer agricultural marketplace, live crop lifecycle tracker, and settlement platform — built across Web, Mobile, and a centralized Django ASGI backend.**

[![Django](https://img.shields.io/badge/Django-6.0.4-092E20?logo=django&logoColor=white)](https://www.djangoproject.com/)
[![DRF](https://img.shields.io/badge/DRF-3.17.1-A30000)](https://www.django-rest-framework.org/)
[![React](https://img.shields.io/badge/React-19.2-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Expo](https://img.shields.io/badge/Expo-57.0-000020?logo=expo&logoColor=white)](https://expo.dev/)
[![React Native](https://img.shields.io/badge/React_Native-0.86-61DAFB?logo=react&logoColor=black)](https://reactnative.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4.2-38B2AC?logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15+-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Redis](https://img.shields.io/badge/Redis-8.0-DC382D?logo=redis&logoColor=white)](https://redis.io/)
[![Celery](https://img.shields.io/badge/Celery-5.6-37814A?logo=celery&logoColor=white)](https://docs.celeryq.dev/)
[![Languages](https://img.shields.io/badge/i18n-EN_%7C_HI_%7C_MR-16C85A)](#multilingual-experience)

---

## Overview

**Farmket** connects agricultural producers (**Farmers**) directly with households, restaurants, and wholesale purchasers (**Buyers**), removing intermediaries while giving buyers full transparency from sowing to delivery.

The repository is organized as a decoupled three-tier monorepo:

- **Backend (`backend/`)** — Centralized REST API, ASGI WebSockets, asynchronous task scheduling, role-based access control, payment & settlement ledger, and PostgreSQL persistence (**8 Django apps · 49 domain models · 48 migrations**).
- **Web App (`frontend/`)** — React 19 + TypeScript + Vite SPA serving **Farmer, Buyer, and Admin** workspaces, including executive analytics, governance, moderation, payout reconciliation, and delivery-slot management.
- **Mobile App (`mobile/`)** — Expo 57 + React Native 0.86 native client built exclusively for **Farmer and Buyer** workflows (guest browsing, marketplace, crop management, orders, payouts, chat, and community feed).

> **Platform Boundary Policy**
>
> | Role | Mobile App | Web App |
> |---|---|---|
> | **Farmer** | Yes | Yes |
> | **Buyer** | Yes | Yes |
> | **Admin** | No *(Web-only by design)* | Yes |

---

## Product Showcase & Key Capabilities

### Buyer Experience *(Web & Mobile)*
- **Smart Produce Discovery**: Search by product, category, district/location, or farmer name; filter by organic status, price range, minimum rating, verified producer badge, availability (`in_stock` / `prebook`), and privacy-safe Haversine GPS distance.
- **Public Farm Storefronts & Saved Lists**: Inspect farm profiles, live crops, reviews, and unit-matched **local Mandi reference price comparisons**; bookmark favorite produce and followed farms with opt-in update alerts.
- **Live Crop Tracking & Pre-Bookings**: Follow crops through `PLANTED → GROWING → NEAR_HARVEST → HARVESTED`, join FIFO harvest **waitlists** with automated availability notifications, and pre-book upcoming yields with farmer-configured cutoff dates.
- **Cart, Optional Delivery Slots & Safe Reorder**: Mixed ready-stock and pre-booking cart, optional **IST (`Asia/Kolkata`) checkout delivery slots**, atomic multi-farmer order creation, and one-click safe reorder that revalidates live stock, MOQ, and pricing before checkout.
- **Payments, Refunds & PDF Invoices**: Support for **COD**, **Sandbox**, and **Razorpay-ready** online/UPI checkout with HMAC/webhook verification, partial/full refunds, and XML-escaped A4 PDF invoices.
- **Order & Shipment Tracking**: Paginated order history, real-time WebSocket status refreshes, and isolated per-item courier/tracking timelines with validated `http(s)` links.
- **Buyer Analytics, Chat & Social Feed**: 6-month verified spend trends, direct real-time chat with private media attachments, and a community farm feed with `Following` filter, likes, saves, and threaded comments.

### Farmer Experience *(Web & Mobile)*
- **Dashboard & Inventory Precision**: Manage produce listings with multi-photo galleries, harvest grade, shelf life, storage tips, lot codes, owner-private low-stock thresholds, listing duplication, quick atomic restock, and immutable `InventoryAdjustment` audit history.
- **Crop Lifecycle & Planning**: Log sowing and expected harvest dates, advance crop stages (automatically crediting stock and completing pre-bookings on `HARVESTED`), configure `prebook_cutoff_days`, and track schedule accuracy.
- **Weather & Crop Advisory** *(Farmer-only)*: Stage-aware forecasts and agricultural advisories powered by **OpenWeather 2.5**, Redis caching with stale-cache fallback, 2-decimal rounded coordinate privacy, explicit informational disclaimer, and graceful unconfigured/unavailable states.
- **Order Fulfillment & Dispatch**: Scoped multi-farmer order views, line-item status transitions, explicit COD cash-collection confirmation, and per-item courier/tracking dispatch controls.
- **Earnings, Payouts & Settlement Ledger**: Separate visibility into **Eligible Online Balance** vs. **Direct COD Collected** cash, append-only ledger entries with immutable commission snapshots (default **`0.00%`**), carryforward refund adjustments, and payout batch history.
- **Analytics & Demand Signals**: Verified collected revenue trends, top-performing products, and local waitlist/category demand advisories.
- **Farm Storytelling**: Publish multi-media feed updates (photos, video, PDF/DOC), hashtags, and pinned produce showcases.

### Admin Operations *(Web Only)*
- **Executive BI & Insights**: Verified collected revenue (separating `paid`, net `partially_refunded`, confirmed COD, `legacy_unverified`, and refunds), user/marketplace/crop/revenue analytics, daily snapshots, automated `BusinessInsight` generation, and CSV exports.
- **Governance & Farmer Verification**: Suspend/reactivate users with concurrent last-active-admin protection and instant JWT/WS/push revocation; approve/reject farmer verification separately from email verification; inspect immutable, trigger-protected `AdminAuditLog`.
- **Catalog, Content Moderation & Benchmarks**: Soft category CRUD, post/comment/review moderation, and **Mandi Benchmark** CRUD + CSV upsert import.
- **Payouts & Reconciliation**: Eligible farmer queues, payout batch lifecycle (`draft → approved → paid` / `failed` / `cancelled`), manual bank/UPI reference validation or sandbox payout mode, ledger reconciliation, and formula-safe CSV export.
- **Delivery Slot Scheduling**: Bulk idempotent generation of IST delivery windows (`07:00–10:00`, `12:00–15:00`, `17:00–20:00`, default capacity `20`, `2`-hour cutoff) and live slot utilization monitoring.
- **Order & Refund Oversight**: Admin order monitoring, failed-refund retry controls, and payment transaction inspection.

### Multilingual Experience
- **Languages**: English (`en`), Hindi (`hi`), and Marathi (`mr`) across both Web and Mobile.
- **Dictionary Parity**: **4,434 flattened keys** across **63 namespaces** (`0` missing keys, `0` empty values, `0` placeholder mismatches, single-brace `{var}` interpolation).
- **Formatting & UX**: `en-IN` INR lakh/crore grouping with Latin digits (`0–9`), guest language switcher on public Web pages, persisted `User.preferred_language`, cold-start Mobile hydration without English flash, and lazy-loaded Web `hi`/`mr` chunks.

---

## System Architecture

```mermaid
flowchart LR
    subgraph Clients["Role-Differentiated Clients"]
        Web["Web SPA\nReact 19 · TypeScript · Vite 8\n(Farmer · Buyer · Admin)"]
        Mobile["Mobile App\nExpo 57 · React Native 0.86\n(Farmer · Buyer ONLY)"]
    end

    subgraph Backend["Centralized Backend (Daphne ASGI)"]
        API["Django 6 + DRF\nVersioned JWT & RBAC"]
        WS["Channels WebSockets\n/ws/chat/global/ & /ws/notifications/"]
        Worker["Celery Worker + Beat\n(IST Schedules & Expo Push)"]
    end

    subgraph Data["Data & Messaging"]
        PG[("PostgreSQL\n49 Domain Models")]
        Redis[("Redis\nChannel Layer · Broker · Safe Cache")]
        Storage["Local Media / Optional Private S3"]
    end

    Web -->|"REST JSON"| API
    Mobile -->|"REST JSON"| API
    Web <-->|"WebSockets"| WS
    Mobile <-->|"WebSockets"| WS
    API --> PG
    API --> Storage
    WS <--> Redis
    API --> Worker
    Worker <--> Redis
    Worker --> PG
```

---

## Engineering Highlights

- **Security & Access Control**: Versioned JWT auth (`token_version`, `1d` access / `7d` refresh) with single-flight client refresh and global logout revocation across REST, WebSockets, and push tokens; server-side Mobile `admin` login block (`403`); SHA-256 single-use tokens; 5-password history; self-service account deletion/anonymization; strict `http(s)` tracking URL validation; log redaction (`TokenRedactingFilter`); and strict production `SECRET_KEY` / `ALLOWED_HOSTS` guards.
- **Transactional Integrity**: Atomic `@transaction.atomic` + `select_for_update()` locking across cart/checkout stock decrements, crop reservations, waitlist FIFO alerts, delivery-slot capacity (plus DB `CheckConstraint`), two-phase refunds, webhook deduplication (`PaymentWebhookEvent`), and append-only settlement ledgers (`idempotency_key`).
- **Private Chat Media**: Centralized `ChatMediaService` validation (size limits, extension/MIME allowlists, Pillow `DecompressionBombError` guard, magic-bytes & OOXML checks, UUID storage keys), blocked raw `/media/chat/` URLs (`403`), and signed `/attachment/` streaming with HTTP `Range` (`206`) support.
- **Performance & Reliability**: Bounded `OrderViewSet` prefetching (**`112 → 21`** SQL queries on a 10-order page, `−81.3%`), constant `O(1)` chat inbox queries, **11 PostgreSQL `AddIndexConcurrently` composite indexes**, outage-safe Redis caching for public stats & categories only (money, stock, orders, payouts & slots are **never** cached), ASGI-safe `CONN_MAX_AGE=0`, lazy-loaded Web `hi`/`mr` bundles (**`1,255.8 KB → 438.4 KB`** entry JS, `−65.1%`), and Mobile `staleTime: 0` for live transactional data.
- **Automation (Celery Beat — `Asia/Kolkata`)**: Daily upcoming harvest reminders (`08:00` IST), daily analytics & `BusinessInsight` snapshots (`00:05` IST), abandoned cart reminders (`18:00` IST), push delivery recovery (every `2 min`), and Expo push receipt polling (every `15 min`).

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **Backend** | Python · Django `6.0.4` · DRF `3.17.1` · SimpleJWT `5.5.1` · Daphne `4.2.3` · Channels `4.3.2` · `channels-redis 4.3.0` · Celery `5.6.3` · `django-celery-beat 2.9.0` · PostgreSQL (`psycopg2-binary 2.9.12`) · Redis `8.0.0` · Pillow `13.0.0` · ReportLab `5.1.3` · `drf-spectacular 0.30.0` |
| **Web (`frontend/`)** | React `19.2` · TypeScript `~6.0` · Vite `8.0` · Tailwind CSS `v4.2` · Redux Toolkit & RTK Query · Axios · React Router `7` · React Hook Form + Zod `4` · Framer Motion · Recharts `2.12` · Lucide React · Sonner |
| **Mobile (`mobile/`)** | Expo SDK `~57.0` · React Native `0.86.3` · TypeScript (strict) · Expo Router `~57.0` · TanStack React Query `v5` · Axios · `expo-secure-store ~57.0` · `expo-notifications` · Reanimated `4.5` · `@gorhom/bottom-sheet` · Lucide React Native |
| **Testing & Quality** | Django Test / `pytest` / `ruff` · Vitest + Testing Library · Jest + RNTL · ESLint · TypeScript |

---

## Repository Structure

```text
Farmket/
├── backend/                  # Django 6 + DRF + Channels + Celery API
│   ├── accounts/             # Auth, RBAC, profiles, governance, audit log, SavedFarmer
│   ├── analytics/            # Buyer/Farmer/Admin BI, demand signals, BusinessInsight
│   ├── chat/                 # Conversations, messages, receipts, reactions, WS consumer
│   ├── crops/                # Crop lifecycle, reservations, waitlist, weather advisory
│   ├── farmket/              # Settings, URLs, ASGI, Celery, health, cache_utils, filters
│   ├── notifications/        # In-app/WS notifications, Expo push outbox, preferences
│   ├── orders/               # Cart, orders, payments, refunds, invoices, payouts, delivery slots
│   ├── posts/                # Community feed posts, media, comments, likes, saves, shares
│   ├── products/             # Categories, products, images, reviews, lot audit, mandi benchmarks
│   └── services/             # Order, payment, invoice, payout, delivery slot, notification, media
├── frontend/                 # React 19 + TypeScript + Vite Web SPA (Farmer, Buyer, Admin)
│   └── src/                  # app/, components/, features/, i18n/, lib/, routes/, styles/, test/
└── mobile/                   # Expo 57 + React Native app (Farmer & Buyer ONLY)
    └── src/                  # api/, app/, components/, context/, hooks/, i18n/, theme/, test/
```

---

## Quick Start (Local Development)

### Prerequisites
- **Python** 3.12+
- **Node.js** 20+ & `npm`
- **PostgreSQL** 15+ *(verified on 18.6)*
- **Redis** 7+ running on `127.0.0.1:6379`
- **Expo Go** *(optional, for physical device testing on the same LAN)*

### 1. Backend Preparation
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt -r requirements-dev.txt
```

Configure `backend/.env` with your local PostgreSQL, Redis, and optional `OPENWEATHER_API_KEY` values (`PAYMENT_PROVIDER=sandbox`, `PLATFORM_COMMISSION_RATE=0.00`, `DEBUG=True` for local dev). Then run:

```powershell
.\.venv\Scripts\python.exe manage.py migrate
.\.venv\Scripts\python.exe manage.py check
.\.venv\Scripts\python.exe manage.py ensure_delivery_slots --days 7 --capacity 20 --cutoff-hours 2
.\.venv\Scripts\python.exe manage.py backfill_settlement_ledger --dry-run
```

### 2. Start All 5 Local Services

| Terminal | Command | Default Address |
|---|---|---|
| **1. Daphne ASGI (HTTP + WS)** | `cd backend; .\.venv\Scripts\daphne.exe -b 0.0.0.0 -p 8000 farmket.asgi:application` | `http://localhost:8000` |
| **2. Celery Worker** | `cd backend; .\.venv\Scripts\celery.exe -A farmket worker --loglevel=info --pool=solo` | Redis broker |
| **3. Celery Beat** | `cd backend; .\.venv\Scripts\celery.exe -A farmket beat --loglevel=info` | IST schedule |
| **4. Web Frontend** | `cd frontend; npm install; npm run dev` | `http://localhost:5173` |
| **5. Mobile App** | `cd mobile; npm install; npx expo start` | Expo Go / Emulator |

*(Interactive API docs: `http://localhost:8000/api/docs/` · ReDoc: `http://localhost:8000/api/redoc/` · Health: `/api/health/live/` & `/api/health/ready/`)*

---

## Core API & WebSocket Surface

| Area | Prefix / Endpoint |
|---|---|
| **Health & Docs** | `/api/health/live/`, `/api/health/ready/`, `/api/schema/`, `/api/docs/`, `/api/redoc/` |
| **Auth & Accounts** | `/api/accounts/`, `/api/token/`, `/api/token/refresh/` |
| **Products & Mandi** | `/api/products/products/`, `/api/products/categories/`, `/api/products/mandi-benchmarks/` |
| **Crops & Weather** | `/api/crops/`, `/api/crops/reservations/`, `/api/crops/{id}/weather-advisory/` |
| **Orders & Payments** | `/api/orders/carts/`, `/api/orders/orders/`, `/api/orders/payments/*`, `/api/orders/refunds/{id}/retry/` |
| **Payouts & Ledger** | `/api/orders/payouts/*` *(Farmer)*, `/api/orders/admin/payouts/*` *(Admin Web)* |
| **Delivery Slots & Tracking** | `/api/orders/delivery-slots/`, `/api/orders/order-items/{id}/shipment/`, `/api/orders/admin/delivery-slots/*` |
| **Chat & Media** | `/api/chat/conversations/`, `/api/chat/messages/`, `/api/chat/messages/{id}/attachment/` |
| **Social & Notifications** | `/api/posts/feed/`, `/api/posts/comments/`, `/api/notifications/`, `/api/notifications/push-tokens/` |
| **Analytics & BI** | `/api/analytics/farmer/`, `/api/analytics/buyer/`, `/api/analytics/platform-stats/`, `/api/analytics/admin/*` |
| **WebSockets** | `ws://<host>/ws/chat/global/?token=<JWT>`, `ws://<host>/ws/notifications/?token=<JWT>` |

---

## Verification & Automated Tests

Latest verified local regression status (**`P9-LOCAL-01`**, 2026-12-25):

| Layer | Suite & Checks | Result |
|---|---|---|
| **Backend** | `ruff check .` · `manage.py check` · `makemigrations --check --dry-run` · `manage.py test --keepdb -v 1` | **`203/203` passed** (`0` failures, `0` errors) |
| **Web** | `npm run lint` · `npm run typecheck` · `npm run build` · `npm test -- --run --maxWorkers=1` | **`20/20` files · `66/66` tests passed** |
| **Mobile** | `npm run lint` · `npm run typecheck` · `npx expo config --type public` · `npm test -- --watchAll=false` | **`18/18` suites · `44/44` tests passed** |
| **i18n Parity** | Cross-platform key, empty-value, and placeholder validation (`en`/`hi`/`mr` × Web/Mobile) | **`4,434` keys · `63` namespaces · `0` diffs** |

---

## Current Status & Roadmap

### Completed Engineering
Core platform, Phases 1–7 (marketplace, pre-booking, payments/refunds/invoices, chat media, notifications/push, admin governance/moderation, saved items, safe reorder, inventory precision, demand signals, crop cutoffs, followed-farm feed, mandi benchmarks, weather advisory, localization engineering Stages 0–6), Phase 8 (payout ledger, delivery slots/shipment tracking, performance & security hardening), and Phase 9 (local readiness & full regression verification).

### Pending Validation *(Manual / Human)*
- End-to-end manual QA across Farmer, Buyer, and Admin Web workflows on desktop browsers and physical mobile devices.
- Native-speaker review of Hindi (`hi`) and Marathi (`mr`) terminology.
- Qualified legal counsel review of draft Privacy Policy and Terms & Conditions.

### Postponed *(Production Deployment)*
Live Razorpay merchant credentials & webhooks, Razorpay Route/X disbursements, production S3 storage, Sentry DSN, EAS/FCM push credentials, HTTPS Universal/App Links, remote CI execution, and managed cloud hosting/supervision.

---

## Author & Ownership

- **Creator**: [Pranav Kavade](https://github.com/pranavkavade20)
- **Ownership**: Personal product/project. All rights reserved. Do not copy, redistribute, or use commercially without explicit permission from the author.
