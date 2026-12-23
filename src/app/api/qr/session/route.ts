import { NextResponse } from 'next/server';
import { clearQrSessionCookie, getQrSessionCookie } from '@/lib/auth';

export async function GET() {
  const qrSession = await getQrSessionCookie();
  return NextResponse.json({ qrSession });
}

export async function DELETE() {
  await clearQrSessionCookie();
  return NextResponse.json({ ok: true });
}
