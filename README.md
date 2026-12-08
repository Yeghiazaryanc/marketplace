<div align="center">

# Swaply

**Full-Stack C2C Marketplace with Real-Time Commerce & AI Concierge**

[![Live Demo](https://img.shields.io/badge/Live_Demo-marketplace--two--lime.vercel.app-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://marketplace-two-lime.vercel.app/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](#tech-stack)
[![React 19](https://img.shields.io/badge/React-19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](#tech-stack)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-pgvector-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](#tech-stack)

</div>

---

**Swaply** is a production-oriented peer-to-peer (C2C) marketplace architected as a **Modular Monolith** with **Node.js, Express, TypeScript, Prisma, and PostgreSQL (`pgvector`)**, paired with a **React 19, Vite, Redux Toolkit Query, Tailwind CSS, and Socket.IO** frontend.

It solves real-world marketplace engineering challenges: preventing double-purchases via atomic checkout reservations, handling signature-verified idempotent Stripe webhooks, delivering authenticated real-time buyer–seller messaging, and powering semantic discovery through a Hybrid RAG streaming AI concierge.

---

## Live Demo & 1-Click Reviewer Access

- **Live App (Vercel):** https://marketplace-two-lime.vercel.app/

### Instant Testing (No Registration Required)
Navigate to [`/login`](https://marketplace-two-lime.vercel.app/login) and use the **1-Click Demo Login** buttons for either **Demo Buyer** or **Demo Seller** to immediately test:
- Atomic checkout reservation flow & Stripe Test Mode payment handling
- Live buyer–seller chat, typing indicators, read receipts, and real-time notifications
- Listing creation with AI Vision auto-fill draft generation & Cloudinary uploads
- Hybrid RAG conversational product discovery (`Ask AI Concierge`)

---

## Architecture Overview

```mermaid
flowchart LR
    Client["React 19 + Vite + RTK Query\nPages: Home, Discover, ListingDetail, Sell, Checkout, Account/Chat"]

    subgraph API["Node.js + Express + Socket.IO (Modular Monolith)"]
        MW["x-request-id • Pino Logs • Rate Limiters • Zod Validation • RBAC/IDOR"]
        MOD["Modules: auth | users | listings | favorites | orders\nwebhooks | reviews | chat | notifications | ai"]
        MW --> MOD
    end

    DB[("PostgreSQL 16 + pgvector\n(Prisma ORM • HNSW Index • Neon)")]
    Stripe["Stripe\n(Test Mode Checkout & Webhooks)"]
    Cloud["Cloudinary\n(Signed Uploads / CDN)"]
    OpenAI["OpenAI API\n(Embeddings • Vision • Streaming)"]

    Client -- "HTTPS / REST & SSE" --> MW
    Client <-- "Socket.IO (JWT Auth)" --> API
    MOD -- "SQL + pgvector" --> DB
    MOD <-- "Idempotent Webhooks" --> Stripe
    MOD -- "Media" --> Cloud
    MOD -- "Fallback-Safe AI" --> OpenAI
```

---

## Key Engineering Highlights & Trade-Offs

- **Modular Monolith over Microservices:** Organized backend domains (`auth`, `users`, `listings`, `favorites`, `orders`, `webhooks`, `reviews`, `chat`, `notifications`, `ai`) into strict module boundaries—avoiding distributed network overhead while keeping domains decoupled and extractable if scale demands it.
- **Atomic Checkout & Idempotent Webhooks:** Prevents concurrent buyers from purchasing the same item using PostgreSQL row-level locking (`SELECT ... FOR UPDATE`), 15-minute reservation TTLs, partial unique indexes (`PENDING`/`PAID`), `Idempotency-Key` enforcement, and raw-body signature-verified **Stripe Test Mode** webhooks.
- **Hybrid RAG AI Concierge (SSE Streaming):** Combines deterministic SQL pre-filtering (`AVAILABLE` status, price range, category) with **PostgreSQL `pgvector` (HNSW cosine index)** semantic search and Server-Sent Events (SSE) streaming—preventing hallucinations and gracefully falling back to PostgreSQL keyword search if OpenAI is unavailable.
- **AI Vision Drafts with SSRF Guards:** Extracts structured listing drafts from uploaded images using strict **Zod** schema validation and a Cloudinary hostname allowlist to prevent SSRF attacks.
- **Hardened Auth & Real-Time Sync:** Short-lived in-memory JWT access tokens paired with `HttpOnly` refresh cookies, `tokenVersion` revocation, and a single-flight refresh mutex. **Socket.IO** authenticates via JWT handshake and syncs multi-tab rooms (`user:${userId}`) with **RTK Query** cache updates and client-side message deduplication.
- **Security & Observability Built In:** Strict **Zod** validation at API boundaries, **RBAC + IDOR** ownership checks, endpoint-level rate limiting, structured **Pino** JSON logging, and request tracing via `x-request-id`.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, TypeScript (`strict`), Vite, Tailwind CSS, Redux Toolkit (RTK Query), Socket.IO Client, Vitest |
| **Backend** | Node.js, Express, TypeScript (`strict`), Socket.IO, Zod, Pino, Vitest |
| **Database & Search** | PostgreSQL 16 (Neon / Local), Prisma ORM, `pgvector` (HNSW indexing) |
| **Payments & Media** | Stripe (Test Mode Checkout & Raw-Body Webhooks), Cloudinary (Signed Uploads / CDN) |
| **AI & Streaming** | OpenAI API (Embeddings, Vision, Streaming LLM), Server-Sent Events (SSE) |
| **DevOps & CI** | Docker & Docker Compose, GitHub Actions CI (`tsc`, `vitest`, `build`), Vercel, Render |

---

## Local Development Setup

### Prerequisites
- Node.js (v20+)
- Docker & Docker Compose *(or local PostgreSQL 16 with `pgvector`)*
- Stripe Test Mode, Cloudinary, and OpenAI API keys *(OpenAI runs in fallback-safe mode if omitted)*

### 1. Clone & Configure Environment Variables
```bash
git clone [https://github.com/Yeghiazaryanc/marketplace.git](https://github.com/Yeghiazaryanc/marketplace.git)
cd marketplace
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

### Option A: Run with Docker Compose (Recommended)
```bash
docker compose up --build
```

### Option B: Run Manually

**Backend:**
```bash
cd backend
npm install
npx prisma migrate dev
npx prisma db seed
npm run dev
```

**Frontend (new terminal):**
```bash
cd frontend
npm install
npm run dev
```

---

## Verification & Quality Gates

Both `backend/` and `frontend/` are verified via **GitHub Actions** on every push:
- Strict TypeScript type-checking (`tsc --noEmit`)
- Automated unit & integration tests (`vitest run`) covering auth lifecycle, checkout race conditions, webhook idempotency, Socket.IO auth/IDOR, SSE parsing, and SSRF guards
- Clean production builds (`npm run build`)
