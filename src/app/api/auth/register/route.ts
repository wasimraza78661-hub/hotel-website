import { NextRequest, NextResponse } from 'next/server';
import { registerSchema } from '@/lib/validation';
import { mutateDb } from '@/lib/db/store';
import { generateId, hashPassword } from '@/lib/security';
import { createSessionCookie } from '@/lib/auth';
import { SERVER_CONFIG } from '@/lib/config';
import { getFirebaseAdminAuth, getFirebaseAdminDb } from '@/lib/firebase/admin';
import type { StoredUser } from '@/types';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid registration data' },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const { fullName, phone, password } = parsed.data;

    // 1. Firebase Auth + Firestore profile creation when configured
    if (SERVER_CONFIG.hasFirebase) {
      const adminAuth = getFirebaseAdminAuth();
      const adminDb = getFirebaseAdminDb();
      if (adminAuth && adminDb) {
        try {
          const fbUser = await adminAuth.createUser({
            email,
            password,
            displayName: fullName,
          });
          const now = new Date().toISOString();
          await adminDb.collection('users').doc(fbUser.uid).set({
            id: fbUser.uid,
            email,
            fullName,
            phone: phone || null,
            role: 'customer',
            isActive: true,
            createdAt: now,
            updatedAt: now,
          });
          await createSessionCookie({
            id: fbUser.uid,
            email,
            fullName,
            role: 'customer',
          });
          return NextResponse.json(
            { user: { id: fbUser.uid, email, fullName, phone, role: 'customer' } },
            { status: 201 }
          );
        } catch (err: unknown) {
          const code = (err as { code?: string })?.code;
          if (code === 'auth/email-already-exists') {
            return NextResponse.json(
              { error: 'An account with this email already exists' },
              { status: 409 }
            );
          }
          return NextResponse.json({ error: 'Unable to create Firebase account' }, { status: 500 });
        }
      }
    }

    // 2. Local JSON Dev fallback
    const result = await mutateDb((db) => {
      if (db.users.some((u) => u.email.toLowerCase() === email)) {
        return { error: 'An account with this email already exists' as const };
      }

      const now = new Date().toISOString();
      const newUser: StoredUser = {
        id: generateId(),
        email,
        fullName,
        phone,
        role: 'customer',
        isActive: true,
        passwordHash: hashPassword(password),
        createdAt: now,
        updatedAt: now,
      };
      db.users.push(newUser);
      return { user: newUser };
    });

    if ('error' in result) {
      return NextResponse.json({ error: result.error }, { status: 409 });
    }

    await createSessionCookie({
      id: result.user.id,
      email: result.user.email,
      fullName: result.user.fullName,
      role: result.user.role,
    });

    return NextResponse.json(
      {
        user: {
          id: result.user.id,
          email: result.user.email,
          fullName: result.user.fullName,
          phone: result.user.phone,
          role: result.user.role,
        },
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: 'Unable to create account' }, { status: 500 });
  }
}
