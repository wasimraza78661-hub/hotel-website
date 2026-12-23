import { NextRequest, NextResponse } from 'next/server';
import { readDb } from '@/lib/db/store';
import { couponValidateSchema } from '@/lib/validation';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = couponValidateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { valid: false, error: parsed.error.issues[0]?.message || 'Invalid coupon code' },
        { status: 400 }
      );
    }

    const code = parsed.data.code.toUpperCase();
    const { subtotal, scope } = parsed.data;
    const db = await readDb();

    const coupon = db.coupons.find(
      (c) =>
        c.code.toUpperCase() === code &&
        c.isActive &&
        (c.appliesTo === 'all' || c.appliesTo === scope)
    );

    if (!coupon) {
      return NextResponse.json(
        { valid: false, error: `Coupon "${code}" is not valid for this order.` },
        { status: 404 }
      );
    }

    const now = new Date().toISOString();
    if (now < coupon.validFrom || now > coupon.validUntil) {
      return NextResponse.json({ valid: false, error: 'This coupon has expired.' }, { status: 400 });
    }
    if (coupon.usageLimit && coupon.usageCount >= coupon.usageLimit) {
      return NextResponse.json({ valid: false, error: 'This coupon usage limit has been reached.' }, { status: 400 });
    }
    if (subtotal < coupon.minOrderAmount) {
      return NextResponse.json(
        { valid: false, error: `Minimum order value of ₹${coupon.minOrderAmount} required.` },
        { status: 400 }
      );
    }

    let discountAmount =
      coupon.discountType === 'percentage'
        ? Math.round((subtotal * coupon.discountValue) / 100)
        : coupon.discountValue;

    if (coupon.maxDiscountAmount) {
      discountAmount = Math.min(discountAmount, coupon.maxDiscountAmount);
    }
    discountAmount = Math.min(discountAmount, subtotal);

    return NextResponse.json({
      valid: true,
      coupon: {
        code: coupon.code,
        description: coupon.description,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
      },
      discountAmount,
    });
  } catch {
    return NextResponse.json({ valid: false, error: 'Unable to validate coupon' }, { status: 500 });
  }
}
