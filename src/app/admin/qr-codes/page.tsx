'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Download, Printer, RefreshCw, Power, ExternalLink, ShieldCheck } from 'lucide-react';
import type { QrCodeRecord } from '@/types';
import { BRAND } from '@/lib/config';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useToast } from '@/contexts/ToastContext';

type EnrichedQr = QrCodeRecord & { qrUrl: string; imageUrl: string };

export default function AdminQrCodesPage() {
  const { showToast } = useToast();
  const [tab, setTab] = useState<'all' | 'room' | 'table'>('all');
  const [codes, setCodes] = useState<EnrichedQr[]>([]);
  const [regenTarget, setRegenTarget] = useState<EnrichedQr | null>(null);

  const load = useCallback(async () => {
    const q = tab === 'all' ? '' : `?type=${tab}`;
    const res = await fetch(`/api/qr${q}`, { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as { qrCodes?: EnrichedQr[] };
      setCodes(data.qrCodes || []);
    }
  }, [tab]);

  useEffect(() => {
    void load();
  }, [load]);

  const syncAll = async () => {
    const res = await fetch('/api/qr', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ syncAll: true }),
    });
    const data = (await res.json()) as { createdCount?: number };
    if (res.ok) {
      showToast(`Synced QR codes (${data.createdCount || 0} newly generated).`, 'success');
      void load();
    }
  };

  const toggleActive = async (qr: EnrichedQr) => {
    const res = await fetch(`/api/qr/${qr.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: !qr.isActive }),
    });
    if (res.ok) {
      showToast(`${qr.locationCode} QR ${!qr.isActive ? 'activated' : 'deactivated'}`, 'success');
      void load();
    }
  };

  const regenerateToken = async () => {
    if (!regenTarget) return;
    const res = await fetch(`/api/qr/${regenTarget.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ regenerate: true }),
    });
    if (res.ok) {
      showToast(`Rotated secure token for ${regenTarget.locationCode}. Old QR invalidated!`, 'success');
      void load();
    }
    setRegenTarget(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 no-print">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#A68249]">
            Secure Token Studio
          </p>
          <h1 className="font-serif text-4xl font-semibold text-[#14261E]">
            Room &amp; Table QR Codes
          </h1>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-[#666B66]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#C8A46B]" />
            Opaque server-verified tokens prevent spoofing. Zero customer PII embedded in QR codes.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => void syncAll()}>
            <RefreshCw className="h-3.5 w-3.5" /> Sync Missing QRs
          </Button>
          <Button variant="gold" size="sm" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5" /> Print PDF Sheet
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 no-print">
        {([
          { id: 'all', label: 'All Codes' },
          { id: 'room', label: 'Hotel Rooms' },
          { id: 'table', label: 'Restaurant Tables' },
        ] as const).map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              tab === t.id ? 'bg-[#14261E] text-[#DFC496]' : 'bg-white border border-[#E8DFD1] text-[#4F5651]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Print Sheet Header */}
      <div className="hidden print:block text-center mb-6">
        <h2 className="font-serif text-3xl font-bold text-[#14261E]">{BRAND.name}</h2>
        <p className="text-xs uppercase tracking-[0.25em] text-[#A68249]">Scan to Order · Digital Dining QR Sheet</p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 print-grid">
        {codes.map((qr) => (
          <div
            key={qr.id}
            className="flex flex-col items-center rounded-2xl border border-[#E8DFD1] bg-white p-5 text-center shadow-sm print-card"
          >
            <div className="flex w-full items-center justify-between mb-3">
              <Badge tone="gold">{qr.targetType === 'room' ? 'Room QR' : 'Table QR'}</Badge>
              <Badge tone={qr.isActive ? 'emerald' : 'red'}>
                {qr.isActive ? 'Active' : 'Inactive'}
              </Badge>
            </div>

            <div className="rounded-2xl border-2 border-[#C8A46B]/40 bg-[#FDFBF7] p-3">
              <img
                src={qr.imageUrl}
                alt={`QR for ${qr.label}`}
                className={`h-44 w-44 object-contain ${!qr.isActive ? 'opacity-30 grayscale' : ''}`}
              />
            </div>

            <h3 className="mt-4 font-serif text-xl font-semibold text-[#14261E]">
              {qr.targetType === 'room' ? `Room ${qr.locationCode}` : `Table ${qr.locationCode}`}
            </h3>
            <p className="text-xs text-[#666B66]">{qr.label}</p>
            <p className="mt-1 text-[10px] font-mono text-[#7C5B23] break-all no-print">
              {qr.qrUrl}
            </p>
            <p className="mt-0.5 text-[10px] text-[#8C8F8B] no-print">
              {qr.scanCount} scans
            </p>
            <p className="mt-2 hidden print:block text-[10px] text-[#666B66]">
              Scan with your phone camera to browse menu &amp; order instantly.
            </p>

            <div className="mt-4 flex flex-wrap justify-center gap-2 pt-3 border-t border-[#F4EFE6] w-full no-print">
              <a
                href={`${qr.imageUrl}?download=1`}
                className="inline-flex items-center gap-1 rounded-full bg-[#14261E] px-3 py-1.5 text-[11px] font-semibold text-white"
              >
                <Download className="h-3 w-3" /> PNG
              </a>
              <Link
                href={`/qr/${qr.token}`}
                target="_blank"
                className="inline-flex items-center gap-1 rounded-full border border-[#E8DFD1] px-3 py-1.5 text-[11px] font-medium text-[#14261E]"
                title="Test QR scan link"
              >
                <ExternalLink className="h-3 w-3" /> Test
              </Link>
              <button
                onClick={() => void toggleActive(qr)}
                className="inline-flex items-center gap-1 rounded-full border border-[#E8DFD1] px-2.5 py-1.5 text-[11px] font-medium hover:bg-[#F4EFE6]"
                title={qr.isActive ? 'Deactivate' : 'Activate'}
              >
                <Power className="h-3 w-3" />
              </button>
              <button
                onClick={() => setRegenTarget(qr)}
                className="inline-flex items-center gap-1 rounded-full border border-[#E8DFD1] px-2.5 py-1.5 text-[11px] font-medium hover:bg-amber-50"
                title="Regenerate token (invalidates printed QR)"
              >
                <RefreshCw className="h-3 w-3" />
              </button>
            </div>
          </div>
        ))}
      </div>

      <ConfirmDialog
        open={Boolean(regenTarget)}
        title="Regenerate QR Token"
        message={`Rotate the security token for ${regenTarget?.label}? Any previously printed QR code for this location will immediately stop working and must be reprinted.`}
        confirmLabel="Regenerate Token"
        onConfirm={() => void regenerateToken()}
        onCancel={() => setRegenTarget(null)}
      />
    </div>
  );
}
