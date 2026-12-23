'use client';

import React, { useEffect, useState, Suspense } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Check,
  Users,
  Maximize2,
  BedDouble,
  Star,
  Calendar,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import type { Room } from '@/types';
import { addDaysISO, formatCurrency, todayISO } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';

interface AvailabilityResult {
  available: boolean;
  reason?: string;
  nights?: number;
  subtotal?: number;
  taxAmount?: number;
  totalAmount?: number;
  taxRate?: number;
}

function RoomDetailContent() {
  const params = useParams<{ slug: string }>();
  const sp = useSearchParams();
  const [room, setRoom] = useState<Room | null>(null);
  const [bookedDates, setBookedDates] = useState<Array<{ checkIn: string; checkOut: string }>>([]);
  const [activeImg, setActiveImg] = useState(0);
  const [loading, setLoading] = useState(true);

  const [checkIn, setCheckIn] = useState(sp.get('checkIn') || addDaysISO(todayISO(), 1));
  const [checkOut, setCheckOut] = useState(sp.get('checkOut') || addDaysISO(todayISO(), 3));
  const [guests, setGuests] = useState(Number(sp.get('guests') || '2'));
  const [avail, setAvail] = useState<AvailabilityResult | null>(null);

  useEffect(() => {
    fetch(`/api/rooms/${params.slug}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { room?: Room; bookedDates?: Array<{ checkIn: string; checkOut: string }> } | null) => {
        if (data?.room) {
          setRoom(data.room);
          setBookedDates(data.bookedDates || []);
        }
      })
      .finally(() => setLoading(false));
  }, [params.slug]);

  useEffect(() => {
    if (!room || !checkIn || !checkOut) return;
    fetch(
      `/api/rooms/availability?roomId=${encodeURIComponent(room.id)}&checkIn=${checkIn}&checkOut=${checkOut}&guests=${guests}`
    )
      .then((r) => r.json())
      .then((d: AvailabilityResult) => setAvail(d))
      .catch(() => setAvail(null));
  }, [room, checkIn, checkOut, guests]);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16">
        <div className="h-[460px] animate-pulse rounded-3xl bg-[#E8DFD1]/60" />
      </div>
    );
  }

  if (!room) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-24 text-center">
        <h1 className="font-serif text-4xl text-[#14261E]">Suite Not Found</h1>
        <Link href="/rooms" className="mt-6 inline-block rounded-full bg-[#14261E] px-6 py-3 text-xs font-semibold uppercase tracking-wider text-white">
          Back to Rooms
        </Link>
      </div>
    );
  }

  const images = room.images.length > 0 ? room.images : [{ id: 'f', roomId: room.id, url: '/images/room-deluxe.jpg', altText: room.name, sortOrder: 0, isPrimary: true }];
  const bookUrl = `/booking?room=${room.slug}&checkIn=${checkIn}&checkOut=${checkOut}&guests=${guests}`;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <Link href="/rooms" className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#666B66] hover:text-[#14261E] mb-6">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Rooms &amp; Suites
      </Link>

      {/* Gallery */}
      <div className="grid gap-4 lg:grid-cols-4">
        <div className="lg:col-span-3 overflow-hidden rounded-3xl border border-[#E8DFD1] bg-[#F4EFE6] aspect-[16/10]">
          <img
            src={images[activeImg]?.url}
            alt={images[activeImg]?.altText || room.name}
            className="h-full w-full object-cover"
          />
        </div>
        <div className="flex lg:flex-col gap-3 overflow-x-auto lg:overflow-visible">
          {images.map((img, i) => (
            <button
              key={img.id}
              onClick={() => setActiveImg(i)}
              className={`shrink-0 overflow-hidden rounded-2xl border-2 transition aspect-[4/3] w-28 lg:w-full ${
                activeImg === i ? 'border-[#C8A46B]' : 'border-transparent opacity-75 hover:opacity-100'
              }`}
            >
              <img src={img.url} alt={img.altText} className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      </div>

      {/* Details + Availability Widget */}
      <div className="mt-10 grid gap-10 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-8">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Badge tone="gold">{room.category}</Badge>
              <Badge tone="neutral">Room {room.roomNumber}</Badge>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[#4F5651]">
                <Star className="h-3.5 w-3.5 fill-[#C8A46B] text-[#C8A46B]" />
                {room.rating.toFixed(1)} ({room.reviewCount} reviews)
              </span>
            </div>
            <h1 className="mt-3 font-serif text-4xl font-semibold text-[#14261E] sm:text-5xl">
              {room.name}
            </h1>
            <p className="mt-4 text-base leading-relaxed text-[#4F5651]">{room.description}</p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 rounded-2xl border border-[#E8DFD1] bg-white p-5">
            <div className="space-y-1">
              <Users className="h-4 w-4 text-[#C8A46B]" />
              <p className="text-[11px] uppercase tracking-wider text-[#666B66]">Max Guests</p>
              <p className="text-sm font-semibold text-[#14261E]">{room.maxOccupancy} Adults</p>
            </div>
            <div className="space-y-1">
              <Maximize2 className="h-4 w-4 text-[#C8A46B]" />
              <p className="text-[11px] uppercase tracking-wider text-[#666B66]">Area</p>
              <p className="text-sm font-semibold text-[#14261E]">{room.sizeSqft} sq.ft</p>
            </div>
            <div className="space-y-1">
              <BedDouble className="h-4 w-4 text-[#C8A46B]" />
              <p className="text-[11px] uppercase tracking-wider text-[#666B66]">Bedding</p>
              <p className="text-sm font-semibold text-[#14261E]">{room.bedType}</p>
            </div>
            <div className="space-y-1">
              <MapPin className="h-4 w-4 text-[#C8A46B]" />
              <p className="text-[11px] uppercase tracking-wider text-[#666B66]">View</p>
              <p className="text-sm font-semibold text-[#14261E]">{room.viewType}</p>
            </div>
          </div>

          <div>
            <h2 className="font-serif text-2xl font-semibold text-[#14261E] mb-4">
              Suite Amenities
            </h2>
            <div className="grid sm:grid-cols-2 gap-3">
              {room.amenities.map((amenity) => (
                <div
                  key={amenity}
                  className="flex items-center gap-2.5 rounded-xl border border-[#E8DFD1] bg-white px-4 py-3 text-sm text-[#1C201E]"
                >
                  <Check className="h-4 w-4 text-[#C8A46B] shrink-0" />
                  {amenity}
                </div>
              ))}
            </div>
          </div>

          {bookedDates.length > 0 && (
            <div className="rounded-2xl border border-[#E8DFD1] bg-[#F4EFE6]/70 p-5">
              <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#14261E]">
                <Calendar className="h-3.5 w-3.5 text-[#A68249]" /> Upcoming Reserved Dates
              </h3>
              <div className="mt-3 flex flex-wrap gap-2">
                {bookedDates.map((d, i) => (
                  <span key={i} className="rounded-full bg-white border border-[#E8DFD1] px-3 py-1 text-xs text-[#4F5651]">
                    {d.checkIn} → {d.checkOut}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Booking Card */}
        <aside className="lg:sticky lg:top-28 h-fit rounded-3xl border border-[#E8DFD1] bg-white p-6 shadow-xl">
          <div className="flex items-baseline justify-between border-b border-[#F4EFE6] pb-4">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-[#666B66]">Starting From</p>
              <p className="font-serif text-3xl font-semibold text-[#14261E]">
                {formatCurrency(room.pricePerNight)}
              </p>
            </div>
            <span className="text-xs text-[#666B66]">per night</span>
          </div>

          <div className="mt-5 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#666B66]">
                  Check-In
                </label>
                <input
                  type="date"
                  value={checkIn}
                  min={todayISO()}
                  onChange={(e) => setCheckIn(e.target.value)}
                  className="w-full rounded-xl border border-[#E8DFD1] bg-[#FDFBF7] px-3 py-2 text-sm outline-none focus:border-[#C8A46B]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#666B66]">
                  Check-Out
                </label>
                <input
                  type="date"
                  value={checkOut}
                  min={checkIn}
                  onChange={(e) => setCheckOut(e.target.value)}
                  className="w-full rounded-xl border border-[#E8DFD1] bg-[#FDFBF7] px-3 py-2 text-sm outline-none focus:border-[#C8A46B]"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#666B66]">
                Guests
              </label>
              <select
                value={guests}
                onChange={(e) => setGuests(Number(e.target.value))}
                className="w-full rounded-xl border border-[#E8DFD1] bg-[#FDFBF7] px-3 py-2.5 text-sm outline-none focus:border-[#C8A46B]"
              >
                {Array.from({ length: room.maxOccupancy }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? 'Guest' : 'Guests'}
                  </option>
                ))}
              </select>
            </div>

            {avail && (
              <div
                className={`rounded-xl border p-4 text-xs ${
                  avail.available
                    ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
                    : 'border-red-200 bg-red-50 text-red-900'
                }`}
              >
                {avail.available ? (
                  <div className="space-y-1.5">
                    <p className="font-semibold">Available for {avail.nights} night(s)!</p>
                    <div className="flex justify-between">
                      <span>Room Subtotal</span>
                      <span>{formatCurrency(avail.subtotal || 0)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Taxes ({avail.taxRate}%)</span>
                      <span>{formatCurrency(avail.taxAmount || 0)}</span>
                    </div>
                    <div className="flex justify-between border-t border-emerald-200 pt-1.5 font-semibold text-sm">
                      <span>Estimated Total</span>
                      <span>{formatCurrency(avail.totalAmount || 0)}</span>
                    </div>
                  </div>
                ) : (
                  <p className="font-medium">{avail.reason}</p>
                )}
              </div>
            )}

            <Link
              href={bookUrl}
              className={`block w-full rounded-full py-3.5 text-center text-xs font-semibold uppercase tracking-[0.16em] transition ${
                avail && !avail.available
                  ? 'pointer-events-none bg-neutral-300 text-neutral-600'
                  : 'bg-[#14261E] text-[#FDFBF7] hover:bg-[#1D3B2F]'
              }`}
            >
              Book This Suite
            </Link>

            <p className="flex items-center justify-center gap-1.5 text-[11px] text-[#666B66]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#C8A46B]" /> Live server-side conflict protection
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

export default function RoomDetailPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-16 text-sm text-[#666B66]">Loading room details...</div>}>
      <RoomDetailContent />
    </Suspense>
  );
}
