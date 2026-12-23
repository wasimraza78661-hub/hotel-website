# Golden Bird Hotel Pushpak — Setup & Deployment Guide

This guide covers local development, Supabase database setup, Row Level Security (RLS), Razorpay payment configuration, QR code management, and Vercel production deployment.

---

## 1. Prerequisites
- **Node.js** 18.18+ (LTS recommended)
- **npm** 9+
- A **Supabase** project (for production database, Auth, Realtime, and Storage)
- A **Razorpay** account (test/sandbox keys first)
- A **Vercel** account (recommended hosting)

---

## 2. Installation & Local Development

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`.

### Local Development Mode (Zero-Config)
When `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are left empty in `.env.local`, the app automatically uses a transactional local JSON store (`data/db.json`) with realistic seed data and displays a **"Local Dev Mode"** badge in the admin header.

Default local dev credentials (override via `.env.local` in production):
- **Owner Admin:** `admin@goldenbirdpushpak.com` / `123456789`
- **Demo Guest:** `guest@goldenbirdpushpak.com` / `Guest@Pushpak2026`

Demo QR menu routes for immediate testing:
- Room 101 QR: `/qr/rm101_pushpak_demo_token_a1`
- Table T-01 QR: `/qr/tb01_pushpak_demo_token_x1`

---

## 3. Environment Variables
Copy `.env.example` to `.env.local` and configure:

| Variable | Scope | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Public | Canonical URL encoded into QR codes |
| `NEXT_PUBLIC_DEMO_MODE` | Public | Set `false` in production |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | Supabase anon public key |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server-Only** | Privileged server key for validated API writes |
| `SESSION_SECRET` | **Server-Only** | 64-char hex secret for HMAC session cookies |
| `ORDER_TOKEN_SECRET` | **Server-Only** | 64-char hex secret for guest order access tokens |
| `NEXT_PUBLIC_RAZORPAY_KEY_ID` | Public | Razorpay Key ID (`rzp_test_...` first) |
| `RAZORPAY_KEY_SECRET` | **Server-Only** | Razorpay Key Secret |
| `RAZORPAY_WEBHOOK_SECRET` | **Server-Only** | Razorpay webhook HMAC secret |
| `RESEND_API_KEY` | **Server-Only** | Optional email delivery via Resend |
| `NOTIFICATION_FROM_EMAIL` | Server-Only | Verified sender address |

Generate strong secrets with:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

---

## 4. Supabase Database Setup & Migrations

In your Supabase Dashboard → **SQL Editor**, execute these migrations in order:

1. `supabase/migrations/001_initial_schema.sql`
   - Creates all tables (`profiles`, `admin_roles`, `rooms`, `room_images`, `room_bookings`, `restaurant_tables`, `qr_codes`, `food_categories`, `food_items`, `food_images`, `orders`, `order_items`, `payments`, `coupons`, `reviews`, `gallery_images`, `notifications`, `status_history`, `hotel_settings`).
   - Adds a PostgreSQL GiST exclusion constraint (`excl_room_bookings_no_overlap`) that enforces non-overlapping reservations at the database level.
   - Enables Supabase Realtime on `orders`, `room_bookings`, and `notifications`.
2. `supabase/migrations/002_rls_policies.sql`
   - Enables Row Level Security on every table.
   - Isolates customer bookings, orders, order items, status history, payments, and notifications.
   - Restricts all catalog writes, QR codes, tables, and admin analytics strictly to `public.is_admin()`.
   - Creates the `hotel-media` Storage bucket with public read and admin-only upload/delete.
3. `supabase/migrations/003_seed_data.sql`
   - Seeds default settings, sample coupons, food categories, and restaurant tables.

> **Important Security Verification:** Before launching publicly, test RLS policies in a staging Supabase project using both an anon key, a normal customer JWT, and an admin JWT.

---

## 5. Creating the First Admin Account (Supabase)
1. Register a user in Supabase Auth (Dashboard → Authentication → Users → Add user).
2. Promote that user in SQL Editor:
```sql
insert into public.profiles (id, email, full_name, role, is_active)
values ('<AUTH_USER_UUID>', 'owner@goldenbirdpushpak.com', 'Hotel Owner', 'super_admin', true)
on conflict (id) do update set role = 'super_admin', is_active = true;

insert into public.admin_roles (user_id, role)
values ('<AUTH_USER_UUID>', 'super_admin')
on conflict (user_id) do update set role = 'super_admin';
```

---

## 6. QR Code Generation & Security
- Every room and table automatically receives an opaque, randomly generated token (zero personal data inside QR codes).
- Open **Admin → QR Studio** (`/admin/qr-codes`) to:
  - Generate/sync missing QR codes.
  - Download high-resolution **PNG** files.
  - Open **Print PDF Sheet** (`window.print()` with dedicated `@media print` 2-column card layout).
  - Activate/deactivate codes or rotate/regenerate compromised tokens (immediately invalidating old printouts).
- Checkout strictly validates the server-signed HttpOnly QR cookie against the active database record — manually supplied room/table IDs in request bodies are ignored and rejected.

---

## 7. Razorpay Payment Configuration
1. Start in **Test Mode** inside the Razorpay Dashboard.
2. Add `NEXT_PUBLIC_RAZORPAY_KEY_ID` (`rzp_test_...`) and `RAZORPAY_KEY_SECRET` to `.env.local` (and Vercel env vars).
3. Configure a webhook pointing to:
   `https://your-domain.com/api/payments/razorpay/webhook`
   Events: `payment.captured`, `payment.failed`.
4. Copy the webhook signing secret into `RAZORPAY_WEBHOOK_SECRET`.
5. Payment records are **never** marked `paid` based on frontend responses alone — settlement happens exclusively after HMAC-SHA256 webhook signature verification.

---

## 8. Deployment to Vercel
1. Push the repository to GitHub/GitLab.
2. Import into Vercel and select the **Next.js** framework preset.
3. Add all required environment variables from `.env.example` (set `NEXT_PUBLIC_SITE_URL` to your production HTTPS domain and `NEXT_PUBLIC_DEMO_MODE=false`).
4. Deploy and run `npm run test:security -- https://your-domain.com`.
5. Re-download/print production QR codes from `/admin/qr-codes` so they point to your production domain.

---

## 9. Verification Commands
```bash
npm run typecheck
npm run lint
npm run build
# With server running:
npm run test:security -- http://localhost:3000
```
