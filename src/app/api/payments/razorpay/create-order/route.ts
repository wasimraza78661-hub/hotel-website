import { NextRequest, NextResponse } from 'next/server';
import { mutateDb, readDb } from '@/lib/db/store';
import { createRazorpayOrder } from '@/lib/payments/razorpay';
import { generateId } from '@/lib/security';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      entityType: 'order' | 'booking';
      entityId: string;
    };

    if (!body.entityType || !body.entityId) {
      return NextResponse.json({ error: 'entityType and entityId are required' }, { status: 400 });
    }

    const db = await readDb();
    let amountInr = 0;
    let referenceNumber = '';

    if (body.entityType === 'order') {
      const order = db.orders.find((o) => o.id === body.entityId || o.orderNumber === body.entityId);
      if (!order) return NextResponse.json({ error: 'Order not found' }, { status: 404 });
      amountInr = order.totalAmount;
      referenceNumber = order.orderNumber;
    } else {
      const booking = db.bookings.find(
        (b) => b.id === body.entityId || b.bookingReference === body.entityId
      );
      if (!booking) return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
      amountInr = booking.totalAmount;
      referenceNumber = booking.bookingReference;
    }

    const rzp = await createRazorpayOrder({
      amountInr,
      receipt: referenceNumber,
      notes: { entityType: body.entityType, entityId: body.entityId },
    });

    if (!rzp.configured) {
      // Do NOT fake payment success! Report clearly that Razorpay isn't configured yet.
      return NextResponse.json(
        {
          configured: false,
          status: 'pending',
          error: rzp.message,
        },
        { status: 503 }
      );
    }

    await mutateDb((state) => {
      const now = new Date().toISOString();
      state.payments.unshift({
        id: generateId(),
        entityType: body.entityType,
        entityId: body.entityId,
        referenceNumber,
        provider: 'razorpay',
        providerOrderId: rzp.orderId,
        amount: amountInr,
        currency: 'INR',
        status: 'pending',
        refundAmount: 0,
        createdAt: now,
        updatedAt: now,
      });
    });

    return NextResponse.json({
      configured: true,
      orderId: rzp.orderId,
      amountPaise: rzp.amountPaise,
      currency: rzp.currency,
      keyId: rzp.keyId,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to initiate payment' },
      { status: 500 }
    );
  }
}
