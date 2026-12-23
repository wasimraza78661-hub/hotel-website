import { NextRequest, NextResponse } from 'next/server';
import { mutateDb } from '@/lib/db/store';
import { requireAdmin } from '@/lib/auth';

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
    const idx = db.gallery.findIndex((g) => g.id === id);
    if (idx === -1) return { error: 'Image not found' as const };
    db.gallery.splice(idx, 1);
    return { ok: true };
  });

  if ('error' in result) {
    return NextResponse.json({ error: result.error }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
