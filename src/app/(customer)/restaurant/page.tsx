'use client';

import React, { useEffect, useState, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Search, ShoppingBag, QrCode, Sparkles, UtensilsCrossed } from 'lucide-react';
import type { FoodCategory, FoodItem } from '@/types';
import { DishCard } from '@/components/customer/DishCard';
import { useCart } from '@/contexts/CartContext';
import { formatCurrency } from '@/lib/utils';

function RestaurantContent() {
  const sp = useSearchParams();
  const { itemCount, subtotal, qrSession } = useCart();
  const [categories, setCategories] = useState<FoodCategory[]>([]);
  const [items, setItems] = useState<FoodItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('all');
  const [diet, setDiet] = useState<'all' | 'veg' | 'nonveg'>('all');
  const [query, setQuery] = useState('');
  const [onlyPopular, setOnlyPopular] = useState(false);

  const mode = sp.get('mode') === 'qr' || Boolean(qrSession) ? 'qr' : 'delivery';

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (category !== 'all') params.set('category', category);
    if (diet !== 'all') params.set('diet', diet);
    if (query.trim()) params.set('q', query.trim());
    if (onlyPopular) params.set('popular', 'true');

    fetch(`/api/menu?${params.toString()}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((d: { categories?: FoodCategory[]; items?: FoodItem[] }) => {
        setCategories(d.categories || []);
        setItems(d.items || []);
      })
      .finally(() => setLoading(false));
  }, [category, diet, query, onlyPopular]);

  const popularDishes = items.filter((i) => i.isPopular).slice(0, 4);

  return (
    <div>
      {/* Hero Banner */}
      <section className="relative overflow-hidden bg-[#0E1714] py-20 text-[#FDFBF7]">
        <img
          src="/images/restaurant-interior.jpg"
          alt="Pushpak Pavilion Fine Dining"
          className="absolute inset-0 h-full w-full object-cover opacity-40"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0E1714] via-[#0E1714]/80 to-transparent" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl space-y-4">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#DFC496]/40 bg-[#C8A46B]/15 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#DFC496]">
              <UtensilsCrossed className="h-3.5 w-3.5" /> Pushpak Pavilion Restaurant
            </span>
            <h1 className="font-serif text-4xl font-semibold sm:text-6xl">
              Digital Dining Menu
            </h1>
            <p className="text-sm leading-relaxed text-[#E2DDD4] sm:text-base">
              {qrSession
                ? `Ordering directly to ${qrSession.label}. Browse our heritage menu and confirm your order with one tap.`
                : 'Experience heritage Indian gastronomy. Order for doorstep delivery across the city or scan your room/table QR code.'}
            </p>
            {!qrSession && (
              <div className="flex flex-wrap gap-3 pt-2">
                <Link
                  href="/qr/rm101_pushpak_demo_token_a1"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#DFC496]/50 bg-white/10 px-4 py-2 text-xs font-medium text-[#DFC496] hover:bg-white/20"
                >
                  <QrCode className="h-3.5 w-3.5" /> Demo Room 101 QR
                </Link>
                <Link
                  href="/qr/tb01_pushpak_demo_token_x1"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#DFC496]/50 bg-white/10 px-4 py-2 text-xs font-medium text-[#DFC496] hover:bg-white/20"
                >
                  <QrCode className="h-3.5 w-3.5" /> Demo Table T-01 QR
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        {/* Search & Filters */}
        <div className="mb-8 space-y-4 rounded-2xl border border-[#E8DFD1] bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C8F8B]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search dishes, ingredients, biryani, paneer..."
                className="w-full rounded-xl border border-[#E8DFD1] bg-[#FDFBF7] py-2.5 pl-10 pr-4 text-sm outline-none focus:border-[#C8A46B]"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {(['all', 'veg', 'nonveg'] as const).map((d) => (
                <button
                  key={d}
                  onClick={() => setDiet(d)}
                  className={`rounded-full border px-4 py-2 text-xs font-semibold transition ${
                    diet === d
                      ? d === 'veg'
                        ? 'border-green-700 bg-green-700 text-white'
                        : d === 'nonveg'
                        ? 'border-rose-700 bg-rose-700 text-white'
                        : 'border-[#14261E] bg-[#14261E] text-white'
                      : 'border-[#E8DFD1] bg-[#FDFBF7] text-[#4F5651] hover:border-[#C8A46B]'
                  }`}
                >
                  {d === 'all' ? 'All Dishes' : d === 'veg' ? 'Pure Veg' : 'Non-Veg'}
                </button>
              ))}
              <button
                onClick={() => setOnlyPopular((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-full border px-4 py-2 text-xs font-semibold transition ${
                  onlyPopular
                    ? 'border-[#C8A46B] bg-[#C8A46B] text-[#0E1714]'
                    : 'border-[#E8DFD1] bg-[#FDFBF7] text-[#4F5651] hover:border-[#C8A46B]'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" /> Popular
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setCategory('all')}
              className={`rounded-full px-4 py-1.5 text-xs font-medium transition ${
                category === 'all' ? 'bg-[#14261E] text-white' : 'bg-[#F4EFE6] text-[#4F5651] hover:bg-[#E8DFD1]'
              }`}
            >
              All Categories
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setCategory(cat.slug)}
                className={`rounded-full px-4 py-1.5 text-xs font-medium transition ${
                  category === cat.slug
                    ? 'bg-[#14261E] text-white'
                    : 'bg-[#F4EFE6] text-[#4F5651] hover:bg-[#E8DFD1]'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        {/* Popular Highlights when unfiltered */}
        {category === 'all' && !query && diet === 'all' && !onlyPopular && popularDishes.length > 0 && (
          <div className="mb-12">
            <h2 className="font-serif text-3xl font-semibold text-[#14261E] mb-5">
              Chef&apos;s Signature &amp; Popular
            </h2>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {popularDishes.map((dish) => (
                <DishCard key={`pop-${dish.id}`} dish={dish} />
              ))}
            </div>
          </div>
        )}

        {/* Full Menu */}
        <h2 className="font-serif text-3xl font-semibold text-[#14261E] mb-5">
          {category === 'all'
            ? 'Complete Menu'
            : categories.find((c) => c.slug === category)?.name || 'Menu Items'}
          <span className="ml-2 text-sm font-sans font-normal text-[#666B66]">
            ({items.length})
          </span>
        </h2>

        {loading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-80 animate-pulse rounded-2xl bg-[#E8DFD1]/60" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-[#E8DFD1] bg-white p-12 text-center">
            <p className="font-serif text-2xl text-[#14261E]">No dishes match your search</p>
            <button
              onClick={() => {
                setCategory('all');
                setDiet('all');
                setQuery('');
                setOnlyPopular(false);
              }}
              className="mt-4 rounded-full bg-[#14261E] px-5 py-2 text-xs font-semibold text-white"
            >
              Show Full Menu
            </button>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {items.map((dish) => (
              <DishCard key={dish.id} dish={dish} />
            ))}
          </div>
        )}
      </div>

      {/* Floating Cart Bar */}
      {itemCount > 0 && (
        <div className="fixed bottom-5 left-1/2 z-30 -translate-x-1/2 w-[calc(100%-2rem)] max-w-md no-print">
          <Link
            href={`/cart?mode=${mode}`}
            className="flex items-center justify-between rounded-full border border-[#C8A46B]/60 bg-[#14261E] px-5 py-3.5 text-[#FDFBF7] shadow-2xl transition hover:bg-[#1D3B2F]"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#C8A46B] text-[#0E1714]">
                <ShoppingBag className="h-4 w-4" />
              </span>
              <div className="leading-tight">
                <p className="text-xs font-semibold">{itemCount} item(s) in cart</p>
                <p className="text-[11px] text-[#DFC496]">
                  {qrSession ? qrSession.label : 'Delivery Checkout'}
                </p>
              </div>
            </div>
            <span className="font-serif text-lg font-semibold">{formatCurrency(subtotal)} →</span>
          </Link>
        </div>
      )}
    </div>
  );
}

export default function RestaurantPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-16 text-sm text-[#666B66]">Loading menu...</div>}>
      <RestaurantContent />
    </Suspense>
  );
}
