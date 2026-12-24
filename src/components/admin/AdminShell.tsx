'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  ClipboardList,
  CalendarCheck,
  BedDouble,
  UtensilsCrossed,
  QrCode,
  Armchair,
  Users,
  Images,
  CreditCard,
  BarChart3,
  LogOut,
  Menu,
  X,
  Bell,
  Volume2,
  VolumeX,
  ExternalLink,
  ShieldCheck,
  BellRing,
  Megaphone,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { BRAND } from '@/lib/config';
import { cn } from '@/lib/utils';
import type { NotificationItem, Order } from '@/types';

declare global {
  interface Window {
    PushpakAndroid?: {
      speak: (text: string) => void;
      isNativeApp: () => boolean;
    };
  }
}

const NAV = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard },
  { href: '/admin/orders', label: 'Live Orders', icon: ClipboardList },
  { href: '/admin/bookings', label: 'Bookings', icon: CalendarCheck },
  { href: '/admin/rooms', label: 'Rooms', icon: BedDouble },
  { href: '/admin/tables', label: 'Tables', icon: Armchair },
  { href: '/admin/qr-codes', label: 'QR Studio', icon: QrCode },
  { href: '/admin/menu', label: 'Food Menu', icon: UtensilsCrossed },
  { href: '/admin/customers', label: 'Customers', icon: Users },
  { href: '/admin/roles', label: 'Roles & Team', icon: ShieldCheck, superAdminOnly: true },
  { href: '/admin/gallery', label: 'Gallery', icon: Images },
  { href: '/admin/payments', label: 'Payments', icon: CreditCard },
  { href: '/admin/reports', label: 'Reports', icon: BarChart3 },
];

function playAttentionChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [880, 1174.66]; // A5 -> D6 hospitality bell
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const start = ctx.currentTime + idx * 0.16;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.14, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.48);
    });
  } catch {
    // Autoplay blocked until first gesture
  }
}

function speakNewOrderVoice(location?: string) {
  const message = location
    ? `New one order received. ${location}.`
    : 'New one order received.';

  // 1. Inside native Pushpak Admin Android APK: use real Android TextToSpeech (loud & crystal clear)
  try {
    if (window.PushpakAndroid && typeof window.PushpakAndroid.speak === 'function') {
      window.PushpakAndroid.speak(message);
      return;
    }
  } catch {
    // Fall through to browser audio
  }

  // 2. Browser SpeechSynthesis with natural female/human voice preferred
  try {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(message);
      utter.lang = 'en-IN';
      utter.rate = 0.94;
      utter.pitch = 1.02;
      utter.volume = 1;
      const voices = window.speechSynthesis.getVoices();
      const preferred =
        voices.find((v) => /natural|neural|google|zira|samantha|heera/i.test(v.name) && /^en/i.test(v.lang)) ||
        voices.find((v) => /^en-(IN|US|GB)/i.test(v.lang));
      if (preferred) utter.voice = preferred;
      window.speechSynthesis.speak(utter);
      return;
    }
  } catch {
    // Fall through to pre-rendered voice WAV file
  }

  // 3. Fallback: play real pre-recorded voice WAV file
  try {
    const audio = new Audio('/sounds/new-order.wav');
    audio.volume = 1;
    void audio.play().catch(() => {
      // Blocked until user interacts with page
    });
  } catch {
    // Ignore audio playback errors
  }
}

function triggerNewOrderAlert(location?: string) {
  playAttentionChime();
  // Wait briefly after the two-tone bell so the voice announces crisply
  setTimeout(() => {
    speakNewOrderVoice(location);
  }, 420);
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, isAdmin, logout } = useAuth();
  const { showToast } = useToast();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [alerts, setAlerts] = useState<NotificationItem[]>([]);
  const [bellOpen, setBellOpen] = useState(false);
  const [demoMode, setDemoMode] = useState(true);
  const [pendingNewOrders, setPendingNewOrders] = useState(0);
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  // Redirect unauthorized visitors away from admin routes
  useEffect(() => {
    if (pathname === '/admin/login') return;
    if (!loading && !isAdmin) {
      router.replace('/admin/login');
    }
  }, [pathname, loading, isAdmin, router]);

  const isOnLoginPage = pathname === '/admin/login';
  const prevNewOrderIdsRef = useRef<Set<string> | null>(null);

  const refreshPendingNewCount = useCallback(async (announceIfNew = false) => {
    try {
      const res = await fetch('/api/orders?status=New', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { orders?: Order[] };
      const orders = data.orders || [];
      setPendingNewOrders(orders.length);

      const nextIds = new Set(orders.map((o) => o.id));
      if (announceIfNew && prevNewOrderIdsRef.current) {
        const incoming = orders.find((o) => !prevNewOrderIdsRef.current!.has(o.id));
        if (incoming) {
          const loc =
            incoming.orderType === 'QR_ROOM'
              ? `Room ${incoming.roomNumber || ''}`
              : incoming.orderType === 'QR_TABLE'
                ? `Table ${incoming.tableNumber || ''}`
                : 'Delivery order';
          if (soundRef.current) triggerNewOrderAlert(loc);
          showToast(`New one order received! ${incoming.orderNumber} (${loc})`, 'info');
        }
      }
      prevNewOrderIdsRef.current = nextIds;
    } catch {
      // Ignore transient errors
    }
  }, [showToast]);

  // Fetch initial admin data ONCE per login session (NOT on every tab click)
  useEffect(() => {
    if (!isAdmin || isOnLoginPage) return;
    fetch('/api/settings', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { integrations?: { demoMode: boolean } } | null) => {
        if (d) setDemoMode(d.integrations?.demoMode ?? true);
      })
      .catch(() => {});
    fetch('/api/notifications', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { notifications?: NotificationItem[] } | null) => {
        if (d?.notifications) setAlerts(d.notifications);
      })
      .catch(() => {});
    void refreshPendingNewCount(false);

    // Lightweight polling every 45s instead of hanging 300s Vercel SSE stream
    const poll = setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshPendingNewCount(true);
      }
    }, 45000);
    return () => clearInterval(poll);
  }, [isAdmin, isOnLoginPage, refreshPendingNewCount]);

  // Repeat voice reminder every 20 seconds while any "New" order remains unaccepted
  useEffect(() => {
    if (!isAdmin || pathname === '/admin/login' || pendingNewOrders <= 0 || !soundEnabled) {
      return;
    }
    const timer = setInterval(() => {
      if (soundRef.current) {
        triggerNewOrderAlert();
      }
    }, 20000);
    return () => clearInterval(timer);
  }, [isAdmin, pathname, pendingNewOrders, soundEnabled]);

  if (pathname === '/admin/login') {
    return <>{children}</>;
  }

  if (loading || !isAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0E1714] text-[#DFC496]">
        <div className="text-center space-y-2">
          <ShieldCheck className="mx-auto h-8 w-8 animate-pulse" />
          <p className="text-xs uppercase tracking-[0.2em]">Verifying Admin Access...</p>
        </div>
      </div>
    );
  }

  const unreadCount = alerts.filter((a) => !a.isRead).length;
  const visibleNav = NAV.filter((item) => !item.superAdminOnly || user?.role === 'super_admin');

  const markAllRead = async () => {
    await fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ markAll: true }),
    });
    setAlerts((prev) => prev.map((a) => ({ ...a, isRead: true })));
  };

  return (
    <div className="flex min-h-screen bg-[#F5F2EC] text-[#1C201E]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#0E1714] text-[#FDFBF7] border-r border-[#C8A46B]/15 no-print">
        <div className="flex h-20 items-center px-6 border-b border-white/10">
          <Link href="/admin" className="leading-none">
            <p className="font-serif text-xl font-semibold text-[#DFC496]">{BRAND.shortName}</p>
            <p className="mt-0.5 text-[10px] uppercase tracking-[0.22em] text-[#C8A46B]/75">
              Pushpak Admin
            </p>
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-1">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === '/admin'
                ? pathname === '/admin'
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors',
                  active
                    ? 'bg-[#C8A46B] text-[#0E1714]'
                    : 'text-[#D7D2C8] hover:bg-white/10 hover:text-white'
                )}
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </span>
                {item.href === '/admin/orders' && pendingNewOrders > 0 && (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1.5 text-[10px] font-bold text-white animate-pulse">
                    {pendingNewOrders}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-4 space-y-2">
          <Link
            href="/"
            target="_blank"
            className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs text-[#DFC496] hover:bg-white/5"
          >
            <ExternalLink className="h-3.5 w-3.5" /> View Live Website
          </Link>
          <button
            onClick={() => void logout().then(() => router.push('/admin/login'))}
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs text-rose-300 hover:bg-rose-950/50"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden no-print">
          <div className="fixed inset-0 bg-black/60" onClick={() => setDrawerOpen(false)} />
          <aside className="relative flex w-64 flex-col bg-[#0E1714] text-[#FDFBF7] shadow-2xl">
            <div className="flex h-16 items-center justify-between px-5 border-b border-white/10">
              <span className="font-serif text-lg text-[#DFC496]">Pushpak Admin</span>
              <button onClick={() => setDrawerOpen(false)} aria-label="Close menu">
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
              {visibleNav.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === '/admin'
                    ? pathname === '/admin'
                    : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setDrawerOpen(false)}
                    className={cn(
                      'flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium',
                      active ? 'bg-[#C8A46B] text-[#0E1714]' : 'text-[#D7D2C8]'
                    )}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </span>
                    {item.href === '/admin/orders' && pendingNewOrders > 0 && (
                      <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1.5 text-[10px] font-bold text-white">
                        {pendingNewOrders}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex flex-1 flex-col lg:pl-64 min-w-0">
        {/* Urgent Sticky Banner when New Order is waiting for acceptance */}
        {pendingNewOrders > 0 && (
          <div className="sticky top-0 z-40 flex flex-wrap items-center justify-between gap-2 bg-rose-700 px-4 py-2 text-xs font-semibold text-white shadow-md no-print">
            <span className="flex items-center gap-2">
              <BellRing className="h-4 w-4 animate-bounce" />
              {pendingNewOrders} New Order{pendingNewOrders > 1 ? 's' : ''} Waiting — Voice Reminder Every 20s Until Accepted!
            </span>
            <Link
              href="/admin/orders"
              className="rounded-full bg-white px-3.5 py-1 text-[11px] font-bold text-rose-800 hover:bg-amber-50"
            >
              Accept Now →
            </Link>
          </div>
        )}

        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#E8DFD1] bg-[#FDFBF7]/95 px-4 sm:px-6 backdrop-blur-md no-print">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setDrawerOpen(true)}
              className="rounded-lg p-2 hover:bg-[#F4EFE6] lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            {demoMode && (
              <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-[11px] font-semibold text-amber-900">
                Local Dev Mode (JSON Store)
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Test Voice Button */}
            <button
              onClick={() => {
                triggerNewOrderAlert();
                showToast('Voice alert tested: "New one order received"', 'info');
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#C8A46B]/60 bg-[#F4EFE6] px-3 py-1.5 text-[11px] font-semibold text-[#14261E] hover:bg-[#E8DFD1]"
              title="Test human voice alert"
            >
              <Megaphone className="h-3.5 w-3.5 text-[#A68249]" />
              <span className="hidden sm:inline">Test Voice</span>
            </button>

            <button
              onClick={() => setSoundEnabled((v) => !v)}
              className={cn(
                'inline-flex h-9 w-9 items-center justify-center rounded-full border transition',
                soundEnabled
                  ? 'border-[#C8A46B] bg-[#14261E] text-[#DFC496]'
                  : 'border-[#E8DFD1] bg-white text-[#8C8F8B]'
              )}
              title={soundEnabled ? 'Voice order alerts ON' : 'Voice order alerts MUTED'}
              aria-label="Toggle order voice alerts"
            >
              {soundEnabled ? (
                <Volume2 className="h-4 w-4" />
              ) : (
                <VolumeX className="h-4 w-4" />
              )}
            </button>

            <div className="relative">
              <button
                onClick={() => setBellOpen((v) => !v)}
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E8DFD1] hover:bg-[#F4EFE6]"
                aria-label="Admin Notifications"
              >
                <Bell className="h-4 w-4 text-[#14261E]" />
                {unreadCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {bellOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-[#E8DFD1] bg-white p-4 shadow-2xl">
                  <div className="flex items-center justify-between border-b border-[#F4EFE6] pb-2 mb-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#14261E]">
                      Alerts ({unreadCount})
                    </span>
                    <button onClick={() => void markAllRead()} className="text-[11px] font-medium text-[#A68249] hover:underline">
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto space-y-2">
                    {alerts.length === 0 ? (
                      <p className="text-xs text-[#666B66] py-3 text-center">No alerts yet.</p>
                    ) : (
                      alerts.slice(0, 8).map((a) => (
                        <div
                          key={a.id}
                          className={cn(
                            'rounded-xl p-2.5 text-xs',
                            a.isRead ? 'bg-[#FDFBF7]' : 'bg-amber-50/70 border border-amber-200'
                          )}
                        >
                          <p className="font-semibold text-[#14261E]">{a.title}</p>
                          <p className="text-[#666B66] mt-0.5">{a.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="hidden sm:flex flex-col items-end leading-tight pl-2 border-l border-[#E8DFD1]">
              <span className="text-xs font-semibold text-[#14261E]">{user?.fullName}</span>
              <span className="text-[10px] uppercase tracking-wider text-[#A68249]">
                {user?.role.replace('_', ' ')}
              </span>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 min-w-0">{children}</main>
      </div>
    </div>
  );
}
