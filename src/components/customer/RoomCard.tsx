import Link from 'next/link';
import { Users, Maximize2, Star, ArrowUpRight } from 'lucide-react';
import type { Room } from '@/types';
import { formatCurrency } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';

export function RoomCard({
  room,
  availableForDates = true,
  queryParams = '',
}: {
  room: Room;
  availableForDates?: boolean;
  queryParams?: string;
}) {
  const image = room.images.find((i) => i.isPrimary)?.url || room.images[0]?.url || '/images/room-deluxe.jpg';
  const detailHref = `/rooms/${room.slug}${queryParams}`;
  const bookHref = `/booking?room=${room.slug}${queryParams ? '&' + queryParams.slice(1) : ''}`;

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-[#E8DFD1] bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl">
      <Link href={detailHref} className="relative aspect-[4/3] overflow-hidden bg-[#F4EFE6]">
        <img
          src={image}
          alt={room.name}
          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0E1714]/55 via-transparent to-transparent" />
        <div className="absolute left-4 top-4 flex items-center gap-2">
          <Badge tone="gold" className="bg-[#FDFBF7]/95 backdrop-blur-sm">
            {room.category}
          </Badge>
          {!availableForDates && (
            <Badge tone="red" className="bg-red-900/90 text-white border-red-700">
              Booked
            </Badge>
          )}
        </div>
        <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between text-white">
          <span className="inline-flex items-center gap-1 rounded-full bg-black/45 px-2.5 py-1 text-[11px] backdrop-blur-sm">
            <Star className="h-3 w-3 fill-[#DFC496] text-[#DFC496]" />
            {room.rating.toFixed(1)} ({room.reviewCount})
          </span>
          <span className="text-[11px] uppercase tracking-wider text-white/90">
            Room {room.roomNumber}
          </span>
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-6">
        <div className="flex items-start justify-between gap-2">
          <Link href={detailHref}>
            <h3 className="font-serif text-2xl font-semibold text-[#14261E] group-hover:text-[#A68249] transition-colors">
              {room.name}
            </h3>
          </Link>
        </div>

        <p className="mt-2 line-clamp-2 text-sm text-[#666B66] leading-relaxed">
          {room.shortDescription}
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-[#4F5651]">
          <span className="inline-flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 text-[#C8A46B]" />
            Up to {room.maxOccupancy} Guests
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Maximize2 className="h-3.5 w-3.5 text-[#C8A46B]" />
            {room.sizeSqft} sq.ft
          </span>
        </div>

        <div className="mt-5 flex flex-wrap gap-1.5">
          {room.amenities.slice(0, 3).map((amenity) => (
            <span
              key={amenity}
              className="rounded-md bg-[#F4EFE6] px-2 py-0.5 text-[11px] text-[#4F5651]"
            >
              {amenity}
            </span>
          ))}
        </div>

        <div className="mt-auto pt-6 flex items-center justify-between border-t border-[#F4EFE6]">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-[#666B66]">Per Night</p>
            <p className="font-serif text-2xl font-semibold text-[#14261E]">
              {formatCurrency(room.pricePerNight)}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href={detailHref}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E8DFD1] text-[#14261E] hover:border-[#C8A46B] hover:bg-[#F4EFE6] transition-colors"
              aria-label={`View ${room.name}`}
            >
              <ArrowUpRight className="h-4 w-4" />
            </Link>
            <Link
              href={bookHref}
              className="inline-flex items-center rounded-full bg-[#14261E] px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.1em] text-[#FDFBF7] transition hover:bg-[#1D3B2F]"
            >
              Book Now
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
