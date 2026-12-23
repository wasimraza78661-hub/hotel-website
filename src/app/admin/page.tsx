'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  IndianRupee,
  CalendarCheck,
  ClipboardList,
  BedDouble,
  BellRing,
  ArrowRight,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  BarChart,
  Bar,
  CartesianGrid,
} from 'recharts';
import { formatCurrency, formatDateTime } from '@/lib/utils';
import { Badge, StatusBadge } from '@/components/ui/Badge';
import type { Order, RoomBooking } from '@/types';

interface DashboardData {
  demoMode: boolean;
  stats: {
    totalRevenue: number;
    roomRevenue: number;
    foodRevenue: number;
    totalBookings: number;
    totalOrders: number;
    totalRooms: number;
    occupiedRooms: number;
    availableRooms: number;
    newOrders: number;
  };
  recentBookings: RoomBooking[];
  recentOrders: Order[];
  revenueTrend: Array<{ month: string; rooms: number; restaurant: number }>;
  bookingStatusBreakdown: Array<{ status: string; count: number }>;
  orderTypeBreakdown: Array<{ name: string; value: number }>;
  topDishes: Array<{ name: string; orders: number; revenue: number }>;
}

export default function AdminOverviewPage() {
  const [data, setData] = useState<DashboardData | null>(null);

  useEffect(() => {
    fetch('/api/dashboard', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: DashboardData | null) => setData(d));
  }, []);

  if (!data) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-[#E8DFD1]/70" />
          ))}
        </div>
      </div>
    );
  }

  const cards = [
    {
      label: 'Total Revenue',
      value: formatCurrency(data.stats.totalRevenue),
      sub: `Rooms ${formatCurrency(data.stats.roomRevenue)} · Food ${formatCurrency(data.stats.foodRevenue)}`,
      icon: IndianRupee,
      tone: 'bg-[#14261E] text-[#DFC496]',
    },
    {
      label: 'Room Bookings',
      value: String(data.stats.totalBookings),
      sub: `${data.stats.occupiedRooms} occupied · ${data.stats.availableRooms} available`,
      icon: CalendarCheck,
      tone: 'bg-[#F4EFE6] text-[#14261E]',
    },
    {
      label: 'Food Orders',
      value: String(data.stats.totalOrders),
      sub: `${data.stats.newOrders} new order(s) awaiting action`,
      icon: ClipboardList,
      tone: 'bg-[#F4EFE6] text-[#14261E]',
    },
    {
      label: 'Occupancy',
      value: `${data.stats.occupiedRooms} / ${data.stats.totalRooms}`,
      sub: `${Math.round((data.stats.occupiedRooms / Math.max(1, data.stats.totalRooms)) * 100)}% active occupancy`,
      icon: BedDouble,
      tone: 'bg-[#F4EFE6] text-[#14261E]',
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#A68249]">
            Owner Overview
          </p>
          <h1 className="font-serif text-4xl font-semibold text-[#14261E]">
            Hospitality Command Center
          </h1>
        </div>
        <div className="flex items-center gap-2">
          {data.stats.newOrders > 0 && (
            <Link
              href="/admin/orders"
              className="inline-flex items-center gap-2 rounded-full bg-rose-700 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-rose-800"
            >
              <BellRing className="h-3.5 w-3.5" /> {data.stats.newOrders} New Order(s)
            </Link>
          )}
          <Link
            href="/admin/qr-codes"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#14261E] px-4 py-2 text-xs font-semibold text-[#DFC496]"
          >
            QR Studio <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div
              key={c.label}
              className="rounded-2xl border border-[#E8DFD1] bg-white p-5 shadow-sm flex flex-col justify-between"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#666B66]">
                    {c.label}
                  </p>
                  <p className="mt-2 font-serif text-3xl font-semibold text-[#14261E]">
                    {c.value}
                  </p>
                </div>
                <span className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${c.tone}`}>
                  <Icon className="h-5 w-5" />
                </span>
              </div>
              <p className="mt-3 text-xs text-[#666B66]">{c.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2 rounded-2xl border border-[#E8DFD1] bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-serif text-2xl font-semibold text-[#14261E]">
              Revenue Analytics
            </h2>
            {data.demoMode && <Badge tone="amber">Includes dev sample months</Badge>}
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.revenueTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EFEAE0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip formatter={(val: number) => formatCurrency(val)} />
                <Area type="monotone" dataKey="rooms" name="Rooms" stroke="#14261E" fill="#14261E" fillOpacity={0.18} />
                <Area type="monotone" dataKey="restaurant" name="Restaurant" stroke="#C8A46B" fill="#C8A46B" fillOpacity={0.28} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8DFD1] bg-white p-6 shadow-sm">
          <h2 className="font-serif text-2xl font-semibold text-[#14261E] mb-4">
            Bookings by Status
          </h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.bookingStatusBreakdown}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EFEAE0" />
                <XAxis dataKey="status" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#C8A46B" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Tables */}
      <div className="grid gap-6 xl:grid-cols-2">
        <div className="rounded-2xl border border-[#E8DFD1] bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-serif text-2xl font-semibold text-[#14261E]">Recent Food Orders</h2>
            <Link href="/admin/orders" className="text-xs font-semibold text-[#A68249] hover:underline">
              Open Live Feed →
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#F4EFE6] text-[11px] uppercase tracking-wider text-[#666B66]">
                <tr>
                  <th className="py-2 pr-3">Order</th>
                  <th className="py-2 pr-3">Source</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F4EFE6]">
                {data.recentOrders.map((o) => (
                  <tr key={o.id}>
                    <td className="py-3 pr-3 font-mono text-xs font-semibold text-[#14261E]">{o.orderNumber}</td>
                    <td className="py-3 pr-3 text-xs">
                      {o.orderType === 'QR_ROOM'
                        ? `Room ${o.roomNumber}`
                        : o.orderType === 'QR_TABLE'
                        ? `Table ${o.tableNumber}`
                        : 'Delivery'}
                    </td>
                    <td className="py-3 pr-3"><StatusBadge status={o.status} /></td>
                    <td className="py-3 text-right font-medium">{formatCurrency(o.totalAmount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8DFD1] bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-serif text-2xl font-semibold text-[#14261E]">Recent Bookings</h2>
            <Link href="/admin/bookings" className="text-xs font-semibold text-[#A68249] hover:underline">
              Manage All →
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#F4EFE6] text-[11px] uppercase tracking-wider text-[#666B66]">
                <tr>
                  <th className="py-2 pr-3">Guest</th>
                  <th className="py-2 pr-3">Room</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F4EFE6]">
                {data.recentBookings.map((b) => (
                  <tr key={b.id}>
                    <td className="py-3 pr-3">
                      <p className="text-xs font-semibold text-[#14261E]">{b.guestName}</p>
                      <p className="text-[11px] text-[#666B66]">{formatDateTime(b.createdAt)}</p>
                    </td>
                    <td className="py-3 pr-3 text-xs">Rm {b.roomNumber}</td>
                    <td className="py-3 pr-3"><StatusBadge status={b.status} /></td>
                    <td className="py-3 text-right font-medium">{formatCurrency(b.totalAmount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Restaurant Performance */}
      <div className="rounded-2xl border border-[#E8DFD1] bg-white p-6 shadow-sm">
        <h2 className="font-serif text-2xl font-semibold text-[#14261E] mb-4">
          Restaurant Channel &amp; Top Dishes
        </h2>
        <div className="grid gap-6 md:grid-cols-2">
          <div className="flex flex-wrap gap-3">
            {data.orderTypeBreakdown.map((ch) => (
              <div key={ch.name} className="flex-1 min-w-[120px] rounded-2xl bg-[#F4EFE6] p-4">
                <p className="text-xs uppercase tracking-wider text-[#666B66]">{ch.name}</p>
                <p className="mt-1 font-serif text-3xl font-semibold text-[#14261E]">{ch.value}</p>
              </div>
            ))}
          </div>
          <div className="space-y-2">
            {data.topDishes.map((d) => (
              <div key={d.name} className="flex items-center justify-between rounded-xl bg-[#FDFBF7] px-4 py-2 text-sm border border-[#E8DFD1]">
                <span className="font-medium text-[#14261E]">{d.name}</span>
                <span className="text-xs text-[#666B66]">
                  {d.orders} sold · <strong className="text-[#14261E]">{formatCurrency(d.revenue)}</strong>
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
