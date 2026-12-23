import { NextRequest, NextResponse } from 'next/server';
import { verifyRazorpayWebhookSignature } from '@/lib/payments/razorpay';
import { mutateDb } from '@/lib/db/store';
import { dispatchNotification } from '@/lib/notifications';

export async function POST(req: NextRequest) {
  const signature = req.headers.get('x-razorpay-signature') || '';
  const rawBody = await req.text();

  if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
    return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 401 });
  }

  try {
    const event = JSON.parse(rawBody) as {
      event: string;
      payload?: {
        payment?: {
          entity?: {
            id?: string;
            order_id?: string;
            status?: string;
            error_description?: string;
          };
        };
      };
    };

    const paymentEntity = event.payload?.payment?.entity;
    const providerOrderId = paymentEntity?.order_id;
    if (!providerOrderId) {
      return NextResponse.json({ received: true });
    }

    const updatedRef = await mutateDb((db) => {
      const payment = db.payments.find((p) => p.providerOrderId === providerOrderId);
      if (!payment) return null;

      const now = new Date().toISOString();
      payment.providerPaymentId = paymentEntity.id || payment.providerPaymentId;
      payment.updatedAt = now;

      if (event.event === 'payment.captured') {
        payment.status = 'paid';
        if (payment.entityType === 'order') {
          const order = db.orders.find((o) => o.id === payment.entityId || o.orderNumber === payment.referenceNumber);
          if (order) {
            order.paymentStatus = 'paid';
            order.updatedAt = now;
          }
        } else {
          const booking = db.bookings.find((b) => b.id === payment.entityId || b.bookingReference === payment.referenceNumber);
          if (booking) {
            booking.paymentStatus = 'paid';
            if (booking.status === 'pending') booking.status = 'confirmed';
            booking.updatedAt = now;
          }
        }
      } else if (event.event === 'payment.failed') {
        payment.status = 'failed';
        payment.failureReason = paymentEntity.error_description || 'Payment failed';
      }

      return { reference: payment.referenceNumber, status: payment.status };
    });

    if (updatedRef) {
      await dispatchNotification({
        isAdminAlert: true,
        type: 'payment_update',
        title: `Payment ${updatedRef.status} · ${updatedRef.reference}`,
        message: `Webhook event ${event.event} processed for ${updatedRef.reference}.`,
      });
    }

    return NextResponse.json({ received: true });
  } catch {
    return NextResponse.json({ error: 'Webhook processing error' }, { status: 500 });
  }
}
