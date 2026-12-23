'use client';

import React, { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Upload } from 'lucide-react';
import type { Room, RoomCategory } from '@/types';
import { formatCurrency } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useToast } from '@/contexts/ToastContext';

const CATEGORIES: RoomCategory[] = ['Deluxe', 'Superior', 'Executive', 'Suite', 'Royal Suite', 'Family'];

const EMPTY_FORM = {
  roomNumber: '',
  name: '',
  category: 'Deluxe' as RoomCategory,
  shortDescription: '',
  description: '',
  pricePerNight: 5500,
  maxOccupancy: 2,
  bedType: 'King Bed',
  sizeSqft: 400,
  floor: 1,
  viewType: 'Garden View',
  amenitiesText: 'High-Speed Wi-Fi, Rain Shower, Smart TV, Climate Control',
  imageUrl: '/images/room-deluxe.jpg',
  isAvailable: true,
  isFeatured: false,
};

export default function AdminRoomsPage() {
  const { showToast } = useToast();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Room | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [deleteTarget, setDeleteTarget] = useState<Room | null>(null);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const res = await fetch('/api/rooms', { cache: 'no-store' });
    const data = (await res.json()) as { rooms?: Room[] };
    setRooms(data.rooms || []);
  };

  useEffect(() => {
    void load();
  }, []);

  const openAdd = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (room: Room) => {
    setEditing(room);
    setForm({
      roomNumber: room.roomNumber,
      name: room.name,
      category: room.category,
      shortDescription: room.shortDescription,
      description: room.description,
      pricePerNight: room.pricePerNight,
      maxOccupancy: room.maxOccupancy,
      bedType: room.bedType,
      sizeSqft: room.sizeSqft,
      floor: room.floor,
      viewType: room.viewType,
      amenitiesText: room.amenities.join(', '),
      imageUrl: room.images[0]?.url || '/images/room-deluxe.jpg',
      isAvailable: room.isAvailable,
      isFeatured: room.isFeatured,
    });
    setModalOpen(true);
  };

  const uploadPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    const res = await fetch('/api/uploads', { method: 'POST', body: fd });
    const data = (await res.json()) as { url?: string; error?: string };
    if (res.ok && data.url) {
      setForm((prev) => ({ ...prev, imageUrl: data.url! }));
      showToast('Photo uploaded!', 'success');
    } else {
      showToast(data.error || 'Upload failed', 'error');
    }
  };

  const saveRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        roomNumber: form.roomNumber,
        name: form.name,
        category: form.category,
        shortDescription: form.shortDescription,
        description: form.description,
        pricePerNight: Number(form.pricePerNight),
        maxOccupancy: Number(form.maxOccupancy),
        bedType: form.bedType,
        sizeSqft: Number(form.sizeSqft),
        floor: Number(form.floor),
        viewType: form.viewType,
        amenities: form.amenitiesText.split(',').map((a) => a.trim()).filter(Boolean),
        isAvailable: form.isAvailable,
        isFeatured: form.isFeatured,
        images: [{ url: form.imageUrl, altText: form.name, isPrimary: true }],
      };
      const res = await fetch(editing ? `/api/rooms/${editing.id}` : '/api/rooms', {
        method: editing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        showToast(data.error || 'Unable to save room', 'error');
        return;
      }
      showToast(editing ? 'Room updated!' : 'Room created with unique QR code!', 'success');
      setModalOpen(false);
      void load();
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const res = await fetch(`/api/rooms/${deleteTarget.id}`, { method: 'DELETE' });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      showToast(data.error || 'Cannot delete room', 'error');
    } else {
      showToast(`Room ${deleteTarget.roomNumber} archived.`, 'success');
      void load();
    }
    setDeleteTarget(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#A68249]">Property Inventory</p>
          <h1 className="font-serif text-4xl font-semibold text-[#14261E]">Room Management</h1>
        </div>
        <Button onClick={openAdd}>
          <Plus className="h-4 w-4" /> Add Room
        </Button>
      </div>

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {rooms.map((room) => (
          <div key={room.id} className="overflow-hidden rounded-2xl border border-[#E8DFD1] bg-white shadow-sm flex flex-col">
            <div className="relative aspect-[16/9] bg-[#F4EFE6]">
              <img
                src={room.images[0]?.url || '/images/room-deluxe.jpg'}
                alt={room.name}
                className="h-full w-full object-cover"
              />
              <div className="absolute left-3 top-3 flex gap-1.5">
                <Badge tone="gold" className="bg-white/95">Rm {room.roomNumber}</Badge>
                <Badge tone={room.isAvailable ? 'emerald' : 'red'}>
                  {room.isAvailable ? 'Available' : 'Unavailable'}
                </Badge>
              </div>
            </div>
            <div className="p-5 flex-1 flex flex-col">
              <p className="text-[11px] uppercase tracking-wider text-[#A68249]">{room.category}</p>
              <h3 className="font-serif text-2xl font-semibold text-[#14261E]">{room.name}</h3>
              <p className="mt-1 text-xs text-[#666B66] line-clamp-2">{room.shortDescription}</p>
              <div className="mt-auto pt-4 flex items-center justify-between border-t border-[#F4EFE6]">
                <span className="font-serif text-2xl font-semibold text-[#14261E]">
                  {formatCurrency(room.pricePerNight)}<span className="text-xs font-sans text-[#666B66]"> / night</span>
                </span>
                <div className="flex gap-1.5">
                  <Button variant="secondary" size="sm" onClick={() => openEdit(room)}>
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button variant="danger" size="sm" onClick={() => setDeleteTarget(room)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Room ${editing.roomNumber}` : 'Add New Room'}
        size="lg"
      >
        <form onSubmit={saveRoom} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-[#666B66]">Room #</label>
              <input required value={form.roomNumber} onChange={(e) => setForm({ ...form, roomNumber: e.target.value })} className="w-full rounded-xl border border-[#E8DFD1] px-3 py-2 text-sm" />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold uppercase text-[#666B66]">Suite Name</label>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-xl border border-[#E8DFD1] px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-[#666B66]">Category</label>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as RoomCategory })} className="w-full rounded-xl border border-[#E8DFD1] px-3 py-2 text-sm">
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-[#666B66]">Price / Night (₹)</label>
              <input type="number" required value={form.pricePerNight} onChange={(e) => setForm({ ...form, pricePerNight: Number(e.target.value) })} className="w-full rounded-xl border border-[#E8DFD1] px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-[#666B66]">Max Guests</label>
              <input type="number" required min={1} max={16} value={form.maxOccupancy} onChange={(e) => setForm({ ...form, maxOccupancy: Number(e.target.value) })} className="w-full rounded-xl border border-[#E8DFD1] px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-[#666B66]">Bed Type</label>
              <input required value={form.bedType} onChange={(e) => setForm({ ...form, bedType: e.target.value })} className="w-full rounded-xl border border-[#E8DFD1] px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-[#666B66]">Size (sq.ft)</label>
              <input type="number" required value={form.sizeSqft} onChange={(e) => setForm({ ...form, sizeSqft: Number(e.target.value) })} className="w-full rounded-xl border border-[#E8DFD1] px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-[#666B66]">View</label>
              <input required value={form.viewType} onChange={(e) => setForm({ ...form, viewType: e.target.value })} className="w-full rounded-xl border border-[#E8DFD1] px-3 py-2 text-sm" />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-[#666B66]">Short Summary</label>
            <input required minLength={10} value={form.shortDescription} onChange={(e) => setForm({ ...form, shortDescription: e.target.value })} className="w-full rounded-xl border border-[#E8DFD1] px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-[#666B66]">Full Description</label>
            <textarea required minLength={20} rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded-xl border border-[#E8DFD1] px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-[#666B66]">Amenities (comma-separated)</label>
            <input value={form.amenitiesText} onChange={(e) => setForm({ ...form, amenitiesText: e.target.value })} className="w-full rounded-xl border border-[#E8DFD1] px-3 py-2 text-sm" />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <input value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} placeholder="Image URL" className="flex-1 rounded-xl border border-[#E8DFD1] px-3 py-2 text-sm" />
            <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-full border border-[#E8DFD1] bg-[#F4EFE6] px-4 py-2 text-xs font-semibold">
              <Upload className="h-3.5 w-3.5" /> Upload Photo
              <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => void uploadPhoto(e)} />
            </label>
          </div>

          <div className="flex gap-6 text-sm">
            <label className="inline-flex items-center gap-2"><input type="checkbox" checked={form.isAvailable} onChange={(e) => setForm({ ...form, isAvailable: e.target.checked })} /> Available for booking</label>
            <label className="inline-flex items-center gap-2"><input type="checkbox" checked={form.isFeatured} onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })} /> Featured on homepage</label>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save Room'}</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Archive Room"
        message={`Safely archive Room ${deleteTarget?.roomNumber} (${deleteTarget?.name})? Its QR code will be deactivated. Rooms with active bookings cannot be archived.`}
        confirmLabel="Archive Room"
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
