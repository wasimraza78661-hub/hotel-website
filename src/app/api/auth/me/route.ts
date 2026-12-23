import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { readDb } from '@/lib/db/store';

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ user: null });
  }

  const db = await readDb();
  const user = db.users.find((u) => u.id === session.userId);
  return NextResponse.json({
    user: {
      id: session.userId,
      email: session.email,
      fullName: user?.fullName || session.fullName,
      phone: user?.phone,
      role: session.role,
    },
  });
}
