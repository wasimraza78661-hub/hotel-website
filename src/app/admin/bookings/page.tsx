'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import type { BookingStatus, RoomBooking } from '@/types';
import { formatCurrency, formatDate } from '@/lib/utils';
import { StatusBadge } from '@/components/ui/Badge';
import { useToast } from '@/contexts/ToastContext';

const STATUSES: BookingStatus[] = [
  'pending',
  'confirmed',
  'checked_in',
  'checked_out',
  'cancellation_requested',
  'cancelled',
  'rejected',
];

export default function AdminBookingsPage() {
  const { showToast } = useToast();
  const [bookings, setBookings] = useState<RoomBooking[]>([]);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (status !== 'all') params.set('status', status);
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    const res = await fetch(`/api/bookings?${params.toString()}`, { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as { bookings?: RoomBooking[] };
      setBookings(data.bookings || []);
    }
  }, [q, status, from, to]);

  useEffect(() => {
    void load();
  }, [load]);

  const updateStatus = async (id: string, nextStatus: BookingStatus) => {
    const res = await fetch(`/api/bookings/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      showToast(`Booking marked ${nextStatus.replace('_', ' ')}`, 'success');
      void load();
    } else {
      showToast('Failed to update booking status', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#A68249]">Reservations</p>
        <h1 className="font-serif text-4xl font-semibold text-[#14261E]">Booking Management</h1>
      </div>

      <div className="grid gap-3 rounded-2xl border border-[#E8DFD1] bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C8F8B]" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Ref, guest, email, room..."
            className="w-full rounded-xl border border-[#E8DFD1] bg-[#FDFBF7] py-2 pl-9 pr-3 text-xs outline-none"
          />
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-xl border border-[#E8DFD1] bg-[#FDFBF7] px-3 py-2 text-xs outline-none"
        >
          <option value="all">All Statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>{s.replace('_', ' ')}</option>
          ))}
        </select>
        <input
          type="date"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          aria-label="From date"
          className="rounded-xl border border-[#E8DFD1] bg-[#FDFBF7] px-3 py-2 text-xs outline-none"
        />
        <input
          type="date"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          aria-label="To date"
          className="rounded-xl border border-[#E8DFD1] bg-[#FDFBF7] px-3 py-2 text-xs outline-none"
        />
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#E8DFD1] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E8DFD1] bg-[#F4EFE6]/60 text-[11px] uppercase tracking-wider text-[#666B66]">
              <tr>
                <th className="px-4 py-3">Reference</th>
                <th className="px-4 py-3">Guest</th>
                <th className="px-4 py-3">Room</th>
                <th className="px-4 py-3">Dates</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Payment</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Update</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F4EFE6]">
              {bookings.map((b) => (
                <tr key={b.id} className="hover:bg-[#FDFBF7]">
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-[#14261E]">{b.bookingReference}</td>
                  <td className="px-4 py-3">
                    <p className="text-xs font-semibold text-[#14261E]">{b.guestName}</p>
                    <p className="text-[11px] text-[#666B66]">{b.guestEmail} · {b.guestPhone}</p>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <strong>Rm {b.roomNumber}</strong>
                    <p className="text-[11px] text-[#666B66]">{b.roomName}</p>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {formatDate(b.checkIn)} → {formatDate(b.checkOut)}
                    <p className="text-[11px] text-[#666B66]">{b.nights} night(s) · {b.guests} guest(s)</p>
                  </td>
                  <td className="px-4 py-3 font-semibold text-xs">{formatCurrency(b.totalAmount)}</td>
                  <td className="px-4 py-3"><StatusBadge status={b.paymentStatus} /></td>
                  <td className="px-4 py-3"><StatusBadge status={b.status} /></td>
                  <td className="px-4 py-3">
                    <select
                      value={b.status}
                      onChange={(e) => void updateStatus(b.id, e.target.value as BookingStatus)}
                      className="rounded-lg border border-[#E8DFD1] bg-[#FDFBF7] px-2 py-1 text-xs outline-none"
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>{s.replace('_', ' ')}</option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
              {bookings.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-sm text-[#666B66]">
                    No bookings found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
