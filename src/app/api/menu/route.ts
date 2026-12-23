import { NextRequest, NextResponse } from 'next/server';
import { mutateDb, readDb } from '@/lib/db/store';
import { requireAdmin } from '@/lib/auth';
import { foodItemSchema } from '@/lib/validation';
import { generateId } from '@/lib/security';
import { slugify } from '@/lib/utils';
import type { FoodItem } from '@/types';

export async function GET(req: NextRequest) {
  const db = await readDb();
  const sp = req.nextUrl.searchParams;
  const categorySlug = sp.get('category');
  const search = sp.get('q')?.trim().toLowerCase();
  const diet = sp.get('diet'); // veg | nonveg
  const popular = sp.get('popular') === 'true';
  const recommended = sp.get('recommended') === 'true';

  const catMap = new Map(db.categories.map((c) => [c.id, c]));

  let items = db.foodItems.map((item) => ({
    ...item,
    categoryName: catMap.get(item.categoryId)?.name || item.categoryName || 'Specials',
  }));

  if (categorySlug && categorySlug !== 'all') {
    items = items.filter((item) => {
      const cat = catMap.get(item.categoryId);
      return cat?.slug === categorySlug || item.categoryId === categorySlug;
    });
  }
  if (search) {
    items = items.filter(
      (i) =>
        i.name.toLowerCase().includes(search) ||
        i.shortDescription.toLowerCase().includes(search) ||
        i.ingredients.some((ing) => ing.toLowerCase().includes(search)) ||
        (i.categoryName || '').toLowerCase().includes(search)
    );
  }
  if (diet === 'veg') items = items.filter((i) => i.isVeg);
  if (diet === 'nonveg') items = items.filter((i) => !i.isVeg);
  if (popular) items = items.filter((i) => i.isPopular);
  if (recommended) items = items.filter((i) => i.isRecommended);

  return NextResponse.json({
    categories: [...db.categories].sort((a, b) => a.sortOrder - b.sortOrder),
    items,
  });
}

export async function POST(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized: Admin access required' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = foodItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid food item data' },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const result = await mutateDb((db) => {
      const category = db.categories.find((c) => c.id === data.categoryId);
      if (!category) return { error: 'Selected category does not exist' as const };

      const id = generateId();
      const now = new Date().toISOString();
      const baseSlug = slugify(data.name) || `dish-${id.slice(0, 6)}`;
      const slug = db.foodItems.some((i) => i.slug === baseSlug)
        ? `${baseSlug}-${id.slice(0, 4)}`
        : baseSlug;

      const item: FoodItem = {
        id,
        categoryId: data.categoryId,
        categoryName: category.name,
        slug,
        name: data.name,
        shortDescription: data.shortDescription,
        description: data.description,
        price: data.price,
        isVeg: data.isVeg,
        isAvailable: data.isAvailable,
        isPopular: data.isPopular,
        isRecommended: data.isRecommended,
        spiceLevel: data.spiceLevel,
        preparationTimeMins: data.preparationTimeMins,
        calories: data.calories ?? undefined,
        allergens: data.allergens,
        ingredients: data.ingredients,
        rating: 4.8,
        reviewCount: 0,
        images: [
          {
            id: generateId(),
            foodItemId: id,
            url: data.imageUrl || '/images/food-curry.jpg',
            altText: data.name,
            sortOrder: 0,
            isPrimary: true,
          },
        ],
        createdAt: now,
        updatedAt: now,
      };
      db.foodItems.unshift(item);
      return { item };
    });

    if ('error' in result) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    return NextResponse.json({ item: result.item }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Unable to create menu item' }, { status: 500 });
  }
}
