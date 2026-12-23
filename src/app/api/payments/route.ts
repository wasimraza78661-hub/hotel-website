import { NextResponse } from 'next/server';
import { readDb } from '@/lib/db/store';
import { requireAdmin } from '@/lib/auth';
import { SERVER_CONFIG } from '@/lib/config';

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized: Admin access required' }, { status: 403 });
  }
  const db = await readDb();
  return NextResponse.json({
    payments: [...db.payments].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    settings: db.settings,
    razorpayConfigured: SERVER_CONFIG.hasRazorpay,
  });
}
