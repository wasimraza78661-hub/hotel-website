import { NextRequest, NextResponse } from 'next/server';
import { mutateDb, readDb } from '@/lib/db/store';
import { requireAdmin } from '@/lib/auth';
import { generateId } from '@/lib/security';
import { slugify } from '@/lib/utils';

export async function GET() {
  const db = await readDb();
  return NextResponse.json({
    categories: [...db.categories].sort((a, b) => a.sortOrder - b.sortOrder),
  });
}

export async function POST(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized: Admin access required' }, { status: 403 });
  }

  try {
    const body = (await req.json()) as { name?: string; description?: string };
    const name = (body.name || '').trim();
    if (name.length < 2) {
      return NextResponse.json({ error: 'Category name is required' }, { status: 400 });
    }

    const result = await mutateDb((db) => {
      const slug = slugify(name);
      if (db.categories.some((c) => c.slug === slug)) {
        return { error: 'Category already exists' as const };
      }
      const category = {
        id: generateId(),
        name,
        slug,
        description: (body.description || '').trim(),
        imageUrl: '/images/food-curry.jpg',
        sortOrder: db.categories.length + 1,
        isActive: true,
      };
      db.categories.push(category);
      return { category };
    });

    if ('error' in result) {
      return NextResponse.json({ error: result.error }, { status: 409 });
    }
    return NextResponse.json({ category: result.category }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Unable to create category' }, { status: 500 });
  }
}
