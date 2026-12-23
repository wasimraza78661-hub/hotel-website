import { NextRequest, NextResponse } from 'next/server';
import { mutateDb, readDb } from '@/lib/db/store';
import { requireAdmin } from '@/lib/auth';

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }
  const db = await readDb();
  return NextResponse.json({
    notifications: db.notifications.filter((n) => n.isAdminAlert).slice(0, 40),
  });
}

export async function PATCH(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }
  const body = (await req.json().catch(() => ({}))) as { id?: string; markAll?: boolean };
  await mutateDb((db) => {
    for (const n of db.notifications) {
      if (!n.isAdminAlert) continue;
      if (body.markAll || n.id === body.id) {
        n.isRead = true;
      }
    }
  });
  return NextResponse.json({ ok: true });
}
