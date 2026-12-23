import Link from 'next/link';
import { Award, Heart, Sparkles, UtensilsCrossed } from 'lucide-react';
import { BRAND } from '@/lib/config';

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8 space-y-16">
      <div className="grid items-center gap-12 lg:grid-cols-2">
        <div className="space-y-5">
          <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[#A68249]">Our Story</p>
          <h1 className="font-serif text-4xl font-semibold text-[#14261E] sm:text-5xl">
            Timeless Hospitality at {BRAND.name}
          </h1>
          <p className="text-base leading-relaxed text-[#4F5651]">
            Founded with a vision to honor traditional Indian warmth while embracing effortless
            modern convenience, {BRAND.name} welcomes travelers into a calm world of sandstone
            courtyards, arched verandas, and curated culinary artistry.
          </p>
          <p className="text-base leading-relaxed text-[#4F5651]">
            Our digital-first guest experience ensures you never wait on hold—check live suite
            availability online, scan unique room or table QR codes for instant dining, or enjoy
            signature dishes delivered fresh to your residence.
          </p>
          <div className="pt-2 flex gap-3">
            <Link href="/rooms" className="rounded-full bg-[#14261E] px-6 py-3 text-xs font-semibold uppercase tracking-wider text-white">
              Explore Suites
            </Link>
            <Link href="/restaurant" className="rounded-full border border-[#C8A46B] px-6 py-3 text-xs font-semibold uppercase tracking-wider text-[#7C5B23]">
              Visit Pushpak Pavilion
            </Link>
          </div>
        </div>
        <div className="overflow-hidden rounded-3xl border border-[#E8DFD1] shadow-xl">
          <img src="/images/hero-hotel.jpg" alt={BRAND.name} className="aspect-[4/3] w-full object-cover" />
        </div>
      </div>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { icon: Award, title: 'Heritage Architecture', desc: 'Hand-carved arches, teak interiors, and tranquil reflecting water.' },
          { icon: UtensilsCrossed, title: 'Culinary Craft', desc: 'Slow-simmered gravies, whole spices, and clay-oven artisan breads.' },
          { icon: Heart, title: 'Personal Service', desc: 'Attentive concierge and discreet housekeeping around the clock.' },
          { icon: Sparkles, title: 'Effortless Tech', desc: 'Verified QR dining, real-time order tracking, and direct booking.' },
        ].map((p) => {
          const Icon = p.icon;
          return (
            <div key={p.title} className="rounded-2xl border border-[#E8DFD1] bg-white p-6">
              <Icon className="h-6 w-6 text-[#C8A46B]" />
              <h3 className="mt-4 font-serif text-xl font-semibold text-[#14261E]">{p.title}</h3>
              <p className="mt-2 text-sm text-[#666B66]">{p.desc}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
