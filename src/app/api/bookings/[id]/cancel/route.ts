import { NextRequest, NextResponse } from 'next/server';
import { mutateDb } from '@/lib/db/store';
import { getSession, isAdminRole } from '@/lib/auth';
import { generateId } from '@/lib/security';
import { dispatchNotification } from '@/lib/notifications';
import { emitEvent } from '@/lib/db/events';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const session = await getSession();
  let reason = '';
  let emailConfirm = '';

  try {
    const body = (await req.json()) as { reason?: string; email?: string };
    reason = (body.reason || '').trim().slice(0, 400);
    emailConfirm = (body.email || '').trim().toLowerCase();
  } catch {
    // Allow empty body
  }

  const result = await mutateDb((db) => {
    const booking = db.bookings.find((b) => b.id === id || b.bookingReference === id);
    if (!booking) return { error: 'Booking not found' as const, status: 404 };

    const isOwner =
      (session &&
        (isAdminRole(session.role) ||
          booking.userId === session.userId ||
          booking.guestEmail.toLowerCase() === session.email.toLowerCase())) ||
      (emailConfirm && booking.guestEmail.toLowerCase() === emailConfirm);

    if (!isOwner) {
      return { error: 'Not authorized to cancel this booking' as const, status: 403 };
    }

    if (['cancelled', 'rejected', 'checked_out'].includes(booking.status)) {
      return { error: `Booking is already ${booking.status}` as const, status: 409 };
    }

    const fromStatus = booking.status;
    booking.status = 'cancellation_requested';
    booking.cancellationReason = reason || 'Requested by guest';
    booking.updatedAt = new Date().toISOString();

    db.statusHistory.unshift({
      id: generateId(),
      entityType: 'booking',
      entityId: booking.id,
      fromStatus,
      toStatus: 'cancellation_requested',
      changedBy: session?.userId ?? null,
      changedByName: session?.fullName || booking.guestName,
      note: booking.cancellationReason,
      createdAt: booking.updatedAt,
    });

    return { booking };
  });

  if ('error' in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  await dispatchNotification({
    isAdminAlert: true,
    type: 'booking_status',
    title: `Cancellation Request · ${result.booking.bookingReference}`,
    message: `${result.booking.guestName} requested cancellation for Room ${result.booking.roomNumber}. Reason: ${result.booking.cancellationReason}`,
    entityType: 'booking',
    entityId: result.booking.id,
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
}
