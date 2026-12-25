# Farmket

**A modern farm-to-buyer agricultural marketplace connecting growers, purchasers, and platform operators across Web, Mobile, and a centralized cloud-ready backend.**

[![Backend](https://img.shields.io/badge/Backend-Django_%2B_DRF-092E20?logo=django&logoColor=white)](https://www.djangoproject.com/)
[![Web](https://img.shields.io/badge/Web-React_%2B_TypeScript-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Mobile](https://img.shields.io/badge/Mobile-Expo_%2B_React_Native-000020?logo=expo&logoColor=white)](https://expo.dev/)
[![Database](https://img.shields.io/badge/Database-PostgreSQL-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Realtime](https://img.shields.io/badge/Realtime-WebSockets_%2B_Celery-DC382D?logo=redis&logoColor=white)](https://redis.io/)
[![Languages](https://img.shields.io/badge/i18n-EN_%7C_HI_%7C_MR-16C85A)](#multilingual-experience)

---

## Overview

**Farmket** is a full-stack agricultural commerce platform designed to simplify direct trade between farmers and buyers. By combining a produce marketplace, transparent crop-lifecycle tracking, real-time messaging, scheduled deliveries, and automated settlement accounting, Farmket helps farmers capture fair value and buyers source fresh produce with confidence.

The platform is built as a decoupled multi-platform monorepo:

- **Backend** — Centralized API, real-time messaging, background task automation, access control, payments, and relational persistence.
- **Web Application** — Unified browser experience supporting **Farmer**, **Buyer**, and **Admin** operations.
- **Mobile Application** — Native cross-platform experience tailored exclusively to **Farmer** and **Buyer** workflows.

### Platform Availability

| Role | Mobile App | Web App |
|---|---|---|
| **Farmer** | Yes | Yes |
| **Buyer** | Yes | Yes |
| **Admin** | No *(Web-only by design)* | Yes |

---

## Key Capabilities

### For Buyers *(Web & Mobile)*
- **Produce Discovery & Filtering**: Search fresh produce by keyword, category, farm, or location; filter by organic status, price range, rating, verified producer status, availability, and proximity.
- **Farm Storefronts & Saved Lists**: Explore public farmer profiles, customer reviews, and regional market price references; bookmark favorite products and follow farms for harvest updates.
- **Crop Tracking & Pre-Booking**: Follow live crop growth stages from planting through harvest, join waitlists for high-demand crops, and reserve upcoming harvests ahead of schedule.
- **Checkout & Optional Delivery Windows**: Mixed ready-stock and pre-book cart, optional time-window delivery selection, multi-farmer order splitting, and one-click safe reorder with live availability checks.
- **Payments, Invoices & Tracking**: Support for Cash on Delivery and online/UPI payment workflows, refund handling, downloadable invoices, and item-level shipment tracking.
- **Analytics, Messaging & Community**: Personal spend trends, direct real-time chat with farmers, and a community farm feed with likes, saves, and threaded discussions.

### For Farmers *(Web & Mobile)*
- **Inventory & Produce Management**: Create and manage listings with multi-image galleries, freshness metadata (grade, shelf life, storage guidance), quick restocking, listing duplication, and stock history.
- **Crop Lifecycle & Planning**: Track cultivation milestones, convert harvested yields directly into marketplace stock, configure pre-booking cutoffs, and review harvest schedule accuracy.
- **Weather & Crop Advisory** *(Farmer-only)*: Stage-aware forecasts and practical field advisories with graceful offline and unconfigured states.
- **Orders & Dispatch Management**: Dedicated incoming order views, fulfillment status updates, COD collection confirmation, and per-item courier/tracking updates.
- **Earnings & Payout Visibility**: Clear separation between online payable earnings and direct COD collections, transparent commission records, adjustment tracking, and payout history.
- **Insights & Farm Storytelling**: Sales performance charts, local demand signals, and rich media posts to build buyer trust.

### For Administrators *(Web Only)*
- **Executive Analytics & Insights**: Platform-wide revenue, user, marketplace, and crop pipeline dashboards with automated summaries and exportable reports.
- **User Governance & Verification**: Account lifecycle management, dedicated producer verification workflows, and immutable administrative audit trails.
- **Catalog, Moderation & Market Benchmarks**: Category management, community content moderation, and regional benchmark price administration.
- **Payout Reconciliation & Delivery Operations**: Payout batch workflows, financial reconciliation, and delivery-window scheduling and utilization monitoring.

---

## Multilingual Experience

Farmket is designed for diverse Indian agricultural communities with built-in support for:

- **English (`en`)**
- **Hindi (`hi`)**
- **Marathi (`mr`)**

Both Web and Mobile share consistent translation parity across navigation, marketplace, checkout, orders, payouts, delivery tracking, farmer tools, messaging, community feed, and admin views, with Indian currency grouping (`₹`) and locale-aware date formatting.

---

## High-Level Architecture

```mermaid
flowchart LR
    subgraph Clients["Client Applications"]
        Web["Web App\nReact · TypeScript\n(Farmer · Buyer · Admin)"]
        Mobile["Mobile App\nExpo · React Native\n(Farmer · Buyer Only)"]
    end

    subgraph Platform["Centralized Backend"]
        API["REST API & Auth Layer"]
        RT["Real-Time Messaging Layer"]
        Jobs["Async Workers & Scheduler"]
    end

    subgraph Data["Data & Storage"]
        DB[("PostgreSQL")]
        Cache[("Redis")]
        Media["Media Storage"]
    end

    Web --> API
    Mobile --> API
    Web <--> RT
    Mobile <--> RT
    API --> DB
    API --> Media
    RT <--> Cache
    API --> Jobs
    Jobs <--> Cache
    Jobs --> DB
```

---

## Security, Privacy & Reliability

Security and data integrity are foundational to Farmket's design:

- **Centralized Authorization**: Strict server-side role-based and object-level access control across REST APIs, real-time channels, and background jobs. Client-side UI guards never replace backend enforcement.
- **Session & Account Protection**: Tokenized authentication with rotation, session revocation, password-reuse protection, email verification, and safe self-service account deletion.
- **Financial & Inventory Integrity**: Transactional database operations, concurrency protections, verified payment callbacks, idempotent settlement records, and immutable audit histories.
- **Media & Data Privacy**: Strict upload validation, protected private attachment delivery, location precision rounding for weather lookups, and automatic redaction of sensitive values in application logs.
- **Resilience & Performance**: Query optimization, composite indexing, safe caching strictly limited to public non-transactional data, lazy-loaded localization assets, and health/readiness monitoring.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **Backend** | Python, Django, Django REST Framework, Channels (Daphne), Celery, PostgreSQL, Redis |
| **Web** | React, TypeScript, Vite, Tailwind CSS, Redux Toolkit, React Router, Recharts |
| **Mobile** | Expo, React Native, TypeScript, Expo Router, TanStack Query, React Native Reanimated |
| **Quality** | Automated unit & integration suites across Backend, Web, and Mobile, plus linting and static type checking |

---

## Repository Structure

```text
Farmket/
├── backend/    # API server, real-time services, async jobs, and domain logic
├── frontend/   # Web SPA for Farmer, Buyer, and Admin workspaces
└── mobile/     # Native mobile app for Farmer and Buyer workflows
```

---

## Local Development

Running Farmket locally requires **Python**, **Node.js**, **PostgreSQL**, **Redis**, and (optionally) **Expo Go** for mobile testing.

1. **Configure environment variables** locally using your private configuration files (never commit secrets, API keys, or credentials to version control).
2. **Backend**: Install dependencies in a virtual environment, apply database migrations, and start the ASGI server, background worker, and scheduler.
3. **Web**: Install packages in `frontend/` and start the development server.
4. **Mobile**: Install packages in `mobile/` and launch Expo.

---

## Verification & Quality

Farmket maintains automated test suites, linting, static type checks, and cross-platform translation parity verification across all three applications:

| Area | Status |
|---|---|
| **Backend Test Suite & Checks** | Passing (`203/203` tests, lint & migration checks clean) |
| **Web Test Suite & Build** | Passing (`66/66` tests across `20` files, lint, typecheck & build clean) |
| **Mobile Test Suite & Config** | Passing (`44/44` tests across `18` suites, lint & typecheck clean) |
| **Localization Parity (`en` / `hi` / `mr`)** | Passing (`4,434` keys across `63` namespaces, zero mismatches) |

---

## Project Status

- **Engineering**: Core marketplace, crop lifecycle, payments, real-time communication, admin operations, localization, farmer payouts, delivery scheduling, shipment tracking, performance hardening, and local readiness verification are complete.
- **Validation**: Manual end-to-end QA, browser/device visual checks, native-speaker translation review, and legal policy review are in progress.
- **Deployment**: Currently operating in local development mode; production rollout and external service provisioning are scheduled separately.

---

## Security Reporting

If you discover a security concern or vulnerability in this repository, please **do not** disclose it in a public issue. Contact the creator privately via [GitHub](https://github.com/pranavkavade20) with reproduction details so it can be investigated and resolved responsibly.

---

## Author & Ownership

- **Creator**: [Pranav Kavade](https://github.com/pranavkavade20)
- **Ownership**: Personal product/project. All rights reserved. Do not copy, redistribute, or use commercially without explicit permission from the author.
