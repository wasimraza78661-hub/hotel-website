import { NextRequest, NextResponse } from 'next/server';
import { mutateDb, readDb } from '@/lib/db/store';
import { getSession } from '@/lib/auth';
import { generateId } from '@/lib/security';

export async function GET() {
  const db = await readDb();
  return NextResponse.json({
    reviews: db.reviews.filter((r) => r.isPublished),
  });
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    const body = (await req.json()) as {
      guestName?: string;
      guestTitle?: string;
      rating?: number;
      comment?: string;
    };
    const guestName = (body.guestName || session?.fullName || '').trim();
    const comment = (body.comment || '').trim();
    const rating = Math.min(5, Math.max(1, Number(body.rating || 5)));

    if (guestName.length < 2 || comment.length < 10) {
      return NextResponse.json({ error: 'Please share your name and a brief review.' }, { status: 400 });
    }

    const review = await mutateDb((db) => {
      const entry = {
        id: generateId(),
        userId: session?.userId ?? null,
        guestName,
        guestTitle: (body.guestTitle || 'Verified Guest').trim(),
        rating,
        comment,
        targetType: 'hotel' as const,
        isPublished: true,
        createdAt: new Date().toISOString(),
      };
      db.reviews.unshift(entry);
      return entry;
    });

    return NextResponse.json({ review }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Failed to submit review' }, { status: 500 });
  }
}
