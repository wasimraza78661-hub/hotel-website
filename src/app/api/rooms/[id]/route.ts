import { NextRequest, NextResponse } from 'next/server';
import { mutateDb, readDb } from '@/lib/db/store';
import { requireAdmin } from '@/lib/auth';
import { roomSchema } from '@/lib/validation';
import { generateId } from '@/lib/security';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const db = await readDb();
  const room = db.rooms.find((r) => (r.id === id || r.slug === id) && !r.isArchived);
  if (!room) {
    return NextResponse.json({ error: 'Room not found' }, { status: 404 });
  }
  const bookedDates = db.bookings
    .filter(
      (b) =>
        b.roomId === room.id &&
        ['pending', 'confirmed', 'checked_in', 'cancellation_requested'].includes(b.status)
    )
    .map((b) => ({ checkIn: b.checkIn, checkOut: b.checkOut, status: b.status }));

  return NextResponse.json({ room, bookedDates });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized: Admin access required' }, { status: 403 });
  }

  const { id } = await context.params;
  try {
    const body = await req.json();
    const parsed = roomSchema.partial().safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid room update' },
        { status: 400 }
      );
    }

    const result = await mutateDb((db) => {
      const idx = db.rooms.findIndex((r) => r.id === id);
      if (idx === -1) return { error: 'Room not found' as const };
      const existing = db.rooms[idx];
      const patch = parsed.data;

      const updated = {
        ...existing,
        ...patch,
        images: patch.images
          ? patch.images.map((img, i) => ({
              id: generateId(),
              roomId: existing.id,
              url: img.url,
              altText: img.altText || existing.name,
              sortOrder: i,
              isPrimary: img.isPrimary || i === 0,
            }))
          : existing.images,
        updatedAt: new Date().toISOString(),
      };
      db.rooms[idx] = updated;

      // Sync linked QR code label if room name or number changed
      const qr = db.qrCodes.find((q) => q.roomId === existing.id);
      if (qr) {
        qr.locationCode = updated.roomNumber;
        qr.label = `Room ${updated.roomNumber} · ${updated.name}`;
        qr.updatedAt = updated.updatedAt;
      }

      return { room: updated };
    });

    if ('error' in result) {
      return NextResponse.json({ error: result.error }, { status: 404 });
    }
    return NextResponse.json({ room: result.room });
  } catch {
    return NextResponse.json({ error: 'Failed to update room' }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized: Admin access required' }, { status: 403 });
  }

  const { id } = await context.params;
  const result = await mutateDb((db) => {
    const room = db.rooms.find((r) => r.id === id);
    if (!room) return { error: 'Room not found' as const, status: 404 };

    const hasActiveBookings = db.bookings.some(
      (b) =>
        b.roomId === id &&
        ['pending', 'confirmed', 'checked_in', 'cancellation_requested'].includes(b.status)
    );
    if (hasActiveBookings) {
      return {
        error: 'Cannot delete room with active or upcoming bookings. Mark it unavailable instead.' as const,
        status: 409,
      };
    }

    // Soft-archive to preserve historical booking integrity
    room.isArchived = true;
    room.isAvailable = false;
    room.updatedAt = new Date().toISOString();
    // Deactivate linked QR code
    for (const qr of db.qrCodes) {
      if (qr.roomId === id) {
        qr.isActive = false;
        qr.updatedAt = room.updatedAt;
      }
    }
    return { ok: true };
  });

  if ('error' in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ ok: true });
}
