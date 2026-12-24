import { NextRequest, NextResponse } from 'next/server';
import { loginSchema } from '@/lib/validation';
import { readDb } from '@/lib/db/store';
import { verifyPassword } from '@/lib/security';
import { createSessionCookie } from '@/lib/auth';
import { SERVER_CONFIG } from '@/lib/config';
import { getFirebaseAdminAuth, getFirebaseAdminDb } from '@/lib/firebase/admin';
import type { UserRole } from '@/types';

async function verifyFirebasePassword(email: string, password: string): Promise<{ localId: string; email: string } | null> {
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  if (!apiKey) return null;

  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    }
  );
  if (!res.ok) return null;
  const data = (await res.json()) as { localId?: string; email?: string };
  if (!data.localId || !data.email) return null;
  return { localId: data.localId, email: data.email };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid credentials' },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const password = parsed.data.password;

    // 1. Firebase Auth + Firestore profile verification when configured
    if (SERVER_CONFIG.hasFirebase && process.env.NEXT_PUBLIC_FIREBASE_API_KEY) {
      const fbUser = await verifyFirebasePassword(email, password);
      if (!fbUser) {
        return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
      }

      const adminDb = getFirebaseAdminDb();
      const adminAuth = getFirebaseAdminAuth();
      let fullName = email.split('@')[0];
      let role: UserRole = 'customer';
      let phone: string | undefined;
      let isActive = true;

      // Run Firebase Auth + Firestore profile checks in parallel for faster login
      const [authRes, profileRes] = await Promise.all([
        adminAuth
          ? adminAuth.getUser(fbUser.localId).catch((err: Error) => {
              console.warn('[Login] Firebase Auth getUser warning:', err?.message);
              return null;
            })
          : Promise.resolve(null),
        adminDb
          ? adminDb.collection('users').doc(fbUser.localId).get().catch((err: Error) => {
              console.warn('[Login] Firestore profile read skipped:', err?.message);
              return null;
            })
          : Promise.resolve(null),
      ]);

      if (authRes) {
        fullName = authRes.displayName || fullName;
        isActive = !authRes.disabled;
        const claimRole = authRes.customClaims?.role as UserRole | undefined;
        if (claimRole && ['customer', 'staff', 'admin', 'super_admin'].includes(claimRole)) {
          role = claimRole;
        }
      }

      if (isActive && profileRes) {
        if (profileRes.exists) {
          const profile = profileRes.data() as {
            fullName?: string;
            role?: UserRole;
            phone?: string;
            isActive?: boolean;
          };
          fullName = profile.fullName || fullName;
          role = profile.role || role;
          phone = profile.phone;
          isActive = profile.isActive !== false;
        } else if (adminDb) {
          const now = new Date().toISOString();
          await adminDb
            .collection('users')
            .doc(fbUser.localId)
            .set({
              id: fbUser.localId,
              email,
              fullName,
              role,
              isActive: true,
              createdAt: now,
              updatedAt: now,
            })
            .catch((fsErr: Error) => {
              console.warn('[Login] Firestore profile create skipped:', fsErr?.message);
            });
        }
      }

      if (!isActive) {
        return NextResponse.json({ error: 'This account has been deactivated.' }, { status: 403 });
      }

      await createSessionCookie({ id: fbUser.localId, email, fullName, role });
      return NextResponse.json({
        user: { id: fbUser.localId, email, fullName, phone, role },
      });
    }

    // 2. Local JSON Dev fallback when Firebase is not configured
    const db = await readDb();
    const user = db.users.find((u) => u.email.toLowerCase() === email);
    if (!user || !user.isActive || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
    }

    await createSessionCookie({
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
    });

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        phone: user.phone,
        role: user.role,
      },
    });
  } catch {
    return NextResponse.json({ error: 'Unable to process login request' }, { status: 500 });
  }
}
