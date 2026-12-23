'use client';

import React, { useEffect, useState } from 'react';
import { formatCurrency, formatDate } from '@/lib/utils';
import { StatusBadge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';

interface CustomerRecord {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  isActive: boolean;
  createdAt: string;
  bookingCount: number;
  orderCount: number;
  totalSpend: number;
  recentBookings: Array<{
    id: string;
    bookingReference: string;
    roomName: string;
    checkIn: string;
    status: string;
    totalAmount: number;
  }>;
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    orderType: string;
    status: string;
    totalAmount: number;
  }>;
}

export default function AdminCustomersPage() {
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [selected, setSelected] = useState<CustomerRecord | null>(null);

  useEffect(() => {
    fetch('/api/customers', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { customers?: CustomerRecord[] } | null) => setCustomers(d?.customers || []));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#A68249]">Guest Directory</p>
        <h1 className="font-serif text-4xl font-semibold text-[#14261E]">Customer Management</h1>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#E8DFD1] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E8DFD1] bg-[#F4EFE6]/60 text-[11px] uppercase tracking-wider text-[#666B66]">
              <tr>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3">Joined</th>
                <th className="px-4 py-3">Bookings</th>
                <th className="px-4 py-3">Orders</th>
                <th className="px-4 py-3">Total Spend</th>
                <th className="px-4 py-3 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F4EFE6]">
              {customers.map((c) => (
                <tr key={c.id} className="hover:bg-[#FDFBF7]">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[#14261E]">{c.fullName}</p>
                    <p className="text-xs text-[#666B66]">{c.email}</p>
                  </td>
                  <td className="px-4 py-3 text-xs">{c.phone}</td>
                  <td className="px-4 py-3 text-xs">{formatDate(c.createdAt)}</td>
                  <td className="px-4 py-3 text-xs font-semibold">{c.bookingCount}</td>
                  <td className="px-4 py-3 text-xs font-semibold">{c.orderCount}</td>
                  <td className="px-4 py-3 font-semibold text-[#14261E]">{formatCurrency(c.totalSpend)}</td>
                  <td className="px-4 py-3 text-right">
                    <Button variant="secondary" size="sm" onClick={() => setSelected(c)}>
                      View History
                    </Button>
                  </td>
                </tr>
              ))}
              {customers.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-[#666B66]">
                    No registered customers yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.fullName || ''}
        subtitle={selected ? `${selected.email} · ${selected.phone}` : undefined}
        size="lg"
      >
        {selected && (
          <div className="space-y-6">
            <div>
              <h4 className="font-serif text-xl font-semibold text-[#14261E] mb-2">Recent Bookings</h4>
              {selected.recentBookings.length === 0 ? (
                <p className="text-xs text-[#666B66]">No bookings.</p>
              ) : (
                <div className="space-y-2">
                  {selected.recentBookings.map((b) => (
                    <div key={b.id} className="flex items-center justify-between rounded-xl bg-[#FDFBF7] border border-[#E8DFD1] px-3 py-2 text-xs">
                      <span><strong>{b.bookingReference}</strong> · {b.roomName} ({b.checkIn})</span>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={b.status} />
                        <span className="font-semibold">{formatCurrency(b.totalAmount)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div>
              <h4 className="font-serif text-xl font-semibold text-[#14261E] mb-2">Recent Food Orders</h4>
              {selected.recentOrders.length === 0 ? (
                <p className="text-xs text-[#666B66]">No food orders.</p>
              ) : (
                <div className="space-y-2">
                  {selected.recentOrders.map((o) => (
                    <div key={o.id} className="flex items-center justify-between rounded-xl bg-[#FDFBF7] border border-[#E8DFD1] px-3 py-2 text-xs">
                      <span><strong>{o.orderNumber}</strong> · {o.orderType}</span>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={o.status} />
                        <span className="font-semibold">{formatCurrency(o.totalAmount)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
