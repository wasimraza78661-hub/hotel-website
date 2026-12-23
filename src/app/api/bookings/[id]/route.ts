import { NextRequest, NextResponse } from 'next/server';
import { mutateDb, readDb } from '@/lib/db/store';
import { getSession, isAdminRole, requireAdmin } from '@/lib/auth';
import { bookingStatusPatchSchema } from '@/lib/validation';
import { generateId } from '@/lib/security';
import { dispatchNotification } from '@/lib/notifications';
import { emitEvent } from '@/lib/db/events';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  const db = await readDb();
  const booking = db.bookings.find((b) => b.id === id || b.bookingReference === id);
  if (!booking) {
    return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
  }

  if (!isAdminRole(session.role) && booking.userId !== session.userId && booking.guestEmail.toLowerCase() !== session.email.toLowerCase()) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const history = db.statusHistory.filter((h) => h.entityType === 'booking' && h.entityId === booking.id);
  const { accessTokenHash: _omit, ...safe } = booking;
  return NextResponse.json({ booking: safe, history });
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
    const parsed = bookingStatusPatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid booking status' },
        { status: 400 }
      );
    }

    const result = await mutateDb((db) => {
      const booking = db.bookings.find((b) => b.id === id);
      if (!booking) return { error: 'Booking not found' as const };
      const fromStatus = booking.status;
      booking.status = parsed.data.status;
      booking.updatedAt = new Date().toISOString();

      db.statusHistory.unshift({
        id: generateId(),
        entityType: 'booking',
        entityId: booking.id,
        fromStatus,
        toStatus: parsed.data.status,
        changedBy: admin.userId,
        changedByName: admin.fullName,
        note: parsed.data.note || `Updated to ${parsed.data.status}`,
        createdAt: booking.updatedAt,
      });

      return { booking };
    });

    if ('error' in result) {
      return NextResponse.json({ error: result.error }, { status: 404 });
    }

    await dispatchNotification({
      recipientUserId: result.booking.userId ?? null,
      type: 'booking_status',
      title: `Booking Update · ${result.booking.bookingReference}`,
      message: `Your reservation for ${result.booking.roomName} is now ${result.booking.status.replace('_', ' ')}.`,
      entityType: 'booking',
      entityId: result.booking.id,
      email: result.booking.guestEmail,
    });

    emitEvent({
      type: 'booking_updated',
      payload: {
        id: result.booking.id,
        bookingReference: result.booking.bookingReference,
        status: result.booking.status,
      },
    });

    const { accessTokenHash: _omit, ...safe } = result.booking;
    return NextResponse.json({ booking: safe });
  } catch {
    return NextResponse.json({ error: 'Unable to update booking status' }, { status: 500 });
  }
}
