'use client';

import React, { useEffect, useState, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, Calendar, ShieldCheck, AlertCircle, Tag } from 'lucide-react';
import type { Room, RoomBooking } from '@/types';
import { addDaysISO, formatCurrency, todayISO } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { Button } from '@/components/ui/Button';
import { StatusBadge } from '@/components/ui/Badge';

interface AvailabilityQuote {
  available: boolean;
  reason?: string;
  nights?: number;
  subtotal?: number;
  taxRate?: number;
  taxAmount?: number;
  totalAmount?: number;
}

function BookingFlowContent() {
  const sp = useSearchParams();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [rooms, setRooms] = useState<Room[]>([]);
  const [selectedRoomId, setSelectedRoomId] = useState(sp.get('room') || '');
  const [checkIn, setCheckIn] = useState(sp.get('checkIn') || addDaysISO(todayISO(), 1));
  const [checkOut, setCheckOut] = useState(sp.get('checkOut') || addDaysISO(todayISO(), 3));
  const [guests, setGuests] = useState(Number(sp.get('guests') || '2'));

  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [specialRequests, setSpecialRequests] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discountAmount: number } | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'pay_at_hotel' | 'razorpay'>('pay_at_hotel');

  const [quote, setQuote] = useState<AvailabilityQuote | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmed, setConfirmed] = useState<RoomBooking | null>(null);

  useEffect(() => {
    fetch('/api/rooms', { cache: 'no-store' })
      .then((r) => r.json())
      .then((data: { rooms?: Room[] }) => {
        const list = data.rooms || [];
        setRooms(list);
        if (!selectedRoomId && list[0]) {
          setSelectedRoomId(list[0].id);
        } else if (selectedRoomId) {
          const match = list.find((r) => r.slug === selectedRoomId || r.id === selectedRoomId);
          if (match) setSelectedRoomId(match.id);
        }
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (user) {
      if (!guestName) setGuestName(user.fullName);
      if (!guestEmail) setGuestEmail(user.email);
      if (!guestPhone && user.phone) setGuestPhone(user.phone);
    }
  }, [user, guestName, guestEmail, guestPhone]);

  useEffect(() => {
    if (!selectedRoomId || !checkIn || !checkOut) return;
    fetch(
      `/api/rooms/availability?roomId=${encodeURIComponent(selectedRoomId)}&checkIn=${checkIn}&checkOut=${checkOut}&guests=${guests}`
    )
      .then((r) => r.json())
      .then((d: AvailabilityQuote) => setQuote(d))
      .catch(() => setQuote(null));
  }, [selectedRoomId, checkIn, checkOut, guests]);

  const applyCoupon = async () => {
    if (!couponInput.trim() || !quote?.subtotal) return;
    const res = await fetch('/api/coupons/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: couponInput.trim(), subtotal: quote.subtotal, scope: 'room' }),
    });
    const data = (await res.json()) as { valid?: boolean; coupon?: { code: string }; discountAmount?: number; error?: string };
    if (res.ok && data.valid && data.coupon) {
      setAppliedCoupon({ code: data.coupon.code, discountAmount: data.discountAmount || 0 });
      showToast(`Coupon ${data.coupon.code} applied!`, 'success');
    } else {
      setAppliedCoupon(null);
      showToast(data.error || 'Invalid coupon', 'error');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomId: selectedRoomId,
          checkIn,
          checkOut,
          guests,
          guestName,
          guestEmail,
          guestPhone,
          specialRequests,
          couponCode: appliedCoupon?.code || null,
          paymentMethod,
        }),
      });
      const data = (await res.json()) as { booking?: RoomBooking; error?: string };
      if (!res.ok || !data.booking) {
        setError(data.error || 'Unable to complete booking.');
        return;
      }

      if (paymentMethod === 'razorpay') {
        // Check Razorpay config truthfully — never fake success
        const payRes = await fetch('/api/payments/razorpay/create-order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ entityType: 'booking', entityId: data.booking.id }),
        });
        if (!payRes.ok) {
          showToast('Booking saved as Pending — Razorpay keys are not configured yet.', 'info');
        }
      }

      setConfirmed(data.booking);
      showToast(`Booking ${data.booking.bookingReference} recorded!`, 'success');
    } catch {
      setError('Network error while submitting reservation.');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmed) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <div className="rounded-3xl border border-[#C8A46B]/40 bg-white p-8 sm:p-10 text-center shadow-xl">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
            <CheckCircle2 className="h-9 w-9" />
          </div>
          <p className="mt-5 text-xs font-semibold uppercase tracking-[0.22em] text-[#A68249]">
            {confirmed.status === 'confirmed' ? 'Reservation Confirmed' : 'Reservation Received (Payment Pending)'}
          </p>
          <h1 className="mt-2 font-serif text-4xl font-semibold text-[#14261E]">
            {confirmed.bookingReference}
          </h1>
          <div className="mt-3 flex justify-center gap-2">
            <StatusBadge status={confirmed.status} />
            <StatusBadge status={confirmed.paymentStatus} />
          </div>

          <div className="mt-8 rounded-2xl bg-[#F4EFE6]/70 p-6 text-left text-sm space-y-2.5">
            <div className="flex justify-between"><span className="text-[#666B66]">Guest</span><span className="font-medium">{confirmed.guestName}</span></div>
            <div className="flex justify-between"><span className="text-[#666B66]">Suite</span><span className="font-medium">{confirmed.roomName} (Room {confirmed.roomNumber})</span></div>
            <div className="flex justify-between"><span className="text-[#666B66]">Check-In</span><span className="font-medium">{confirmed.checkIn}</span></div>
            <div className="flex justify-between"><span className="text-[#666B66]">Check-Out</span><span className="font-medium">{confirmed.checkOut} ({confirmed.nights} nights)</span></div>
            <div className="flex justify-between"><span className="text-[#666B66]">Guests</span><span className="font-medium">{confirmed.guests}</span></div>
            <div className="flex justify-between border-t border-[#E8DFD1] pt-2.5 font-semibold text-base text-[#14261E]">
              <span>Total Amount</span>
              <span>{formatCurrency(confirmed.totalAmount)}</span>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/booking/history" className="rounded-full bg-[#14261E] px-6 py-3 text-xs font-semibold uppercase tracking-wider text-white">
              View Booking History
            </Link>
            <Link href="/restaurant" className="rounded-full border border-[#C8A46B] px-6 py-3 text-xs font-semibold uppercase tracking-wider text-[#7C5B23]">
              Explore Dining
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const selectedRoom = rooms.find((r) => r.id === selectedRoomId);
  const discount = appliedCoupon?.discountAmount || 0;
  const taxable = Math.max(0, (quote?.subtotal || 0) - discount);
  const taxAmt = quote?.taxRate ? Math.round((taxable * quote.taxRate) / 100) : 0;
  const grandTotal = taxable + taxAmt;

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[#A68249]">
            Direct Reservation
          </p>
          <h1 className="mt-2 font-serif text-4xl font-semibold text-[#14261E] sm:text-5xl">
            Reserve Your Stay
          </h1>
        </div>
        <Link href="/booking/history" className="text-xs font-semibold uppercase tracking-wider text-[#7C5B23] hover:underline">
          View Existing Bookings →
        </Link>
      </div>

      <form onSubmit={handleSubmit} className="grid gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          {error && (
            <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              {error}
            </div>
          )}

          {/* Stay Selection */}
          <div className="rounded-2xl border border-[#E8DFD1] bg-white p-6 space-y-4 shadow-sm">
            <h2 className="font-serif text-2xl font-semibold text-[#14261E] flex items-center gap-2">
              <Calendar className="h-5 w-5 text-[#C8A46B]" /> Stay Details
            </h2>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#666B66]">
                Select Suite
              </label>
              <select
                value={selectedRoomId}
                onChange={(e) => setSelectedRoomId(e.target.value)}
                required
                className="w-full rounded-xl border border-[#E8DFD1] bg-[#FDFBF7] px-3.5 py-3 text-sm outline-none focus:border-[#C8A46B]"
              >
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} (Room {r.roomNumber}) — {formatCurrency(r.pricePerNight)}/night · Max {r.maxOccupancy} guests
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#666B66]">
                  Check-In
                </label>
                <input
                  type="date"
                  required
                  min={todayISO()}
                  value={checkIn}
                  onChange={(e) => setCheckIn(e.target.value)}
                  className="w-full rounded-xl border border-[#E8DFD1] bg-[#FDFBF7] px-3 py-2.5 text-sm outline-none focus:border-[#C8A46B]"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#666B66]">
                  Check-Out
                </label>
                <input
                  type="date"
                  required
                  min={checkIn}
                  value={checkOut}
                  onChange={(e) => setCheckOut(e.target.value)}
                  className="w-full rounded-xl border border-[#E8DFD1] bg-[#FDFBF7] px-3 py-2.5 text-sm outline-none focus:border-[#C8A46B]"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#666B66]">
                  Guests
                </label>
                <select
                  value={guests}
                  onChange={(e) => setGuests(Number(e.target.value))}
                  className="w-full rounded-xl border border-[#E8DFD1] bg-[#FDFBF7] px-3 py-2.5 text-sm outline-none focus:border-[#C8A46B]"
                >
                  {Array.from({ length: selectedRoom?.maxOccupancy || 5 }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>{n} {n === 1 ? 'Guest' : 'Guests'}</option>
                  ))}
                </select>
              </div>
            </div>
            {quote && !quote.available && (
              <p className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-medium text-red-800">
                {quote.reason}
              </p>
            )}
          </div>

          {/* Guest Details */}
          <div className="rounded-2xl border border-[#E8DFD1] bg-white p-6 space-y-4 shadow-sm">
            <h2 className="font-serif text-2xl font-semibold text-[#14261E]">Guest Details</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#666B66]">Full Name</label>
                <input
                  type="text"
                  required
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="Enter primary guest name"
                  className="w-full rounded-xl border border-[#E8DFD1] bg-[#FDFBF7] px-3.5 py-2.5 text-sm outline-none focus:border-[#C8A46B]"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#666B66]">Email Address</label>
                <input
                  type="email"
                  required
                  value={guestEmail}
                  onChange={(e) => setGuestEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-[#E8DFD1] bg-[#FDFBF7] px-3.5 py-2.5 text-sm outline-none focus:border-[#C8A46B]"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#666B66]">Mobile Number</label>
                <input
                  type="tel"
                  required
                  value={guestPhone}
                  onChange={(e) => setGuestPhone(e.target.value)}
                  placeholder="+91 98XXXXXXXX"
                  className="w-full rounded-xl border border-[#E8DFD1] bg-[#FDFBF7] px-3.5 py-2.5 text-sm outline-none focus:border-[#C8A46B]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#666B66]">Special Requests (Optional)</label>
                <textarea
                  rows={3}
                  value={specialRequests}
                  onChange={(e) => setSpecialRequests(e.target.value)}
                  placeholder="Early check-in, high floor, airport transfer, anniversary setup..."
                  className="w-full rounded-xl border border-[#E8DFD1] bg-[#FDFBF7] px-3.5 py-2.5 text-sm outline-none focus:border-[#C8A46B]"
                />
              </div>
            </div>
          </div>

          {/* Payment Choice */}
          <div className="rounded-2xl border border-[#E8DFD1] bg-white p-6 space-y-4 shadow-sm">
            <h2 className="font-serif text-2xl font-semibold text-[#14261E]">Payment Preference</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <label
                className={`cursor-pointer rounded-xl border p-4 transition ${
                  paymentMethod === 'pay_at_hotel' ? 'border-[#C8A46B] bg-[#F4EFE6]/60' : 'border-[#E8DFD1]'
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === 'pay_at_hotel'}
                  onChange={() => setPaymentMethod('pay_at_hotel')}
                  className="sr-only"
                />
                <p className="text-sm font-semibold text-[#14261E]">Pay at Hotel Desk</p>
                <p className="mt-1 text-xs text-[#666B66]">Confirm now and settle via cash or card during check-in.</p>
              </label>
              <label
                className={`cursor-pointer rounded-xl border p-4 transition ${
                  paymentMethod === 'razorpay' ? 'border-[#C8A46B] bg-[#F4EFE6]/60' : 'border-[#E8DFD1]'
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === 'razorpay'}
                  onChange={() => setPaymentMethod('razorpay')}
                  className="sr-only"
                />
                <p className="text-sm font-semibold text-[#14261E]">Online Payment (Razorpay)</p>
                <p className="mt-1 text-xs text-[#666B66]">Status stays Pending until verified by server webhook.</p>
              </label>
            </div>
          </div>
        </div>

        {/* Summary */}
        <aside className="lg:sticky lg:top-28 h-fit rounded-3xl border border-[#E8DFD1] bg-white p-6 shadow-xl space-y-5">
          <h3 className="font-serif text-2xl font-semibold text-[#14261E]">Booking Summary</h3>
          {selectedRoom && (
            <div className="flex gap-3">
              <img
                src={selectedRoom.images[0]?.url || '/images/room-deluxe.jpg'}
                alt={selectedRoom.name}
                className="h-16 w-20 rounded-xl object-cover"
              />
              <div>
                <p className="font-serif text-lg font-semibold leading-tight text-[#14261E]">{selectedRoom.name}</p>
                <p className="text-xs text-[#666B66]">Room {selectedRoom.roomNumber} · {selectedRoom.category}</p>
              </div>
            </div>
          )}

          {/* Coupon */}
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Tag className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#A68249]" />
              <input
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                placeholder="Try STAY500"
                className="w-full rounded-xl border border-[#E8DFD1] bg-[#FDFBF7] py-2 pl-8 pr-2 text-xs outline-none focus:border-[#C8A46B]"
              />
            </div>
            <Button variant="secondary" size="sm" onClick={() => void applyCoupon()}>
              Apply
            </Button>
          </div>

          <div className="space-y-2 border-t border-[#F4EFE6] pt-4 text-sm">
            <div className="flex justify-between text-[#4F5651]">
              <span>Stay ({quote?.nights || 0} night{quote?.nights === 1 ? '' : 's'})</span>
              <span>{formatCurrency(quote?.subtotal || 0)}</span>
            </div>
            {appliedCoupon && (
              <div className="flex justify-between text-emerald-700">
                <span>Coupon ({appliedCoupon.code})</span>
                <span>-{formatCurrency(discount)}</span>
              </div>
            )}
            <div className="flex justify-between text-[#4F5651]">
              <span>GST / Taxes ({quote?.taxRate || 12}%)</span>
              <span>{formatCurrency(taxAmt)}</span>
            </div>
            <div className="flex justify-between border-t border-[#E8DFD1] pt-3 font-serif text-2xl font-semibold text-[#14261E]">
              <span>Total</span>
              <span>{formatCurrency(grandTotal)}</span>
            </div>
          </div>

          <Button
            type="submit"
            size="lg"
            className="w-full"
            disabled={submitting || (quote !== null && !quote.available)}
          >
            {submitting ? 'Confirming...' : paymentMethod === 'pay_at_hotel' ? 'Confirm Reservation' : 'Proceed & Reserve'}
          </Button>
          <p className="flex items-center justify-center gap-1.5 text-[11px] text-[#666B66]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#C8A46B]" /> Authoritative server price validation
          </p>
        </aside>
      </form>
    </div>
  );
}

export default function BookingPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-6xl px-4 py-16 text-sm text-[#666B66]">Loading booking form...</div>}>
      <BookingFlowContent />
    </Suspense>
  );
}
