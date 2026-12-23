'use client';

import React, { useEffect, useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { Search, SlidersHorizontal, Calendar } from 'lucide-react';
import type { Room } from '@/types';
import { RoomCard } from '@/components/customer/RoomCard';

const CATEGORIES = ['All', 'Deluxe', 'Superior', 'Executive', 'Suite', 'Royal Suite', 'Family'];

type RoomWithAvail = Room & { availableForDates?: boolean };

function RoomsListingContent() {
  const sp = useSearchParams();
  const [rooms, setRooms] = useState<RoomWithAvail[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState(sp.get('category') || 'All');
  const [query, setQuery] = useState(sp.get('q') || '');
  const [guests, setGuests] = useState(sp.get('guests') || '');
  const [sort, setSort] = useState(sp.get('sort') || 'featured');
  const [checkIn, setCheckIn] = useState(sp.get('checkIn') || '');
  const [checkOut, setCheckOut] = useState(sp.get('checkOut') || '');

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams();
    if (category !== 'All') params.set('category', category);
    if (query.trim()) params.set('q', query.trim());
    if (guests) params.set('guests', guests);
    if (sort !== 'featured') params.set('sort', sort);
    if (checkIn) params.set('checkIn', checkIn);
    if (checkOut) params.set('checkOut', checkOut);

    fetch(`/api/rooms?${params.toString()}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((data: { rooms?: RoomWithAvail[] }) => {
        if (active) setRooms(data.rooms || []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [category, query, guests, sort, checkIn, checkOut]);

  const forwardParams = new URLSearchParams();
  if (checkIn) forwardParams.set('checkIn', checkIn);
  if (checkOut) forwardParams.set('checkOut', checkOut);
  if (guests) forwardParams.set('guests', guests);
  const forwardStr = forwardParams.toString() ? `?${forwardParams.toString()}` : '';

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-10 max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[#A68249]">
          Accommodations
        </p>
        <h1 className="mt-2 font-serif text-4xl font-semibold text-[#14261E] sm:text-5xl">
          Rooms &amp; Royal Suites
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#666B66]">
          Every suite features hand-selected textiles, serene views, and dedicated in-room QR dining.
          Filter by stay dates to verify real-time availability.
        </p>
      </div>

      {/* Filters */}
      <div className="mb-8 space-y-4 rounded-2xl border border-[#E8DFD1] bg-white p-5 shadow-sm">
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C8F8B]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search suites, views, or amenities..."
              className="w-full rounded-xl border border-[#E8DFD1] bg-[#FDFBF7] py-2.5 pl-10 pr-4 text-sm outline-none focus:border-[#C8A46B]"
            />
          </div>
          <div className="relative">
            <Calendar className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#A68249] pointer-events-none" />
            <input
              type="date"
              value={checkIn}
              onChange={(e) => setCheckIn(e.target.value)}
              aria-label="Check-in date"
              className="w-full rounded-xl border border-[#E8DFD1] bg-[#FDFBF7] py-2.5 pl-9 pr-3 text-sm outline-none focus:border-[#C8A46B]"
            />
          </div>
          <div className="relative">
            <Calendar className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#A68249] pointer-events-none" />
            <input
              type="date"
              value={checkOut}
              onChange={(e) => setCheckOut(e.target.value)}
              aria-label="Check-out date"
              className="w-full rounded-xl border border-[#E8DFD1] bg-[#FDFBF7] py-2.5 pl-9 pr-3 text-sm outline-none focus:border-[#C8A46B]"
            />
          </div>
          <div className="flex gap-2">
            <select
              value={guests}
              onChange={(e) => setGuests(e.target.value)}
              className="w-1/2 rounded-xl border border-[#E8DFD1] bg-[#FDFBF7] px-2.5 py-2.5 text-sm outline-none focus:border-[#C8A46B]"
            >
              <option value="">Guests</option>
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>{n}+</option>
              ))}
            </select>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="w-1/2 rounded-xl border border-[#E8DFD1] bg-[#FDFBF7] px-2.5 py-2.5 text-sm outline-none focus:border-[#C8A46B]"
            >
              <option value="featured">Featured</option>
              <option value="price_asc">Price: Low–High</option>
              <option value="price_desc">Price: High–Low</option>
              <option value="rating">Top Rated</option>
            </select>
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <SlidersHorizontal className="h-3.5 w-3.5 text-[#A68249] mr-1" />
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`rounded-full px-4 py-1.5 text-xs font-medium transition ${
                category === cat
                  ? 'bg-[#14261E] text-[#FDFBF7]'
                  : 'bg-[#F4EFE6] text-[#4F5651] hover:bg-[#E8DFD1]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Results */}
      {loading ? (
        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-[460px] animate-pulse rounded-2xl bg-[#E8DFD1]/60" />
          ))}
        </div>
      ) : rooms.length === 0 ? (
        <div className="rounded-2xl border border-[#E8DFD1] bg-white p-14 text-center">
          <p className="font-serif text-2xl text-[#14261E]">No suites match your filters</p>
          <p className="mt-2 text-sm text-[#666B66]">
            Try adjusting your category, guest count, or search phrase.
          </p>
          <button
            onClick={() => {
              setCategory('All');
              setQuery('');
              setGuests('');
              setCheckIn('');
              setCheckOut('');
            }}
            className="mt-5 rounded-full bg-[#14261E] px-6 py-2.5 text-xs font-semibold uppercase tracking-wider text-white"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
          {rooms.map((room) => (
            <RoomCard
              key={room.id}
              room={room}
              availableForDates={room.availableForDates !== false}
              queryParams={forwardStr}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function RoomsPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-16 text-sm text-[#666B66]">Loading suites...</div>}>
      <RoomsListingContent />
    </Suspense>
  );
}
