'use client';

import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import { csvEscape, formatCurrency } from '@/lib/utils';
import { Button } from '@/components/ui/Button';

interface ReportData {
  stats: {
    totalRevenue: number;
    roomRevenue: number;
    foodRevenue: number;
    totalBookings: number;
    totalOrders: number;
  };
  orderTypeBreakdown: Array<{ name: string; value: number }>;
  revenueTrend: Array<{ month: string; rooms: number; restaurant: number }>;
  topDishes: Array<{ name: string; orders: number; revenue: number }>;
}

const COLORS = ['#14261E', '#C8A46B', '#4A6B5D'];

export default function AdminReportsPage() {
  const [data, setData] = useState<ReportData | null>(null);

  useEffect(() => {
    fetch('/api/dashboard', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: ReportData | null) => setData(d));
  }, []);

  const exportCsv = () => {
    if (!data) return;
    const rows = [
      ['Month', 'Room Revenue (INR)', 'Restaurant Revenue (INR)', 'Total (INR)'],
      ...data.revenueTrend.map((r) => [
        csvEscape(r.month),
        csvEscape(r.rooms),
        csvEscape(r.restaurant),
        csvEscape(r.rooms + r.restaurant),
      ]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'pushpak-revenue-report.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!data) return <p className="text-sm text-[#666B66]">Generating analytics...</p>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#A68249]">Business Intelligence</p>
          <h1 className="font-serif text-4xl font-semibold text-[#14261E]">Reports &amp; Exports</h1>
        </div>
        <Button variant="gold" onClick={exportCsv}>
          <Download className="h-4 w-4" /> Export Revenue CSV
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#E8DFD1] bg-white p-5">
          <p className="text-xs uppercase text-[#666B66]">Room Revenue</p>
          <p className="mt-1 font-serif text-3xl font-semibold text-[#14261E]">{formatCurrency(data.stats.roomRevenue)}</p>
        </div>
        <div className="rounded-2xl border border-[#E8DFD1] bg-white p-5">
          <p className="text-xs uppercase text-[#666B66]">Restaurant Revenue</p>
          <p className="mt-1 font-serif text-3xl font-semibold text-[#14261E]">{formatCurrency(data.stats.foodRevenue)}</p>
        </div>
        <div className="rounded-2xl border border-[#E8DFD1] bg-[#14261E] p-5 text-[#FDFBF7]">
          <p className="text-xs uppercase text-[#DFC496]">Combined Revenue</p>
          <p className="mt-1 font-serif text-3xl font-semibold">{formatCurrency(data.stats.totalRevenue)}</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#E8DFD1] bg-white p-6">
          <h2 className="font-serif text-2xl font-semibold text-[#14261E] mb-4">Order Channel Split</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data.orderTypeBreakdown} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} label>
                  {data.orderTypeBreakdown.map((entry, idx) => (
                    <Cell key={entry.name} fill={COLORS[idx % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8DFD1] bg-white p-6">
          <h2 className="font-serif text-2xl font-semibold text-[#14261E] mb-4">Top Performing Dishes</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.topDishes} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#EFEAE0" />
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="name" width={140} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(val: number) => formatCurrency(val)} />
                <Bar dataKey="revenue" fill="#14261E" radius={[0, 8, 8, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
