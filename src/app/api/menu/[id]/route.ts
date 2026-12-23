import { NextRequest, NextResponse } from 'next/server';
import { mutateDb, readDb } from '@/lib/db/store';
import { requireAdmin } from '@/lib/auth';
import { foodItemSchema } from '@/lib/validation';
import { generateId } from '@/lib/security';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const db = await readDb();
  const item = db.foodItems.find((i) => i.id === id || i.slug === id);
  if (!item) {
    return NextResponse.json({ error: 'Dish not found' }, { status: 404 });
  }
  const category = db.categories.find((c) => c.id === item.categoryId);
  return NextResponse.json({ item: { ...item, categoryName: category?.name || item.categoryName } });
}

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
    const parsed = foodItemSchema.partial().safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid dish update' },
        { status: 400 }
      );
    }

    const result = await mutateDb((db) => {
      const idx = db.foodItems.findIndex((i) => i.id === id);
      if (idx === -1) return { error: 'Dish not found' as const };
      const existing = db.foodItems[idx];
      const patch = parsed.data;
      const category = patch.categoryId
        ? db.categories.find((c) => c.id === patch.categoryId)
        : db.categories.find((c) => c.id === existing.categoryId);

      const updated = {
        ...existing,
        ...patch,
        calories: patch.calories === null ? undefined : patch.calories ?? existing.calories,
        categoryName: category?.name || existing.categoryName,
        images: patch.imageUrl
          ? [
              {
                id: generateId(),
                foodItemId: existing.id,
                url: patch.imageUrl,
                altText: patch.name || existing.name,
                sortOrder: 0,
                isPrimary: true,
              },
            ]
          : existing.images,
        updatedAt: new Date().toISOString(),
      };
      db.foodItems[idx] = updated;
      return { item: updated };
    });

    if ('error' in result) {
      return NextResponse.json({ error: result.error }, { status: 404 });
    }
    return NextResponse.json({ item: result.item });
  } catch {
    return NextResponse.json({ error: 'Failed to update menu item' }, { status: 500 });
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
    const idx = db.foodItems.findIndex((i) => i.id === id);
    if (idx === -1) return { error: 'Dish not found' as const };
    db.foodItems.splice(idx, 1);
    return { ok: true };
  });

  if ('error' in result) {
    return NextResponse.json({ error: result.error }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
