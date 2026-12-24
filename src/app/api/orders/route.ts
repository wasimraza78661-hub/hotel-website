import { NextRequest, NextResponse } from 'next/server';
import { mutateDb, readDb } from '@/lib/db/store';
import {
  getOrderAccessTokens,
  getQrSessionCookie,
  getSession,
  isAdminRole,
  rememberOrderAccessToken,
} from '@/lib/auth';
import { orderCreateSchema } from '@/lib/validation';
import {
  generateId,
  generateOpaqueToken,
  generateReference,
  hashToken,
  verifyTokenHash,
} from '@/lib/security';
import { dispatchNotification } from '@/lib/notifications';
import { emitEvent } from '@/lib/db/events';
import type { Order, OrderItem, OrderType } from '@/types';

export async function GET(req: NextRequest) {
  const session = await getSession();
  const db = await readDb();
  const sp = req.nextUrl.searchParams;

  // Admin gets full order feed with filters
  if (session && isAdminRole(session.role)) {
    const type = sp.get('type'); // QR_ROOM | QR_TABLE | DELIVERY
    const status = sp.get('status');
    const q = sp.get('q')?.trim().toLowerCase();

    let orders = [...db.orders];
    if (type && type !== 'all') orders = orders.filter((o) => o.orderType === type);
    if (status && status !== 'all') orders = orders.filter((o) => o.status === status);
    if (q) {
      orders = orders.filter(
        (o) =>
          o.orderNumber.toLowerCase().includes(q) ||
          (o.roomNumber || '').toLowerCase().includes(q) ||
          (o.tableNumber || '').toLowerCase().includes(q) ||
          (o.customerName || '').toLowerCase().includes(q) ||
          (o.deliveryAddress || '').toLowerCase().includes(q)
      );
    }

    orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return NextResponse.json({
      orders: orders.map(({ accessTokenHash: _omit, ...rest }) => rest),
    });
  }

  // Non-admin customers: return strictly orders they own OR hold valid access token cookies for
  const tokenMap = await getOrderAccessTokens();
  const ownedOrders = db.orders.filter((order) => {
    if (session && order.userId === session.userId) return true;
    const savedToken = tokenMap[order.orderNumber];
    if (savedToken && verifyTokenHash(savedToken, order.accessTokenHash)) return true;
    return false;
  });

  ownedOrders.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return NextResponse.json({
    orders: ownedOrders.map(({ accessTokenHash: _omit, ...rest }) => rest),
  });
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    const body = await req.json();
    const parsed = orderCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid order request' },
        { status: 400 }
      );
    }

    const input = parsed.data;
    let verifiedQr: Awaited<ReturnType<typeof getQrSessionCookie>> = null;

    if (input.mode === 'qr') {
      // CRITICAL SECURITY: Never accept manually supplied roomNumber or tableNumber from request body!
      // Only trust the server-signed HttpOnly cookie created by /qr/[token] -> /api/qr/validate.
      verifiedQr = await getQrSessionCookie();
      if (!verifiedQr) {
        return NextResponse.json(
          {
            error:
              'No verified room or table QR session found. Please scan the QR code in your room or on your table again.',
          },
          { status: 403 }
        );
      }
      if (!input.confirmLocation) {
        return NextResponse.json(
          { error: 'Please confirm your automatically detected room or table location.' },
          { status: 400 }
        );
      }
    } else {
      // External DELIVERY validation
      if (!input.customerName || input.customerName.trim().length < 2) {
        return NextResponse.json({ error: 'Full name is required for delivery orders.' }, { status: 400 });
      }
      if (!input.customerPhone || input.customerPhone.trim().length < 8) {
        return NextResponse.json({ error: 'Valid mobile number is required for delivery orders.' }, { status: 400 });
      }
      if (!input.deliveryAddress || input.deliveryAddress.trim().length < 10) {
        return NextResponse.json({ error: 'Complete delivery address is required.' }, { status: 400 });
      }
    }

    const accessToken = generateOpaqueToken(20);

    const result = await mutateDb((db) => {
      // Re-verify QR code is STILL active in database (prevents stale cookie replay after deactivation)
      let orderType: OrderType = 'DELIVERY';
      let qrRecordId: string | null = null;
      let roomId: string | null = null;
      let roomNumber: string | null = null;
      let tableId: string | null = null;
      let tableNumber: string | null = null;

      if (input.mode === 'qr' && verifiedQr) {
        const qr = db.qrCodes.find((q) => q.id === verifiedQr.qrCodeId);
        if (!qr || !qr.isActive) {
          return {
            error: 'This QR code has been deactivated. Please contact hotel staff.' as const,
            status: 403,
          };
        }
        if (qr.targetType === 'room') {
          const room = db.rooms.find((r) => r.id === qr.roomId && !r.isArchived);
          if (!room) {
            return { error: 'Referenced room is no longer active.' as const, status: 403 };
          }
          orderType = 'QR_ROOM';
          qrRecordId = qr.id;
          roomId = room.id;
          roomNumber = room.roomNumber;
        } else {
          const table = db.tables.find((t) => t.id === qr.tableId && t.isActive);
          if (!table) {
            return { error: 'Referenced table is currently inactive.' as const, status: 403 };
          }
          orderType = 'QR_TABLE';
          qrRecordId = qr.id;
          tableId = table.id;
          tableNumber = table.tableNumber;
        }
      }

      if (input.paymentMethod === 'cash' && !db.settings.cashPaymentEnabled) {
        return { error: 'Cash payments are currently disabled by the restaurant.' as const, status: 400 };
      }

      // Authoritative server-side price and availability validation
      const orderId = generateId();
      const orderItems: OrderItem[] = [];
      let subtotal = 0;

      for (const reqItem of input.items) {
        const dish = db.foodItems.find((f) => f.id === reqItem.foodItemId);
        if (!dish) {
          return { error: 'One or more dishes in your cart no longer exist.' as const, status: 400 };
        }
        if (!dish.isAvailable) {
          return {
            error: `"${dish.name}" is currently sold out. Please remove it from your cart.` as const,
            status: 409,
          };
        }
        const totalPrice = dish.price * reqItem.quantity;
        subtotal += totalPrice;
        orderItems.push({
          id: generateId(),
          orderId,
          foodItemId: dish.id,
          name: dish.name,
          imageUrl: dish.images[0]?.url,
          isVeg: dish.isVeg,
          unitPrice: dish.price,
          quantity: reqItem.quantity,
          totalPrice,
        });
      }

      let discountAmount = 0;
      let appliedCoupon: string | null = null;
      if (input.couponCode) {
        const code = input.couponCode.toUpperCase();
        const coupon = db.coupons.find(
          (c) =>
            c.code.toUpperCase() === code &&
            c.isActive &&
            (c.appliesTo === 'all' || c.appliesTo === 'food')
        );
        if (!coupon) {
          return { error: `Coupon "${code}" is invalid.` as const, status: 400 };
        }
        const nowIso = new Date().toISOString();
        if (nowIso < coupon.validFrom || nowIso > coupon.validUntil) {
          return { error: `Coupon "${code}" has expired.` as const, status: 400 };
        }
        if (subtotal < coupon.minOrderAmount) {
          return {
            error: `Coupon "${code}" requires a minimum subtotal of ₹${coupon.minOrderAmount}.` as const,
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

      const afterDiscount = Math.max(0, subtotal - discountAmount);
      const taxAmount = Math.round((afterDiscount * db.settings.taxRateFood) / 100);
      const serviceCharge =
        orderType === 'DELIVERY'
          ? 0
          : Math.round((afterDiscount * db.settings.serviceChargePercent) / 100);
      const deliveryFee =
        orderType === 'DELIVERY' && subtotal < db.settings.freeDeliveryThreshold
          ? db.settings.deliveryFee
          : 0;
      const totalAmount = afterDiscount + taxAmount + serviceCharge + deliveryFee;

      const now = new Date().toISOString();
      const orderNumber = generateReference('ORD');

      const order: Order = {
        id: orderId,
        orderNumber,
        orderType,
        status: 'New',
        userId: session?.userId ?? null,
        qrCodeId: qrRecordId,
        roomId,
        roomNumber,
        tableId,
        tableNumber,
        customerName: orderType === 'DELIVERY' ? input.customerName!.trim() : null,
        customerPhone: orderType === 'DELIVERY' ? input.customerPhone!.trim() : null,
        deliveryAddress: orderType === 'DELIVERY' ? input.deliveryAddress!.trim() : null,
        deliveryInstructions: orderType === 'DELIVERY' ? input.deliveryInstructions?.trim() || null : null,
        items: orderItems,
        subtotal,
        taxAmount,
        serviceCharge,
        deliveryFee,
        discountAmount,
        totalAmount,
        couponCode: appliedCoupon,
        paymentMethod: input.paymentMethod,
        paymentStatus:
          input.paymentMethod === 'cash'
            ? orderType === 'DELIVERY'
              ? 'cash_on_delivery'
              : 'pay_at_hotel'
            : 'pending',
        accessTokenHash: hashToken(accessToken),
        notes: input.notes?.trim() || null,
        version: 1,
        createdAt: now,
        updatedAt: now,
      };

      db.orders.unshift(order);
      db.statusHistory.unshift({
        id: generateId(),
        entityType: 'order',
        entityId: order.id,
        fromStatus: null,
        toStatus: 'New',
        changedBy: session?.userId ?? null,
        changedByName:
          orderType === 'QR_ROOM'
            ? `Room ${roomNumber} QR`
            : orderType === 'QR_TABLE'
            ? `Table ${tableNumber} QR`
            : input.customerName!,
        note:
          orderType === 'DELIVERY'
            ? 'External delivery order placed'
            : `Order placed via verified ${orderType === 'QR_ROOM' ? `Room ${roomNumber}` : `Table ${tableNumber}`} QR`,
        createdAt: now,
      });

      return { order };
    });

    if ('error' in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    await rememberOrderAccessToken(result.order.orderNumber, accessToken);

    const locationLabel =
      result.order.orderType === 'QR_ROOM'
        ? `Room ${result.order.roomNumber}`
        : result.order.orderType === 'QR_TABLE'
        ? `Table ${result.order.tableNumber}`
        : 'External Delivery';

    await dispatchNotification({
      isAdminAlert: true,
      type: 'order_created',
      title: `New Order · ${locationLabel}`,
      message: `${result.order.orderNumber} (${result.order.items.length} item(s), ₹${result.order.totalAmount}) received.`,
      entityType: 'order',
      entityId: result.order.id,
    }).catch((notifErr: Error) => {
      console.warn('[POST /api/orders] Notification skipped:', notifErr?.message);
    });

    emitEvent({
      type: 'order_created',
      payload: {
        id: result.order.id,
        orderNumber: result.order.orderNumber,
        orderType: result.order.orderType,
        status: result.order.status,
        location: locationLabel,
        totalAmount: result.order.totalAmount,
      },
    });

    const { accessTokenHash: _omit, ...safeOrder } = result.order;
    return NextResponse.json({ order: safeOrder, accessToken }, { status: 201 });
  } catch (err) {
    const msg = (err as Error)?.message || '';
    console.error('[POST /api/orders] Failed:', msg);
    if (msg.includes('RESOURCE_EXHAUSTED') || (err as { code?: number })?.code === 8) {
      return NextResponse.json(
        { error: 'Database daily quota reached temporarily. Please try again shortly.' },
        { status: 503 }
      );
    }
    return NextResponse.json({ error: 'Unable to place order' }, { status: 500 });
  }
}
