'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Plus, Pencil, Trash2, QrCode } from 'lucide-react';
import type { QrCodeRecord, RestaurantTable } from '@/types';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useToast } from '@/contexts/ToastContext';

type TableWithQr = RestaurantTable & { qrCode?: QrCodeRecord | null };

export default function AdminTablesPage() {
  const { showToast } = useToast();
  const [tables, setTables] = useState<TableWithQr[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TableWithQr | null>(null);
  const [form, setForm] = useState({
    tableNumber: '',
    name: '',
    capacity: 4,
    section: 'Main Dining Hall',
    isActive: true,
  });
  const [deleteTarget, setDeleteTarget] = useState<TableWithQr | null>(null);

  const load = async () => {
    const res = await fetch('/api/tables', { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as { tables?: TableWithQr[] };
      setTables(data.tables || []);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const openAdd = () => {
    setEditing(null);
    setForm({ tableNumber: '', name: '', capacity: 4, section: 'Main Dining Hall', isActive: true });
    setModalOpen(true);
  };

  const openEdit = (t: TableWithQr) => {
    setEditing(t);
    setForm({
      tableNumber: t.tableNumber,
      name: t.name,
      capacity: t.capacity,
      section: t.section,
      isActive: t.isActive,
    });
    setModalOpen(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(editing ? `/api/tables/${editing.id}` : '/api/tables', {
      method: editing ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, capacity: Number(form.capacity) }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      showToast(data.error || 'Could not save table', 'error');
      return;
    }
    showToast(editing ? 'Table updated' : 'Table & unique QR code created!', 'success');
    setModalOpen(false);
    void load();
  };

  const toggleActive = async (t: TableWithQr) => {
    const res = await fetch(`/api/tables/${t.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: !t.isActive }),
    });
    if (res.ok) {
      showToast(`Table ${t.tableNumber} ${!t.isActive ? 'activated' : 'deactivated'}`, 'success');
      void load();
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const res = await fetch(`/api/tables/${deleteTarget.id}`, { method: 'DELETE' });
    if (res.ok) {
      showToast(`Table ${deleteTarget.tableNumber} removed`, 'success');
      void load();
    }
    setDeleteTarget(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#A68249]">Dining Floor</p>
          <h1 className="font-serif text-4xl font-semibold text-[#14261E]">Table Management</h1>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/qr-codes" className="inline-flex items-center gap-1.5 rounded-full border border-[#C8A46B] px-4 py-2 text-xs font-semibold text-[#7C5B23]">
            <QrCode className="h-3.5 w-3.5" /> Print Table QRs
          </Link>
          <Button onClick={openAdd}><Plus className="h-4 w-4" /> Add Table</Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {tables.map((t) => (
          <div key={t.id} className="rounded-2xl border border-[#E8DFD1] bg-white p-5 shadow-sm space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <Badge tone="gold">{t.tableNumber}</Badge>
                <h3 className="mt-2 font-serif text-2xl font-semibold text-[#14261E]">{t.name}</h3>
                <p className="text-xs text-[#666B66]">{t.section} · Seats {t.capacity}</p>
              </div>
              <Badge tone={t.isActive ? 'emerald' : 'red'}>
                {t.isActive ? 'Active' : 'Inactive'}
              </Badge>
            </div>

            {t.qrCode && (
              <div className="flex items-center gap-3 rounded-xl bg-[#FDFBF7] border border-[#E8DFD1] p-2.5">
                <img
                  src={`/api/qr/image/${t.qrCode.token}`}
                  alt={`QR for ${t.tableNumber}`}
                  className="h-14 w-14 rounded-lg border border-[#E8DFD1]"
                />
                <div className="text-xs">
                  <p className="font-semibold text-[#14261E]">Unique QR Ready</p>
                  <p className="text-[#666B66]">{t.qrCode.scanCount} scans</p>
                  <a
                    href={`/api/qr/image/${t.qrCode.token}?download=1`}
                    className="text-[#A68249] hover:underline font-medium"
                  >
                    Download PNG
                  </a>
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-2 border-t border-[#F4EFE6]">
              <Button variant="secondary" size="sm" onClick={() => void toggleActive(t)}>
                {t.isActive ? 'Deactivate' : 'Activate'}
              </Button>
              <Button variant="outline" size="sm" onClick={() => openEdit(t)}>
                <Pencil className="h-3.5 w-3.5" />
              </Button>
              <Button variant="danger" size="sm" onClick={() => setDeleteTarget(t)}>
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        ))}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? `Edit ${editing.tableNumber}` : 'Add Restaurant Table'}>
        <form onSubmit={save} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-[#666B66]">Table Number</label>
              <input required placeholder="T-07" value={form.tableNumber} onChange={(e) => setForm({ ...form, tableNumber: e.target.value })} className="w-full rounded-xl border border-[#E8DFD1] px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-[#666B66]">Capacity</label>
              <input type="number" required min={1} max={30} value={form.capacity} onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })} className="w-full rounded-xl border border-[#E8DFD1] px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-[#666B66]">Label / Name</label>
            <input required placeholder="Window Alcove 7" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-xl border border-[#E8DFD1] px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-[#666B66]">Section</label>
            <input required value={form.section} onChange={(e) => setForm({ ...form, section: e.target.value })} className="w-full rounded-xl border border-[#E8DFD1] px-3 py-2 text-sm" />
          </div>
          <label className="inline-flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} /> Active &amp; accepting QR orders
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">Save Table</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove Table"
        message={`Delete table ${deleteTarget?.tableNumber}? Its linked QR token will be permanently deactivated.`}
        confirmLabel="Remove"
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
