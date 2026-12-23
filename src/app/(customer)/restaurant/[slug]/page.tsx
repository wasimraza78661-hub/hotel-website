'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Clock, Flame, Plus, Minus, Star, ShoppingBag } from 'lucide-react';
import type { FoodItem } from '@/types';
import { formatCurrency } from '@/lib/utils';
import { Badge, VegIndicator } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useCart } from '@/contexts/CartContext';
import { useToast } from '@/contexts/ToastContext';

export default function DishDetailPage() {
  const params = useParams<{ slug: string }>();
  const { items, addItem, updateQuantity } = useCart();
  const { showToast } = useToast();
  const [dish, setDish] = useState<FoodItem | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/menu/${params.slug}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { item?: FoodItem } | null) => setDish(d?.item || null))
      .finally(() => setLoading(false));
  }, [params.slug]);

  if (loading) return <div className="mx-auto max-w-5xl px-4 py-16 text-sm text-[#666B66]">Loading dish...</div>;
  if (!dish) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-24 text-center">
        <h1 className="font-serif text-4xl text-[#14261E]">Dish Not Found</h1>
        <Link href="/restaurant" className="mt-6 inline-block rounded-full bg-[#14261E] px-6 py-3 text-xs font-semibold text-white">
          Back to Menu
        </Link>
      </div>
    );
  }

  const cartEntry = items.find((i) => i.foodItemId === dish.id);
  const imgUrl = dish.images[0]?.url || '/images/food-curry.jpg';

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <Link href="/restaurant" className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#666B66] hover:text-[#14261E] mb-6">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Digital Menu
      </Link>

      <div className="grid gap-10 lg:grid-cols-2 items-start">
        <div className="overflow-hidden rounded-3xl border border-[#E8DFD1] bg-[#F4EFE6] shadow-lg">
          <img src={imgUrl} alt={dish.name} className="aspect-[4/3] w-full object-cover" />
        </div>

        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            <VegIndicator isVeg={dish.isVeg} />
            <Badge tone="gold">{dish.categoryName}</Badge>
            {dish.isPopular && <Badge tone="emerald">Popular</Badge>}
            <Badge tone={dish.isAvailable ? 'emerald' : 'red'}>
              {dish.isAvailable ? 'Available' : 'Sold Out'}
            </Badge>
          </div>

          <h1 className="font-serif text-4xl font-semibold text-[#14261E] sm:text-5xl">
            {dish.name}
          </h1>

          <div className="flex flex-wrap items-center gap-5 text-xs text-[#4F5651]">
            <span className="inline-flex items-center gap-1 font-medium">
              <Star className="h-4 w-4 fill-[#C8A46B] text-[#C8A46B]" /> {dish.rating.toFixed(1)} ({dish.reviewCount} reviews)
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-4 w-4 text-[#C8A46B]" /> {dish.preparationTimeMins} mins prep
            </span>
            <span className="inline-flex items-center gap-1 capitalize">
              <Flame className="h-4 w-4 text-rose-600" /> {dish.spiceLevel} spice
            </span>
            {dish.calories && <span>{dish.calories} kcal</span>}
          </div>

          <p className="text-base leading-relaxed text-[#4F5651]">{dish.description}</p>

          {dish.ingredients.length > 0 && (
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#666B66] mb-2">
                Key Ingredients
              </h2>
              <div className="flex flex-wrap gap-2">
                {dish.ingredients.map((ing) => (
                  <span key={ing} className="rounded-full bg-[#F4EFE6] px-3 py-1 text-xs text-[#1C201E]">
                    {ing}
                  </span>
                ))}
              </div>
            </div>
          )}

          {dish.allergens.length > 0 && (
            <p className="text-xs text-[#666B66]">
              <strong>Allergens:</strong> {dish.allergens.join(', ')}
            </p>
          )}

          <div className="border-t border-[#E8DFD1] pt-6 flex flex-wrap items-center justify-between gap-4">
            <span className="font-serif text-4xl font-semibold text-[#14261E]">
              {formatCurrency(dish.price)}
            </span>

            {!dish.isAvailable ? (
              <Button disabled>Currently Unavailable</Button>
            ) : cartEntry ? (
              <div className="flex items-center gap-3">
                <div className="inline-flex items-center gap-2 rounded-full bg-[#14261E] px-2 py-1.5 text-white">
                  <button
                    onClick={() => updateQuantity(dish.id, cartEntry.quantity - 1)}
                    className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-white/15"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="min-w-6 text-center text-sm font-semibold">{cartEntry.quantity}</span>
                  <button
                    onClick={() => updateQuantity(dish.id, cartEntry.quantity + 1)}
                    className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-white/15"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
                <Link href="/cart" className="inline-flex items-center gap-2 rounded-full bg-[#C8A46B] px-5 py-3 text-xs font-semibold uppercase tracking-wider text-[#0E1714]">
                  <ShoppingBag className="h-4 w-4" /> View Cart
                </Link>
              </div>
            ) : (
              <Button
                size="lg"
                onClick={() => {
                  addItem({
                    foodItemId: dish.id,
                    slug: dish.slug,
                    name: dish.name,
                    price: dish.price,
                    isVeg: dish.isVeg,
                    imageUrl: imgUrl,
                  });
                  showToast(`${dish.name} added to cart`, 'success');
                }}
              >
                <Plus className="h-4 w-4" /> Add to Cart
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
