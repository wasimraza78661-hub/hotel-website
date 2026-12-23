'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Receipt, RefreshCw, Search, ArrowRight } from 'lucide-react';
import type { Order } from '@/types';
import { formatCurrency, formatDateTime } from '@/lib/utils';
import { Badge, StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useCart } from '@/contexts/CartContext';
import { useToast } from '@/contexts/ToastContext';

export default function OrdersHistoryPage() {
  const router = useRouter();
  const { addItem } = useCart();
  const { showToast } = useToast();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [lookupNum, setLookupNum] = useState('');
  const [lookupToken, setLookupToken] = useState('');

  useEffect(() => {
    fetch('/api/orders', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d: { orders?: Order[] }) => setOrders(d.orders || []))
      .finally(() => setLoading(false));
  }, []);

  const handleReorder = (order: Order) => {
    for (const item of order.items) {
      addItem(
        {
          foodItemId: item.foodItemId,
          slug: item.foodItemId,
          name: item.name,
          price: item.unitPrice,
          isVeg: item.isVeg,
          imageUrl: item.imageUrl,
        },
        item.quantity
      );
    }
    showToast(`Added items from ${order.orderNumber} to cart`, 'success');
    router.push('/cart');
  };

  const handleLookup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!lookupNum.trim()) return;
    const t = lookupToken.trim() ? `?token=${encodeURIComponent(lookupToken.trim())}` : '';
    router.push(`/orders/${encodeURIComponent(lookupNum.trim().toUpperCase())}${t}`);
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[#A68249]">Dining Orders</p>
          <h1 className="mt-1 font-serif text-4xl font-semibold text-[#14261E]">
            Order History &amp; Tracking
          </h1>
        </div>
        <Link href="/restaurant" className="rounded-full bg-[#14261E] px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-white">
          Order Food
        </Link>
      </div>

      {/* Secure Token Lookup */}
      <form
        onSubmit={handleLookup}
        className="mb-8 grid gap-3 rounded-2xl border border-[#E8DFD1] bg-white p-5 shadow-sm sm:grid-cols-3"
      >
        <input
          type="text"
          value={lookupNum}
          onChange={(e) => setLookupNum(e.target.value)}
          placeholder="Order Number (e.g. ORD-...)"
          className="rounded-xl border border-[#E8DFD1] bg-[#FDFBF7] px-3.5 py-2.5 text-sm outline-none focus:border-[#C8A46B]"
        />
        <input
          type="text"
          value={lookupToken}
          onChange={(e) => setLookupToken(e.target.value)}
          placeholder="Access token (optional if same browser)"
          className="rounded-xl border border-[#E8DFD1] bg-[#FDFBF7] px-3.5 py-2.5 text-sm outline-none focus:border-[#C8A46B]"
        />
        <Button type="submit" variant="gold">
          <Search className="h-4 w-4" /> Track Order
        </Button>
      </form>

      {loading ? (
        <p className="text-sm text-[#666B66]">Loading your orders...</p>
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-[#E8DFD1] bg-white p-14 text-center">
          <Receipt className="mx-auto h-10 w-10 text-[#C8A46B]" />
          <p className="mt-3 font-serif text-2xl text-[#14261E]">No orders in this session yet</p>
          <p className="mt-1 text-sm text-[#666B66]">
            Orders placed from this browser or linked to your account will appear here automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const loc =
              order.orderType === 'QR_ROOM'
                ? `Room ${order.roomNumber}`
                : order.orderType === 'QR_TABLE'
                ? `Table ${order.tableNumber}`
                : order.deliveryAddress || 'Delivery';

            return (
              <div
                key={order.id}
                className="flex flex-col gap-4 rounded-2xl border border-[#E8DFD1] bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-[#A68249]">{order.orderNumber}</span>
                    <StatusBadge status={order.status} />
                    <Badge tone="neutral">{order.orderType.replace('_', ' ')}</Badge>
                  </div>
                  <p className="text-sm font-medium text-[#14261E]">
                    {order.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                  </p>
                  <p className="text-xs text-[#666B66]">
                    {loc} · {formatDateTime(order.createdAt)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-serif text-2xl font-semibold text-[#14261E] mr-2">
                    {formatCurrency(order.totalAmount)}
                  </span>
                  <Button variant="secondary" size="sm" onClick={() => handleReorder(order)}>
                    <RefreshCw className="h-3.5 w-3.5" /> Reorder
                  </Button>
                  <Link
                    href={`/orders/${order.orderNumber}`}
                    className="inline-flex items-center gap-1 rounded-full bg-[#14261E] px-4 py-2 text-xs font-semibold text-white"
                  >
                    Track <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
