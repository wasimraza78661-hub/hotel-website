import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireSuperAdmin } from '@/lib/auth';
import { mutateDb } from '@/lib/db/store';
import { getFirebaseAdminAuth, getFirebaseAdminDb, isFirebaseAdminConfigured } from '@/lib/firebase/admin';
import type { UserRole } from '@/types';

const ROLE_VALUES = ['customer', 'staff', 'admin', 'super_admin'] as const;

const updateUserSchema = z.object({
  role: z.enum(ROLE_VALUES).optional(),
  isActive: z.boolean().optional(),
  fullName: z.string().trim().min(2).max(100).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const owner = await requireSuperAdmin();
  if (!owner) {
    return NextResponse.json(
      { error: 'Forbidden: Super Admin access required to modify roles' },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  if (!id || id.length > 128) {
    return NextResponse.json({ error: 'Invalid user ID' }, { status: 400 });
  }

  try {
    const body = await req.json();
    const parsed = updateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid update payload' },
        { status: 400 }
      );
    }

    const { role, isActive, fullName } = parsed.data;
    if (role === undefined && isActive === undefined && fullName === undefined) {
      return NextResponse.json({ error: 'No changes provided' }, { status: 400 });
    }

    // Prevent owner self-lockout
    if (id === owner.userId) {
      if (role !== undefined && role !== 'super_admin') {
        return NextResponse.json(
          { error: 'You cannot remove your own super_admin role.' },
          { status: 400 }
        );
      }
      if (isActive === false) {
        return NextResponse.json(
          { error: 'You cannot deactivate your own account.' },
          { status: 400 }
        );
      }
    }

    const now = new Date().toISOString();

    if (isFirebaseAdminConfigured()) {
      const adminAuth = getFirebaseAdminAuth();
      const adminDb = getFirebaseAdminDb();
      if (!adminAuth || !adminDb) {
        return NextResponse.json({ error: 'Firebase Admin is not available' }, { status: 503 });
      }

      const authUser = await adminAuth.getUser(id);
      const userRef = adminDb.collection('users').doc(id);
      const snap = await userRef.get();
      const existing = (snap.data() || {}) as {
        email?: string;
        fullName?: string;
        phone?: string;
        role?: UserRole;
        isActive?: boolean;
        createdAt?: string;
      };

      const nextRole: UserRole = role ?? existing.role ?? 'customer';
      const nextActive = isActive ?? existing.isActive ?? !authUser.disabled;
      const nextName = fullName ?? existing.fullName ?? authUser.displayName ?? (authUser.email || 'User').split('@')[0];

      await adminAuth.setCustomUserClaims(id, {
        ...(authUser.customClaims || {}),
        role: nextRole,
      });

      const authUpdates: { disabled?: boolean; displayName?: string } = {};
      if (isActive !== undefined) authUpdates.disabled = !nextActive;
      if (fullName !== undefined) authUpdates.displayName = nextName;
      if (Object.keys(authUpdates).length > 0) {
        await adminAuth.updateUser(id, authUpdates);
      }

      const updatedProfile = {
        id,
        email: (authUser.email || existing.email || '').toLowerCase(),
        fullName: nextName,
        phone: existing.phone || authUser.phoneNumber || '',
        role: nextRole,
        isActive: nextActive,
        createdAt:
          existing.createdAt ||
          (authUser.metadata.creationTime
            ? new Date(authUser.metadata.creationTime).toISOString()
            : now),
        updatedAt: now,
      };

      await userRef.set(updatedProfile, { merge: true });
      return NextResponse.json({ user: updatedProfile });
    }

    // Local JSON fallback
    let updated: {
      id: string;
      email: string;
      fullName: string;
      phone: string;
      role: UserRole;
      isActive: boolean;
      createdAt: string;
      updatedAt: string;
    } | null = null;

    await mutateDb((db) => {
      const target = db.users.find((u) => u.id === id);
      if (!target) return;
      if (role !== undefined) target.role = role;
      if (isActive !== undefined) target.isActive = isActive;
      if (fullName !== undefined) target.fullName = fullName;
      target.updatedAt = now;
      updated = {
        id: target.id,
        email: target.email,
        fullName: target.fullName,
        phone: target.phone || '',
        role: target.role,
        isActive: target.isActive,
        createdAt: target.createdAt,
        updatedAt: target.updatedAt,
      };
    });

    if (!updated) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }
    return NextResponse.json({ user: updated });
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code === 'auth/user-not-found') {
      return NextResponse.json({ error: 'User not found in Firebase Auth' }, { status: 404 });
    }
    return NextResponse.json({ error: 'Failed to update user role' }, { status: 500 });
  }
}
