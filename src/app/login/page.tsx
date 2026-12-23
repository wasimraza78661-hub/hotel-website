'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  ShoppingBag,
  User,
} from 'lucide-react';
import { BRAND } from '@/lib/config';
import { useAuth } from '@/contexts/AuthContext';
import { useCart } from '@/contexts/CartContext';
import { useToast } from '@/contexts/ToastContext';

type AuthView = 'signin' | 'register' | 'forgot';

function safeNextUrl(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/admin')) {
    return '/';
  }
  return raw;
}

function DarkBrandCrest() {
  return (
    <Link
      href="/"
      className="group inline-flex items-center gap-3.5 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d7bc87]"
      aria-label={`${BRAND.name} — Home`}
    >
      <span
        className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#c9a96e]/45 bg-[#0e0d0b]/70 backdrop-blur-md transition-colors duration-300 group-hover:border-[#d7bc87]/80"
        aria-hidden="true"
      >
        <svg viewBox="0 0 36 36" fill="none" className="h-6 w-6">
          <path
            d="M18 4L30 18L18 32L6 18L18 4Z"
            stroke="#c9a96e"
            strokeWidth="1"
            strokeOpacity="0.65"
          />
          <path
            d="M22.5 14.2A6 6 0 1 0 23.5 19H18.5"
            stroke="#f5f0e8"
            strokeWidth="1.35"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="18" cy="7.75" r="1" fill="#c9a96e" />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span className="font-serif text-[1.15rem] font-medium uppercase tracking-[0.2em] text-[#f5f0e8] transition-colors group-hover:text-white">
          Golden Bird
        </span>
        <span className="mt-1.5 font-sans text-[0.62rem] font-normal uppercase tracking-[0.26em] text-[#c9a96e]/90">
          Hotel Pushpak
        </span>
      </span>
    </Link>
  );
}

function GoogleGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.2.8 3.9 1.5l2.7-2.6C16.9 3.3 14.7 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.1-1.6H12Z"
      />
      <path
        fill="#34A853"
        d="M3.5 7.4l3.2 2.4C7.6 7.9 9.6 6.4 12 6.4c1.9 0 3.2.8 3.9 1.5l2.7-2.6C16.9 3.3 14.7 2.4 12 2.4 8.2 2.4 4.9 4.5 3.5 7.4Z"
      />
      <path
        fill="#FBBC05"
        d="M12 21.6c2.6 0 4.8-.9 6.4-2.4l-3-2.5c-.8.6-1.9 1.1-3.4 1.1-3.8 0-5.2-2.6-5.5-3.9l-3.2 2.5c1.5 3.1 4.7 5.2 8.7 5.2Z"
      />
      <path
        fill="#4285F4"
        d="M21.1 10.6H12v3.5h5.5c-.3 1.2-1 2.2-2.1 2.9l3 2.5c1.7-1.6 2.8-4 2.8-6.9 0-.7-.1-1.4-.1-2Z"
      />
    </svg>
  );
}

function DarkInput({
  id,
  label,
  type = 'text',
  value,
  onChange,
  placeholder,
  autoComplete,
  required = true,
  icon,
  error,
  rightSlot,
}: {
  id: string;
  label: string;
  type?: string;
  value: string;
  onChange: (val: string) => void;
  placeholder: string;
  autoComplete?: string;
  required?: boolean;
  icon: React.ReactNode;
  error?: string;
  rightSlot?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col">
      <label
        htmlFor={id}
        className="mb-2 text-[0.8125rem] font-medium tracking-[0.02em] text-[#e5ddd0]"
      >
        {label}
        {!required && (
          <span className="ml-1.5 text-[0.75rem] font-normal text-[#9e9587]">(optional)</span>
        )}
      </label>
      <div className="relative">
        <span
          className={`pointer-events-none absolute left-4 top-1/2 flex -translate-y-1/2 items-center ${
            error ? 'text-[#e38686]' : 'text-[#9e9587]'
          }`}
          aria-hidden="true"
        >
          {icon}
        </span>
        <input
          id={id}
          type={type}
          value={value}
          required={required}
          autoComplete={autoComplete}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? 'true' : 'false'}
          className={`login-dark-input h-12 w-full rounded-xl border bg-[#0f0f13]/75 pl-11 text-[0.9375rem] text-[#f5f0e8] placeholder:text-[#7c7468] transition focus-visible:outline-none ${
            rightSlot ? 'pr-12' : 'pr-4'
          } ${
            error
              ? 'border-[#e38686]/80 bg-[#231416]/45 focus:border-[#e38686] focus:shadow-[0_0_0_3px_rgba(227,134,134,0.18)]'
              : 'border-[#f5f0e8]/14 hover:border-[#c9a96e]/38 focus:border-[#c9a96e] focus:bg-[#141418]/90 focus:shadow-[0_0_0_3px_rgba(201,169,110,0.18)]'
          }`}
        />
        {rightSlot && (
          <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center">
            {rightSlot}
          </div>
        )}
      </div>
      {error && (
        <p className="mt-1.5 flex items-start gap-1.5 text-[0.8rem] text-[#f0a3a3]">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#e38686]" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}

function GuestLoginContent() {
  const router = useRouter();
  const sp = useSearchParams();
  const { user, refreshUser } = useAuth();
  const { itemCount } = useCart();
  const { showToast } = useToast();

  const nextUrl = safeNextUrl(sp.get('next'));
  const isOrderIntent = sp.get('intent') === 'place_order';
  const googleOAuthEnabled = process.env.NEXT_PUBLIC_GOOGLE_OAUTH_ENABLED === 'true';

  const [view, setView] = useState<AuthView>('signin');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [acceptTerms, setAcceptTerms] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [forgotSent, setForgotSent] = useState(false);

  // If already logged in and returning with order intent, send straight back
  useEffect(() => {
    if (user && isOrderIntent) {
      router.replace(nextUrl);
    }
  }, [user, isOrderIntent, nextUrl, router]);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Please enter your email address and password.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = (await res.json()) as {
        user?: { fullName: string; role: string };
        error?: string;
      };
      if (!res.ok || !data.user) {
        setError(data.error || 'We could not verify those credentials.');
        return;
      }

      await refreshUser();
      showToast(
        isOrderIntent
          ? `Welcome back, ${data.user.fullName}! Continuing your order…`
          : `Welcome back, ${data.user.fullName}.`,
        'success'
      );
      router.replace(nextUrl);
    } catch {
      setError('Unable to reach the server. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (fullName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!email.trim().includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (!acceptTerms) {
      setError('Please accept the Guest Terms & Privacy Policy.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim(),
          phone: phone.trim() || undefined,
          password,
        }),
      });
      const data = (await res.json()) as {
        user?: { fullName: string };
        error?: string;
      };
      if (!res.ok || !data.user) {
        setError(data.error || 'Unable to create your account.');
        return;
      }

      await refreshUser();
      showToast(
        isOrderIntent
          ? `Account created! Placing your order now, ${data.user.fullName}…`
          : `Welcome to ${BRAND.name}, ${data.user.fullName}!`,
        'success'
      );
      router.replace(nextUrl);
    } catch {
      setError('Network error while creating your account.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim().includes('@')) {
      setError('Please enter the email associated with your account.');
      return;
    }
    setError('');
    setForgotSent(true);
    showToast(
      'Demo mode: email recovery requires live SMTP/Resend configuration.',
      'info'
    );
  };

  return (
    <main className="grid min-h-[100svh] w-full bg-[#09090b] text-[#f5f0e8] lg:grid-cols-[1.08fr_0.92fr]">
      {/* Left Side — Luxury Fine-Dining Visual Showcase */}
      <section
        aria-label={`${BRAND.name} hospitality showcase`}
        className="relative flex min-h-[260px] flex-col justify-between overflow-hidden bg-[#0b0a09] px-6 py-7 sm:min-h-[320px] sm:px-10 sm:py-9 lg:min-h-[100svh] lg:px-12 lg:py-11 xl:px-16"
      >
        <img
          src="/images/login-dining-hero.jpg"
          alt={`Candlelit fine-dining table at ${BRAND.name}`}
          className="animate-login-hero absolute inset-0 h-full w-full object-cover object-[50%_62%]"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#080706]/80 via-[#080706]/16 to-[#080706]/92"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#080706]/65 via-[#080706]/15 to-[#080706]/35"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-y-0 right-0 hidden w-px bg-gradient-to-b from-transparent via-[#c9a96e]/35 to-transparent lg:block"
          aria-hidden="true"
        />

        <header className="relative z-10 flex items-center justify-between gap-4">
          <DarkBrandCrest />
          <span className="hidden items-center gap-2 rounded-full border border-[#f5f0e8]/15 bg-[#0e0d0b]/55 px-3.5 py-1.5 text-[0.68rem] font-medium uppercase tracking-[0.16em] text-[#e5ddd0] backdrop-blur-md sm:inline-flex">
            <span className="h-1.5 w-1.5 rounded-full bg-[#c9a96e]" />
            Heritage Collection
          </span>
        </header>

        <div className="relative z-10 mt-12 max-w-[34rem] lg:mt-0">
          <div className="mb-4 flex items-center gap-3" aria-hidden="true">
            <span className="h-px w-10 bg-[#c9a96e]" />
            <span className="text-[0.68rem] font-medium uppercase tracking-[0.26em] text-[#d7bc87]">
              {isOrderIntent ? 'Complete Your Order' : 'Private Guest Portal'}
            </span>
          </div>

          <h1 className="font-serif text-[clamp(2.2rem,4vw,3.85rem)] font-medium leading-[1.06] tracking-[-0.01em] text-[#f8f3eb]">
            Experience Luxury.
            <span className="block italic text-[#e8d5ae]">Taste Perfection.</span>
          </h1>

          <p className="mt-4 max-w-[30rem] text-[0.9375rem] leading-[1.68] text-[#ddd5c8]">
            {isOrderIntent
              ? 'Sign in or create your guest account to place your order, save preferences, and track preparation live.'
              : 'Reserve heritage suites, explore Pushpak Pavilion dining, and track your orders seamlessly from one account.'}
          </p>

          <div className="mt-8 hidden items-center gap-4 border-t border-[#f5f0e8]/12 pt-5 text-[0.72rem] uppercase tracking-[0.18em] text-[#cfc6b8]/85 lg:flex">
            <span>Udaipur</span>
            <span className="h-1 w-1 rounded-full bg-[#c9a96e]/70" />
            <span>Royal Suites</span>
            <span className="h-1 w-1 rounded-full bg-[#c9a96e]/70" />
            <span>Pushpak Pavilion</span>
            <span className="h-1 w-1 rounded-full bg-[#c9a96e]/70" />
            <span>24/7 Dining</span>
          </div>
        </div>
      </section>

      {/* Right Side — Marble-Backed Luxury Glassmorphism Auth Panel */}
      <section
        aria-label="Guest authentication"
        className="relative flex flex-1 flex-col items-center justify-center overflow-hidden bg-[#0a0a0c] px-5 py-10 sm:px-8 sm:py-14 lg:min-h-[100svh] lg:px-10 xl:px-14"
      >
        <img
          src="/images/login-marble-backdrop.jpg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-95"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_42%,rgba(201,169,110,0.09)_0%,rgba(9,9,11,0.38)_56%,rgba(9,9,11,0.82)_100%)]"
          aria-hidden="true"
        />

        <div className="animate-login-card relative z-10 w-full max-w-[452px]">
          <Link
            href={isOrderIntent ? '/cart' : '/'}
            className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-[#cfc6b8] hover:text-[#f5f0e8]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {isOrderIntent ? 'Back to Cart' : `Back to ${BRAND.name}`}
          </Link>

          <div className="glass-card glass-card-sheen rounded-[24px] p-6 sm:p-8">
            {isOrderIntent && itemCount > 0 && (
              <div className="mb-5 flex items-center gap-3 rounded-xl border border-[#c9a96e]/35 bg-[#c9a96e]/10 px-3.5 py-2.5 text-xs text-[#f5f0e8]">
                <ShoppingBag className="h-4 w-4 shrink-0 text-[#d7bc87]" />
                <span>
                  Your cart ({itemCount} item{itemCount === 1 ? '' : 's'}) is safely saved. Sign in to
                  place your order automatically.
                </span>
              </div>
            )}

            {view === 'signin' && (
              <div className="animate-login-swap">
                <div className="mb-5">
                  <h2 className="font-serif text-[2rem] font-medium leading-[1.12] text-[#f8f3eb] sm:text-[2.2rem]">
                    Welcome Back
                  </h2>
                  <p className="mt-1.5 text-[0.9rem] text-[#bdb3a4]">
                    {isOrderIntent
                      ? 'Sign in to continue placing your order.'
                      : `Sign in to your ${BRAND.shortName} guest account.`}
                  </p>
                </div>

                <form onSubmit={handleSignIn} className="space-y-4">
                  <DarkInput
                    id="guest-email"
                    label="Email Address"
                    type="email"
                    value={email}
                    onChange={setEmail}
                    placeholder="guest@example.com"
                    autoComplete="username"
                    icon={<Mail className="h-[18px] w-[18px]" strokeWidth={1.6} />}
                  />

                  <DarkInput
                    id="guest-password"
                    label="Password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={setPassword}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    icon={<Lock className="h-[18px] w-[18px]" strokeWidth={1.6} />}
                    rightSlot={
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-[#a89f91] hover:bg-[#f5f0e8]/10 hover:text-[#f5f0e8]"
                      >
                        {showPassword ? (
                          <EyeOff className="h-[17px] w-[17px]" />
                        ) : (
                          <Eye className="h-[17px] w-[17px]" />
                        )}
                      </button>
                    }
                  />

                  {error && (
                    <p className="flex items-start gap-2 rounded-xl border border-[#e38686]/40 bg-[#231416]/70 px-3.5 py-2.5 text-xs text-[#f3b0b0]">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#e38686]" />
                      {error}
                    </p>
                  )}

                  <div className="flex items-center justify-between pt-0.5 text-[0.82rem]">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-[#cfc6b8]">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="h-4 w-4 rounded accent-[#c9a96e]"
                      />
                      Remember Me
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setError('');
                        setForgotSent(false);
                        setView('forgot');
                      }}
                      className="font-medium text-[#d7bc87] hover:underline hover:underline-offset-4"
                    >
                      Forgot Password?
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="group mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#c9a96e] text-[0.9rem] font-semibold tracking-[0.04em] text-[#0c0a07] shadow-[0_10px_26px_-10px_rgba(201,169,110,0.38)] transition hover:bg-[#d7bc87] disabled:opacity-65"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" /> Signing In…
                      </>
                    ) : (
                      <>
                        {isOrderIntent ? 'Sign In & Place Order' : 'Sign In'}
                        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                      </>
                    )}
                  </button>
                </form>

                {googleOAuthEnabled && (
                  <>
                    <div className="my-5 flex items-center gap-4" aria-hidden="true">
                      <span className="h-px flex-1 bg-[#f5f0e8]/12" />
                      <span className="text-[0.7rem] uppercase tracking-[0.2em] text-[#9e9587]">or</span>
                      <span className="h-px flex-1 bg-[#f5f0e8]/12" />
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        showToast('Redirecting to Google Sign-In…', 'info');
                      }}
                      className="flex h-12 w-full items-center justify-center gap-2.5 rounded-xl border border-[#f5f0e8]/14 bg-[#17171b]/80 text-[0.88rem] font-medium text-[#f5f0e8] transition hover:border-[#c9a96e]/40 hover:bg-[#1f1f25]"
                    >
                      <GoogleGlyph /> Continue with Google
                    </button>
                  </>
                )}

                <p className="mt-5 text-center text-[0.875rem] text-[#bdb3a4]">
                  New to {BRAND.shortName}?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setView('register');
                    }}
                    className="font-medium text-[#d7bc87] hover:underline hover:underline-offset-4"
                  >
                    Create Account
                  </button>
                </p>
              </div>
            )}

            {view === 'register' && (
              <div className="animate-login-swap">
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setView('signin');
                  }}
                  className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-[#bdb3a4] hover:text-[#f5f0e8]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
                </button>

                <div className="mb-6">
                  <h2 className="font-serif text-[2rem] font-medium leading-[1.12] text-[#f8f3eb]">
                    Create Account
                  </h2>
                  <p className="mt-1.5 text-[0.9rem] text-[#bdb3a4]">
                    {isOrderIntent
                      ? 'Quick registration to complete your order & track it live.'
                      : `Join ${BRAND.name} for effortless bookings & dining.`}
                  </p>
                </div>

                <form onSubmit={handleRegister} className="space-y-4">
                  <DarkInput
                    id="reg-name"
                    label="Full Name"
                    value={fullName}
                    onChange={setFullName}
                    placeholder="Your full name"
                    autoComplete="name"
                    icon={<User className="h-[18px] w-[18px]" strokeWidth={1.6} />}
                  />
                  <DarkInput
                    id="reg-phone"
                    label="Mobile Number"
                    type="tel"
                    value={phone}
                    onChange={setPhone}
                    required={false}
                    placeholder="+91 98XXXXXXXX"
                    autoComplete="tel"
                    icon={<Phone className="h-[18px] w-[18px]" strokeWidth={1.6} />}
                  />
                  <DarkInput
                    id="reg-email"
                    label="Email Address"
                    type="email"
                    value={email}
                    onChange={setEmail}
                    placeholder="you@example.com"
                    autoComplete="email"
                    icon={<Mail className="h-[18px] w-[18px]" strokeWidth={1.6} />}
                  />
                  <DarkInput
                    id="reg-password"
                    label="Create Password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={setPassword}
                    placeholder="Minimum 8 characters"
                    autoComplete="new-password"
                    icon={<Lock className="h-[18px] w-[18px]" strokeWidth={1.6} />}
                    rightSlot={
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-[#a89f91] hover:text-[#f5f0e8]"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    }
                  />

                  <label className="flex cursor-pointer items-center gap-2.5 pt-1 text-[0.8rem] text-[#cfc6b8]">
                    <input
                      type="checkbox"
                      checked={acceptTerms}
                      onChange={(e) => setAcceptTerms(e.target.checked)}
                      className="h-4 w-4 rounded accent-[#c9a96e]"
                    />
                    I agree to the House Terms &amp; Privacy Policy.
                  </label>

                  {error && (
                    <p className="flex items-start gap-2 rounded-xl border border-[#e38686]/40 bg-[#231416]/70 px-3.5 py-2.5 text-xs text-[#f3b0b0]">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#e38686]" />
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#c9a96e] text-[0.9rem] font-semibold text-[#0c0a07] transition hover:bg-[#d7bc87] disabled:opacity-65"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" /> Creating Account…
                      </>
                    ) : (
                      <>
                        <Check className="h-4 w-4" />
                        {isOrderIntent ? 'Create Account & Place Order' : 'Create Account'}
                      </>
                    )}
                  </button>
                </form>

                <p className="mt-5 text-center text-[0.85rem] text-[#bdb3a4]">
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setView('signin');
                    }}
                    className="font-medium text-[#d7bc87] hover:underline"
                  >
                    Sign In
                  </button>
                </p>
              </div>
            )}

            {view === 'forgot' && (
              <div className="animate-login-swap">
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setView('signin');
                  }}
                  className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-[#bdb3a4] hover:text-[#f5f0e8]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
                </button>
                <span className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#c9a96e]/35 bg-[#c9a96e]/10 text-[#d7bc87]">
                  <KeyRound className="h-5 w-5" />
                </span>
                <h2 className="font-serif text-[2rem] font-medium text-[#f8f3eb]">Reset Password</h2>
                <p className="mt-2 text-[0.9rem] text-[#bdb3a4]">
                  {forgotSent
                    ? 'In local dev mode, contact hotel reception to reset your password. Live email reset links activate once Supabase + Resend are configured.'
                    : 'Enter your registered email address to request password recovery.'}
                </p>
                {forgotSent ? (
                  <button
                    type="button"
                    onClick={() => setView('signin')}
                    className="mt-6 h-12 w-full rounded-xl bg-[#c9a96e] text-sm font-semibold text-[#0c0a07]"
                  >
                    Return to Sign In
                  </button>
                ) : (
                  <form onSubmit={handleForgot} className="mt-5 space-y-4">
                    <DarkInput
                      id="forgot-email"
                      label="Email Address"
                      type="email"
                      value={email}
                      onChange={setEmail}
                      placeholder="you@example.com"
                      icon={<Mail className="h-[18px] w-[18px]" strokeWidth={1.6} />}
                    />
                    {error && <p className="text-xs text-[#f0a3a3]">{error}</p>}
                    <button
                      type="submit"
                      className="h-12 w-full rounded-xl bg-[#c9a96e] text-sm font-semibold text-[#0c0a07] hover:bg-[#d7bc87]"
                    >
                      Request Reset Link
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>

          <footer className="mt-6 flex flex-col items-center gap-1.5 text-center text-[0.75rem] text-[#9e9587]">
            <p className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-[#c9a96e]/85" />
              <span>Protected with encrypted guest access</span>
            </p>
            <p className="text-[#867e72]">
              © {new Date().getFullYear()} {BRAND.name}
            </p>
          </footer>
        </div>
      </section>
    </main>
  );
}

export default function GuestLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[100svh] items-center justify-center bg-[#09090b] text-[#d7bc87]">
          <Loader2 className="h-7 w-7 animate-spin" />
        </div>
      }
    >
      <GuestLoginContent />
    </Suspense>
  );
}
