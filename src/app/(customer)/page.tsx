import Link from 'next/link';
import {
  ArrowRight,
  Sparkles,
  UtensilsCrossed,
  Waves,
  Wifi,
  Car,
  QrCode,
  Star,
  Phone,
  MapPin,
  Clock,
  ShieldCheck,
} from 'lucide-react';
import { readDb } from '@/lib/db/store';
import { BRAND } from '@/lib/config';
import { RoomCard } from '@/components/customer/RoomCard';
import { DishCard } from '@/components/customer/DishCard';
import { addDaysISO, todayISO } from '@/lib/utils';

export const dynamic = 'force-dynamic';

const AMENITIES = [
  { icon: Waves, title: 'Infinity Courtyard Pool', desc: 'Temperature-controlled reflecting pool framed by private cabanas.' },
  { icon: UtensilsCrossed, title: 'Pushpak Pavilion Dining', desc: 'Heritage royal Indian cuisine, wood-fired tandoor, and cellar pairings.' },
  { icon: QrCode, title: 'Instant QR Dining', desc: 'Scan from your room or table to order fresh dishes without waiting.' },
  { icon: Sparkles, title: 'Ayurvedic Spa Sanctuary', desc: 'Holistic therapies, herbal steam suites, and golden-hour massages.' },
  { icon: Wifi, title: 'Seamless Connectivity', desc: 'Enterprise fiber Wi-Fi across every suite, lounge, and terrace.' },
  { icon: Car, title: 'Chauffeur Concierge', desc: 'Private airport transfers and curated city heritage excursions.' },
];

export default async function HomePage() {
  const db = await readDb();
  const featuredRooms = db.rooms.filter((r) => !r.isArchived && r.isFeatured).slice(0, 3);
  const signatureDishes = db.foodItems.filter((f) => f.isPopular && f.isAvailable).slice(0, 4);
  const gallery = db.gallery.slice(0, 6);
  const reviews = db.reviews.filter((r) => r.isPublished).slice(0, 3);
  const checkInDefault = addDaysISO(todayISO(), 1);
  const checkOutDefault = addDaysISO(todayISO(), 3);

  return (
    <div className="-mt-20">
      {/* HERO */}
      <section className="relative flex min-h-[100svh] items-center justify-center overflow-hidden bg-[#0E1714]">
        <img
          src="/images/hero-hotel.jpg"
          alt="Golden Bird Hotel Pushpak illuminated courtyard at twilight"
          className="absolute inset-0 h-full w-full object-cover object-center scale-[1.03]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0E1714]/70 via-[#0E1714]/45 to-[#0E1714]/88" />

        <div className="relative z-10 mx-auto max-w-5xl px-4 pt-28 pb-16 text-center text-[#FDFBF7] sm:px-6">
          <div className="animate-fade-up inline-flex items-center gap-2 rounded-full border border-[#DFC496]/40 bg-[#0E1714]/45 px-4 py-1.5 text-[11px] font-medium uppercase tracking-[0.26em] text-[#DFC496] backdrop-blur-sm">
            <Sparkles className="h-3 w-3" /> Heritage Sanctuary · Est. 1998
          </div>

          <h1 className="animate-fade-up mt-6 font-serif text-5xl font-semibold leading-[1.04] tracking-tight sm:text-6xl md:text-7xl lg:text-8xl">
            {BRAND.name}
          </h1>

          <p className="animate-fade-up-delay mx-auto mt-6 max-w-2xl text-base leading-relaxed text-[#EBE6DC] sm:text-lg">
            Where sandstone arches meet golden candlelight. Experience serene luxury suites,
            signature royal dining, and effortless digital hospitality crafted for every guest.
          </p>

          <div className="animate-fade-up-delay mt-9 flex flex-wrap items-center justify-center gap-4">
            <Link
              href="/booking"
              className="inline-flex items-center gap-2 rounded-full bg-[#C8A46B] px-8 py-3.5 text-xs font-semibold uppercase tracking-[0.18em] text-[#0E1714] shadow-lg transition hover:bg-[#DFC496]"
            >
              Reserve Your Stay <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/restaurant"
              className="inline-flex items-center gap-2 rounded-full border border-[#FDFBF7]/40 bg-white/10 px-8 py-3.5 text-xs font-semibold uppercase tracking-[0.18em] text-[#FDFBF7] backdrop-blur-sm transition hover:bg-white/20"
            >
              Explore Dining Menu
            </Link>
          </div>

          {/* Quick Booking Bar */}
          <form
            action="/rooms"
            method="GET"
            className="animate-fade-up-delay mx-auto mt-14 grid max-w-4xl grid-cols-1 gap-3 rounded-2xl border border-[#DFC496]/30 bg-[#0E1714]/75 p-4 text-left shadow-2xl backdrop-blur-md sm:grid-cols-4 sm:items-end"
          >
            <div>
              <label className="mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#DFC496]">
                Check-In
              </label>
              <input
                type="date"
                name="checkIn"
                defaultValue={checkInDefault}
                className="w-full rounded-xl border border-white/15 bg-white/10 px-3 py-2.5 text-sm text-white outline-none focus:border-[#C8A46B]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#DFC496]">
                Check-Out
              </label>
              <input
                type="date"
                name="checkOut"
                defaultValue={checkOutDefault}
                className="w-full rounded-xl border border-white/15 bg-white/10 px-3 py-2.5 text-sm text-white outline-none focus:border-[#C8A46B]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#DFC496]">
                Guests
              </label>
              <select
                name="guests"
                defaultValue="2"
                className="w-full rounded-xl border border-white/15 bg-[#14261E] px-3 py-2.5 text-sm text-white outline-none focus:border-[#C8A46B]"
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? 'Guest' : 'Guests'}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-[#C8A46B] px-5 py-2.5 text-xs font-bold uppercase tracking-[0.16em] text-[#0E1714] transition hover:bg-[#DFC496]"
            >
              Check Availability
            </button>
          </form>
        </div>
      </section>

      {/* ABOUT / STORY */}
      <section className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <div className="relative">
            <div className="overflow-hidden rounded-3xl border border-[#E8DFD1] shadow-xl">
              <img
                src="/images/pool-spa.jpg"
                alt="Serene courtyard pool at Golden Bird Hotel Pushpak"
                className="aspect-[4/3] w-full object-cover"
              />
            </div>
            <div className="absolute -bottom-6 -right-4 hidden rounded-2xl border border-[#C8A46B]/40 bg-[#14261E] p-6 text-[#FDFBF7] shadow-2xl sm:block">
              <p className="font-serif text-4xl font-semibold text-[#DFC496]">4.9 / 5</p>
              <p className="mt-1 text-xs uppercase tracking-[0.18em] text-[#D7D2C8]">
                Verified Guest Rating
              </p>
            </div>
          </div>

          <div className="space-y-6">
            <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[#A68249]">
              Our Heritage
            </p>
            <h2 className="font-serif text-4xl font-semibold leading-tight text-[#14261E] sm:text-5xl">
              A Quiet Palace of Warmth, Craft &amp; Serenity
            </h2>
            <p className="text-base leading-relaxed text-[#555B56]">
              Nestled along Pushpak Heritage Enclave, {BRAND.name} brings together classic arched
              limestone architecture, tranquil reflecting pools, and deeply personal service.
              Whether you join us for a royal weekend getaway, a celebratory feast, or doorstep
              gourmet delivery, every detail is shaped with quiet precision.
            </p>
            <div className="grid grid-cols-3 gap-6 border-y border-[#E8DFD1] py-6">
              <div>
                <p className="font-serif text-3xl font-semibold text-[#14261E]">6+</p>
                <p className="text-xs uppercase tracking-wider text-[#666B66]">Suite Categories</p>
              </div>
              <div>
                <p className="font-serif text-3xl font-semibold text-[#14261E]">24/7</p>
                <p className="text-xs uppercase tracking-wider text-[#666B66]">QR Room Dining</p>
              </div>
              <div>
                <p className="font-serif text-3xl font-semibold text-[#14261E]">25+</p>
                <p className="text-xs uppercase tracking-wider text-[#666B66]">Years Hosting</p>
              </div>
            </div>
            <Link
              href="/about"
              className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#14261E] hover:text-[#A68249]"
            >
              Read Our Story <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* FEATURED ROOMS */}
      <section className="bg-[#F4EFE6]/70 py-24 border-y border-[#E8DFD1]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end mb-12">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[#A68249]">
                Accommodations
              </p>
              <h2 className="mt-2 font-serif text-4xl font-semibold text-[#14261E] sm:text-5xl">
                Rooms &amp; Royal Suites
              </h2>
            </div>
            <Link
              href="/rooms"
              className="inline-flex items-center gap-2 rounded-full border border-[#14261E]/25 px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.15em] text-[#14261E] hover:border-[#C8A46B] hover:bg-white transition"
            >
              View All Suites <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
            {featuredRooms.map((room) => (
              <RoomCard key={room.id} room={room} />
            ))}
          </div>
        </div>
      </section>

      {/* RESTAURANT SHOWCASE */}
      <section className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8">
        <div className="mb-12 grid items-end gap-8 lg:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[#A68249]">
              Pushpak Pavilion
            </p>
            <h2 className="mt-2 font-serif text-4xl font-semibold text-[#14261E] sm:text-5xl">
              Signature Royal Cuisine
            </h2>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#666B66]">
              From 24-hour charcoal-simmered Dal Pushpak to saffron-sealed Hyderabadi Dum Biryani,
              order for your suite via QR code, dine beneath chandeliers, or enjoy curated home delivery.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 lg:justify-end">
            <Link
              href="/restaurant"
              className="inline-flex items-center gap-2 rounded-full bg-[#14261E] px-6 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#FDFBF7] hover:bg-[#1D3B2F]"
            >
              Full Digital Menu <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/qr/rm101_pushpak_demo_token_a1"
              className="inline-flex items-center gap-2 rounded-full border border-[#C8A46B] px-5 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#7C5B23] hover:bg-[#C8A46B]/10"
            >
              <QrCode className="h-4 w-4" /> Try Room QR Order
            </Link>
          </div>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {signatureDishes.map((dish) => (
            <DishCard key={dish.id} dish={dish} />
          ))}
        </div>
      </section>

      {/* AMENITIES */}
      <section className="bg-[#14261E] py-24 text-[#FDFBF7]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[#DFC496]">
              Curated Experiences
            </p>
            <h2 className="mt-2 font-serif text-4xl font-semibold sm:text-5xl">
              Facilities &amp; Amenities
            </h2>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {AMENITIES.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-[#C8A46B]/20 bg-[#1D3B2F]/45 p-7 transition-all hover:border-[#C8A46B]/60 hover:bg-[#1D3B2F]/70"
                >
                  <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[#C8A46B]/15 text-[#DFC496]">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-5 font-serif text-2xl font-medium text-[#FDFBF7]">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#D7D2C8]">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* GALLERY */}
      <section className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end mb-10">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[#A68249]">
              Visual Journey
            </p>
            <h2 className="mt-2 font-serif text-4xl font-semibold text-[#14261E] sm:text-5xl">
              Inside Hotel Pushpak
            </h2>
          </div>
          <Link
            href="/gallery"
            className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#14261E] hover:text-[#A68249]"
          >
            Full Gallery <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {gallery.map((img, i) => (
            <Link
              key={img.id}
              href="/gallery"
              className={`group relative overflow-hidden rounded-2xl border border-[#E8DFD1] ${
                i === 0 ? 'sm:col-span-2 aspect-[16/9]' : 'aspect-[4/3]'
              }`}
            >
              <img
                src={img.url}
                alt={img.altText}
                className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0E1714]/75 via-transparent to-transparent opacity-80 transition-opacity group-hover:opacity-100" />
              <div className="absolute bottom-4 left-5 right-5 text-white">
                <span className="text-[10px] uppercase tracking-[0.22em] text-[#DFC496]">
                  {img.category}
                </span>
                <p className="font-serif text-xl font-medium">{img.title}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* TESTIMONIALS */}
      <section className="bg-[#F4EFE6]/70 py-24 border-y border-[#E8DFD1]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[#A68249]">
              Guest Reflections
            </p>
            <h2 className="mt-2 font-serif text-4xl font-semibold text-[#14261E] sm:text-5xl">
              Stories From Our Guests
            </h2>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {reviews.map((rev) => (
              <blockquote
                key={rev.id}
                className="flex flex-col rounded-2xl border border-[#E8DFD1] bg-white p-8 shadow-sm"
              >
                <div className="flex gap-1 text-[#C8A46B] mb-4">
                  {Array.from({ length: rev.rating }).map((_, idx) => (
                    <Star key={idx} className="h-4 w-4 fill-[#C8A46B]" />
                  ))}
                </div>
                <p className="font-serif text-xl leading-relaxed text-[#1C201E] italic flex-1">
                  &ldquo;{rev.comment}&rdquo;
                </p>
                <footer className="mt-6 pt-4 border-t border-[#F4EFE6]">
                  <p className="text-sm font-semibold text-[#14261E]">{rev.guestName}</p>
                  <p className="text-xs text-[#666B66]">{rev.guestTitle}</p>
                </footer>
              </blockquote>
            ))}
          </div>
        </div>
      </section>

      {/* CONTACT & CTA */}
      <section className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-3xl bg-[#0E1714] text-[#FDFBF7] shadow-2xl grid lg:grid-cols-2">
          <div className="p-8 sm:p-12 lg:p-16 flex flex-col justify-center">
            <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[#DFC496]">
              Begin Your Stay
            </p>
            <h2 className="mt-3 font-serif text-4xl font-semibold leading-tight sm:text-5xl">
              We Look Forward to Welcoming You
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-[#D7D2C8]">
              Book direct for complimentary morning breakfast, flexible check-in preferences,
              and seamless room QR dining throughout your visit.
            </p>
            <div className="mt-8 space-y-3 text-sm text-[#EBE6DC]">
              <p className="flex items-center gap-3">
                <MapPin className="h-4 w-4 text-[#C8A46B] shrink-0" /> {BRAND.address}
              </p>
              <p className="flex items-center gap-3">
                <Phone className="h-4 w-4 text-[#C8A46B] shrink-0" /> {BRAND.phone}
              </p>
              <p className="flex items-center gap-3">
                <Clock className="h-4 w-4 text-[#C8A46B] shrink-0" /> {BRAND.hours.restaurant}
              </p>
            </div>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link
                href="/booking"
                className="inline-flex items-center gap-2 rounded-full bg-[#C8A46B] px-7 py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#0E1714] hover:bg-[#DFC496]"
              >
                Book a Suite <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/contact"
                className="inline-flex items-center gap-2 rounded-full border border-white/25 px-7 py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-white hover:bg-white/10"
              >
                Contact Concierge
              </Link>
            </div>
            <p className="mt-6 flex items-center gap-2 text-xs text-[#A9A59B]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#C8A46B]" /> No hidden booking fees · Transparent taxes
            </p>
          </div>
          <div className="relative min-h-[300px]">
            <img
              src="/images/restaurant-interior.jpg"
              alt="Candlelit dining room at Golden Bird Hotel Pushpak"
              className="h-full w-full object-cover"
            />
          </div>
        </div>
      </section>
    </div>
  );
}
