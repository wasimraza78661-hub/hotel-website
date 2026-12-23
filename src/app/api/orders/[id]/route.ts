import { NextRequest, NextResponse } from 'next/server';
import { mutateDb, readDb } from '@/lib/db/store';
import { getOrderAccessTokens, getSession, isAdminRole, requireAdmin } from '@/lib/auth';
import { orderStatusPatchSchema } from '@/lib/validation';
import { generateId, verifyTokenHash } from '@/lib/security';
import { ALLOWED_ORDER_TRANSITIONS } from '@/lib/config';
import { dispatchNotification } from '@/lib/notifications';
import { emitEvent } from '@/lib/db/events';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const session = await getSession();
  const db = await readDb();

  const order = db.orders.find((o) => o.id === id || o.orderNumber === id);
  if (!order) {
    return NextResponse.json({ error: 'Order not found' }, { status: 404 });
  }

  const isAdmin = session && isAdminRole(session.role);
  const isOwner = session && order.userId && order.userId === session.userId;
  const queryToken = req.nextUrl.searchParams.get('token');
  const cookieTokens = await getOrderAccessTokens();
  const candidateToken = queryToken || cookieTokens[order.orderNumber];
  const hasValidToken = Boolean(candidateToken && verifyTokenHash(candidateToken, order.accessTokenHash));

  if (!isAdmin && !isOwner && !hasValidToken) {
    return NextResponse.json(
      { error: 'Unauthorized: You do not have permission to view this order.' },
      { status: 403 }
    );
  }

  const history = db.statusHistory
    .filter((h) => h.entityType === 'order' && h.entityId === order.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const { accessTokenHash: _omit, ...safeOrder } = order;
  return NextResponse.json({ order: safeOrder, history });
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
    const parsed = orderStatusPatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid status update' },
        { status: 400 }
      );
    }

    const result = await mutateDb((db) => {
      const order = db.orders.find((o) => o.id === id || o.orderNumber === id);
      if (!order) return { error: 'Order not found' as const, status: 404 };

      // Optimistic concurrency guard to prevent duplicate kitchen processing
      if (
        typeof parsed.data.expectedVersion === 'number' &&
        order.version !== parsed.data.expectedVersion
      ) {
        return {
          error: 'Order was already updated by another staff member. Refreshing latest status.' as const,
          status: 409,
        };
      }

      if (order.status === parsed.data.status) {
        return { order, unchanged: true };
      }

      const allowed = ALLOWED_ORDER_TRANSITIONS[order.status] || [];
      if (!allowed.includes(parsed.data.status)) {
        return {
          error: `Cannot transition order from "${order.status}" to "${parsed.data.status}".` as const,
          status: 409,
        };
      }

      if (parsed.data.status === 'Out for Delivery' && order.orderType !== 'DELIVERY') {
        return {
          error: 'Out for Delivery status applies only to external delivery orders.' as const,
          status: 400,
        };
      }

      const fromStatus = order.status;
      order.status = parsed.data.status;
      order.version += 1;
      order.updatedAt = new Date().toISOString();

      if (parsed.data.status === 'Delivered' && order.paymentMethod === 'cash') {
        order.paymentStatus = 'paid';
      }

      db.statusHistory.unshift({
        id: generateId(),
        entityType: 'order',
        entityId: order.id,
        fromStatus,
        toStatus: order.status,
        changedBy: admin.userId,
        changedByName: admin.fullName,
        note: parsed.data.note || `Status updated to ${order.status}`,
        createdAt: order.updatedAt,
      });

      return { order, unchanged: false };
    });

    if ('error' in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    if (!result.unchanged) {
      await dispatchNotification({
        recipientUserId: result.order.userId ?? null,
        type: 'order_status',
        title: `Order ${result.order.status} · ${result.order.orderNumber}`,
        message: `Your order status is now ${result.order.status}.`,
        entityType: 'order',
        entityId: result.order.id,
      });

      emitEvent({
        type: 'order_updated',
        payload: {
          id: result.order.id,
          orderNumber: result.order.orderNumber,
          status: result.order.status,
          updatedAt: result.order.updatedAt,
        },
      });
    }

    const { accessTokenHash: _omit, ...safeOrder } = result.order;
    return NextResponse.json({ order: safeOrder });
  } catch {
    return NextResponse.json({ error: 'Unable to update order status' }, { status: 500 });
  }
}
