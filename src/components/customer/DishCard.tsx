'use client';

import React from 'react';
import Link from 'next/link';
import { Plus, Minus, Clock, Star, Flame } from 'lucide-react';
import type { FoodItem } from '@/types';
import { formatCurrency } from '@/lib/utils';
import { Badge, VegIndicator } from '@/components/ui/Badge';
import { useCart } from '@/contexts/CartContext';
import { useToast } from '@/contexts/ToastContext';

export function DishCard({ dish }: { dish: FoodItem }) {
  const { items, addItem, updateQuantity } = useCart();
  const { showToast } = useToast();

  const existing = items.find((i) => i.foodItemId === dish.id);
  const imageUrl = dish.images[0]?.url || '/images/food-curry.jpg';

  const handleAdd = () => {
    addItem({
      foodItemId: dish.id,
      slug: dish.slug,
      name: dish.name,
      price: dish.price,
      isVeg: dish.isVeg,
      imageUrl,
    });
    showToast(`${dish.name} added to cart`, 'success');
  };

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-[#E8DFD1] bg-white shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg">
      <Link href={`/restaurant/${dish.slug}`} className="relative aspect-[16/10] overflow-hidden bg-[#F4EFE6]">
        <img
          src={imageUrl}
          alt={dish.name}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        {!dish.isAvailable && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#0E1714]/65 backdrop-blur-[1px]">
            <span className="rounded-full bg-[#FDFBF7] px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-red-700">
              Currently Sold Out
            </span>
          </div>
        )}
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {dish.isPopular && (
            <Badge tone="gold" className="bg-[#FDFBF7]/95">
              Popular
            </Badge>
          )}
          {dish.isRecommended && (
            <Badge tone="emerald" className="bg-[#14261E]/90 text-[#DFC496] border-[#C8A46B]/40">
              Chef&apos;s Pick
            </Badge>
          )}
        </div>
        <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur-sm">
          <Star className="h-3 w-3 fill-[#DFC496] text-[#DFC496]" />
          {dish.rating.toFixed(1)}
        </span>
      </Link>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <VegIndicator isVeg={dish.isVeg} />
            <span className="text-[11px] uppercase tracking-wider text-[#A68249] font-medium">
              {dish.categoryName}
            </span>
          </div>
          {dish.spiceLevel === 'spicy' && (
            <span className="inline-flex items-center gap-0.5 text-[11px] text-rose-700">
              <Flame className="h-3 w-3" /> Spicy
            </span>
          )}
        </div>

        <Link href={`/restaurant/${dish.slug}`} className="mt-2">
          <h3 className="font-serif text-xl font-semibold text-[#14261E] group-hover:text-[#A68249] transition-colors">
            {dish.name}
          </h3>
        </Link>

        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#666B66]">
          {dish.shortDescription}
        </p>

        <div className="mt-3 flex items-center gap-3 text-[11px] text-[#666B66]">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3 w-3 text-[#C8A46B]" />
            {dish.preparationTimeMins} mins
          </span>
          {dish.calories && <span>{dish.calories} kcal</span>}
        </div>

        <div className="mt-auto pt-4 flex items-center justify-between border-t border-[#F4EFE6]">
          <span className="font-serif text-2xl font-semibold text-[#14261E]">
            {formatCurrency(dish.price)}
          </span>

          {!dish.isAvailable ? (
            <span className="text-xs font-medium text-red-700">Unavailable</span>
          ) : existing ? (
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#C8A46B] bg-[#14261E] px-1.5 py-1 text-[#FDFBF7]">
              <button
                onClick={() => updateQuantity(dish.id, existing.quantity - 1)}
                className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-white/15"
                aria-label="Decrease quantity"
              >
                <Minus className="h-3 w-3" />
              </button>
              <span className="min-w-5 text-center text-xs font-semibold">
                {existing.quantity}
              </span>
              <button
                onClick={() => updateQuantity(dish.id, existing.quantity + 1)}
                className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-white/15"
                aria-label="Increase quantity"
              >
                <Plus className="h-3 w-3" />
              </button>
            </div>
          ) : (
            <button
              onClick={handleAdd}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#14261E] px-4 py-2 text-xs font-semibold text-[#FDFBF7] transition hover:bg-[#1D3B2F]"
            >
              <Plus className="h-3.5 w-3.5" /> Add
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
