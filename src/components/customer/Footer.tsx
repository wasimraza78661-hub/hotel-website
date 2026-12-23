import Link from 'next/link';
import { MapPin, Phone, Mail, Clock } from 'lucide-react';
import { BRAND } from '@/lib/config';

export function Footer() {
  return (
    <footer className="bg-[#0E1714] text-[#FDFBF7] no-print">
      <div className="gold-divider opacity-50" />
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-12 md:grid-cols-2 lg:grid-cols-4">
          {/* Brand */}
          <div className="space-y-4">
            <div>
              <h3 className="font-serif text-3xl font-semibold tracking-wide text-[#DFC496]">
                {BRAND.name}
              </h3>
              <p className="mt-1 text-[11px] uppercase tracking-[0.22em] text-[#C8A46B]/80">
                {BRAND.tagline}
              </p>
            </div>
            <p className="text-sm leading-relaxed text-[#D7D2C8]">
              {BRAND.description}
            </p>
          </div>

          {/* Explore */}
          <div>
            <h4 className="font-serif text-lg font-medium tracking-wide text-[#DFC496] mb-4">
              Explore
            </h4>
            <ul className="space-y-2.5 text-sm text-[#D7D2C8]">
              <li><Link href="/rooms" className="hover:text-[#DFC496] transition-colors">Rooms &amp; Suites</Link></li>
              <li><Link href="/booking" className="hover:text-[#DFC496] transition-colors">Reserve a Stay</Link></li>
              <li><Link href="/restaurant" className="hover:text-[#DFC496] transition-colors">Pushpak Pavilion Dining</Link></li>
              <li><Link href="/gallery" className="hover:text-[#DFC496] transition-colors">Photo Gallery</Link></li>
              <li><Link href="/about" className="hover:text-[#DFC496] transition-colors">Our Heritage</Link></li>
              <li><Link href="/contact" className="hover:text-[#DFC496] transition-colors">Contact &amp; Directions</Link></li>
            </ul>
          </div>

          {/* Guest Services */}
          <div>
            <h4 className="font-serif text-lg font-medium tracking-wide text-[#DFC496] mb-4">
              Guest Services
            </h4>
            <ul className="space-y-2.5 text-sm text-[#D7D2C8]">
              <li><Link href="/booking/history" className="hover:text-[#DFC496] transition-colors">My Bookings &amp; History</Link></li>
              <li><Link href="/orders" className="hover:text-[#DFC496] transition-colors">Track Food Order</Link></li>
              <li><Link href="/cart" className="hover:text-[#DFC496] transition-colors">Dining Cart &amp; Delivery</Link></li>
              <li><Link href="/qr/rm101_pushpak_demo_token_a1" className="hover:text-[#DFC496] transition-colors">Demo Room 101 QR Menu</Link></li>
              <li><Link href="/qr/tb01_pushpak_demo_token_x1" className="hover:text-[#DFC496] transition-colors">Demo Table T-01 QR Menu</Link></li>
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h4 className="font-serif text-lg font-medium tracking-wide text-[#DFC496] mb-4">
              Contact
            </h4>
            <ul className="space-y-3 text-sm text-[#D7D2C8]">
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-1 h-4 w-4 shrink-0 text-[#C8A46B]" />
                <span>{BRAND.address}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 shrink-0 text-[#C8A46B]" />
                <a href={`tel:${BRAND.phone}`} className="hover:text-[#DFC496]">{BRAND.phone}</a>
              </li>
              <li className="flex items-start gap-2.5 min-w-0">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#C8A46B]" />
                <a href={`mailto:${BRAND.email}`} className="break-all hover:text-[#DFC496]">
                  {BRAND.email}
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#C8A46B]" />
                <span>Dining: {BRAND.hours.restaurant}</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-14 border-t border-white/10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#A9A59B]">
          <p>© {new Date().getFullYear()} {BRAND.name}. All rights reserved.</p>
          <p>Check-in {BRAND.hours.checkIn} · Check-out {BRAND.hours.checkOut} · Curated Luxury Hospitality</p>
        </div>
      </div>
    </footer>
  );
}
