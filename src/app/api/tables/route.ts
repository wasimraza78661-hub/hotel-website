import { NextRequest, NextResponse } from 'next/server';
import { mutateDb, readDb } from '@/lib/db/store';
import { requireAdmin } from '@/lib/auth';
import { tableSchema } from '@/lib/validation';
import { generateId, generateOpaqueToken } from '@/lib/security';

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized: Admin access required' }, { status: 403 });
  }
  const db = await readDb();
  const qrMap = new Map(db.qrCodes.filter((q) => q.tableId).map((q) => [q.tableId, q]));
  const tables = db.tables.map((t) => ({ ...t, qrCode: qrMap.get(t.id) || null }));
  return NextResponse.json({ tables });
}

export async function POST(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized: Admin access required' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = tableSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid table details' },
        { status: 400 }
      );
    }

    const result = await mutateDb((db) => {
      const num = parsed.data.tableNumber.toUpperCase();
      if (db.tables.some((t) => t.tableNumber.toUpperCase() === num)) {
        return { error: `Table ${num} already exists` as const };
      }

      const now = new Date().toISOString();
      const table = {
        id: generateId(),
        tableNumber: num,
        name: parsed.data.name,
        capacity: parsed.data.capacity,
        section: parsed.data.section,
        isActive: parsed.data.isActive,
        createdAt: now,
        updatedAt: now,
      };
      db.tables.push(table);

      const qrCode = {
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
      db.qrCodes.push(qrCode);

      return { table, qrCode };
    });

    if ('error' in result) {
      return NextResponse.json({ error: result.error }, { status: 409 });
    }
    return NextResponse.json(result, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Unable to create table' }, { status: 500 });
  }
}
