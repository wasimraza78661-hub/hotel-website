'use client';

import React from 'react';
import Link from 'next/link';
import { QrCode, X, ShoppingBag } from 'lucide-react';
import { useCart } from '@/contexts/CartContext';

export function QrActiveBanner() {
  const { qrSession, clearQrSession, itemCount } = useCart();
  if (!qrSession) return null;

  return (
    <div className="bg-[#14261E] text-[#FDFBF7] border-b border-[#C8A46B]/30 no-print">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-xs sm:px-6 lg:px-8">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#C8A46B]/20 text-[#DFC496]">
            <QrCode className="h-3.5 w-3.5" />
          </span>
          <span>
            Verified QR Dining Active:{' '}
            <strong className="text-[#DFC496]">{qrSession.label}</strong>
            <span className="ml-2 hidden sm:inline text-[#D7D2C8]">
              (No address or phone needed at checkout)
            </span>
          </span>
        </div>
        <div className="flex items-center gap-3">
          {itemCount > 0 && (
            <Link
              href="/cart?mode=qr"
              className="inline-flex items-center gap-1 rounded-full bg-[#C8A46B] px-3 py-1 font-semibold text-[#0E1714]"
            >
              <ShoppingBag className="h-3 w-3" /> Checkout ({itemCount})
            </Link>
          )}
          <button
            onClick={() => void clearQrSession()}
            className="inline-flex items-center gap-1 text-[#D7D2C8] hover:text-white"
            title="Exit QR Dining Mode"
          >
            <X className="h-3.5 w-3.5" /> Exit
          </button>
        </div>
      </div>
    </div>
  );
}
