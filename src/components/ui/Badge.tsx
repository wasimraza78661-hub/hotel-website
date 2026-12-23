import React from 'react';
import { cn } from '@/lib/utils';

export function Badge({
  children,
  className,
  tone = 'neutral',
}: {
  children: React.ReactNode;
  className?: string;
  tone?: 'neutral' | 'gold' | 'emerald' | 'amber' | 'red' | 'blue' | 'veg' | 'nonveg';
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-wide',
        tone === 'neutral' && 'bg-[#F4EFE6] text-[#1C201E] border border-[#E8DFD1]',
        tone === 'gold' && 'bg-[#C8A46B]/18 text-[#7C5B23] border border-[#C8A46B]/35',
        tone === 'emerald' && 'bg-emerald-50 text-emerald-800 border border-emerald-200',
        tone === 'amber' && 'bg-amber-50 text-amber-800 border border-amber-200',
        tone === 'red' && 'bg-red-50 text-red-800 border border-red-200',
        tone === 'blue' && 'bg-sky-50 text-sky-800 border border-sky-200',
        tone === 'veg' && 'bg-green-50 text-green-800 border border-green-300',
        tone === 'nonveg' && 'bg-rose-50 text-rose-800 border border-rose-300',
        className
      )}
    >
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const normalized = status.toLowerCase();
  let tone: React.ComponentProps<typeof Badge>['tone'] = 'neutral';
  if (['confirmed', 'checked_in', 'delivered', 'paid', 'ready', 'active'].includes(normalized)) {
    tone = 'emerald';
  } else if (['new', 'pending', 'preparing', 'cancellation_requested', 'authorized'].includes(normalized)) {
    tone = 'amber';
  } else if (['accepted', 'out for delivery', 'checked_out'].includes(normalized)) {
    tone = 'blue';
  } else if (['cancelled', 'rejected', 'failed', 'refunded'].includes(normalized)) {
    tone = 'red';
  } else if (['pay_at_hotel', 'cash_on_delivery'].includes(normalized)) {
    tone = 'gold';
  }
  return <Badge tone={tone}>{status.replace(/_/g, ' ')}</Badge>;
}

export function VegIndicator({ isVeg }: { isVeg: boolean }) {
  return (
    <span
      className={cn(
        'inline-flex h-4 w-4 items-center justify-center rounded-sm border',
        isVeg ? 'border-green-700' : 'border-rose-700'
      )}
      title={isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
    >
      <span
        className={cn(
          'h-2 w-2 rounded-full',
          isVeg ? 'bg-green-700' : 'bg-rose-700'
        )}
      />
    </span>
  );
}
