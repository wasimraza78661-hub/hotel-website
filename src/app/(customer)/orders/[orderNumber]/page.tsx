'use client';

import React, { useCallback, useEffect, useState, Suspense } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams, useRouter } from 'next/navigation';
import { ArrowLeft, CheckCircle2, Clock, MapPin, RefreshCw, ShieldAlert } from 'lucide-react';
import type { Order, StatusHistoryEntry } from '@/types';
import { ORDER_STATUS_SEQUENCE } from '@/lib/config';
import { formatCurrency, formatDateTime } from '@/lib/utils';
import { Badge, StatusBadge, VegIndicator } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useCart } from '@/contexts/CartContext';
import { useToast } from '@/contexts/ToastContext';

function OrderTrackingContent() {
  const params = useParams<{ orderNumber: string }>();
  const sp = useSearchParams();
  const router = useRouter();
  const { addItem } = useCart();
  const { showToast } = useToast();

  const token = sp.get('token');
  const [order, setOrder] = useState<Order | null>(null);
  const [history, setHistory] = useState<StatusHistoryEntry[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const loadOrder = useCallback(async () => {
    const query = token ? `?token=${encodeURIComponent(token)}` : '';
    const res = await fetch(`/api/orders/${encodeURIComponent(params.orderNumber)}${query}`, {
      cache: 'no-store',
    });
    const data = (await res.json()) as {
      order?: Order;
      history?: StatusHistoryEntry[];
      error?: string;
    };
    if (!res.ok || !data.order) {
      setError(data.error || 'Order could not be loaded.');
    } else {
      setOrder(data.order);
      setHistory(data.history || []);
      setError('');
    }
    setLoading(false);
  }, [params.orderNumber, token]);

  useEffect(() => {
    void loadOrder();
  }, [loadOrder]);

  // Automatic real-time status updates via SSE (Supabase Realtime channel used when live)
  useEffect(() => {
    if (!order) return;
    const query = new URLSearchParams({ orderNumber: order.orderNumber });
    if (token) query.set('token', token);
    const es = new EventSource(`/api/orders/stream?${query.toString()}`);
    es.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data) as { type: string };
        if (msg.type === 'order_updated') {
          void loadOrder();
          showToast('Order status updated!', 'info');
        }
      } catch {
        // Ignore heartbeat
      }
    };
    return () => es.close();
  }, [order, token, loadOrder, showToast]);

  const reorder = () => {
    if (!order) return;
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
    router.push('/cart');
  };

  if (loading) return <div className="mx-auto max-w-4xl px-4 py-16 text-sm text-[#666B66]">Loading order details...</div>;
  if (error || !order) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <ShieldAlert className="mx-auto h-12 w-12 text-red-600" />
        <h1 className="mt-4 font-serif text-3xl text-[#14261E]">Access Restricted</h1>
        <p className="mt-2 text-sm text-[#666B66]">{error}</p>
        <Link href="/orders" className="mt-6 inline-block rounded-full bg-[#14261E] px-6 py-3 text-xs font-semibold text-white">
          Back to Orders
        </Link>
      </div>
    );
  }

  const steps: readonly string[] =
    order.orderType === 'DELIVERY'
      ? ORDER_STATUS_SEQUENCE
      : ORDER_STATUS_SEQUENCE.filter((s) => s !== 'Out for Delivery');
  const currentIdx = steps.indexOf(order.status);
  const isTerminalFail = order.status === 'Cancelled' || order.status === 'Rejected';

  const locationDisplay =
    order.orderType === 'QR_ROOM'
      ? `Room ${order.roomNumber} (Verified QR)`
      : order.orderType === 'QR_TABLE'
      ? `Table ${order.tableNumber} (Verified QR)`
      : `${order.customerName} · ${order.deliveryAddress}`;

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8 space-y-6">
      <Link href="/orders" className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#666B66] hover:text-[#14261E]">
        <ArrowLeft className="h-3.5 w-3.5" /> All Orders
      </Link>

      {/* Header Card */}
      <div className="rounded-3xl border border-[#C8A46B]/40 bg-white p-6 sm:p-8 shadow-lg">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#A68249]">
              Live Order Tracker
            </p>
            <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-semibold text-[#14261E]">
              {order.orderNumber}
            </h1>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <StatusBadge status={order.status} />
              <Badge tone="neutral">{order.orderType.replace('_', ' ')}</Badge>
              <StatusBadge status={order.paymentStatus} />
            </div>
          </div>
          <Button variant="secondary" size="sm" onClick={reorder}>
            <RefreshCw className="h-3.5 w-3.5" /> Reorder Items
          </Button>
        </div>

        {/* Stepper */}
        {!isTerminalFail ? (
          <div className="mt-8 grid gap-3 sm:grid-cols-5">
            {steps.map((step, i) => {
              const done = i <= currentIdx;
              return (
                <div
                  key={step}
                  className={`rounded-2xl border p-3.5 text-center transition ${
                    done
                      ? 'border-[#C8A46B] bg-[#14261E] text-[#FDFBF7]'
                      : 'border-[#E8DFD1] bg-[#FDFBF7] text-[#8C8F8B]'
                  }`}
                >
                  <CheckCircle2
                    className={`mx-auto h-5 w-5 ${done ? 'text-[#DFC496]' : 'text-[#C9C6BE]'}`}
                  />
                  <p className="mt-2 text-xs font-semibold">{step}</p>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-900">
            This order was {order.status.toLowerCase()}. Please reach out to our desk for assistance.
          </div>
        )}

        <div className="mt-6 grid gap-3 border-t border-[#F4EFE6] pt-5 text-sm text-[#4F5651] sm:grid-cols-2">
          <p className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#C8A46B]" />
            <span>{locationDisplay}</span>
          </p>
          <p className="flex items-center gap-2 sm:justify-end">
            <Clock className="h-4 w-4 shrink-0 text-[#C8A46B]" />
            <span>{formatDateTime(order.createdAt)}</span>
          </p>
        </div>
      </div>

      {/* Items & Totals */}
      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-[#E8DFD1] bg-white p-6 shadow-sm">
          <h2 className="font-serif text-2xl font-semibold text-[#14261E] mb-4">Order Items</h2>
          <div className="divide-y divide-[#F4EFE6]">
            {order.items.map((item) => (
              <div key={item.id} className="flex items-center justify-between py-3 text-sm">
                <div className="flex items-center gap-2.5">
                  <VegIndicator isVeg={item.isVeg} />
                  <span>
                    {item.quantity}× <strong>{item.name}</strong>
                  </span>
                </div>
                <span className="font-medium">{formatCurrency(item.totalPrice)}</span>
              </div>
            ))}
          </div>
          <div className="mt-4 space-y-1.5 border-t border-[#E8DFD1] pt-3 text-sm">
            <div className="flex justify-between text-[#666B66]"><span>Subtotal</span><span>{formatCurrency(order.subtotal)}</span></div>
            {order.discountAmount > 0 && (
              <div className="flex justify-between text-emerald-700"><span>Discount</span><span>-{formatCurrency(order.discountAmount)}</span></div>
            )}
            <div className="flex justify-between text-[#666B66]"><span>Taxes</span><span>{formatCurrency(order.taxAmount)}</span></div>
            {order.serviceCharge > 0 && (
              <div className="flex justify-between text-[#666B66]"><span>Service Charge</span><span>{formatCurrency(order.serviceCharge)}</span></div>
            )}
            {order.deliveryFee > 0 && (
              <div className="flex justify-between text-[#666B66]"><span>Delivery Fee</span><span>{formatCurrency(order.deliveryFee)}</span></div>
            )}
            <div className="flex justify-between border-t border-[#F4EFE6] pt-2 font-serif text-2xl font-semibold text-[#14261E]">
              <span>Total</span><span>{formatCurrency(order.totalAmount)}</span>
            </div>
          </div>
        </div>

        {/* Status Audit Timeline */}
        <div className="rounded-2xl border border-[#E8DFD1] bg-white p-6 shadow-sm">
          <h2 className="font-serif text-2xl font-semibold text-[#14261E] mb-4">Status Timeline</h2>
          <ol className="space-y-4">
            {history.map((h) => (
              <li key={h.id} className="relative pl-5 border-l-2 border-[#C8A46B]/50">
                <span className="absolute -left-[5px] top-1.5 h-2 w-2 rounded-full bg-[#C8A46B]" />
                <p className="text-sm font-semibold text-[#14261E]">{h.toStatus}</p>
                {h.note && <p className="text-xs text-[#666B66]">{h.note}</p>}
                <p className="text-[11px] text-[#8C8F8B] mt-0.5">{formatDateTime(h.createdAt)}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}

export default function OrderTrackingPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-4xl px-4 py-16 text-sm text-[#666B66]">Loading tracker...</div>}>
      <OrderTrackingContent />
    </Suspense>
  );
}
