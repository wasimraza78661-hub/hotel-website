import { NextRequest, NextResponse } from 'next/server';
import { mutateDb } from '@/lib/db/store';
import { requireAdmin } from '@/lib/auth';
import { generateId } from '@/lib/security';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized: Admin access required' }, { status: 403 });
  }

  const { id } = await context.params;
  let refundAmount: number | undefined;
  let reason = 'Admin initiated refund';

  try {
    const body = (await req.json()) as { amount?: number; reason?: string };
    refundAmount = body.amount;
    if (body.reason) reason = body.reason.trim().slice(0, 200);
  } catch {
    // Default full refund
  }

  const result = await mutateDb((db) => {
    const payment = db.payments.find((p) => p.id === id);
    if (!payment) return { error: 'Payment record not found' as const, status: 404 };
    if (payment.status !== 'paid' && payment.status !== 'partially_refunded') {
      return { error: 'Only paid transactions can be refunded' as const, status: 409 };
    }

    const amount = refundAmount ?? payment.amount - payment.refundAmount;
    if (amount <= 0 || payment.refundAmount + amount > payment.amount) {
      return { error: 'Invalid refund amount' as const, status: 400 };
    }

    payment.refundAmount += amount;
    payment.status = payment.refundAmount >= payment.amount ? 'refunded' : 'partially_refunded';
    payment.refundReference = `RFD-${Date.now().toString(36).toUpperCase()}`;
    payment.updatedAt = new Date().toISOString();

    db.statusHistory.unshift({
      id: generateId(),
      entityType: 'payment',
      entityId: payment.id,
      fromStatus: 'paid',
      toStatus: payment.status,
      changedBy: admin.userId,
      changedByName: admin.fullName,
      note: `${reason} (₹${amount})`,
      createdAt: payment.updatedAt,
    });

    return { payment };
  });

  if ('error' in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ payment: result.payment });
}
