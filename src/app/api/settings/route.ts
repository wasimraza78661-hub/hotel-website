import { NextRequest, NextResponse } from 'next/server';
import { mutateDb, readDb } from '@/lib/db/store';
import { requireAdmin } from '@/lib/auth';
import { SERVER_CONFIG } from '@/lib/config';

export async function GET() {
  const db = await readDb();
  return NextResponse.json({
    settings: db.settings,
    integrations: {
      supabaseConfigured: SERVER_CONFIG.hasSupabase,
      razorpayConfigured: SERVER_CONFIG.hasRazorpay,
      demoMode: SERVER_CONFIG.isDemoMode,
    },
  });
}

export async function PATCH(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized: Admin access required' }, { status: 403 });
  }

  try {
    const body = (await req.json()) as Partial<{
      taxRateRooms: number;
      taxRateFood: number;
      serviceChargePercent: number;
      deliveryFee: number;
      freeDeliveryThreshold: number;
      cashPaymentEnabled: boolean;
      onlinePaymentEnabled: boolean;
    }>;

    const updated = await mutateDb((db) => {
      if (typeof body.taxRateRooms === 'number' && body.taxRateRooms >= 0 && body.taxRateRooms <= 50) {
        db.settings.taxRateRooms = body.taxRateRooms;
      }
      if (typeof body.taxRateFood === 'number' && body.taxRateFood >= 0 && body.taxRateFood <= 50) {
        db.settings.taxRateFood = body.taxRateFood;
      }
      if (typeof body.serviceChargePercent === 'number' && body.serviceChargePercent >= 0 && body.serviceChargePercent <= 30) {
        db.settings.serviceChargePercent = body.serviceChargePercent;
      }
      if (typeof body.deliveryFee === 'number' && body.deliveryFee >= 0 && body.deliveryFee <= 1000) {
        db.settings.deliveryFee = body.deliveryFee;
      }
      if (typeof body.freeDeliveryThreshold === 'number' && body.freeDeliveryThreshold >= 0) {
        db.settings.freeDeliveryThreshold = body.freeDeliveryThreshold;
      }
      if (typeof body.cashPaymentEnabled === 'boolean') {
        db.settings.cashPaymentEnabled = body.cashPaymentEnabled;
      }
      if (typeof body.onlinePaymentEnabled === 'boolean') {
        db.settings.onlinePaymentEnabled = body.onlinePaymentEnabled;
      }
      db.settings.updatedAt = new Date().toISOString();
      return db.settings;
    });

    return NextResponse.json({ settings: updated });
  } catch {
    return NextResponse.json({ error: 'Unable to update settings' }, { status: 500 });
  }
}
