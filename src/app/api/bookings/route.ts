import { NextRequest, NextResponse } from 'next/server';
import { mutateDb, readDb } from '@/lib/db/store';
import { getSession, isAdminRole } from '@/lib/auth';
import { bookingCreateSchema } from '@/lib/validation';
import { generateId, generateOpaqueToken, generateReference, hashToken } from '@/lib/security';
import { calculateNights, datesOverlap, todayISO } from '@/lib/utils';
import { dispatchNotification } from '@/lib/notifications';
import { emitEvent } from '@/lib/db/events';
import type { RoomBooking } from '@/types';

const ACTIVE_BOOKING_STATUSES = new Set([
  'pending',
  'confirmed',
  'checked_in',
  'cancellation_requested',
]);

export async function GET(req: NextRequest) {
  const session = await getSession();
  const sp = req.nextUrl.searchParams;
  const refLookup = sp.get('reference')?.trim().toUpperCase();
  const emailLookup = sp.get('email')?.trim().toLowerCase();

  const db = await readDb();

  if (session && isAdminRole(session.role)) {
    const status = sp.get('status');
    const q = sp.get('q')?.trim().toLowerCase();
    const from = sp.get('from');
    const to = sp.get('to');

    let bookings = [...db.bookings];
    if (status && status !== 'all') bookings = bookings.filter((b) => b.status === status);
    if (q) {
      bookings = bookings.filter(
        (b) =>
          b.bookingReference.toLowerCase().includes(q) ||
          b.guestName.toLowerCase().includes(q) ||
          b.guestEmail.toLowerCase().includes(q) ||
          b.roomName.toLowerCase().includes(q) ||
          b.roomNumber.toLowerCase().includes(q)
      );
    }
    if (from) bookings = bookings.filter((b) => b.checkIn >= from);
    if (to) bookings = bookings.filter((b) => b.checkOut <= to);

    bookings.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return NextResponse.json({
      bookings: bookings.map(({ accessTokenHash: _omit, ...rest }) => rest),
    });
  }

  // Authenticated customer sees strictly their own bookings
  if (session) {
    const own = db.bookings
      .filter((b) => b.userId === session.userId || b.guestEmail.toLowerCase() === session.email.toLowerCase())
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(({ accessTokenHash: _omit, ...rest }) => rest);
    return NextResponse.json({ bookings: own });
  }

  // Guest lookup requires exact booking reference AND email match
  if (refLookup && emailLookup) {
    const match = db.bookings.find(
      (b) =>
        b.bookingReference.toUpperCase() === refLookup &&
        b.guestEmail.toLowerCase() === emailLookup
    );
    if (!match) {
      return NextResponse.json({ error: 'No booking found matching that reference and email' }, { status: 404 });
    }
    const { accessTokenHash: _omit, ...safe } = match;
    return NextResponse.json({ bookings: [safe] });
  }

  return NextResponse.json({ bookings: [], requiresAuth: true });
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    const body = await req.json();
    const parsed = bookingCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid booking details' },
        { status: 400 }
      );
    }

    const input = parsed.data;
    if (input.checkIn < todayISO()) {
      return NextResponse.json({ error: 'Check-in date cannot be in the past' }, { status: 400 });
    }

    const nights = calculateNights(input.checkIn, input.checkOut);
    if (nights <= 0) {
      return NextResponse.json({ error: 'Check-out date must be after check-in date' }, { status: 400 });
    }
    if (nights > 60) {
      return NextResponse.json({ error: 'Maximum online booking duration is 60 nights' }, { status: 400 });
    }

    const accessToken = generateOpaqueToken(20);

    const result = await mutateDb((db) => {
      const room = db.rooms.find(
        (r) => (r.id === input.roomId || r.slug === input.roomId) && !r.isArchived
      );
      if (!room) return { error: 'Selected room does not exist' as const, status: 404 };
      if (!room.isAvailable) {
        return { error: 'This room is currently unavailable for booking' as const, status: 409 };
      }
      if (input.guests > room.maxOccupancy) {
        return {
          error: `Selected room supports a maximum of ${room.maxOccupancy} guest(s)` as const,
          status: 400,
        };
      }

      // Server-side overlapping reservation prevention
      const conflict = db.bookings.find(
        (b) =>
          b.roomId === room.id &&
          ACTIVE_BOOKING_STATUSES.has(b.status) &&
          datesOverlap(input.checkIn, input.checkOut, b.checkIn, b.checkOut)
      );
      if (conflict) {
        return {
          error: `Room ${room.roomNumber} is already reserved between ${conflict.checkIn} and ${conflict.checkOut}. Please pick different dates.` as const,
          status: 409,
        };
      }

      const subtotal = room.pricePerNight * nights;
      let discountAmount = 0;
      let appliedCoupon: string | null = null;

      if (input.couponCode) {
        const code = input.couponCode.toUpperCase();
        const coupon = db.coupons.find(
          (c) => c.code.toUpperCase() === code && c.isActive && (c.appliesTo === 'all' || c.appliesTo === 'room')
        );
        if (!coupon) {
          return { error: `Coupon "${code}" is invalid or not applicable to room stays` as const, status: 400 };
        }
        const nowIso = new Date().toISOString();
        if (nowIso < coupon.validFrom || nowIso > coupon.validUntil) {
          return { error: `Coupon "${code}" has expired` as const, status: 400 };
        }
        if (subtotal < coupon.minOrderAmount) {
          return {
            error: `Coupon "${code}" requires a minimum room subtotal of ₹${coupon.minOrderAmount}` as const,
            status: 400,
          };
        }
        discountAmount =
          coupon.discountType === 'percentage'
            ? Math.round((subtotal * coupon.discountValue) / 100)
            : coupon.discountValue;
        if (coupon.maxDiscountAmount) {
          discountAmount = Math.min(discountAmount, coupon.maxDiscountAmount);
        }
        discountAmount = Math.min(discountAmount, subtotal);
        coupon.usageCount += 1;
        appliedCoupon = coupon.code;
      }

      const taxableAmount = Math.max(0, subtotal - discountAmount);
      const taxAmount = Math.round((taxableAmount * db.settings.taxRateRooms) / 100);
      const totalAmount = taxableAmount + taxAmount;

      const now = new Date().toISOString();
      const bookingId = generateId();
      const bookingReference = generateReference('GBHP');
      const primaryImg = room.images.find((i) => i.isPrimary)?.url || room.images[0]?.url;

      const booking: RoomBooking = {
        id: bookingId,
        bookingReference,
        roomId: room.id,
        roomName: room.name,
        roomNumber: room.roomNumber,
        roomImage: primaryImg,
        userId: session?.userId ?? null,
        guestName: input.guestName,
        guestEmail: input.guestEmail,
        guestPhone: input.guestPhone,
        checkIn: input.checkIn,
        checkOut: input.checkOut,
        guests: input.guests,
        nights,
        pricePerNight: room.pricePerNight,
        subtotal,
        taxAmount,
        discountAmount,
        totalAmount,
        couponCode: appliedCoupon,
        specialRequests: input.specialRequests || null,
        // Never mark online payments as paid or confirmed on creation without verified webhook
        status: input.paymentMethod === 'pay_at_hotel' ? 'confirmed' : 'pending',
        paymentStatus: input.paymentMethod === 'pay_at_hotel' ? 'pay_at_hotel' : 'pending',
        paymentMethod: input.paymentMethod,
        accessTokenHash: hashToken(accessToken),
        createdAt: now,
        updatedAt: now,
      };

      db.bookings.unshift(booking);
      db.statusHistory.unshift({
        id: generateId(),
        entityType: 'booking',
        entityId: bookingId,
        fromStatus: null,
        toStatus: booking.status,
        changedBy: session?.userId ?? null,
        changedByName: input.guestName,
        note: `Booking created (${input.paymentMethod === 'pay_at_hotel' ? 'Pay at Hotel' : 'Awaiting online payment verification'})`,
        createdAt: now,
      });

      return { booking };
    });

    if ('error' in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    const { accessTokenHash: _omit, ...safeBooking } = result.booking;

    await Promise.allSettled([
      dispatchNotification({
        recipientUserId: session?.userId ?? null,
        type: 'booking_created',
        title: `Booking ${safeBooking.status === 'confirmed' ? 'Confirmed' : 'Received'} · ${safeBooking.bookingReference}`,
        message: `${safeBooking.guestName}, your reservation for ${safeBooking.roomName} (${safeBooking.checkIn} to ${safeBooking.checkOut}) has been recorded.`,
        entityType: 'booking',
        entityId: safeBooking.id,
        email: safeBooking.guestEmail,
      }),
      dispatchNotification({
        isAdminAlert: true,
        type: 'booking_created',
        title: `New Booking · Room ${safeBooking.roomNumber}`,
        message: `${safeBooking.guestName} reserved ${safeBooking.roomName} for ${safeBooking.nights} night(s) (${safeBooking.bookingReference}).`,
        entityType: 'booking',
        entityId: safeBooking.id,
      }),
    ]);

    emitEvent({
      type: 'booking_created',
      payload: {
        id: safeBooking.id,
        bookingReference: safeBooking.bookingReference,
        status: safeBooking.status,
      },
    });

    return NextResponse.json(
      { booking: safeBooking, accessToken },
      { status: 201 }
    );
  } catch (err) {
    const msg = (err as Error)?.message || '';
    console.error('[POST /api/bookings] Failed:', msg);
    if (msg.includes('RESOURCE_EXHAUSTED') || (err as { code?: number })?.code === 8) {
      return NextResponse.json(
        { error: 'Database daily quota reached temporarily. Please try again shortly.' },
        { status: 503 }
      );
    }
    return NextResponse.json({ error: 'Unable to create booking' }, { status: 500 });
  }
}
