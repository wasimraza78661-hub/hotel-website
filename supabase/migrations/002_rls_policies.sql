-- =============================================================================
-- Golden Bird Hotel Pushpak — Row Level Security Policies & Storage
-- Migration: 002_rls_policies.sql
-- IMPORTANT: Test all policies against a staging Supabase project before launch.
-- =============================================================================

-- Enable RLS on every table
alter table public.profiles enable row level security;
alter table public.admin_roles enable row level security;
alter table public.rooms enable row level security;
alter table public.room_images enable row level security;
alter table public.restaurant_tables enable row level security;
alter table public.qr_codes enable row level security;
alter table public.room_bookings enable row level security;
alter table public.food_categories enable row level security;
alter table public.food_items enable row level security;
alter table public.food_images enable row level security;
alter table public.coupons enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.status_history enable row level security;
alter table public.payments enable row level security;
alter table public.reviews enable row level security;
alter table public.gallery_images enable row level security;
alter table public.notifications enable row level security;
alter table public.hotel_settings enable row level security;

-- -----------------------------------------------------------------------------
-- PROFILES & ADMIN ROLES
-- -----------------------------------------------------------------------------
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id or public.is_admin());

create policy "Users can update own non-role profile fields"
  on public.profiles for update
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and role = (select role from public.profiles where id = auth.uid())
  );

create policy "Admins manage profiles"
  on public.profiles for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "Only admins read admin_roles"
  on public.admin_roles for select
  using (public.is_admin());

create policy "Only super_admin manages admin_roles"
  on public.admin_roles for all
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role = 'super_admin' and is_active = true
    )
  )
  with check (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role = 'super_admin' and is_active = true
    )
  );

-- -----------------------------------------------------------------------------
-- PUBLIC CATALOG (Rooms, Images, Categories, Food Items, Gallery, Reviews)
-- -----------------------------------------------------------------------------
create policy "Public can read active rooms"
  on public.rooms for select
  using (is_archived = false or public.is_admin());

create policy "Admins manage rooms"
  on public.rooms for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "Public can read room images"
  on public.room_images for select
  using (true);

create policy "Admins manage room images"
  on public.room_images for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "Public can read active food categories"
  on public.food_categories for select
  using (is_active = true or public.is_admin());

create policy "Admins manage food categories"
  on public.food_categories for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "Public can read food items"
  on public.food_items for select
  using (true);

create policy "Admins manage food items"
  on public.food_items for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "Public can read food images"
  on public.food_images for select
  using (true);

create policy "Admins manage food images"
  on public.food_images for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "Public can read gallery images"
  on public.gallery_images for select
  using (true);

create policy "Admins manage gallery images"
  on public.gallery_images for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "Public can read published reviews"
  on public.reviews for select
  using (is_published = true or public.is_admin());

create policy "Authenticated users can submit reviews"
  on public.reviews for insert
  with check (auth.uid() = user_id or user_id is null);

create policy "Admins manage reviews"
  on public.reviews for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "Public can read non-sensitive hotel settings"
  on public.hotel_settings for select
  using (true);

create policy "Admins update hotel settings"
  on public.hotel_settings for all
  using (public.is_admin())
  with check (public.is_admin());

-- -----------------------------------------------------------------------------
-- TABLES & QR CODES (Strict admin access; QR token lookup happens server-side)
-- -----------------------------------------------------------------------------
create policy "Only admins read/manage restaurant tables"
  on public.restaurant_tables for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "Only admins read/manage QR codes"
  on public.qr_codes for all
  using (public.is_admin())
  with check (public.is_admin());

-- -----------------------------------------------------------------------------
-- COUPONS (Validated server-side; admins manage)
-- -----------------------------------------------------------------------------
create policy "Only admins manage coupons"
  on public.coupons for all
  using (public.is_admin())
  with check (public.is_admin());

-- -----------------------------------------------------------------------------
-- ROOM BOOKINGS (Strict customer isolation; server creates via validated API)
-- -----------------------------------------------------------------------------
create policy "Customers read own bookings"
  on public.room_bookings for select
  using (auth.uid() = user_id or public.is_admin());

create policy "Admins manage all bookings"
  on public.room_bookings for all
  using (public.is_admin())
  with check (public.is_admin());

-- Direct client inserts/updates are denied; bookings go through validated server API
-- using service role key (which verifies dates, occupancy, price, and conflicts).

-- -----------------------------------------------------------------------------
-- ORDERS & ORDER ITEMS (Strict ownership; admin updates only)
-- -----------------------------------------------------------------------------
create policy "Customers read own orders"
  on public.orders for select
  using (auth.uid() = user_id or public.is_admin());

create policy "Customers read own order items"
  on public.order_items for select
  using (
    public.is_admin() or exists (
      select 1 from public.orders
      where orders.id = order_items.order_id and orders.user_id = auth.uid()
    )
  );

create policy "Admins manage orders"
  on public.orders for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "Admins manage order items"
  on public.order_items for all
  using (public.is_admin())
  with check (public.is_admin());

-- -----------------------------------------------------------------------------
-- STATUS HISTORY & PAYMENTS
-- -----------------------------------------------------------------------------
create policy "Admins read status history"
  on public.status_history for select
  using (public.is_admin());

create policy "Customers read own order/booking status history"
  on public.status_history for select
  using (
    (entity_type = 'order' and exists (
      select 1 from public.orders where id = entity_id and user_id = auth.uid()
    ))
    or
    (entity_type = 'booking' and exists (
      select 1 from public.room_bookings where id = entity_id and user_id = auth.uid()
    ))
  );

create policy "Admins insert status history"
  on public.status_history for insert
  with check (public.is_admin());

create policy "Admins manage payments"
  on public.payments for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "Customers view own payments"
  on public.payments for select
  using (
    (entity_type = 'order' and exists (
      select 1 from public.orders where id = entity_id and user_id = auth.uid()
    ))
    or
    (entity_type = 'booking' and exists (
      select 1 from public.room_bookings where id = entity_id and user_id = auth.uid()
    ))
  );

-- -----------------------------------------------------------------------------
-- NOTIFICATIONS
-- -----------------------------------------------------------------------------
create policy "Users view own notifications"
  on public.notifications for select
  using (
    recipient_user_id = auth.uid()
    or (is_admin_alert = true and public.is_admin())
  );

create policy "Users mark own notifications read"
  on public.notifications for update
  using (
    recipient_user_id = auth.uid()
    or (is_admin_alert = true and public.is_admin())
  )
  with check (
    recipient_user_id = auth.uid()
    or (is_admin_alert = true and public.is_admin())
  );

-- -----------------------------------------------------------------------------
-- STORAGE BUCKETS (Public read for hotel media, admin-only write/delete)
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('hotel-media', 'hotel-media', true)
on conflict (id) do nothing;

create policy "Public read hotel-media"
  on storage.objects for select
  using (bucket_id = 'hotel-media');

create policy "Admin upload hotel-media"
  on storage.objects for insert
  with check (bucket_id = 'hotel-media' and public.is_admin());

create policy "Admin update hotel-media"
  on storage.objects for update
  using (bucket_id = 'hotel-media' and public.is_admin());

create policy "Admin delete hotel-media"
  on storage.objects for delete
  using (bucket_id = 'hotel-media' and public.is_admin());
