import { NextRequest, NextResponse } from 'next/server';
import { mutateDb, readDb } from '@/lib/db/store';
import { requireAdmin } from '@/lib/auth';
import { gallerySchema } from '@/lib/validation';
import { generateId } from '@/lib/security';

export async function GET(req: NextRequest) {
  const db = await readDb();
  const category = req.nextUrl.searchParams.get('category');
  let items = [...db.gallery].sort((a, b) => a.sortOrder - b.sortOrder);
  if (category && category !== 'All') {
    items = items.filter((g) => g.category === category);
  }
  return NextResponse.json({ images: items });
}

export async function POST(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized: Admin access required' }, { status: 403 });
  }
  try {
    const body = await req.json();
    const parsed = gallerySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid gallery image data' },
        { status: 400 }
      );
    }

    const image = await mutateDb((db) => {
      const entry = {
        id: generateId(),
        title: parsed.data.title,
        category: parsed.data.category,
        url: parsed.data.url,
        altText: parsed.data.altText || parsed.data.title,
        sortOrder: db.gallery.length + 1,
        isFeatured: parsed.data.isFeatured,
        createdAt: new Date().toISOString(),
      };
      db.gallery.unshift(entry);
      return entry;
    });

    return NextResponse.json({ image }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Failed to add gallery image' }, { status: 500 });
  }
}
