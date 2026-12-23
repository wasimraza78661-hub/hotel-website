'use client';

import React, { useEffect, useState } from 'react';
import type { GalleryImage } from '@/types';
import { Modal } from '@/components/ui/Modal';

const CATS = ['All', 'Hotel', 'Rooms', 'Dining', 'Pool & Spa', 'Events'];

export default function GalleryPage() {
  const [images, setImages] = useState<GalleryImage[]>([]);
  const [cat, setCat] = useState('All');
  const [selected, setSelected] = useState<GalleryImage | null>(null);

  useEffect(() => {
    const q = cat === 'All' ? '' : `?category=${encodeURIComponent(cat)}`;
    fetch(`/api/gallery${q}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((d: { images?: GalleryImage[] }) => setImages(d.images || []));
  }, [cat]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-10 max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[#A68249]">Visual Archive</p>
        <h1 className="mt-2 font-serif text-4xl font-semibold text-[#14261E] sm:text-5xl">
          Photo Gallery
        </h1>
        <p className="mt-3 text-sm text-[#666B66]">
          Glimpses of sandstone arches, serene reflecting pools, royal suites, and Pushpak Pavilion cuisine.
        </p>
      </div>

      <div className="mb-8 flex flex-wrap gap-2">
        {CATS.map((c) => (
          <button
            key={c}
            onClick={() => setCat(c)}
            className={`rounded-full px-4 py-1.5 text-xs font-medium transition ${
              cat === c ? 'bg-[#14261E] text-white' : 'bg-[#F4EFE6] text-[#4F5651] hover:bg-[#E8DFD1]'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {images.map((img) => (
          <button
            key={img.id}
            onClick={() => setSelected(img)}
            className="group relative overflow-hidden rounded-2xl border border-[#E8DFD1] bg-[#F4EFE6] aspect-[4/3] text-left shadow-sm"
          >
            <img
              src={img.url}
              alt={img.altText}
              className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0E1714]/75 via-transparent to-transparent" />
            <div className="absolute bottom-4 left-5 right-5 text-white">
              <p className="text-[10px] uppercase tracking-[0.22em] text-[#DFC496]">{img.category}</p>
              <p className="font-serif text-xl font-medium">{img.title}</p>
            </div>
          </button>
        ))}
      </div>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.title || ''}
        subtitle={selected?.category}
        size="xl"
      >
        {selected && (
          <img
            src={selected.url}
            alt={selected.altText}
            className="w-full rounded-2xl object-cover max-h-[70vh]"
          />
        )}
      </Modal>
    </div>
  );
}
