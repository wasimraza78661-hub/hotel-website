import { NextRequest, NextResponse } from 'next/server';
import { mutateDb, readDb } from '@/lib/db/store';
import { requireAdmin } from '@/lib/auth';
import { generateId, generateOpaqueToken } from '@/lib/security';
import { getQrBaseUrl } from '@/lib/network';

export async function GET(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized: Admin access required' }, { status: 403 });
  }

  const db = await readDb();
  const type = req.nextUrl.searchParams.get('type'); // room | table
  const siteUrl = getQrBaseUrl(req);

  let codes = [...db.qrCodes];
  if (type === 'room' || type === 'table') {
    codes = codes.filter((c) => c.targetType === type);
  }

  const enriched = codes.map((c) => ({
    ...c,
    qrUrl: `${siteUrl}/qr/${c.token}`,
    imageUrl: `/api/qr/image/${c.token}`,
  }));

  return NextResponse.json({ qrCodes: enriched });
}

export async function POST(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized: Admin access required' }, { status: 403 });
  }

  try {
    const body = (await req.json()) as {
      targetType?: 'room' | 'table';
      targetId?: string;
      syncAll?: boolean;
    };

    const result = await mutateDb((db) => {
      const now = new Date().toISOString();
      const created: string[] = [];

      if (body.syncAll) {
        for (const room of db.rooms.filter((r) => !r.isArchived)) {
          if (!db.qrCodes.some((q) => q.roomId === room.id)) {
            const qr = {
              id: generateId(),
              token: generateOpaqueToken(18),
              targetType: 'room' as const,
              roomId: room.id,
              tableId: null,
              label: `Room ${room.roomNumber} · ${room.name}`,
              locationCode: room.roomNumber,
              isActive: true,
              scanCount: 0,
              createdAt: now,
              updatedAt: now,
            };
            db.qrCodes.push(qr);
            created.push(qr.id);
          }
        }
        for (const table of db.tables) {
          if (!db.qrCodes.some((q) => q.tableId === table.id)) {
            const qr = {
              id: generateId(),
              token: generateOpaqueToken(18),
              targetType: 'table' as const,
              roomId: null,
              tableId: table.id,
              label: `Table ${table.tableNumber} · ${table.section}`,
              locationCode: table.tableNumber,
              isActive: table.isActive,
              scanCount: 0,
              createdAt: now,
              updatedAt: now,
            };
            db.qrCodes.push(qr);
            created.push(qr.id);
          }
        }
        return { createdCount: created.length };
      }

      if (body.targetType === 'room' && body.targetId) {
        const room = db.rooms.find((r) => r.id === body.targetId);
        if (!room) return { error: 'Room not found' as const };
        const existing = db.qrCodes.find((q) => q.roomId === room.id);
        if (existing) {
          existing.token = generateOpaqueToken(18);
          existing.isActive = true;
          existing.updatedAt = now;
          return { qrCode: existing };
        }
        const qr = {
          id: generateId(),
          token: generateOpaqueToken(18),
          targetType: 'room' as const,
          roomId: room.id,
          tableId: null,
          label: `Room ${room.roomNumber} · ${room.name}`,
          locationCode: room.roomNumber,
          isActive: true,
          scanCount: 0,
          createdAt: now,
          updatedAt: now,
        };
        db.qrCodes.push(qr);
        return { qrCode: qr };
      }

      if (body.targetType === 'table' && body.targetId) {
        const table = db.tables.find((t) => t.id === body.targetId);
        if (!table) return { error: 'Table not found' as const };
        const existing = db.qrCodes.find((q) => q.tableId === table.id);
        if (existing) {
          existing.token = generateOpaqueToken(18);
          existing.isActive = true;
          existing.updatedAt = now;
          return { qrCode: existing };
        }
        const qr = {
          id: generateId(),
          token: generateOpaqueToken(18),
          targetType: 'table' as const,
          roomId: null,
          tableId: table.id,
          label: `Table ${table.tableNumber} · ${table.section}`,
          locationCode: table.tableNumber,
          isActive: true,
          scanCount: 0,
          createdAt: now,
          updatedAt: now,
        };
        db.qrCodes.push(qr);
        return { qrCode: qr };
      }

      return { error: 'Specify targetType and targetId, or syncAll: true' as const };
    });

    if ('error' in result) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    return NextResponse.json(result, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Unable to generate QR code' }, { status: 500 });
  }
}
