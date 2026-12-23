'use client';

import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Upload } from 'lucide-react';
import type { GalleryImage } from '@/types';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useToast } from '@/contexts/ToastContext';

const CATS = ['Hotel', 'Rooms', 'Dining', 'Pool & Spa', 'Events'] as const;

export default function AdminGalleryPage() {
  const { showToast } = useToast();
  const [images, setImages] = useState<GalleryImage[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    category: 'Hotel' as (typeof CATS)[number],
    url: '/images/hero-hotel.jpg',
    altText: '',
    isFeatured: false,
  });
  const [deleteTarget, setDeleteTarget] = useState<GalleryImage | null>(null);

  const load = async () => {
    const res = await fetch('/api/gallery', { cache: 'no-store' });
    const data = (await res.json()) as { images?: GalleryImage[] };
    setImages(data.images || []);
  };

  useEffect(() => {
    void load();
  }, []);

  const uploadPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    const res = await fetch('/api/uploads', { method: 'POST', body: fd });
    const data = (await res.json()) as { url?: string; error?: string };
    if (res.ok && data.url) {
      setForm((prev) => ({ ...prev, url: data.url! }));
      showToast('Image uploaded!', 'success');
    } else {
      showToast(data.error || 'Upload failed', 'error');
    }
  };

  const addImage = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/gallery', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      showToast('Gallery image added!', 'success');
      setModalOpen(false);
      setForm({ title: '', category: 'Hotel', url: '/images/hero-hotel.jpg', altText: '', isFeatured: false });
      void load();
    } else {
      showToast('Could not add image', 'error');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const res = await fetch(`/api/gallery/${deleteTarget.id}`, { method: 'DELETE' });
    if (res.ok) {
      showToast('Image removed from gallery', 'success');
      void load();
    }
    setDeleteTarget(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#A68249]">Media Library</p>
          <h1 className="font-serif text-4xl font-semibold text-[#14261E]">Gallery Management</h1>
        </div>
        <Button onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" /> Add Image
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {images.map((img) => (
          <div key={img.id} className="overflow-hidden rounded-2xl border border-[#E8DFD1] bg-white shadow-sm">
            <img src={img.url} alt={img.altText} className="aspect-[4/3] w-full object-cover" />
            <div className="p-4 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <Badge tone="gold">{img.category}</Badge>
                <p className="mt-1 truncate text-sm font-semibold text-[#14261E]">{img.title}</p>
              </div>
              <Button variant="danger" size="sm" onClick={() => setDeleteTarget(img)}>
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        ))}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add Gallery Photograph">
        <form onSubmit={addImage} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-[#666B66]">Title</label>
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full rounded-xl border border-[#E8DFD1] px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-[#666B66]">Category</label>
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as (typeof CATS)[number] })} className="w-full rounded-xl border border-[#E8DFD1] px-3 py-2 text-sm">
              {CATS.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <input required value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} className="flex-1 rounded-xl border border-[#E8DFD1] px-3 py-2 text-sm" />
            <label className="cursor-pointer inline-flex items-center gap-1 rounded-full bg-[#F4EFE6] px-4 py-2 text-xs font-semibold border border-[#E8DFD1]">
              <Upload className="h-3.5 w-3.5" /> Upload
              <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => void uploadPhoto(e)} />
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">Add Photo</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Gallery Image"
        message={`Remove "${deleteTarget?.title}" from the public gallery?`}
        confirmLabel="Remove"
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
