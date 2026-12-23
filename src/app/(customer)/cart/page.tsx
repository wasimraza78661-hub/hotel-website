'use client';

import React, { useCallback, useEffect, useRef, useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Trash2,
  Plus,
  Minus,
  ShoppingBag,
  QrCode,
  Truck,
  Tag,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Lock,
} from 'lucide-react';
import { useCart } from '@/contexts/CartContext';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { formatCurrency } from '@/lib/utils';
import { VegIndicator } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import type { HotelSettings, Order } from '@/types';

const PENDING_CHECKOUT_KEY = 'gbhp_pending_checkout_v1';

interface PendingCheckoutDraft {
  mode: 'qr' | 'delivery';
  confirmLocation: boolean;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  deliveryInstructions: string;
  paymentMethod: 'cash' | 'razorpay';
  notes: string;
  coupon: { code: string; discountAmount: number } | null;
}

function CartCheckoutContent() {
  const sp = useSearchParams();
  const router = useRouter();
  const { items, qrSession, subtotal, updateQuantity, removeItem, clearCart } = useCart();
  const { user, loading: authLoading } = useAuth();
  const { showToast } = useToast();

  // Strictly separated checkout modes:
  // If a verified QR session cookie is active, checkout is QR mode (NO address/phone/name inputs).
  // Otherwise, checkout is External Delivery mode (NO room/table fields).
  const isQrMode = Boolean(qrSession) && sp.get('mode') !== 'delivery';
  const resumeOrder = sp.get('resumeOrder') === '1';

  const [settings, setSettings] = useState<HotelSettings | null>(null);
  const [couponInput, setCouponInput] = useState('');
  const [coupon, setCoupon] = useState<{ code: string; discountAmount: number } | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'razorpay'>('cash');
  const [notes, setNotes] = useState('');

  // QR mode confirmation checkbox ONLY
  const [confirmLocation, setConfirmLocation] = useState(false);

  // External delivery fields ONLY (never shown in QR mode)
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryInstructions, setDeliveryInstructions] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [restoredDraft, setRestoredDraft] = useState<PendingCheckoutDraft | null>(null);
  const autoSubmittedRef = useRef(false);

  useEffect(() => {
    fetch('/api/settings', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d: { settings?: HotelSettings }) => setSettings(d.settings || null));
  }, []);

  // Restore draft saved prior to redirecting to /login
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(PENDING_CHECKOUT_KEY);
      if (!raw) return;
      const draft = JSON.parse(raw) as PendingCheckoutDraft;
      if (draft.confirmLocation) setConfirmLocation(true);
      if (draft.customerName) setCustomerName(draft.customerName);
      if (draft.customerPhone) setCustomerPhone(draft.customerPhone);
      if (draft.deliveryAddress) setDeliveryAddress(draft.deliveryAddress);
      if (draft.deliveryInstructions) setDeliveryInstructions(draft.deliveryInstructions);
      if (draft.paymentMethod) setPaymentMethod(draft.paymentMethod);
      if (draft.notes) setNotes(draft.notes);
      if (draft.coupon) setCoupon(draft.coupon);
      setRestoredDraft(draft);
    } catch {
      // Ignore invalid storage
    }
  }, []);

  useEffect(() => {
    if (user && !isQrMode) {
      if (!customerName) setCustomerName(user.fullName);
      if (!customerPhone && user.phone) setCustomerPhone(user.phone);
    }
  }, [user, isQrMode, customerName, customerPhone]);

  const taxRate = settings?.taxRateFood ?? 5;
  const serviceRate = isQrMode ? settings?.serviceChargePercent ?? 5 : 0;
  const deliveryFee =
    !isQrMode && subtotal > 0 && subtotal < (settings?.freeDeliveryThreshold ?? 1200)
      ? settings?.deliveryFee ?? 60
      : 0;
  const discountAmount = Math.min(coupon?.discountAmount ?? 0, subtotal);
  const afterDiscount = Math.max(0, subtotal - discountAmount);
  const taxAmount = Math.round((afterDiscount * taxRate) / 100);
  const serviceCharge = Math.round((afterDiscount * serviceRate) / 100);
  const finalTotal = afterDiscount + taxAmount + serviceCharge + deliveryFee;

  const submitOrderToServer = useCallback(
    async (draft: PendingCheckoutDraft) => {
      setError('');
      setSubmitting(true);
      try {
        const payload =
          draft.mode === 'qr'
            ? {
                mode: 'qr' as const,
                confirmLocation: true,
                items: items.map((i) => ({ foodItemId: i.foodItemId, quantity: i.quantity })),
                couponCode: draft.coupon?.code || null,
                paymentMethod: draft.paymentMethod,
                notes: draft.notes,
              }
            : {
                mode: 'delivery' as const,
                items: items.map((i) => ({ foodItemId: i.foodItemId, quantity: i.quantity })),
                couponCode: draft.coupon?.code || null,
                paymentMethod: draft.paymentMethod,
                customerName: draft.customerName,
                customerPhone: draft.customerPhone,
                deliveryAddress: draft.deliveryAddress,
                deliveryInstructions: draft.deliveryInstructions,
                notes: draft.notes,
              };

        const res = await fetch('/api/orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = (await res.json()) as { order?: Order; accessToken?: string; error?: string };
        if (!res.ok || !data.order) {
          setError(data.error || 'Unable to place your order.');
          return;
        }

        if (draft.paymentMethod === 'razorpay') {
          const payRes = await fetch('/api/payments/razorpay/create-order', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ entityType: 'order', entityId: data.order.id }),
          });
          if (!payRes.ok) {
            showToast('Order placed as Pending — Razorpay keys are not configured yet.', 'info');
          }
        }

        try {
          sessionStorage.removeItem(PENDING_CHECKOUT_KEY);
        } catch {
          // Ignore storage errors
        }
        clearCart();
        showToast(`Order ${data.order.orderNumber} placed!`, 'success');
        const tokenParam = data.accessToken ? `?token=${encodeURIComponent(data.accessToken)}` : '';
        router.push(`/orders/${data.order.orderNumber}${tokenParam}`);
      } catch {
        setError('Network error while placing order.');
      } finally {
        setSubmitting(false);
      }
    },
    [items, clearCart, router, showToast]
  );

  // Automatically start placing order right after customer returns authenticated from /login
  useEffect(() => {
    if (!resumeOrder || authLoading || !user || autoSubmittedRef.current || items.length === 0) {
      return;
    }
    if (!restoredDraft) return;
    if (restoredDraft.mode === 'qr' && !qrSession) return;

    const readyQr = restoredDraft.mode === 'qr' && restoredDraft.confirmLocation;
    const readyDelivery =
      restoredDraft.mode === 'delivery' &&
      restoredDraft.customerName.trim().length >= 2 &&
      restoredDraft.customerPhone.trim().length >= 8 &&
      restoredDraft.deliveryAddress.trim().length >= 10;

    if (readyQr || readyDelivery) {
      autoSubmittedRef.current = true;
      void submitOrderToServer(restoredDraft);
    }
  }, [resumeOrder, authLoading, user, items.length, restoredDraft, qrSession, submitOrderToServer]);

  const applyCoupon = async () => {
    if (!couponInput.trim()) return;
    const res = await fetch('/api/coupons/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: couponInput.trim(), subtotal, scope: 'food' }),
    });
    const data = (await res.json()) as {
      valid?: boolean;
      coupon?: { code: string };
      discountAmount?: number;
      error?: string;
    };
    if (res.ok && data.valid && data.coupon) {
      setCoupon({ code: data.coupon.code, discountAmount: data.discountAmount || 0 });
      showToast(`Coupon ${data.coupon.code} applied!`, 'success');
    } else {
      setCoupon(null);
      showToast(data.error || 'Invalid coupon', 'error');
    }
  };

  const placeOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (items.length === 0) return;

    if (isQrMode && !confirmLocation) {
      setError(`Please confirm your detected location (${qrSession?.label}).`);
      return;
    }

    const draft: PendingCheckoutDraft = {
      mode: isQrMode ? 'qr' : 'delivery',
      confirmLocation,
      customerName,
      customerPhone,
      deliveryAddress,
      deliveryInstructions,
      paymentMethod,
      notes,
      coupon,
    };

    // Gate order placement behind the luxury Golden Bird Guest Login page
    if (!user) {
      try {
        sessionStorage.setItem(PENDING_CHECKOUT_KEY, JSON.stringify(draft));
      } catch {
        // Ignore storage errors
      }
      showToast('Please sign in to place your order.', 'info');
      router.push('/login?next=%2Fcart%3FresumeOrder%3D1&intent=place_order');
      return;
    }

    await submitOrderToServer(draft);
  };

  if (resumeOrder && submitting) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-4 py-16 text-center">
        <Loader2 className="h-12 w-12 animate-spin text-[#C8A46B]" />
        <h1 className="mt-5 font-serif text-3xl font-semibold text-[#14261E]">
          Placing Your Order…
        </h1>
        <p className="mt-2 text-sm text-[#666B66]">
          Welcome back, {user?.fullName}. Confirming your items and prices with the kitchen.
        </p>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-24 text-center">
        <ShoppingBag className="mx-auto h-14 w-14 text-[#C8A46B]" />
        <h1 className="mt-5 font-serif text-4xl font-semibold text-[#14261E]">
          Your Dining Cart is Empty
        </h1>
        <p className="mt-2 text-sm text-[#666B66]">
          Explore our royal starters, biryanis, curries, and artisan desserts.
        </p>
        <Link
          href="/restaurant"
          className="mt-7 inline-block rounded-full bg-[#14261E] px-7 py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-white"
        >
          Browse Menu
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[#A68249]">
            {isQrMode ? 'In-House QR Dining Checkout' : 'External Delivery Checkout'}
          </p>
          <h1 className="mt-1 font-serif text-4xl font-semibold text-[#14261E]">
            Review &amp; Place Order
          </h1>
        </div>

        <span
          className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold ${
            isQrMode
              ? 'bg-[#14261E] text-[#DFC496]'
              : 'bg-[#F4EFE6] text-[#14261E] border border-[#E8DFD1]'
          }`}
        >
          {isQrMode ? (
            <>
              <QrCode className="h-4 w-4" />
              {qrSession?.targetType === 'room' ? 'QR Room Order' : 'QR Table Order'}
            </>
          ) : (
            <>
              <Truck className="h-4 w-4 text-[#A68249]" /> Home Delivery
            </>
          )}
        </span>
      </div>

      <form onSubmit={placeOrder} className="grid gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          {error && (
            <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              {error}
            </div>
          )}

          {/* Cart Items */}
          <div className="rounded-2xl border border-[#E8DFD1] bg-white p-6 shadow-sm space-y-4">
            <h2 className="font-serif text-2xl font-semibold text-[#14261E]">Your Selection</h2>
            <div className="divide-y divide-[#F4EFE6]">
              {items.map((item) => (
                <div key={item.foodItemId} className="flex items-center justify-between gap-4 py-4">
                  <div className="flex items-center gap-3.5">
                    <img
                      src={item.imageUrl || '/images/food-curry.jpg'}
                      alt={item.name}
                      className="h-16 w-16 rounded-xl object-cover shrink-0"
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <VegIndicator isVeg={item.isVeg} />
                        <p className="font-serif text-lg font-semibold text-[#14261E]">{item.name}</p>
                      </div>
                      <p className="text-xs text-[#666B66]">{formatCurrency(item.price)} each</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="inline-flex items-center gap-1.5 rounded-full border border-[#E8DFD1] bg-[#FDFBF7] px-1.5 py-1">
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.foodItemId, item.quantity - 1)}
                        className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-[#E8DFD1]"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="min-w-5 text-center text-xs font-semibold">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.foodItemId, item.quantity + 1)}
                        className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-[#E8DFD1]"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                    <span className="min-w-16 text-right text-sm font-semibold text-[#14261E]">
                      {formatCurrency(item.price * item.quantity)}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeItem(item.foodItemId)}
                      className="text-[#8C8F8B] hover:text-red-700"
                      aria-label={`Remove ${item.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* STRICTLY SEPARATED CHECKOUT SECTION */}
          {isQrMode && qrSession ? (
            <div className="rounded-2xl border border-[#C8A46B]/50 bg-[#14261E] p-6 text-[#FDFBF7] shadow-md space-y-4">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#C8A46B]/20 text-[#DFC496]">
                  <QrCode className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-[11px] uppercase tracking-[0.2em] text-[#DFC496]">
                    Automatically Identified Location
                  </p>
                  <h2 className="font-serif text-2xl font-semibold">{qrSession.label}</h2>
                </div>
              </div>
              <p className="text-xs leading-relaxed text-[#D7D2C8]">
                Your location was cryptographically verified from the hotel QR code. No name,
                phone number, or delivery address is needed.
              </p>
              <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-[#DFC496]/35 bg-white/5 p-4 text-sm">
                <input
                  type="checkbox"
                  checked={confirmLocation}
                  onChange={(e) => setConfirmLocation(e.target.checked)}
                  className="h-4 w-4 accent-[#C8A46B]"
                />
                <span>
                  I confirm this order is for{' '}
                  <strong className="text-[#DFC496]">
                    {qrSession.targetType === 'room'
                      ? `Room ${qrSession.locationCode}`
                      : `Table ${qrSession.locationCode}`}
                  </strong>
                </span>
              </label>
            </div>
          ) : (
            <div className="rounded-2xl border border-[#E8DFD1] bg-white p-6 shadow-sm space-y-4">
              <h2 className="font-serif text-2xl font-semibold text-[#14261E]">
                Delivery Details
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#666B66]">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full rounded-xl border border-[#E8DFD1] bg-[#FDFBF7] px-3.5 py-2.5 text-sm outline-none focus:border-[#C8A46B]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#666B66]">
                    Mobile Number
                  </label>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+91 98XXXXXXXX"
                    className="w-full rounded-xl border border-[#E8DFD1] bg-[#FDFBF7] px-3.5 py-2.5 text-sm outline-none focus:border-[#C8A46B]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#666B66]">
                    Complete Delivery Address
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="House/Flat No., Street, Landmark, City, PIN code"
                    className="w-full rounded-xl border border-[#E8DFD1] bg-[#FDFBF7] px-3.5 py-2.5 text-sm outline-none focus:border-[#C8A46B]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#666B66]">
                    Delivery Instructions (Optional)
                  </label>
                  <input
                    type="text"
                    value={deliveryInstructions}
                    onChange={(e) => setDeliveryInstructions(e.target.value)}
                    placeholder="Gate code, ring bell twice, leave at reception..."
                    className="w-full rounded-xl border border-[#E8DFD1] bg-[#FDFBF7] px-3.5 py-2.5 text-sm outline-none focus:border-[#C8A46B]"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Notes & Payment */}
          <div className="rounded-2xl border border-[#E8DFD1] bg-white p-6 shadow-sm space-y-4">
            <h2 className="font-serif text-2xl font-semibold text-[#14261E]">Kitchen Notes &amp; Payment</h2>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional: less spicy, extra raita, cutlery preference..."
              className="w-full rounded-xl border border-[#E8DFD1] bg-[#FDFBF7] px-3.5 py-2.5 text-sm outline-none focus:border-[#C8A46B]"
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <label
                className={`cursor-pointer rounded-xl border p-4 transition ${
                  paymentMethod === 'cash' ? 'border-[#C8A46B] bg-[#F4EFE6]/60' : 'border-[#E8DFD1]'
                }`}
              >
                <input
                  type="radio"
                  name="pay"
                  checked={paymentMethod === 'cash'}
                  onChange={() => setPaymentMethod('cash')}
                  className="sr-only"
                />
                <p className="text-sm font-semibold text-[#14261E]">
                  {isQrMode ? 'Charge to Room / Pay Cash' : 'Cash on Delivery'}
                </p>
                <p className="mt-1 text-xs text-[#666B66]">
                  {isQrMode ? 'Settle comfortably with staff or at checkout.' : 'Pay when your order arrives.'}
                </p>
              </label>
              <label
                className={`cursor-pointer rounded-xl border p-4 transition ${
                  paymentMethod === 'razorpay' ? 'border-[#C8A46B] bg-[#F4EFE6]/60' : 'border-[#E8DFD1]'
                }`}
              >
                <input
                  type="radio"
                  name="pay"
                  checked={paymentMethod === 'razorpay'}
                  onChange={() => setPaymentMethod('razorpay')}
                  className="sr-only"
                />
                <p className="text-sm font-semibold text-[#14261E]">Online Payment (Razorpay)</p>
                <p className="mt-1 text-xs text-[#666B66]">
                  Verified server-side only via signed Razorpay webhook.
                </p>
              </label>
            </div>
          </div>
        </div>

        {/* Summary */}
        <aside className="lg:sticky lg:top-28 h-fit rounded-3xl border border-[#E8DFD1] bg-white p-6 shadow-xl space-y-5">
          <h3 className="font-serif text-2xl font-semibold text-[#14261E]">Order Summary</h3>

          <div className="flex gap-2">
            <div className="relative flex-1">
              <Tag className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#A68249]" />
              <input
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                placeholder="Coupon (PUSHPAK15)"
                className="w-full rounded-xl border border-[#E8DFD1] bg-[#FDFBF7] py-2 pl-8 pr-2 text-xs outline-none focus:border-[#C8A46B]"
              />
            </div>
            <Button variant="secondary" size="sm" onClick={() => void applyCoupon()}>
              Apply
            </Button>
          </div>

          <div className="space-y-2 border-t border-[#F4EFE6] pt-4 text-sm">
            <div className="flex justify-between text-[#4F5651]">
              <span>Subtotal</span>
              <span>{formatCurrency(subtotal)}</span>
            </div>
            {coupon && (
              <div className="flex justify-between text-emerald-700">
                <span>Coupon ({coupon.code})</span>
                <span>-{formatCurrency(discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between text-[#4F5651]">
              <span>GST ({taxRate}%)</span>
              <span>{formatCurrency(taxAmount)}</span>
            </div>
            {serviceCharge > 0 && (
              <div className="flex justify-between text-[#4F5651]">
                <span>Service Charge ({serviceRate}%)</span>
                <span>{formatCurrency(serviceCharge)}</span>
              </div>
            )}
            {!isQrMode && (
              <div className="flex justify-between text-[#4F5651]">
                <span>Delivery Fee</span>
                <span>{deliveryFee === 0 ? 'Free' : formatCurrency(deliveryFee)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-[#E8DFD1] pt-3 font-serif text-2xl font-semibold text-[#14261E]">
              <span>Payable</span>
              <span>{formatCurrency(finalTotal)}</span>
            </div>
          </div>

          <Button type="submit" size="lg" variant="gold" className="w-full" disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Placing Order...
              </>
            ) : !user && !authLoading ? (
              <>
                <Lock className="h-4 w-4" /> Place Order
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4" /> Place Order
              </>
            )}
          </Button>
          {!user && !authLoading && (
            <p className="text-center text-[11px] font-medium text-[#7C5B23]">
              A quick sign-in page will open before your order is placed.
            </p>
          )}
          <p className="flex items-center justify-center gap-1.5 text-[11px] text-[#666B66]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#C8A46B]" /> Prices &amp; stock re-validated on server
          </p>
        </aside>
      </form>
    </div>
  );
}

export default function CartPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-6xl px-4 py-16 text-sm text-[#666B66]">Loading cart...</div>}>
      <CartCheckoutContent />
    </Suspense>
  );
}
