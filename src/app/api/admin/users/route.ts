import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireSuperAdmin } from '@/lib/auth';
import { mutateDb, readDb } from '@/lib/db/store';
import { getFirebaseAdminAuth, getFirebaseAdminDb, isFirebaseAdminConfigured } from '@/lib/firebase/admin';
import { generateId, hashPassword } from '@/lib/security';
import type { UserRole } from '@/types';

const ROLE_VALUES = ['customer', 'staff', 'admin', 'super_admin'] as const;

const createUserSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  fullName: z.string().trim().min(2, 'Full name is required').max(100),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  role: z.enum(ROLE_VALUES),
  phone: z.string().trim().max(30).optional(),
});

interface ManagedUserRow {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

const ROLE_ORDER: Record<UserRole, number> = {
  super_admin: 0,
  admin: 1,
  staff: 2,
  customer: 3,
};

export async function GET() {
  const owner = await requireSuperAdmin();
  if (!owner) {
    return NextResponse.json(
      { error: 'Forbidden: Super Admin access required to manage roles' },
      { status: 403 }
    );
  }

  const byId = new Map<string, ManagedUserRow>();

  if (isFirebaseAdminConfigured()) {
    const adminAuth = getFirebaseAdminAuth();
    const adminDb = getFirebaseAdminDb();

    if (adminDb) {
      try {
        const snap = await adminDb.collection('users').get();
        for (const doc of snap.docs) {
          const d = doc.data() as Partial<ManagedUserRow>;
          byId.set(doc.id, {
            id: doc.id,
            email: (d.email || '').toLowerCase(),
            fullName: d.fullName || (d.email || 'User').split('@')[0],
            phone: d.phone || '',
            role: ROLE_VALUES.includes(d.role as UserRole) ? (d.role as UserRole) : 'customer',
            isActive: d.isActive !== false,
            createdAt: d.createdAt || new Date().toISOString(),
            updatedAt: d.updatedAt || d.createdAt || new Date().toISOString(),
          });
        }
      } catch (fsErr) {
        console.warn('[AdminUsers] Firestore users read skipped, falling back to Firebase Auth:', (fsErr as Error)?.message);
      }
    }

    // Include Firebase Auth accounts that have not yet logged in / created a Firestore profile
    if (adminAuth) {
      let pageToken: string | undefined;
      do {
        const list = await adminAuth.listUsers(1000, pageToken);
        for (const u of list.users) {
          const email = (u.email || '').toLowerCase();
          if (!email) continue;
          const existing = byId.get(u.uid);
          const createdIso = u.metadata.creationTime
            ? new Date(u.metadata.creationTime).toISOString()
            : new Date().toISOString();
          if (!existing) {
            const claimRole = u.customClaims?.role as UserRole | undefined;
            byId.set(u.uid, {
              id: u.uid,
              email,
              fullName: u.displayName || email.split('@')[0],
              phone: u.phoneNumber || '',
              role: claimRole && ROLE_VALUES.includes(claimRole) ? claimRole : 'customer',
              isActive: !u.disabled,
              createdAt: createdIso,
              updatedAt: createdIso,
            });
          } else {
            existing.email = email;
            existing.isActive = existing.isActive && !u.disabled;
          }
        }
        pageToken = list.pageToken;
      } while (pageToken);
    }
  } else {
    const db = await readDb();
    for (const u of db.users) {
      byId.set(u.id, {
        id: u.id,
        email: u.email.toLowerCase(),
        fullName: u.fullName,
        phone: u.phone || '',
        role: u.role,
        isActive: u.isActive,
        createdAt: u.createdAt,
        updatedAt: u.updatedAt,
      });
    }
  }

  const users = Array.from(byId.values()).sort((a, b) => {
    const diff = ROLE_ORDER[a.role] - ROLE_ORDER[b.role];
    if (diff !== 0) return diff;
    return a.email.localeCompare(b.email);
  });

  return NextResponse.json({ users, currentUserId: owner.userId });
}

export async function POST(req: NextRequest) {
  const owner = await requireSuperAdmin();
  if (!owner) {
    return NextResponse.json(
      { error: 'Forbidden: Super Admin access required to create users' },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid user details' },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const fullName = parsed.data.fullName;
    const password = parsed.data.password;
    const role = parsed.data.role;
    const phone = parsed.data.phone || '';
    const now = new Date().toISOString();

    if (isFirebaseAdminConfigured()) {
      const adminAuth = getFirebaseAdminAuth();
      const adminDb = getFirebaseAdminDb();
      if (!adminAuth || !adminDb) {
        return NextResponse.json({ error: 'Firebase Admin is not available' }, { status: 503 });
      }

      const created = await adminAuth.createUser({
        email,
        password,
        displayName: fullName,
        emailVerified: false,
        disabled: false,
      });

      await adminAuth.setCustomUserClaims(created.uid, { role });

      const profile: ManagedUserRow = {
        id: created.uid,
        email,
        fullName,
        phone,
        role,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      };
      await adminDb.collection('users').doc(created.uid).set(profile);
      return NextResponse.json({ user: profile }, { status: 201 });
    }

    // Local JSON fallback when Firebase Admin is not configured
    const existing = (await readDb()).users.find((u) => u.email.toLowerCase() === email);
    if (existing) {
      return NextResponse.json({ error: 'An account with this email already exists.' }, { status: 409 });
    }

    const id = `usr-${generateId()}`;
    await mutateDb((db) => {
      db.users.push({
        id,
        email,
        fullName,
        phone: phone || undefined,
        role,
        isActive: true,
        passwordHash: hashPassword(password),
        createdAt: now,
        updatedAt: now,
      });
    });

    return NextResponse.json(
      { user: { id, email, fullName, phone, role, isActive: true, createdAt: now, updatedAt: now } },
      { status: 201 }
    );
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code === 'auth/email-already-exists') {
      return NextResponse.json(
        { error: 'This email already exists in Firebase Auth. Find it in the list and change its role directly.' },
        { status: 409 }
      );
    }
    if (code === 'auth/invalid-password') {
      return NextResponse.json({ error: 'Password is too weak.' }, { status: 400 });
    }
    return NextResponse.json({ error: 'Failed to create user account' }, { status: 500 });
  }
}
