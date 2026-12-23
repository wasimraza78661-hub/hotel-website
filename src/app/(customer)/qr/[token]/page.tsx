'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { QrCode, ShieldCheck, AlertTriangle, Loader2 } from 'lucide-react';
import { useCart } from '@/contexts/CartContext';

export default function QrEntryPage() {
  const params = useParams<{ token: string }>();
  const router = useRouter();
  const { refreshQrSession } = useCart();
  const [status, setStatus] = useState<'verifying' | 'valid' | 'invalid'>('verifying');
  const [label, setLabel] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetch('/api/qr/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: params.token }),
    })
      .then(async (res) => {
        const data = (await res.json()) as {
          valid?: boolean;
          qrSession?: { label: string };
          error?: string;
        };
        if (!active) return;
        if (res.ok && data.valid && data.qrSession) {
          setLabel(data.qrSession.label);
          setStatus('valid');
          await refreshQrSession();
          setTimeout(() => {
            router.replace('/restaurant?mode=qr');
          }, 1100);
        } else {
          setError(data.error || 'This QR code is invalid or inactive.');
          setStatus('invalid');
        }
      })
      .catch(() => {
        if (!active) return;
        setError('Unable to verify QR code right now.');
        setStatus('invalid');
      });
    return () => {
      active = false;
    };
  }, [params.token, refreshQrSession, router]);

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md items-center justify-center px-4 py-16">
      <div className="w-full rounded-3xl border border-[#E8DFD1] bg-white p-10 text-center shadow-xl">
        {status === 'verifying' && (
          <>
            <Loader2 className="mx-auto h-12 w-12 animate-spin text-[#C8A46B]" />
            <h1 className="mt-5 font-serif text-3xl text-[#14261E]">Verifying QR Code</h1>
            <p className="mt-2 text-sm text-[#666B66]">
              Authenticating your room or table token securely with the hotel server...
            </p>
          </>
        )}

        {status === 'valid' && (
          <>
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
              <ShieldCheck className="h-9 w-9" />
            </div>
            <p className="mt-4 text-xs font-semibold uppercase tracking-[0.2em] text-[#A68249]">
              Location Verified
            </p>
            <h1 className="mt-1 font-serif text-3xl font-semibold text-[#14261E]">{label}</h1>
            <p className="mt-3 text-sm text-[#666B66]">
              Opening the Pushpak Pavilion dining menu...
            </p>
          </>
        )}

        {status === 'invalid' && (
          <>
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-red-50 text-red-700">
              <AlertTriangle className="h-9 w-9" />
            </div>
            <h1 className="mt-4 font-serif text-3xl text-[#14261E]">Invalid QR Code</h1>
            <p className="mt-2 text-sm text-[#666B66]">{error}</p>
            <div className="mt-6 flex flex-col gap-2.5">
              <Link href="/restaurant" className="rounded-full bg-[#14261E] px-6 py-3 text-xs font-semibold uppercase tracking-wider text-white">
                Browse Public Delivery Menu
              </Link>
              <Link href="/" className="inline-flex items-center justify-center gap-1.5 text-xs text-[#666B66] hover:text-[#14261E]">
                <QrCode className="h-3.5 w-3.5" /> Return Home
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
