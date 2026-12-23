import { NextRequest, NextResponse } from 'next/server';
import { mutateDb } from '@/lib/db/store';
import { requireAdmin } from '@/lib/auth';
import { generateOpaqueToken } from '@/lib/security';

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
    const body = (await req.json()) as { isActive?: boolean; regenerate?: boolean };
    const result = await mutateDb((db) => {
      const qr = db.qrCodes.find((q) => q.id === id);
      if (!qr) return { error: 'QR code not found' as const };
      if (typeof body.isActive === 'boolean') {
        qr.isActive = body.isActive;
      }
      if (body.regenerate) {
        qr.token = generateOpaqueToken(18);
      }
      qr.updatedAt = new Date().toISOString();
      return { qrCode: qr };
    });

    if ('error' in result) {
      return NextResponse.json({ error: result.error }, { status: 404 });
    }
    return NextResponse.json({ qrCode: result.qrCode });
  } catch {
    return NextResponse.json({ error: 'Unable to update QR code' }, { status: 500 });
  }
}
