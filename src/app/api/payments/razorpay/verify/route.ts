import { NextRequest, NextResponse } from 'next/server';
import { verifyRazorpayPaymentSignature } from '@/lib/payments/razorpay';
import { mutateDb } from '@/lib/db/store';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      razorpayOrderId: string;
      razorpayPaymentId: string;
      razorpaySignature: string;
    };

    if (!body.razorpayOrderId || !body.razorpayPaymentId || !body.razorpaySignature) {
      return NextResponse.json({ error: 'Missing payment verification parameters' }, { status: 400 });
    }

    const valid = verifyRazorpayPaymentSignature(body);
    if (!valid) {
      return NextResponse.json(
        { verified: false, error: 'Payment signature verification failed' },
        { status: 400 }
      );
    }

    // Record signature verified — final settlement confirmation happens via signed webhook
    await mutateDb((db) => {
      const payment = db.payments.find((p) => p.providerOrderId === body.razorpayOrderId);
      if (payment) {
        payment.providerPaymentId = body.razorpayPaymentId;
        payment.providerSignature = body.razorpaySignature;
        if (payment.status === 'pending') {
          payment.status = 'authorized';
        }
        payment.updatedAt = new Date().toISOString();
      }
    });

    return NextResponse.json({
      verified: true,
      status: 'authorized',
      note: 'Signature verified server-side. Final paid status is confirmed via Razorpay webhook.',
    });
  } catch {
    return NextResponse.json({ error: 'Verification error' }, { status: 500 });
  }
}
