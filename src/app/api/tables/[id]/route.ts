import { NextRequest, NextResponse } from 'next/server';
import { mutateDb } from '@/lib/db/store';
import { requireAdmin } from '@/lib/auth';
import { tableSchema } from '@/lib/validation';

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
    const parsed = tableSchema.partial().safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid table update' },
        { status: 400 }
      );
    }

    const result = await mutateDb((db) => {
      const idx = db.tables.findIndex((t) => t.id === id);
      if (idx === -1) return { error: 'Table not found' as const };
      const existing = db.tables[idx];
      const updated = {
        ...existing,
        ...parsed.data,
        tableNumber: parsed.data.tableNumber
          ? parsed.data.tableNumber.toUpperCase()
          : existing.tableNumber,
        updatedAt: new Date().toISOString(),
      };
      db.tables[idx] = updated;

      const qr = db.qrCodes.find((q) => q.tableId === existing.id);
      if (qr) {
        qr.locationCode = updated.tableNumber;
        qr.label = `Table ${updated.tableNumber} · ${updated.section}`;
        qr.isActive = updated.isActive;
        qr.updatedAt = updated.updatedAt;
      }
      return { table: updated };
    });

    if ('error' in result) {
      return NextResponse.json({ error: result.error }, { status: 404 });
    }
    return NextResponse.json({ table: result.table });
  } catch {
    return NextResponse.json({ error: 'Unable to update table' }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized: Admin access required' }, { status: 403 });
  }
  const { id } = await context.params;

  const result = await mutateDb((db) => {
    const idx = db.tables.findIndex((t) => t.id === id);
    if (idx === -1) return { error: 'Table not found' as const };
    db.tables.splice(idx, 1);
    for (const qr of db.qrCodes) {
      if (qr.tableId === id) {
        qr.isActive = false;
        qr.updatedAt = new Date().toISOString();
      }
    }
    return { ok: true };
  });

  if ('error' in result) {
    return NextResponse.json({ error: result.error }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
