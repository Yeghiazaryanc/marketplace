# Swaply — C2C Marketplace with Real-Time Commerce & AI Concierge

Swaply is a full-stack peer-to-peer marketplace built as a **Modular Monolith** with **Node.js, Express, TypeScript, Prisma, and PostgreSQL (`pgvector`)** on the backend, paired with a **React, Redux Toolkit Query, and Socket.IO** frontend. It supports atomic checkout reservations with Stripe Test Mode webhooks, live buyer-seller messaging and notifications, and a Hybrid RAG streaming shopping concierge plus smart listing draft generation.

> **Live Demo & Screenshots:** Add your deployed Vercel frontend URL, Render API URL, and UI screenshots (`docs/screenshots/hero.png`, `docs/screenshots/concierge.png`, `docs/screenshots/checkout.png`) here once deployed.

---

## Quick Demo Access (1-Click Demo Login)

On `/login`, Swaply provides **1-Click Demo Login** buttons for both **Demo Buyer** and **Demo Seller** accounts so reviewers and clients can test checkout reservations, real-time chat, notifications, and listing management immediately without manual registration.

---

## Architecture Overview

```text
+-----------------------------------------------------------------------+
|                         React + Vite + RTK Query                      |
|  Pages: Home, Discover, ListingDetail, Sell, Checkout, Account/Chat   |
|  Features: auth, listings, orders, reviews, chat, notifications, ai   |
+-------------------+---------------------------+-----------------------+
                    | HTTPS / REST & SSE        | Socket.IO (JWT Auth)
                    v                           v
+-----------------------------------------------------------------------+
|              Node.js + Express + Socket.IO (Modular Monolith)         |
|  x-request-id | Pino Logs | Rate Limiters | Zod Validation | RBAC/IDOR|
|  Modules: auth, users, listings, favorites, orders, webhooks,         |
|           reviews, chat, notifications, ai                            |
+---+--------------------+--------------------+---------------------+---+
    | SQL + pgvector     | Webhooks / Checkout | Media Uploads       | Embeddings &
    | (Prisma + HNSW)    | (Stripe Test Mode)  | (Cloudinary)        | Streaming LLM
    v                    v                     v                     v
+---------------+  +---------------+     +---------------+     +---------------+
| PostgreSQL 16 |  |    Stripe     |     |  Cloudinary   |     |    OpenAI     |
| + pgvector    |  |  (Test Mode)  |     |  (Signed/CDN) |     | (Fallback-    |
| (Neon / Local)|  |               |     |               |     |  Safe)        |
+---------------+  +---------------+     +---------------+     +---------------+