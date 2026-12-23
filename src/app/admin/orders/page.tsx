'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { QrCode, Truck, Clock, History, RefreshCw } from 'lucide-react';
import type { Order, OrderStatus, StatusHistoryEntry } from '@/types';
import { ALLOWED_ORDER_TRANSITIONS } from '@/lib/config';
import { formatCurrency, formatDateTime } from '@/lib/utils';
import { Badge, StatusBadge, VegIndicator } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/contexts/ToastContext';

const TYPE_FILTERS = [
  { id: 'all', label: 'All Orders' },
  { id: 'QR_ROOM', label: 'Room QR Orders' },
  { id: 'QR_TABLE', label: 'Table QR Orders' },
  { id: 'DELIVERY', label: 'External Delivery' },
] as const;

export default function AdminLiveOrdersPage() {
  const { showToast } = useToast();
  const [orders, setOrders] = useState<Order[]>([]);
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<{
    order: Order;
    history: StatusHistoryEntry[];
  } | null>(null);

  const loadOrders = useCallback(async () => {
    const params = new URLSearchParams();
    if (typeFilter !== 'all') params.set('type', typeFilter);
    if (statusFilter !== 'all') params.set('status', statusFilter);
    const res = await fetch(`/api/orders?${params.toString()}`, { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as { orders?: Order[] };
      setOrders(data.orders || []);
    }
    setLoading(false);
  }, [typeFilter, statusFilter]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  // Real-time stream subscription
  useEffect(() => {
    const es = new EventSource('/api/orders/stream');
    es.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data) as { type: string };
        if (msg.type === 'order_created' || msg.type === 'order_updated') {
          void loadOrders();
        }
      } catch {
        // Ignore heartbeat
      }
    };
    return () => es.close();
  }, [loadOrders]);

  const transition = async (order: Order, nextStatus: OrderStatus) => {
    setUpdatingId(order.id);
    try {
      const res = await fetch(`/api/orders/${order.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus, expectedVersion: order.version }),
      });
      const data = (await res.json()) as { order?: Order; error?: string };
      if (!res.ok) {
        showToast(data.error || 'Could not update order', 'error');
        void loadOrders();
      } else {
        showToast(`${order.orderNumber} → ${nextStatus}`, 'success');
        setOrders((prev) => prev.map((o) => (o.id === order.id ? data.order! : o)));
      }
    } finally {
      setUpdatingId(null);
    }
  };

  const openHistory = async (order: Order) => {
    const res = await fetch(`/api/orders/${order.id}`, { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as { order: Order; history: StatusHistoryEntry[] };
      setSelectedOrder(data);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#A68249]">
            Live Kitchen Queue
          </p>
          <h1 className="font-serif text-4xl font-semibold text-[#14261E]">
            Restaurant Order Management
          </h1>
        </div>
        <Button variant="secondary" size="sm" onClick={() => void loadOrders()}>
          <RefreshCw className="h-3.5 w-3.5" /> Refresh Feed
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E8DFD1] bg-white p-4 shadow-sm">
        <div className="flex flex-wrap gap-2">
          {TYPE_FILTERS.map((f) => (
            <button
              key={f.id}
              onClick={() => setTypeFilter(f.id)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                typeFilter === f.id
                  ? 'bg-[#14261E] text-[#DFC496]'
                  : 'bg-[#F4EFE6] text-[#4F5651] hover:bg-[#E8DFD1]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-[#E8DFD1] bg-[#FDFBF7] px-3 py-2 text-xs outline-none"
        >
          <option value="all">All Statuses</option>
          {['New', 'Accepted', 'Preparing', 'Ready', 'Out for Delivery', 'Delivered', 'Cancelled', 'Rejected'].map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      {/* Order Cards */}
      {loading ? (
        <p className="text-sm text-[#666B66]">Loading live orders...</p>
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-[#E8DFD1] bg-white p-14 text-center">
          <p className="font-serif text-2xl text-[#14261E]">No orders matching current filters</p>
        </div>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {orders.map((order) => {
            const nextOptions = (ALLOWED_ORDER_TRANSITIONS[order.status] || []).filter(
              (st) => !(st === 'Out for Delivery' && order.orderType !== 'DELIVERY')
            ) as OrderStatus[];

            return (
              <article
                key={order.id}
                className={`rounded-2xl border bg-white p-5 shadow-sm transition ${
                  order.status === 'New' ? 'border-amber-400 ring-2 ring-amber-100' : 'border-[#E8DFD1]'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#F4EFE6] pb-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#14261E]">{order.orderNumber}</span>
                      <StatusBadge status={order.status} />
                      <StatusBadge status={order.paymentStatus} />
                    </div>
                    <p className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#A68249]">
                      {order.orderType === 'QR_ROOM' && (
                        <>
                          <QrCode className="h-3.5 w-3.5" /> Room {order.roomNumber} (QR Room Order)
                        </>
                      )}
                      {order.orderType === 'QR_TABLE' && (
                        <>
                          <QrCode className="h-3.5 w-3.5" /> Table {order.tableNumber} (QR Table Order)
                        </>
                      )}
                      {order.orderType === 'DELIVERY' && (
                        <>
                          <Truck className="h-3.5 w-3.5" /> Delivery · {order.customerName} ({order.customerPhone})
                        </>
                      )}
                    </p>
                    {order.orderType === 'DELIVERY' && order.deliveryAddress && (
                      <p className="mt-1 text-xs text-[#666B66]">{order.deliveryAddress}</p>
                    )}
                  </div>

                  <div className="text-right">
                    <p className="font-serif text-2xl font-semibold text-[#14261E]">
                      {formatCurrency(order.totalAmount)}
                    </p>
                    <p className="flex items-center justify-end gap-1 text-[11px] text-[#666B66]">
                      <Clock className="h-3 w-3" /> {formatDateTime(order.createdAt)}
                    </p>
                  </div>
                </div>

                {/* Items */}
                <ul className="my-3 space-y-1.5 text-sm">
                  {order.items.map((item) => (
                    <li key={item.id} className="flex items-center justify-between">
                      <span className="flex items-center gap-2">
                        <VegIndicator isVeg={item.isVeg} />
                        <strong>{item.quantity}×</strong> {item.name}
                      </span>
                      <span className="text-xs text-[#666B66]">{formatCurrency(item.totalPrice)}</span>
                    </li>
                  ))}
                </ul>

                {order.notes && (
                  <p className="mb-3 rounded-lg bg-[#F4EFE6] px-3 py-1.5 text-xs text-[#4F5651]">
                    Note: {order.notes}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F4EFE6] pt-3">
                  <div className="flex flex-wrap gap-2">
                    {nextOptions.map((st) => (
                      <Button
                        key={st}
                        size="sm"
                        variant={st === 'Rejected' || st === 'Cancelled' ? 'danger' : st === 'Accepted' ? 'gold' : 'primary'}
                        disabled={updatingId === order.id}
                        onClick={() => void transition(order, st)}
                      >
                        {st === 'Accepted'
                          ? 'Accept'
                          : st === 'Rejected'
                          ? 'Reject'
                          : st === 'Preparing'
                          ? 'Mark Preparing'
                          : st === 'Ready'
                          ? 'Mark Ready'
                          : st === 'Out for Delivery'
                          ? 'Out for Delivery'
                          : st === 'Delivered'
                          ? 'Mark Delivered'
                          : st}
                      </Button>
                    ))}
                  </div>
                  <button
                    onClick={() => void openHistory(order)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#666B66] hover:text-[#14261E]"
                  >
                    <History className="h-3.5 w-3.5" /> Audit Log
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        title={`Audit History · ${selectedOrder?.order.orderNumber || ''}`}
        subtitle={selectedOrder ? `Source: ${selectedOrder.order.orderType}` : undefined}
      >
        <ol className="space-y-4">
          {selectedOrder?.history.map((h) => (
            <li key={h.id} className="border-l-2 border-[#C8A46B] pl-4 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[#14261E]">
                  {h.fromStatus ? `${h.fromStatus} → ${h.toStatus}` : h.toStatus}
                </span>
                <Badge tone="neutral">{h.changedByName}</Badge>
              </div>
              {h.note && <p className="text-xs text-[#666B66] mt-0.5">{h.note}</p>}
              <p className="text-[11px] text-[#8C8F8B]">{formatDateTime(h.createdAt)}</p>
            </li>
          ))}
        </ol>
      </Modal>
    </div>
  );
}
