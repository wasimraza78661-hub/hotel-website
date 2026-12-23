-- =============================================================================
-- Golden Bird Hotel Pushpak — Initial Database Schema
-- Migration: 001_initial_schema.sql
-- Target: PostgreSQL 15+ (Supabase)
-- =============================================================================

create extension if not exists "pgcrypto";
create extension if not exists "btree_gist";

-- -----------------------------------------------------------------------------
-- ENUMS
-- -----------------------------------------------------------------------------
do $$ begin
  create type user_role as enum ('customer', 'staff', 'admin', 'super_admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type room_category as enum ('Deluxe', 'Superior', 'Executive', 'Suite', 'Royal Suite', 'Family');
exception when duplicate_object then null; end $$;

do $$ begin
  create type booking_status as enum ('pending', 'confirmed', 'checked_in', 'checked_out', 'cancellation_requested', 'cancelled', 'rejected');
exception when duplicate_object then null; end $$;

do $$ begin
  create type order_type as enum ('QR_ROOM', 'QR_TABLE', 'DELIVERY');
exception when duplicate_object then null; end $$;

do $$ begin
  create type order_status as enum ('New', 'Accepted', 'Preparing', 'Ready', 'Out for Delivery', 'Delivered', 'Cancelled', 'Rejected');
exception when duplicate_object then null; end $$;

do $$ begin
  create type payment_status as enum ('pending', 'authorized', 'paid', 'failed', 'refunded', 'partially_refunded', 'cash_on_delivery', 'pay_at_hotel');
exception when duplicate_object then null; end $$;

do $$ begin
  create type payment_method as enum ('razorpay', 'cash', 'pay_at_hotel', 'card_at_desk');
exception when duplicate_object then null; end $$;

do $$ begin
  create type qr_target_type as enum ('room', 'table');
exception when duplicate_object then null; end $$;

do $$ begin
  create type discount_type as enum ('percentage', 'fixed');
exception when duplicate_object then null; end $$;

-- -----------------------------------------------------------------------------
-- UTILITY TRIGGER FOR updated_at
-- -----------------------------------------------------------------------------
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 1. PROFILES & ADMIN ROLES
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null,
  phone text,
  avatar_url text,
  role user_role not null default 'customer',
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.handle_updated_at();

create or replace function public.is_admin(check_uid uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = check_uid
      and is_active = true
      and role in ('admin', 'super_admin', 'staff')
  );
$$;

-- Explicit admin_roles mapping table for fine-grained RBAC permissions
create table if not exists public.admin_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  role user_role not null check (role in ('staff', 'admin', 'super_admin')),
  permissions jsonb not null default '{"rooms":true,"bookings":true,"menu":true,"orders":true,"tables":true,"qr":true,"customers":true,"gallery":true,"payments":true,"reports":true}'::jsonb,
  granted_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now())
);

-- -----------------------------------------------------------------------------
-- 2. ROOMS & ROOM IMAGES
-- -----------------------------------------------------------------------------
create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  room_number text not null unique,
  name text not null,
  category room_category not null,
  short_description text not null,
  description text not null,
  price_per_night numeric(12,2) not null check (price_per_night >= 0),
  max_occupancy integer not null default 2 check (max_occupancy > 0),
  bed_type text not null,
  size_sqft integer not null default 350,
  floor integer not null default 1,
  amenities text[] not null default '{}',
  is_available boolean not null default true,
  is_featured boolean not null default false,
  is_archived boolean not null default false,
  view_type text,
  rating numeric(3,2) not null default 4.8 check (rating >= 0 and rating <= 5),
  review_count integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_rooms_category on public.rooms(category) where not is_archived;
create index if not exists idx_rooms_featured on public.rooms(is_featured) where not is_archived;

create trigger trg_rooms_updated_at
  before update on public.rooms
  for each row execute function public.handle_updated_at();

create table if not exists public.room_images (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  url text not null,
  alt_text text not null default '',
  sort_order integer not null default 0,
  is_primary boolean not null default false,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_room_images_room on public.room_images(room_id, sort_order);

-- -----------------------------------------------------------------------------
-- 3. RESTAURANT TABLES
-- -----------------------------------------------------------------------------
create table if not exists public.restaurant_tables (
  id uuid primary key default gen_random_uuid(),
  table_number text not null unique,
  name text not null,
  capacity integer not null default 4 check (capacity > 0),
  section text not null default 'Main Dining Hall',
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create trigger trg_restaurant_tables_updated_at
  before update on public.restaurant_tables
  for each row execute function public.handle_updated_at();

-- -----------------------------------------------------------------------------
-- 4. QR CODES & TOKENS (Secure server-verified tokens)
-- -----------------------------------------------------------------------------
create table if not exists public.qr_codes (
  id uuid primary key default gen_random_uuid(),
  token text not null unique,
  target_type qr_target_type not null,
  room_id uuid references public.rooms(id) on delete cascade,
  table_id uuid references public.restaurant_tables(id) on delete cascade,
  label text not null,
  location_code text not null,
  is_active boolean not null default true,
  scan_count integer not null default 0,
  last_scanned_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint chk_qr_single_target check (
    (target_type = 'room' and room_id is not null and table_id is null) or
    (target_type = 'table' and table_id is not null and room_id is null)
  )
);

create index if not exists idx_qr_codes_token on public.qr_codes(token) where is_active = true;
create index if not exists idx_qr_codes_room on public.qr_codes(room_id);
create index if not exists idx_qr_codes_table on public.qr_codes(table_id);

create trigger trg_qr_codes_updated_at
  before update on public.qr_codes
  for each row execute function public.handle_updated_at();

-- -----------------------------------------------------------------------------
-- 5. ROOM BOOKINGS (With overlapping reservation exclusion constraint!)
-- -----------------------------------------------------------------------------
create table if not exists public.room_bookings (
  id uuid primary key default gen_random_uuid(),
  booking_reference text not null unique,
  room_id uuid not null references public.rooms(id) on delete restrict,
  user_id uuid references public.profiles(id) on delete set null,
  guest_name text not null,
  guest_email text not null,
  guest_phone text not null,
  check_in date not null,
  check_out date not null,
  guests integer not null check (guests > 0),
  nights integer not null check (nights > 0),
  price_per_night numeric(12,2) not null check (price_per_night >= 0),
  subtotal numeric(12,2) not null check (subtotal >= 0),
  tax_amount numeric(12,2) not null default 0 check (tax_amount >= 0),
  discount_amount numeric(12,2) not null default 0 check (discount_amount >= 0),
  total_amount numeric(12,2) not null check (total_amount >= 0),
  coupon_code text,
  special_requests text,
  status booking_status not null default 'pending',
  payment_status payment_status not null default 'pending',
  payment_method payment_method not null default 'pay_at_hotel',
  cancellation_reason text,
  access_token_hash text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint chk_booking_dates check (check_out > check_in)
);

-- Prevent overlapping confirmed/active/pending reservations for the same room!
alter table public.room_bookings
  add constraint excl_room_bookings_no_overlap
  exclude using gist (
    room_id with =,
    daterange(check_in, check_out, '[)') with &&
  )
  where (status in ('pending', 'confirmed', 'checked_in', 'cancellation_requested'));

create index if not exists idx_room_bookings_room_dates on public.room_bookings(room_id, check_in, check_out);
create index if not exists idx_room_bookings_user on public.room_bookings(user_id);
create index if not exists idx_room_bookings_status on public.room_bookings(status);

create trigger trg_room_bookings_updated_at
  before update on public.room_bookings
  for each row execute function public.handle_updated_at();

-- -----------------------------------------------------------------------------
-- 6. FOOD CATEGORIES, FOOD ITEMS & FOOD IMAGES
-- -----------------------------------------------------------------------------
create table if not exists public.food_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  description text,
  image_url text,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.food_items (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.food_categories(id) on delete restrict,
  slug text not null unique,
  name text not null,
  short_description text not null,
  description text not null,
  price numeric(12,2) not null check (price >= 0),
  is_veg boolean not null default true,
  is_available boolean not null default true,
  is_popular boolean not null default false,
  is_recommended boolean not null default false,
  spice_level text not null default 'medium' check (spice_level in ('mild', 'medium', 'spicy')),
  preparation_time_mins integer not null default 20,
  calories integer,
  allergens text[] not null default '{}',
  ingredients text[] not null default '{}',
  rating numeric(3,2) not null default 4.7 check (rating >= 0 and rating <= 5),
  review_count integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_food_items_category on public.food_items(category_id);
create index if not exists idx_food_items_popular on public.food_items(is_popular) where is_available = true;

create trigger trg_food_items_updated_at
  before update on public.food_items
  for each row execute function public.handle_updated_at();

create table if not exists public.food_images (
  id uuid primary key default gen_random_uuid(),
  food_item_id uuid not null references public.food_items(id) on delete cascade,
  url text not null,
  alt_text text not null default '',
  sort_order integer not null default 0,
  is_primary boolean not null default false,
  created_at timestamptz not null default timezone('utc', now())
);

-- -----------------------------------------------------------------------------
-- 7. COUPONS
-- -----------------------------------------------------------------------------
create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  description text not null,
  discount_type discount_type not null,
  discount_value numeric(12,2) not null check (discount_value > 0),
  min_order_amount numeric(12,2) not null default 0,
  max_discount_amount numeric(12,2),
  applies_to text not null default 'all' check (applies_to in ('all', 'room', 'food')),
  usage_limit integer,
  usage_count integer not null default 0,
  valid_from timestamptz not null default timezone('utc', now()),
  valid_until timestamptz not null default (timezone('utc', now()) + interval '1 year'),
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now())
);

-- -----------------------------------------------------------------------------
-- 8. ORDERS & ORDER ITEMS
-- -----------------------------------------------------------------------------
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  order_type order_type not null,
  status order_status not null default 'New',
  user_id uuid references public.profiles(id) on delete set null,
  -- QR source location (populated strictly from server-verified qr_codes)
  qr_code_id uuid references public.qr_codes(id) on delete set null,
  room_id uuid references public.rooms(id) on delete set null,
  room_number text,
  table_id uuid references public.restaurant_tables(id) on delete set null,
  table_number text,
  -- External delivery details (ONLY for DELIVERY orders)
  customer_name text,
  customer_phone text,
  delivery_address text,
  delivery_instructions text,
  -- Pricing (computed server-side from authoritative DB prices)
  subtotal numeric(12,2) not null check (subtotal >= 0),
  tax_amount numeric(12,2) not null default 0 check (tax_amount >= 0),
  service_charge numeric(12,2) not null default 0 check (service_charge >= 0),
  delivery_fee numeric(12,2) not null default 0 check (delivery_fee >= 0),
  discount_amount numeric(12,2) not null default 0 check (discount_amount >= 0),
  total_amount numeric(12,2) not null check (total_amount >= 0),
  coupon_code text,
  -- Payment
  payment_method payment_method not null default 'cash',
  payment_status payment_status not null default 'pending',
  -- Guest order access token hash (for unauthenticated tracking)
  access_token_hash text not null,
  notes text,
  version integer not null default 1, -- optimistic concurrency guard
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint chk_order_location check (
    (order_type = 'QR_ROOM' and room_number is not null and delivery_address is null and table_number is null) or
    (order_type = 'QR_TABLE' and table_number is not null and delivery_address is null and room_number is null) or
    (order_type = 'DELIVERY' and delivery_address is not null and customer_name is not null and customer_phone is not null and room_number is null and table_number is null)
  )
);

create index if not exists idx_orders_type_status on public.orders(order_type, status);
create index if not exists idx_orders_user on public.orders(user_id);
create index if not exists idx_orders_created_at on public.orders(created_at desc);

create trigger trg_orders_updated_at
  before update on public.orders
  for each row execute function public.handle_updated_at();

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  food_item_id uuid references public.food_items(id) on delete set null,
  name text not null,
  image_url text,
  is_veg boolean not null default true,
  unit_price numeric(12,2) not null check (unit_price >= 0),
  quantity integer not null check (quantity > 0),
  total_price numeric(12,2) not null check (total_price >= 0),
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_order_items_order on public.order_items(order_id);

-- -----------------------------------------------------------------------------
-- 9. STATUS HISTORY (Audit log for orders and bookings)
-- -----------------------------------------------------------------------------
create table if not exists public.status_history (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('order', 'booking', 'payment')),
  entity_id uuid not null,
  from_status text,
  to_status text not null,
  changed_by uuid references public.profiles(id) on delete set null,
  changed_by_name text not null default 'System',
  note text,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_status_history_entity on public.status_history(entity_type, entity_id, created_at desc);

-- -----------------------------------------------------------------------------
-- 10. PAYMENTS
-- -----------------------------------------------------------------------------
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('order', 'booking')),
  entity_id uuid not null,
  reference_number text not null,
  provider text not null check (provider in ('razorpay', 'cash', 'pay_at_hotel')),
  provider_order_id text,
  provider_payment_id text unique,
  provider_signature text,
  amount numeric(12,2) not null check (amount >= 0),
  currency text not null default 'INR',
  status payment_status not null default 'pending',
  refund_amount numeric(12,2) not null default 0,
  refund_reference text,
  webhook_payload jsonb,
  failure_reason text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_payments_entity on public.payments(entity_type, entity_id);
create index if not exists idx_payments_provider_order on public.payments(provider_order_id);

create trigger trg_payments_updated_at
  before update on public.payments
  for each row execute function public.handle_updated_at();

-- -----------------------------------------------------------------------------
-- 11. REVIEWS, GALLERY, NOTIFICATIONS & SETTINGS
-- -----------------------------------------------------------------------------
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  guest_name text not null,
  guest_title text default 'Verified Guest',
  rating integer not null check (rating >= 1 and rating <= 5),
  comment text not null,
  target_type text not null default 'hotel' check (target_type in ('hotel', 'room', 'food')),
  target_id uuid,
  is_published boolean not null default true,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.gallery_images (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null check (category in ('Hotel', 'Rooms', 'Dining', 'Pool & Spa', 'Events')),
  url text not null,
  alt_text text not null default '',
  sort_order integer not null default 0,
  is_featured boolean not null default false,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_user_id uuid references public.profiles(id) on delete cascade,
  is_admin_alert boolean not null default false,
  type text not null,
  title text not null,
  message text not null,
  entity_type text,
  entity_id uuid,
  is_read boolean not null default false,
  channel text not null default 'in_app' check (channel in ('in_app', 'email', 'sms')),
  delivery_status text not null default 'queued',
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_notifications_recipient on public.notifications(recipient_user_id, is_read, created_at desc);
create index if not exists idx_notifications_admin on public.notifications(is_admin_alert, is_read, created_at desc);

create table if not exists public.hotel_settings (
  id integer primary key default 1 check (id = 1),
  hotel_name text not null default 'Golden Bird Hotel Pushpak',
  tax_rate_rooms numeric(5,2) not null default 12.00,
  tax_rate_food numeric(5,2) not null default 5.00,
  service_charge_percent numeric(5,2) not null default 5.00,
  delivery_fee numeric(10,2) not null default 60.00,
  free_delivery_threshold numeric(10,2) not null default 1200.00,
  cash_payment_enabled boolean not null default true,
  online_payment_enabled boolean not null default true,
  updated_at timestamptz not null default timezone('utc', now())
);

-- Enable Supabase Realtime on live tables
alter publication supabase_realtime add table public.orders;
alter publication supabase_realtime add table public.room_bookings;
alter publication supabase_realtime add table public.notifications;
