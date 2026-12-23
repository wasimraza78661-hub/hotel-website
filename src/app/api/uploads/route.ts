import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { requireAdmin } from '@/lib/auth';
import { generateId } from '@/lib/security';
import { SERVER_CONFIG } from '@/lib/config';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';

const ALLOWED_TYPES = new Map([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
]);

const MAX_BYTES = 5 * 1024 * 1024; // 5MB

export async function POST(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized: Admin access required' }, { status: 403 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'No image file provided' }, { status: 400 });
    }
    const ext = ALLOWED_TYPES.get(file.type);
    if (!ext) {
      return NextResponse.json({ error: 'Only JPEG, PNG, and WebP images are allowed' }, { status: 400 });
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: 'Image must be 5MB or smaller' }, { status: 400 });
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const fileName = `${Date.now()}-${generateId().slice(0, 8)}.${ext}`;

    if (SERVER_CONFIG.hasSupabase) {
      const supabase = createSupabaseAdminClient();
      if (supabase) {
        const storagePath = `uploads/${fileName}`;
        const { error } = await supabase.storage
          .from('hotel-media')
          .upload(storagePath, bytes, { contentType: file.type, upsert: false });
        if (!error) {
          const { data } = supabase.storage.from('hotel-media').getPublicUrl(storagePath);
          return NextResponse.json({ url: data.publicUrl }, { status: 201 });
        }
      }
    }

    const uploadDir = path.join(process.cwd(), 'public', 'uploads');
    fs.mkdirSync(uploadDir, { recursive: true });
    fs.writeFileSync(path.join(uploadDir, fileName), bytes);

    return NextResponse.json({ url: `/uploads/${fileName}` }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Unable to upload image' }, { status: 500 });
  }
}
