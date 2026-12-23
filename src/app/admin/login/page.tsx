'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ShieldCheck, Lock, Mail, ArrowLeft } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { BRAND } from '@/lib/config';
import { Button } from '@/components/ui/Button';

const IS_DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE === 'true';

export default function AdminLoginPage() {
  const router = useRouter();
  const { refreshUser } = useAuth();
  const [email, setEmail] = useState(IS_DEMO_MODE ? 'admin@goldenbirdpushpak.com' : '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json()) as { user?: { role: string }; error?: string };
      if (!res.ok || !data.user) {
        setError(data.error || 'Invalid credentials');
        return;
      }
      if (!['admin', 'super_admin', 'staff'].includes(data.user.role)) {
        setError('This account does not have administrator privileges.');
        return;
      }
      await refreshUser();
      router.replace('/admin');
    } catch {
      setError('Unable to reach authentication server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0E1714] px-4 py-12">
      <div className="w-full max-w-md rounded-3xl border border-[#C8A46B]/30 bg-[#FDFBF7] p-8 shadow-2xl">
        <div className="text-center mb-8">
          <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#14261E] text-[#DFC496]">
            <ShieldCheck className="h-6 w-6" />
          </span>
          <h1 className="mt-4 font-serif text-3xl font-semibold text-[#14261E]">
            Owner Admin Portal
          </h1>
          <p className="mt-1 text-xs uppercase tracking-[0.18em] text-[#A68249]">
            {BRAND.name}
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-800">
              {error}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#666B66]">
              Admin Email
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A68249]" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your admin email"
                className="w-full rounded-xl border border-[#E8DFD1] bg-white py-2.5 pl-10 pr-4 text-sm outline-none focus:border-[#C8A46B]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#666B66]">
              Password
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A68249]" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter admin password"
                className="w-full rounded-xl border border-[#E8DFD1] bg-white py-2.5 pl-10 pr-4 text-sm outline-none focus:border-[#C8A46B]"
              />
            </div>
          </div>

          <Button type="submit" size="lg" className="w-full mt-2" disabled={loading}>
            {loading ? 'Signing In...' : 'Access Dashboard'}
          </Button>
        </form>

        {IS_DEMO_MODE && (
          <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-[11px] text-amber-900">
            <p className="font-semibold">Local Dev Credentials (Change in production!):</p>
            <p className="mt-1 font-mono">admin@goldenbirdpushpak.com</p>
            <p className="font-mono">123456789</p>
          </div>
        )}

        <Link
          href="/"
          className="mt-6 flex items-center justify-center gap-1.5 text-xs text-[#666B66] hover:text-[#14261E]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Return to Hotel Website
        </Link>
      </div>
    </div>
  );
}
