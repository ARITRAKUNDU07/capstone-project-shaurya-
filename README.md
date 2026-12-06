# Shaurya Store — Full-Stack E-Commerce Platform

A complete, production-structured e-commerce web application built from scratch with **Next.js 16 (App Router)**, **React 19**, **TypeScript (strict)**, **Tailwind CSS 4**, **PostgreSQL**, **Prisma 7**, **JWT (`jose`)**, **bcrypt**, **Zod 4**, and **Vitest**.

All prices and monetary calculations are stored and processed strictly as **integer paise** (`1 INR = 100 paise`) and formatted in **Indian Rupees (`₹ INR`)** at the presentation layer.

---

## Quick Start & Setup

### Prerequisites
- **Node.js** 20+ (tested on Node 24)
- **PostgreSQL** 15+ (tested on PostgreSQL 18)

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment variables
Copy `.env.example` to `.env` and set `DATABASE_URL` and a random `JWT_SECRET` (at least 32 characters):
```bash
cp .env.example .env
node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"
```

> **Optional — Project-Local PostgreSQL Cluster (Windows / Local Dev without root password):**
> If you do not want to use a system-wide PostgreSQL service, you can initialise and start an isolated cluster inside `.pgdata` on port `5433`:
> ```powershell
> & "C:\Program Files\PostgreSQL\18\bin\initdb.exe" -D .pgdata -U ecom -W -A scram-sha-256 -E UTF8
> & "C:\Program Files\PostgreSQL\18\bin\pg_ctl.exe" -D .pgdata -l .pgdata.log -o "-p 5433" start
> & "C:\Program Files\PostgreSQL\18\bin\psql.exe" -U ecom -h 127.0.0.1 -p 5433 -d postgres -c "CREATE DATABASE ecommerce" -c "CREATE DATABASE ecommerce_test"
> ```

### 3. Apply database migrations & seed demo data
```bash
npm run db:migrate
npm run db:seed
```
The seed script is idempotent (`upsert` by unique keys) and creates **1 admin**, **2 customers**, **5 categories**, and **20 products**.

### 4. Start the development server
```bash
npm run dev
```
Open `http://localhost:3000`.

### 5. Run quality gates (lint, type-check, integration tests, production build)
Create a separate `ecommerce_test` database (or set `TEST_DATABASE_URL`) and deploy migrations once before running tests:
```bash
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/ecommerce_test?schema=public" npx prisma migrate deploy
npm run lint
npm run typecheck
npm test
npm run build
npm start
```

### 6. Deploying to Netlify
1. Provision a hosted PostgreSQL database (for example [Neon](https://neon.tech) or [Supabase](https://supabase.com) free tier).
2. In your **Netlify Site dashboard → Site configuration → Environment variables**, add:
   - `DATABASE_URL`: your cloud PostgreSQL connection string (do **not** use `127.0.0.1`, which only exists on your laptop)
   - `JWT_SECRET`: a random string of at least 32 characters (`node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"`)
3. Push to GitHub (or trigger a redeploy). `scripts/build.mjs` (`npm run build`) automatically runs `prisma generate`, applies migrations (`prisma migrate deploy`), seeds the initial categories/products/demo accounts if the database is empty, and runs `next build`. Notice `src/lib/db.ts` initialises `PrismaClient` lazily via a `Proxy`, so `next build` also succeeds even before `DATABASE_URL` is set.

---

## Demo Login Credentials

Created by `npm run db:seed` (`prisma/seed.ts`). Public registration **always** assigns `Role.USER`; seeding is the **only** mechanism that creates the initial `ADMIN`.

| Role | Name | Email | Password |
|---|---|---|---|
| `ADMIN` | Store Admin | `admin@shop.test` | `Admin@12345` |
| `USER` | Asha Verma | `asha@shop.test` | `User@12345` |
| `USER` | Rohan Mehta | `rohan@shop.test` | `User@12345` |

---

## Key Engineering & Architectural Decisions

1. **Money in Integer Paise + Database `CHECK` Constraints:**
   Every monetary column (`Product.pricePaise`, `OrderItem.unitPricePaise`, `Order.subtotalPaise`, `Order.shippingPaise`, `Order.totalPaise`) is an integer in paise. Floating-point rupees are converted only at input boundaries (`rupeesToPaise`) and display (`formatINR`). The SQL migration (`prisma/migrations/20261205200026_init/migration.sql`) enforces engine-level `CHECK` constraints (`stock >= 0`, `pricePaise > 0`, `quantity > 0`, `totalPaise = subtotalPaise + shippingPaise`).
2. **Shipping Policy:**
   Orders with a subtotal of **₹999 (`99,900` paise) or above** receive **free shipping**; smaller orders carry a flat **₹79 (`7,900` paise)** delivery fee (`src/lib/shipping.ts`).
3. **Stateless Signed JWT + Live Database Role Verification:**
   Session tokens (`jose`, HS256, 7-day TTL) are stored in an `httpOnly`, `SameSite=Lax` cookie (`Secure` in production) and carry **only** `sub` (the user ID). Every call to `requireAuth()` and `requireRole("ADMIN")` (`src/lib/auth/guards.ts`) verifies the JWT signature/expiry **and** queries PostgreSQL for the user's current `role`. Demoting or deleting an account revokes access immediately without waiting for token expiry.
4. **Defence-in-Depth Authorization (Proxy + Page Guards + Route Guards + Ownership):**
   Next.js 16 `src/proxy.ts` performs optimistic guest redirects (`/login?next=...`), while every Server Component page independently calls `requireAuthPage()` / `requireRolePage("ADMIN")` (rendering HTTP 403 via `forbidden()` + `src/app/forbidden.tsx`) and every API route calls `requireAuth()` / `requireRole("ADMIN")` + `requireOwner()` to prevent IDOR.
5. **CSRF & Open-Redirect Hardening:**
   State-changing API requests (`POST`, `PATCH`, `DELETE`) verify the `Origin` header matches the server host (`assertSameOrigin` in `src/lib/api.ts`) on top of `SameSite=Lax` cookies. Post-login `next` URLs are validated by `safeNextPath` (`src/lib/auth/redirect.ts`) to block external/protocol-relative redirects.
6. **Transactional Anti-Oversell & Idempotent Checkout:**
   `placeOrderFromCart` (`src/lib/data/orders.ts`) runs inside a single PostgreSQL transaction, sorting cart items by `productId` to prevent deadlocks and executing conditional row-locking updates (`UPDATE "Product" SET stock = stock - $qty WHERE id = $id AND "archivedAt" IS NULL AND stock >= $qty`). Concurrent checkouts can never push stock below zero. A unique constraint on `(userId, idempotencyKey)` guarantees double-clicks or network retries never create duplicate orders or double-decrement stock.
7. **Immutable Purchase Snapshots & Soft-Archiving:**
   `OrderItem` snapshots `productName` and `unitPricePaise` at checkout time, and `Order` creates an immutable `Address` snapshot (`isSaved = false`). Products are archived via `archivedAt` rather than hard-deleted so historical orders remain intact.
8. **Simulated Payments Only:**
   Checkout supports **Cash on Delivery (`COD`)** and **Simulated Card (`MOCK_CARD`)**. No card numbers, expiry dates, CVVs, or UPI PINs are ever requested, transmitted, logged, or stored.
9. **Rate Limiting Trade-off:**
   `src/lib/rate-limit.ts` uses an in-memory fixed-window limiter (`5` failed logins / 15 min per account+IP, `30` logins / 15 min per IP, `5` registrations / hour per IP) returning `429` with `Retry-After`. In multi-instance deployments, swap the backing `Map` for Redis/Upstash and ensure `X-Forwarded-For` is set by a trusted reverse proxy.

---

## Route & Permission Table

### Storefront, Customer & Admin Pages

| Path | Access | Behaviour for Guest | Behaviour for Wrong Role / Non-Owner |
|---|---|---|---|
| `/` | Public | Renders catalogue, search, filters, sorting, pagination | — |
| `/products/[slug]` | Public | Renders product detail (404 if archived/missing) | — |
| `/login`, `/register` | Guest only | Renders auth form; redirects signed-in users to `next` / `/` | — |
| `/cart` | `USER` or `ADMIN` | Redirects to `/login?next=%2Fcart` | Scoped strictly to `session.user.id` |
| `/checkout` | `USER` or `ADMIN` | Redirects to `/login?next=%2Fcheckout` | Scoped strictly to `session.user.id` |
| `/orders` | `USER` or `ADMIN` | Redirects to `/login?next=%2Forders` | Lists only `session.user.id`'s orders |
| `/orders/[id]` | Owner only | Redirects to `/login?next=%2Forders%2F[id]` | `403 · Access denied` (`forbidden()`) |
| `/profile` | `USER` or `ADMIN` | Redirects to `/login?next=%2Fprofile` | Scoped strictly to `session.user.id` |
| `/admin` | `ADMIN` only | Redirects to `/login?next=%2Fadmin` | HTTP `403` (`forbidden()`) |
| `/admin/products` | `ADMIN` only | Redirects to `/login?next=...` | HTTP `403` (`forbidden()`) |
| `/admin/categories` | `ADMIN` only | Redirects to `/login?next=...` | HTTP `403` (`forbidden()`) |
| `/admin/orders` | `ADMIN` only | Redirects to `/login?next=...` | HTTP `403` (`forbidden()`) |
| `/admin/users` | `ADMIN` only | Redirects to `/login?next=...` | HTTP `403` (`forbidden()`) |

### Backend JSON API Routes

| Method & Endpoint | Auth Guard | Ownership / Authorization Rule | Guest | Wrong Role / IDOR |
|---|---|---|---|---|
| `POST /api/auth/register` | Public (rate-limited) | Always creates `Role.USER`; strips client `role` | `201` | — |
| `POST /api/auth/login` | Public (rate-limited) | Constant-time dummy-hash compare; generic error | `200` / `401` | — |
| `POST /api/auth/logout` | Public | Clears `session` cookie (`Max-Age=0`) | `200` | — |
| `GET /api/auth/me` | `requireAuth()` | Returns authenticated user (`publicUserSelect`) | `401` | — |
| `GET /api/categories` | Public | Active categories + active product counts | `200` | — |
| `GET /api/products` | Public | Non-archived products with search/filter/sort/page | `200` | — |
| `GET /api/products/[slug]` | Public | Non-archived product detail (`404` if archived) | `200` / `404` | — |
| `GET, PATCH /api/profile` | `requireAuth()` | Reads/updates `user.id` only; strips `role` | `401` | — |
| `POST /api/profile/addresses` | `requireAuth()` | Creates saved address for `user.id` | `401` | — |
| `DELETE /api/profile/addresses/[id]` | `requireAuth()` | `requireOwner(address.userId, user)` | `401` | `403` |
| `GET, DELETE /api/cart` | `requireAuth()` | Reads/clears `user.id`'s cart only | `401` | — |
| `POST /api/cart/items` | `requireAuth()` | Adds to `user.id`'s cart; enforces `qty <= stock`; ignores client price | `401` | — |
| `PATCH, DELETE /api/cart/items/[itemId]` | `requireAuth()` | `requireOwner(item.cart.userId, user)` + stock check | `401` | `403` |
| `GET, POST /api/orders` | `requireAuth()` | Lists `user.id` orders / places transactional order | `401` | `403` if foreign `savedAddressId` |
| `GET /api/orders/[id]` | `requireAuth()` | `requireOwner(order.userId, user)` | `401` | `403` |
| `POST /api/orders/[id]/cancel` | `requireAuth()` | `requireOwner(order.userId, user)` + must be `PENDING` | `401` | `403` |
| `GET /api/admin/stats` | `requireRole("ADMIN")` | DB role re-check on every request | `401` | `403` |
| `GET, POST /api/admin/products` | `requireRole("ADMIN")` | DB role re-check; Zod validation | `401` | `403` |
| `PATCH /api/admin/products/[id]` | `requireRole("ADMIN")` | Edit fields / archive or restore product | `401` | `403` |
| `GET, POST /api/admin/categories` | `requireRole("ADMIN")` | DB role re-check; unique name & slug | `401` | `403` |
| `PATCH, DELETE /api/admin/categories/[id]` | `requireRole("ADMIN")` | Blocks deleting categories with products (`409`) | `401` | `403` |
| `GET /api/admin/orders` | `requireRole("ADMIN")` | Lists all customer orders | `401` | `403` |
| `PATCH /api/admin/orders/[id]` | `requireRole("ADMIN")` | Enforces state machine; restores stock on `CANCELLED` | `401` | `403` |
| `GET /api/admin/users` | `requireRole("ADMIN")` | Lists users & net spend (never selects `passwordHash`) | `401` | `403` |

---

## Mandatory Requirements Checklist

| Requirement | Implementation File(s) |
|---|---|
| **Data Model**: `User`, `Category`, `Product`, `Cart`, `CartItem`, `Order`, `OrderItem`, `Address` with relations, indexes, unique constraints, enums & integer paise | `prisma/schema.prisma`, `prisma/migrations/20261205200026_init/migration.sql`, `src/lib/money.ts` |
| **Seed script**: 1 admin, 2 users, 5 categories, 20 products | `prisma/seed.ts` |
| **Registration (name, email, password, confirmPassword), login, logout** | `src/app/api/auth/register/route.ts`, `src/app/api/auth/login/route.ts`, `src/app/api/auth/logout/route.ts`, `src/components/auth/register-form.tsx`, `src/components/auth/login-form.tsx`, `src/components/auth/logout-button.tsx` |
| **Passwords hashed with bcrypt (cost 12); never log or return passwords/hashes** | `src/lib/password.ts`, `src/lib/auth/guards.ts` (`publicUserSelect`) |
| **Signed JWT (`jose`) with expiry, secret from env, `httpOnly`, `SameSite=Lax`, `Secure` in prod; logout clears cookie** | `src/lib/auth/token.ts`, `src/lib/auth/cookie.ts`, `src/lib/env.ts` |
| **Protected pages (`/cart`, `/checkout`, `/orders`, `/profile`, `/admin/*`) redirect guests to `/login?next=...` and return after login** | `src/proxy.ts`, `src/lib/auth/guards.ts` (`requireAuthPage`, `requireRolePage`), `src/lib/auth/redirect.ts` |
| **Clear error messages: field validation, duplicate email, generic `"Invalid email or password"`, expired session, server failure** | `src/lib/validation/auth.ts`, `src/lib/http-error.ts`, `src/lib/api.ts`, `src/app/api/auth/login/route.ts`, `src/app/api/auth/register/route.ts` |
| **Rate limit login and registration** | `src/lib/rate-limit.ts`, `src/app/api/auth/login/route.ts`, `src/app/api/auth/register/route.ts` |
| **Shared `requireAuth()` and `requireRole("ADMIN")` enforced in every backend route, returning `401` / `403`** | `src/lib/auth/guards.ts`, all routes under `src/app/api/` |
| **Re-check user's role from PostgreSQL on admin actions** | `src/lib/auth/guards.ts` (`getSessionState` -> `db.user.findUnique`) |
| **Ownership checks preventing IDOR on cart, orders, addresses & profile** | `src/lib/auth/guards.ts` (`requireOwner`), `src/app/api/cart/items/[itemId]/route.ts`, `src/lib/data/orders.ts`, `src/app/api/profile/addresses/[id]/route.ts` |
| **Public registration always creates `USER` and ignores client `role`** | `src/lib/validation/auth.ts`, `src/app/api/auth/register/route.ts` |
| **Catalogue**: grid, detail page, categories, search, price filter, sorting, pagination, stock status | `src/app/(storefront)/page.tsx`, `src/app/products/[slug]/page.tsx`, `src/lib/data/catalogue.ts`, `src/lib/validation/catalogue.ts` |
| **Cart**: add, update quantity, remove, subtotal, DB persistence, never allow `quantity > stock` | `src/app/cart/page.tsx`, `src/components/cart/cart-client.tsx`, `src/app/api/cart/items/route.ts`, `src/app/api/cart/items/[itemId]/route.ts` |
| **Checkout**: shipping address, summary, simulated COD & card payment (no real card data), server recalculates prices, single-transaction stock reduction (anti-oversell), idempotent double-submit protection | `src/app/checkout/page.tsx`, `src/components/checkout/checkout-client.tsx`, `src/lib/data/orders.ts` (`placeOrderFromCart`), `src/lib/validation/checkout.ts` |
| **Orders**: history, details, cancel while `PENDING` (restoring stock), valid transitions (`PENDING`, `CONFIRMED`, `SHIPPED`, `DELIVERED`, `CANCELLED`), price snapshot at purchase | `src/app/orders/(list)/page.tsx`, `src/app/orders/[id]/page.tsx`, `src/lib/orders/transitions.ts`, `src/lib/data/orders.ts` |
| **Admin dashboard**: revenue, order count, customer count, low-stock list; product create/edit/archive; category CRUD; view all orders & update status; view users | `src/app/admin/page.tsx`, `src/app/admin/products/page.tsx`, `src/app/admin/categories/page.tsx`, `src/app/admin/orders/page.tsx`, `src/app/admin/users/page.tsx`, `src/app/api/admin/**` |
| **Automated API & Permission Tests (Vitest)** | `tests/auth.test.ts`, `tests/permissions.test.ts`, `tests/commerce.test.ts` |
