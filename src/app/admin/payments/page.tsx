'use client';

import React, { useEffect, useState } from 'react';
import { ShieldCheck, AlertTriangle, RotateCcw } from 'lucide-react';
import type { HotelSettings, PaymentRecord } from '@/types';
import { formatCurrency, formatDateTime } from '@/lib/utils';
import { Badge, StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useToast } from '@/contexts/ToastContext';

export default function AdminPaymentsPage() {
  const { showToast } = useToast();
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [settings, setSettings] = useState<HotelSettings | null>(null);
  const [rzpReady, setRzpReady] = useState(false);
  const [refundTarget, setRefundTarget] = useState<PaymentRecord | null>(null);

  const load = async () => {
    const res = await fetch('/api/payments', { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as {
        payments: PaymentRecord[];
        settings: HotelSettings;
        razorpayConfigured: boolean;
      };
      setPayments(data.payments || []);
      setSettings(data.settings);
      setRzpReady(data.razorpayConfigured);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const toggleSetting = async (key: 'cashPaymentEnabled' | 'onlinePaymentEnabled', value: boolean) => {
    const res = await fetch('/api/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ [key]: value }),
    });
    if (res.ok) {
      const data = (await res.json()) as { settings: HotelSettings };
      setSettings(data.settings);
      showToast('Payment setting updated', 'success');
    }
  };

  const confirmRefund = async () => {
    if (!refundTarget) return;
    const res = await fetch(`/api/payments/${refundTarget.id}/refund`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: 'Owner initiated refund' }),
    });
    const data = (await res.json()) as { error?: string };
    if (res.ok) {
      showToast('Refund recorded successfully', 'success');
      void load();
    } else {
      showToast(data.error || 'Refund failed', 'error');
    }
    setRefundTarget(null);
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#A68249]">Finance</p>
        <h1 className="font-serif text-4xl font-semibold text-[#14261E]">Payments &amp; Gateway Status</h1>
      </div>

      {/* Gateway Status */}
      <div className={`rounded-2xl border p-5 flex flex-wrap items-center justify-between gap-4 ${rzpReady ? 'border-emerald-200 bg-emerald-50/70' : 'border-amber-200 bg-amber-50/70'}`}>
        <div className="flex items-start gap-3">
          {rzpReady ? (
            <ShieldCheck className="h-5 w-5 text-emerald-700 mt-0.5" />
          ) : (
            <AlertTriangle className="h-5 w-5 text-amber-700 mt-0.5" />
          )}
          <div>
            <p className="text-sm font-semibold text-[#14261E]">
              Razorpay Integration: {rzpReady ? 'Configured (Ready)' : 'Sandbox Keys Not Configured'}
            </p>
            <p className="text-xs text-[#4F5651] mt-0.5">
              Webhook endpoint: <code className="font-mono">/api/payments/razorpay/webhook</code> · Payments are never marked paid from frontend responses alone.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          {settings && (
            <>
              <label className="inline-flex items-center gap-2 rounded-full bg-white border border-[#E8DFD1] px-4 py-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.cashPaymentEnabled}
                  onChange={(e) => void toggleSetting('cashPaymentEnabled', e.target.checked)}
                />
                Cash Payments Enabled
              </label>
              <label className="inline-flex items-center gap-2 rounded-full bg-white border border-[#E8DFD1] px-4 py-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.onlinePaymentEnabled}
                  onChange={(e) => void toggleSetting('onlinePaymentEnabled', e.target.checked)}
                />
                Online Payments Enabled
              </label>
            </>
          )}
        </div>
      </div>

      {/* Transactions */}
      <div className="overflow-hidden rounded-2xl border border-[#E8DFD1] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E8DFD1] bg-[#F4EFE6]/60 text-[11px] uppercase tracking-wider text-[#666B66]">
              <tr>
                <th className="px-4 py-3">Reference</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Provider</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Refunded</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F4EFE6]">
              {payments.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-mono text-xs font-semibold">{p.referenceNumber}</td>
                  <td className="px-4 py-3 text-xs capitalize">{p.entityType}</td>
                  <td className="px-4 py-3"><Badge tone="neutral">{p.provider}</Badge></td>
                  <td className="px-4 py-3 font-semibold text-xs">{formatCurrency(p.amount)}</td>
                  <td className="px-4 py-3 text-xs text-[#666B66]">{formatCurrency(p.refundAmount)}</td>
                  <td className="px-4 py-3"><StatusBadge status={p.status} /></td>
                  <td className="px-4 py-3 text-xs text-[#666B66]">{formatDateTime(p.createdAt)}</td>
                  <td className="px-4 py-3 text-right">
                    {p.status === 'paid' && (
                      <Button variant="outline" size="sm" onClick={() => setRefundTarget(p)}>
                        <RotateCcw className="h-3 w-3" /> Refund
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(refundTarget)}
        title="Record Refund"
        message={`Mark transaction ${refundTarget?.referenceNumber} (${formatCurrency(refundTarget?.amount || 0)}) as refunded in the ledger? Note: Initiate actual bank refund via Razorpay dashboard when live.`}
        confirmLabel="Record Refund"
        onConfirm={() => void confirmRefund()}
        onCancel={() => setRefundTarget(null)}
      />
    </div>
  );
}
