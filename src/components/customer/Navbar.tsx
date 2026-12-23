'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Menu,
  X,
  ShoppingBag,
  QrCode,
  CalendarDays,
  User,
} from 'lucide-react';
import { BRAND } from '@/lib/config';
import { useCart } from '@/contexts/CartContext';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';

const NAV_LINKS = [
  { href: '/', label: 'Home' },
  { href: '/rooms', label: 'Rooms & Suites' },
  { href: '/restaurant', label: 'Dining' },
  { href: '/gallery', label: 'Gallery' },
  { href: '/about', label: 'About' },
  { href: '/contact', label: 'Contact' },
];

export function Navbar() {
  const pathname = usePathname();
  const { itemCount, qrSession } = useCart();
  const { user } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const isHome = pathname === '/';

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const solid = !isHome || scrolled || mobileOpen;

  return (
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-40 transition-all duration-300 no-print',
        solid
          ? 'border-b border-[#E8DFD1]/80 bg-[#FDFBF7]/95 text-[#14261E] shadow-sm backdrop-blur-md'
          : 'bg-gradient-to-b from-[#0E1714]/75 via-[#0E1714]/35 to-transparent text-[#FDFBF7]'
      )}
    >
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex flex-col leading-none group">
          <span className="font-serif text-xl sm:text-2xl font-semibold tracking-wider">
            {BRAND.shortName}
          </span>
          <span
            className={cn(
              'text-[10px] font-medium uppercase tracking-[0.26em] mt-0.5',
              solid ? 'text-[#A68249]' : 'text-[#DFC496]'
            )}
          >
            Hotel Pushpak
          </span>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden lg:flex items-center gap-7" aria-label="Main navigation">
          {NAV_LINKS.map((link) => {
            const active =
              link.href === '/'
                ? pathname === '/'
                : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  'relative text-xs font-medium uppercase tracking-[0.16em] transition-colors',
                  active
                    ? solid
                      ? 'text-[#14261E] font-semibold'
                      : 'text-[#DFC496]'
                    : solid
                    ? 'text-[#4F5651] hover:text-[#14261E]'
                    : 'text-[#FDFBF7]/85 hover:text-[#DFC496]'
                )}
              >
                {link.label}
                {active && (
                  <span className="absolute -bottom-1.5 left-0 right-0 h-[1.5px] bg-[#C8A46B]" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-2 sm:gap-3">
          {qrSession && (
            <Link
              href="/restaurant?mode=qr"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-[#C8A46B]/50 bg-[#C8A46B]/15 px-3 py-1.5 text-[11px] font-semibold text-[#C8A46B]"
            >
              <QrCode className="h-3.5 w-3.5" />
              {qrSession.targetType === 'room'
                ? `Room ${qrSession.locationCode}`
                : `Table ${qrSession.locationCode}`}
            </Link>
          )}

          <Link
            href={user ? '/orders' : '/login'}
            className={cn(
              'hidden md:inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium transition-colors',
              solid ? 'hover:bg-[#F4EFE6] text-[#14261E]' : 'hover:bg-white/10 text-[#FDFBF7]'
            )}
            title={user ? 'My Orders' : 'Sign In'}
          >
            <User className="h-4 w-4" />
            <span className="hidden xl:inline">{user ? user.fullName.split(' ')[0] : 'Sign In'}</span>
          </Link>

          <Link
            href="/cart"
            className={cn(
              'relative inline-flex h-10 w-10 items-center justify-center rounded-full border transition-colors',
              solid
                ? 'border-[#E8DFD1] bg-[#F4EFE6]/70 text-[#14261E] hover:border-[#C8A46B]'
                : 'border-white/25 bg-white/10 text-[#FDFBF7] hover:bg-white/20'
            )}
            aria-label="Food Cart"
          >
            <ShoppingBag className="h-4 w-4" />
            {itemCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#C8A46B] px-1 text-[10px] font-bold text-[#0E1714]">
                {itemCount}
              </span>
            )}
          </Link>

          <Link
            href="/booking"
            className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[#C8A46B] px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#0E1714] transition hover:bg-[#DFC496]"
          >
            <CalendarDays className="h-3.5 w-3.5" />
            Book Stay
          </Link>

          <button
            onClick={() => setMobileOpen((v) => !v)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full lg:hidden"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      {mobileOpen && (
        <div className="border-t border-[#E8DFD1] bg-[#FDFBF7] px-5 py-6 text-[#14261E] shadow-xl lg:hidden">
          <div className="flex flex-col gap-3">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium uppercase tracking-[0.12em] hover:bg-[#F4EFE6]"
              >
                {link.label}
              </Link>
            ))}
            <div className="my-2 h-px bg-[#E8DFD1]" />
            <Link
              href="/booking/history"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg px-3 py-2 text-sm text-[#4F5651] hover:bg-[#F4EFE6]"
            >
              Booking History
            </Link>
            <Link
              href="/orders"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg px-3 py-2 text-sm text-[#4F5651] hover:bg-[#F4EFE6]"
            >
              Food Order Tracking
            </Link>
            {!user && (
              <Link
                href="/login"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-[#14261E] hover:bg-[#F4EFE6]"
              >
                Guest Sign In / Create Account
              </Link>
            )}
            <Link
              href="/booking"
              onClick={() => setMobileOpen(false)}
              className="mt-2 inline-flex items-center justify-center gap-2 rounded-full bg-[#14261E] px-5 py-3 text-xs font-semibold uppercase tracking-[0.15em] text-[#FDFBF7]"
            >
              Reserve Your Stay
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
