'use client';

import React, { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Upload } from 'lucide-react';
import type { FoodCategory, FoodItem } from '@/types';
import { formatCurrency } from '@/lib/utils';
import { Badge, VegIndicator } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useToast } from '@/contexts/ToastContext';

const EMPTY = {
  categoryId: '',
  name: '',
  shortDescription: '',
  description: '',
  price: 450,
  isVeg: true,
  isAvailable: true,
  isPopular: false,
  isRecommended: false,
  spiceLevel: 'medium' as 'mild' | 'medium' | 'spicy',
  preparationTimeMins: 20,
  imageUrl: '/images/food-curry.jpg',
};

export default function AdminMenuPage() {
  const { showToast } = useToast();
  const [categories, setCategories] = useState<FoodCategory[]>([]);
  const [items, setItems] = useState<FoodItem[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<FoodItem | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [newCatName, setNewCatName] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<FoodItem | null>(null);

  const load = async () => {
    const res = await fetch('/api/menu', { cache: 'no-store' });
    const data = (await res.json()) as { categories?: FoodCategory[]; items?: FoodItem[] };
    setCategories(data.categories || []);
    setItems(data.items || []);
  };

  useEffect(() => {
    void load();
  }, []);

  const openAdd = () => {
    setEditing(null);
    setForm({ ...EMPTY, categoryId: categories[0]?.id || '' });
    setModalOpen(true);
  };

  const openEdit = (item: FoodItem) => {
    setEditing(item);
    setForm({
      categoryId: item.categoryId,
      name: item.name,
      shortDescription: item.shortDescription,
      description: item.description,
      price: item.price,
      isVeg: item.isVeg,
      isAvailable: item.isAvailable,
      isPopular: item.isPopular,
      isRecommended: item.isRecommended,
      spiceLevel: item.spiceLevel,
      preparationTimeMins: item.preparationTimeMins,
      imageUrl: item.images[0]?.url || '/images/food-curry.jpg',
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
      showToast('Dish photo uploaded!', 'success');
    } else {
      showToast(data.error || 'Upload failed', 'error');
    }
  };

  const saveDish = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(editing ? `/api/menu/${editing.id}` : '/api/menu', {
      method: editing ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...form,
        price: Number(form.price),
        preparationTimeMins: Number(form.preparationTimeMins),
      }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      showToast(data.error || 'Could not save dish', 'error');
      return;
    }
    showToast(editing ? 'Dish updated!' : 'Dish added to menu!', 'success');
    setModalOpen(false);
    void load();
  };

  const toggleAvail = async (item: FoodItem) => {
    const res = await fetch(`/api/menu/${item.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isAvailable: !item.isAvailable }),
    });
    if (res.ok) {
      showToast(`${item.name} marked ${!item.isAvailable ? 'available' : 'sold out'}`, 'success');
      void load();
    }
  };

  const addCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    const res = await fetch('/api/menu/categories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newCatName }),
    });
    if (res.ok) {
      setNewCatName('');
      showToast('Category added!', 'success');
      void load();
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const res = await fetch(`/api/menu/${deleteTarget.id}`, { method: 'DELETE' });
    if (res.ok) {
      showToast(`${deleteTarget.name} deleted`, 'success');
      void load();
    }
    setDeleteTarget(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#A68249]">Pushpak Pavilion</p>
          <h1 className="font-serif text-4xl font-semibold text-[#14261E]">Food Menu Management</h1>
        </div>
        <Button onClick={openAdd}><Plus className="h-4 w-4" /> Add Dish</Button>
      </div>

      {/* Category Manager */}
      <form onSubmit={addCategory} className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#E8DFD1] bg-white p-4">
        <span className="text-xs font-semibold uppercase tracking-wider text-[#666B66] mr-2">Categories:</span>
        {categories.map((c) => <Badge key={c.id} tone="gold">{c.name}</Badge>)}
        <input
          value={newCatName}
          onChange={(e) => setNewCatName(e.target.value)}
          placeholder="New category..."
          className="ml-auto rounded-xl border border-[#E8DFD1] px-3 py-1.5 text-xs outline-none"
        />
        <Button type="submit" size="sm" variant="secondary">Add</Button>
      </form>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {items.map((item) => (
          <div key={item.id} className="overflow-hidden rounded-2xl border border-[#E8DFD1] bg-white shadow-sm flex flex-col">
            <img src={item.images[0]?.url || '/images/food-curry.jpg'} alt={item.name} className="aspect-[16/10] w-full object-cover" />
            <div className="p-4 flex-1 flex flex-col">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[11px] uppercase text-[#A68249] font-medium">
                  <VegIndicator isVeg={item.isVeg} /> {item.categoryName}
                </span>
                <Badge tone={item.isAvailable ? 'emerald' : 'red'}>
                  {item.isAvailable ? 'Available' : 'Sold Out'}
                </Badge>
              </div>
              <h3 className="mt-1.5 font-serif text-xl font-semibold text-[#14261E]">{item.name}</h3>
              <p className="mt-1 text-sm font-semibold text-[#14261E]">{formatCurrency(item.price)}</p>
              <div className="mt-auto pt-3 flex items-center gap-1.5 border-t border-[#F4EFE6]">
                <Button variant="secondary" size="sm" className="flex-1" onClick={() => void toggleAvail(item)}>
                  {item.isAvailable ? 'Mark Sold Out' : 'Mark Available'}
                </Button>
                <Button variant="outline" size="sm" onClick={() => openEdit(item)}>
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                <Button variant="danger" size="sm" onClick={() => setDeleteTarget(item)}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Dish' : 'Add Food Item'} size="lg">
        <form onSubmit={saveDish} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-[#666B66]">Dish Name</label>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-xl border border-[#E8DFD1] px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-[#666B66]">Category</label>
              <select required value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} className="w-full rounded-xl border border-[#E8DFD1] px-3 py-2 text-sm">
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-[#666B66]">Price (₹)</label>
              <input type="number" required value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} className="w-full rounded-xl border border-[#E8DFD1] px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-[#666B66]">Spice Level</label>
              <select value={form.spiceLevel} onChange={(e) => setForm({ ...form, spiceLevel: e.target.value as 'mild' | 'medium' | 'spicy' })} className="w-full rounded-xl border border-[#E8DFD1] px-3 py-2 text-sm">
                <option value="mild">Mild</option>
                <option value="medium">Medium</option>
                <option value="spicy">Spicy</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-[#666B66]">Short Description</label>
            <input required value={form.shortDescription} onChange={(e) => setForm({ ...form, shortDescription: e.target.value })} className="w-full rounded-xl border border-[#E8DFD1] px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-[#666B66]">Full Description</label>
            <textarea required rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded-xl border border-[#E8DFD1] px-3 py-2 text-sm" />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <input value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} className="flex-1 rounded-xl border border-[#E8DFD1] px-3 py-2 text-sm" />
            <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-full bg-[#F4EFE6] border border-[#E8DFD1] px-4 py-2 text-xs font-semibold">
              <Upload className="h-3.5 w-3.5" /> Upload
              <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => void uploadPhoto(e)} />
            </label>
          </div>
          <div className="flex flex-wrap gap-5 text-sm">
            <label className="inline-flex items-center gap-2"><input type="checkbox" checked={form.isVeg} onChange={(e) => setForm({ ...form, isVeg: e.target.checked })} /> Vegetarian</label>
            <label className="inline-flex items-center gap-2"><input type="checkbox" checked={form.isAvailable} onChange={(e) => setForm({ ...form, isAvailable: e.target.checked })} /> Available</label>
            <label className="inline-flex items-center gap-2"><input type="checkbox" checked={form.isPopular} onChange={(e) => setForm({ ...form, isPopular: e.target.checked })} /> Popular</label>
            <label className="inline-flex items-center gap-2"><input type="checkbox" checked={form.isRecommended} onChange={(e) => setForm({ ...form, isRecommended: e.target.checked })} /> Chef&apos;s Pick</label>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">Save Dish</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Menu Item"
        message={`Permanently delete "${deleteTarget?.name}" from the menu?`}
        confirmLabel="Delete"
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
