'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Search, Calendar } from 'lucide-react';
import type { RoomBooking } from '@/types';
import { formatCurrency, formatDate } from '@/lib/utils';
import { StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';

export default function BookingHistoryPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [bookings, setBookings] = useState<RoomBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [refCode, setRefCode] = useState('');
  const [email, setEmail] = useState('');
  const [cancelTarget, setCancelTarget] = useState<RoomBooking | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const loadOwn = () => {
    setLoading(true);
    fetch('/api/bookings', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d: { bookings?: RoomBooking[] }) => setBookings(d.bookings || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadOwn();
  }, [user]);

  const lookupBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refCode.trim() || !email.trim()) return;
    setLoading(true);
    try {
      const res = await fetch(
        `/api/bookings?reference=${encodeURIComponent(refCode.trim())}&email=${encodeURIComponent(email.trim())}`
      );
      const data = (await res.json()) as { bookings?: RoomBooking[]; error?: string };
      if (!res.ok) {
        showToast(data.error || 'Booking not found', 'error');
      } else {
        setBookings(data.bookings || []);
      }
    } finally {
      setLoading(false);
    }
  };

  const submitCancellation = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      const res = await fetch(`/api/bookings/${cancelTarget.id}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reason: 'Guest requested cancellation online',
          email: email || cancelTarget.guestEmail,
        }),
      });
      const data = (await res.json()) as { booking?: RoomBooking; error?: string };
      if (!res.ok) {
        showToast(data.error || 'Unable to request cancellation', 'error');
      } else {
        showToast('Cancellation request submitted to front desk.', 'success');
        setBookings((prev) =>
          prev.map((b) => (b.id === cancelTarget.id ? data.booking! : b))
        );
      }
    } finally {
      setCancelling(false);
      setCancelTarget(null);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[#A68249]">Guest Portal</p>
          <h1 className="mt-2 font-serif text-4xl font-semibold text-[#14261E]">Booking History</h1>
        </div>
        <Link href="/booking" className="rounded-full bg-[#14261E] px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-white">
          New Reservation
        </Link>
      </div>

      {/* Guest lookup form */}
      <form
        onSubmit={lookupBooking}
        className="mb-8 grid gap-3 rounded-2xl border border-[#E8DFD1] bg-white p-5 shadow-sm sm:grid-cols-3"
      >
        <input
          type="text"
          value={refCode}
          onChange={(e) => setRefCode(e.target.value.toUpperCase())}
          placeholder="Booking Ref (e.g. GBHP-261221-A1B2)"
          className="rounded-xl border border-[#E8DFD1] bg-[#FDFBF7] px-3.5 py-2.5 text-sm outline-none focus:border-[#C8A46B]"
        />
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Guest email address"
          className="rounded-xl border border-[#E8DFD1] bg-[#FDFBF7] px-3.5 py-2.5 text-sm outline-none focus:border-[#C8A46B]"
        />
        <Button type="submit" variant="gold">
          <Search className="h-4 w-4" /> Find Reservation
        </Button>
      </form>

      {loading ? (
        <p className="text-sm text-[#666B66]">Loading reservations...</p>
      ) : bookings.length === 0 ? (
        <div className="rounded-2xl border border-[#E8DFD1] bg-white p-12 text-center">
          <Calendar className="mx-auto h-10 w-10 text-[#C8A46B]" />
          <p className="mt-3 font-serif text-2xl text-[#14261E]">No bookings found</p>
          <p className="mt-1 text-sm text-[#666B66]">
            {user
              ? 'You have not made a reservation under this account yet.'
              : 'Enter your booking reference and email above to view or cancel a reservation.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((b) => (
            <div
              key={b.id}
              className="flex flex-col gap-5 rounded-2xl border border-[#E8DFD1] bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex gap-4">
                <img
                  src={b.roomImage || '/images/room-deluxe.jpg'}
                  alt={b.roomName}
                  className="h-20 w-24 shrink-0 rounded-xl object-cover"
                />
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-[#A68249]">{b.bookingReference}</span>
                    <StatusBadge status={b.status} />
                    <StatusBadge status={b.paymentStatus} />
                  </div>
                  <h3 className="font-serif text-2xl font-semibold text-[#14261E]">
                    {b.roomName} <span className="text-sm font-sans font-normal text-[#666B66]">· Room {b.roomNumber}</span>
                  </h3>
                  <p className="text-xs text-[#4F5651]">
                    {formatDate(b.checkIn)} → {formatDate(b.checkOut)} ({b.nights} night{b.nights === 1 ? '' : 's'}) · {b.guests} guest(s)
                  </p>
                </div>
              </div>

              <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2">
                <p className="font-serif text-2xl font-semibold text-[#14261E]">{formatCurrency(b.totalAmount)}</p>
                {['pending', 'confirmed'].includes(b.status) && (
                  <Button variant="outline" size="sm" onClick={() => setCancelTarget(b)}>
                    Request Cancellation
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Request Booking Cancellation"
        message={`Submit a cancellation request for ${cancelTarget?.bookingReference} (${cancelTarget?.roomName})? Our front desk team will review and confirm.`}
        confirmLabel="Submit Request"
        loading={cancelling}
        onConfirm={() => void submitCancellation()}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}
