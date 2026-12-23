import { NextRequest, NextResponse } from 'next/server';
import { mutateDb, readDb } from '@/lib/db/store';
import { requireAdmin } from '@/lib/auth';
import { roomSchema } from '@/lib/validation';
import { generateId, generateOpaqueToken } from '@/lib/security';
import { datesOverlap, slugify } from '@/lib/utils';
import type { Room } from '@/types';

const ACTIVE_BOOKING_STATUSES = new Set([
  'pending',
  'confirmed',
  'checked_in',
  'cancellation_requested',
]);

export async function GET(req: NextRequest) {
  try {
    const db = await readDb();
    const sp = req.nextUrl.searchParams;
    const category = sp.get('category');
    const search = sp.get('q')?.trim().toLowerCase();
    const guests = sp.get('guests') ? Number(sp.get('guests')) : null;
    const sort = sp.get('sort');
    const checkIn = sp.get('checkIn');
    const checkOut = sp.get('checkOut');
    const includeArchived = sp.get('includeArchived') === 'true';

    let list = db.rooms.filter((r) => includeArchived || !r.isArchived);

    if (category && category !== 'All') {
      list = list.filter((r) => r.category.toLowerCase() === category.toLowerCase());
    }
    if (search) {
      list = list.filter(
        (r) =>
          r.name.toLowerCase().includes(search) ||
          r.shortDescription.toLowerCase().includes(search) ||
          r.category.toLowerCase().includes(search) ||
          r.amenities.some((a) => a.toLowerCase().includes(search))
      );
    }
    if (guests && Number.isFinite(guests) && guests > 0) {
      list = list.filter((r) => r.maxOccupancy >= guests);
    }

    const withAvailability = list.map((room) => {
      let availableForDates = room.isAvailable;
      if (availableForDates && checkIn && checkOut && checkOut > checkIn) {
        const conflict = db.bookings.some(
          (b) =>
            b.roomId === room.id &&
            ACTIVE_BOOKING_STATUSES.has(b.status) &&
            datesOverlap(checkIn, checkOut, b.checkIn, b.checkOut)
        );
        availableForDates = !conflict;
      }
      return { ...room, availableForDates };
    });

    if (sort === 'price_asc') {
      withAvailability.sort((a, b) => a.pricePerNight - b.pricePerNight);
    } else if (sort === 'price_desc') {
      withAvailability.sort((a, b) => b.pricePerNight - a.pricePerNight);
    } else if (sort === 'rating') {
      withAvailability.sort((a, b) => b.rating - a.rating);
    }

    return NextResponse.json({ rooms: withAvailability });
  } catch {
    return NextResponse.json({ error: 'Failed to load rooms' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized: Admin access required' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = roomSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid room data' },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const result = await mutateDb((db) => {
      if (db.rooms.some((r) => !r.isArchived && r.roomNumber === data.roomNumber)) {
        return { error: `Room number ${data.roomNumber} already exists` as const };
      }

      const roomId = generateId();
      const now = new Date().toISOString();
      const baseSlug = slugify(data.name) || `room-${data.roomNumber}`;
      const slug = db.rooms.some((r) => r.slug === baseSlug)
        ? `${baseSlug}-${data.roomNumber}`
        : baseSlug;

      const room: Room = {
        id: roomId,
        slug,
        roomNumber: data.roomNumber,
        name: data.name,
        category: data.category,
        shortDescription: data.shortDescription,
        description: data.description,
        pricePerNight: data.pricePerNight,
        maxOccupancy: data.maxOccupancy,
        bedType: data.bedType,
        sizeSqft: data.sizeSqft,
        floor: data.floor,
        viewType: data.viewType,
        amenities: data.amenities,
        isAvailable: data.isAvailable,
        isFeatured: data.isFeatured,
        isArchived: false,
        rating: 4.8,
        reviewCount: 0,
        images: (data.images.length > 0
          ? data.images
          : [{ url: '/images/room-deluxe.jpg', altText: data.name, isPrimary: true }]
        ).map((img, i) => ({
          id: generateId(),
          roomId,
          url: img.url,
          altText: img.altText || data.name,
          sortOrder: i,
          isPrimary: img.isPrimary || i === 0,
        })),
        createdAt: now,
        updatedAt: now,
      };

      db.rooms.push(room);

      // Automatically provision a unique secure QR code for the new room
      db.qrCodes.push({
        id: generateId(),
        token: generateOpaqueToken(18),
        targetType: 'room',
        roomId: room.id,
        tableId: null,
        label: `Room ${room.roomNumber} · ${room.name}`,
        locationCode: room.roomNumber,
        isActive: true,
        scanCount: 0,
        createdAt: now,
        updatedAt: now,
      });

      return { room };
    });

    if ('error' in result) {
      return NextResponse.json({ error: result.error }, { status: 409 });
    }

    return NextResponse.json({ room: result.room }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Unable to create room' }, { status: 500 });
  }
}
