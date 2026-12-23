-- =============================================================================
-- Golden Bird Hotel Pushpak — Development Seed Data
-- Migration: 003_seed_data.sql
-- =============================================================================

insert into public.hotel_settings (id, hotel_name, tax_rate_rooms, tax_rate_food, service_charge_percent, delivery_fee, free_delivery_threshold, cash_payment_enabled, online_payment_enabled)
values (1, 'Golden Bird Hotel Pushpak', 12.00, 5.00, 5.00, 60.00, 1200.00, true, true)
on conflict (id) do nothing;

insert into public.coupons (code, description, discount_type, discount_value, min_order_amount, max_discount_amount, applies_to, is_active)
values
  ('WELCOME10', '10% off your first food or room order', 'percentage', 10.00, 500.00, 1000.00, 'all', true),
  ('PUSHPAK15', '15% off royal dining orders above ₹1,200', 'percentage', 15.00, 1200.00, 750.00, 'food', true),
  ('STAY500', 'Flat ₹500 off luxury stays above ₹4,500', 'fixed', 500.00, 4500.00, 500.00, 'room', true)
on conflict (code) do nothing;

insert into public.food_categories (name, slug, description, sort_order)
values
  ('Royal Starters', 'royal-starters', 'Handcrafted kebabs, tandoori delicacies, and crisp small plates.', 1),
  ('Main Course', 'main-course', 'Slow-simmered curries, heritage gravies, and signature chef creations.', 2),
  ('Biryani & Rice', 'biryani-rice', 'Fragrant dum biryanis sealed in brass handis with saffron and whole spices.', 3),
  ('Artisan Breads', 'artisan-breads', 'Freshly baked naans, kulchas, and parathas from our clay tandoor.', 4),
  ('Desserts', 'desserts', 'Indulgent Indian mithai and contemporary patisserie finales.', 5),
  ('Beverages', 'beverages', 'Botanical mocktails, single-origin coffees, and spiced chai.', 6)
on conflict (slug) do nothing;

insert into public.restaurant_tables (table_number, name, capacity, section, is_active)
values
  ('T-01', 'Courtyard Window 1', 2, 'Main Dining Hall', true),
  ('T-02', 'Courtyard Window 2', 4, 'Main Dining Hall', true),
  ('T-03', 'Heritage Chandelier 3', 4, 'Main Dining Hall', true),
  ('T-04', 'Royal Alcove 4', 6, 'Private Dining', true),
  ('T-05', 'Garden Terrace 5', 4, 'Rooftop Terrace', true),
  ('T-06', 'Starlight Pavilion 6', 8, 'Rooftop Terrace', true)
on conflict (table_number) do nothing;
