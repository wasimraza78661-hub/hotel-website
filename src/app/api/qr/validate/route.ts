import { NextRequest, NextResponse } from 'next/server';
import { mutateDb } from '@/lib/db/store';
import { setQrSessionCookie } from '@/lib/auth';
import type { VerifiedQrSession } from '@/types';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { token?: string };
    const token = (body.token || '').trim();
    if (!token || token.length < 8) {
      return NextResponse.json({ valid: false, error: 'Invalid QR token format' }, { status: 400 });
    }

    const result = await mutateDb((db) => {
      const qr = db.qrCodes.find((q) => q.token === token);
      if (!qr) {
        return { valid: false as const, error: 'This QR code is not recognized.' };
      }
      if (!qr.isActive) {
        return { valid: false as const, error: 'This QR code has been deactivated by the hotel.' };
      }

      // Verify target entity is still active
      if (qr.targetType === 'room') {
        const room = db.rooms.find((r) => r.id === qr.roomId && !r.isArchived);
        if (!room) {
          return { valid: false as const, error: 'This room QR code is no longer valid.' };
        }
        qr.scanCount += 1;
        qr.lastScannedAt = new Date().toISOString();
        const session: VerifiedQrSession = {
          qrCodeId: qr.id,
          targetType: 'room',
          locationCode: room.roomNumber,
          label: `Room ${room.roomNumber} · ${room.name}`,
          roomId: room.id,
          tableId: null,
          verifiedAt: qr.lastScannedAt,
        };
        return { valid: true as const, session };
      }

      const table = db.tables.find((t) => t.id === qr.tableId && t.isActive);
      if (!table) {
        return { valid: false as const, error: 'This restaurant table is currently inactive.' };
      }
      qr.scanCount += 1;
      qr.lastScannedAt = new Date().toISOString();
      const session: VerifiedQrSession = {
        qrCodeId: qr.id,
        targetType: 'table',
        locationCode: table.tableNumber,
        label: `Table ${table.tableNumber} · ${table.section}`,
        roomId: null,
        tableId: table.id,
        verifiedAt: qr.lastScannedAt,
      };
      return { valid: true as const, session };
    });

    if (!result.valid) {
      return NextResponse.json({ valid: false, error: result.error }, { status: 404 });
    }

    await setQrSessionCookie(result.session);
    return NextResponse.json({ valid: true, qrSession: result.session });
  } catch {
    return NextResponse.json({ valid: false, error: 'Failed to validate QR code' }, { status: 500 });
  }
}
