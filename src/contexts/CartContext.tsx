'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { CartItem, VerifiedQrSession } from '@/types';

const STORAGE_KEY = 'gbhp_cart_v1';

interface CartContextValue {
  items: CartItem[];
  qrSession: VerifiedQrSession | null;
  qrLoading: boolean;
  itemCount: number;
  subtotal: number;
  addItem: (item: Omit<CartItem, 'quantity'>, qty?: number) => void;
  updateQuantity: (foodItemId: string, quantity: number) => void;
  removeItem: (foodItemId: string) => void;
  clearCart: () => void;
  refreshQrSession: () => Promise<void>;
  clearQrSession: () => Promise<void>;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [qrSession, setQrSession] = useState<VerifiedQrSession | null>(null);
  const [qrLoading, setQrLoading] = useState(true);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as CartItem[];
        if (Array.isArray(parsed)) setItems(parsed);
      }
    } catch {
      // Ignore storage access errors
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota errors
    }
  }, [items, hydrated]);

  const refreshQrSession = useCallback(async () => {
    try {
      const res = await fetch('/api/qr/session', { cache: 'no-store' });
      const data = (await res.json()) as { qrSession: VerifiedQrSession | null };
      setQrSession(data.qrSession ?? null);
    } catch {
      setQrSession(null);
    } finally {
      setQrLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshQrSession();
  }, [refreshQrSession]);

  const clearQrSession = useCallback(async () => {
    await fetch('/api/qr/session', { method: 'DELETE' });
    setQrSession(null);
  }, []);

  const addItem = useCallback((item: Omit<CartItem, 'quantity'>, qty = 1) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.foodItemId === item.foodItemId);
      if (existing) {
        return prev.map((i) =>
          i.foodItemId === item.foodItemId
            ? { ...i, quantity: Math.min(50, i.quantity + qty) }
            : i
        );
      }
      return [...prev, { ...item, quantity: Math.min(50, qty) }];
    });
  }, []);

  const updateQuantity = useCallback((foodItemId: string, quantity: number) => {
    if (quantity <= 0) {
      setItems((prev) => prev.filter((i) => i.foodItemId !== foodItemId));
      return;
    }
    setItems((prev) =>
      prev.map((i) =>
        i.foodItemId === foodItemId ? { ...i, quantity: Math.min(50, quantity) } : i
      )
    );
  }, []);

  const removeItem = useCallback((foodItemId: string) => {
    setItems((prev) => prev.filter((i) => i.foodItemId !== foodItemId));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const itemCount = useMemo(
    () => items.reduce((sum, i) => sum + i.quantity, 0),
    [items]
  );

  const subtotal = useMemo(
    () => items.reduce((sum, i) => sum + i.price * i.quantity, 0),
    [items]
  );

  return (
    <CartContext.Provider
      value={{
        items,
        qrSession,
        qrLoading,
        itemCount,
        subtotal,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
        refreshQrSession,
        clearQrSession,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
