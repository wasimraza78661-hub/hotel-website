import { NextRequest, NextResponse } from 'next/server';
import { readDb } from '@/lib/db/store';
import { calculateNights, datesOverlap, todayISO } from '@/lib/utils';

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const roomId = sp.get('roomId');
  const checkIn = sp.get('checkIn');
  const checkOut = sp.get('checkOut');
  const guests = Number(sp.get('guests') || '1');

  if (!roomId || !checkIn || !checkOut) {
    return NextResponse.json({ error: 'roomId, checkIn, and checkOut are required' }, { status: 400 });
  }

  if (checkIn < todayISO()) {
    return NextResponse.json({ available: false, reason: 'Check-in date cannot be in the past' });
  }

  const nights = calculateNights(checkIn, checkOut);
  if (nights <= 0) {
    return NextResponse.json({ available: false, reason: 'Check-out date must be after check-in date' });
  }

  const db = await readDb();
  const room = db.rooms.find((r) => (r.id === roomId || r.slug === roomId) && !r.isArchived);
  if (!room) {
    return NextResponse.json({ available: false, reason: 'Room not found' }, { status: 404 });
  }

  if (!room.isAvailable) {
    return NextResponse.json({ available: false, reason: 'This room is temporarily unavailable for maintenance' });
  }

  if (guests > room.maxOccupancy) {
    return NextResponse.json({
      available: false,
      reason: `This room accommodates up to ${room.maxOccupancy} guest(s)`,
    });
  }

  const conflicting = db.bookings.find(
    (b) =>
      b.roomId === room.id &&
      ['pending', 'confirmed', 'checked_in', 'cancellation_requested'].includes(b.status) &&
      datesOverlap(checkIn, checkOut, b.checkIn, b.checkOut)
  );

  if (conflicting) {
    return NextResponse.json({
      available: false,
      reason: `Already reserved from ${conflicting.checkIn} to ${conflicting.checkOut}. Please select different dates or another suite.`,
    });
  }

  const subtotal = room.pricePerNight * nights;
  const taxRate = db.settings.taxRateRooms;
  const taxAmount = Math.round((subtotal * taxRate) / 100);
  const totalAmount = subtotal + taxAmount;

  return NextResponse.json({
    available: true,
    nights,
    pricePerNight: room.pricePerNight,
    subtotal,
    taxRate,
    taxAmount,
    totalAmount,
    maxOccupancy: room.maxOccupancy,
  });
}
