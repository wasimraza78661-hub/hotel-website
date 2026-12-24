import { cookies } from 'next/headers';
import { COOKIE_NAMES } from './config';
import { signPayload, verifySignedPayload } from './security';
import type { UserProfile, UserRole, VerifiedQrSession } from '@/types';

export interface SessionPayload {
  userId: string;
  email: string;
  fullName: string;
  role: UserRole;
}

const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 days
const QR_SESSION_MAX_AGE = 60 * 60 * 4; // 4 hours

function shouldUseSecureCookie(): boolean {
  if (process.env.FORCE_SECURE_COOKIES === 'true') return true;
  if (process.env.NEXT_PUBLIC_SITE_URL?.startsWith('https://')) return true;
  if (process.env.VERCEL === '1') return true;
  return false;
}

export async function createSessionCookie(user: Pick<UserProfile, 'id' | 'email' | 'fullName' | 'role'>): Promise<void> {
  const token = signPayload<SessionPayload>(
    {
      userId: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
    },
    SESSION_MAX_AGE
  );

  const jar = await cookies();
  jar.set(COOKIE_NAMES.session, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: shouldUseSecureCookie(),
    path: '/',
    maxAge: SESSION_MAX_AGE,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const jar = await cookies();
  jar.delete(COOKIE_NAMES.session);
}

export async function getSession(): Promise<SessionPayload | null> {
  const jar = await cookies();
  const raw = jar.get(COOKIE_NAMES.session)?.value;
  if (!raw) return null;
  const payload = verifySignedPayload<SessionPayload>(raw);
  if (!payload) return null;
  return {
    userId: payload.userId,
    email: payload.email,
    fullName: payload.fullName,
    role: payload.role,
  };
}

export function isAdminRole(role?: UserRole | null): boolean {
  return role === 'admin' || role === 'super_admin' || role === 'staff';
}

export async function requireAdmin(): Promise<SessionPayload | null> {
  const session = await getSession();
  if (!session || !isAdminRole(session.role)) return null;
  return session;
}

export async function requireSuperAdmin(): Promise<SessionPayload | null> {
  const session = await getSession();
  if (!session || session.role !== 'super_admin') return null;

  // Live check ensures demoted/deactivated super_admins lose access immediately
  try {
    const { getFirebaseAdminAuth, getFirebaseAdminDb, isFirebaseAdminConfigured } = await import('@/lib/firebase/admin');
    if (isFirebaseAdminConfigured()) {
      const adminAuth = getFirebaseAdminAuth();
      if (adminAuth) {
        const authUser = await adminAuth.getUser(session.userId);
        if (authUser.disabled) return null;
        if (authUser.customClaims?.role && authUser.customClaims.role !== 'super_admin') {
          return null;
        }
      }
      const adminDb = getFirebaseAdminDb();
      if (adminDb) {
        try {
          const snap = await adminDb.collection('users').doc(session.userId).get();
          if (!snap.exists) return null;
          const data = snap.data() as { role?: UserRole; isActive?: boolean };
          if (data.isActive === false || data.role !== 'super_admin') return null;
        } catch (fsErr) {
          // If Firestore quota is exhausted, trust live Firebase Auth disabled/customClaims check above
          const msg = (fsErr as Error)?.message || '';
          if (!msg.includes('RESOURCE_EXHAUSTED') || !adminAuth) {
            return null;
          }
          const authUser = await adminAuth.getUser(session.userId);
          if (authUser.disabled || authUser.customClaims?.role !== 'super_admin') return null;
        }
      }
    }
  } catch {
    return null;
  }

  return session;
}

export async function setQrSessionCookie(session: VerifiedQrSession): Promise<void> {
  const token = signPayload<VerifiedQrSession>(session, QR_SESSION_MAX_AGE);
  const jar = await cookies();
  jar.set(COOKIE_NAMES.qrContext, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: shouldUseSecureCookie(),
    path: '/',
    maxAge: QR_SESSION_MAX_AGE,
  });
}

export async function getQrSessionCookie(): Promise<VerifiedQrSession | null> {
  const jar = await cookies();
  const raw = jar.get(COOKIE_NAMES.qrContext)?.value;
  if (!raw) return null;
  const payload = verifySignedPayload<VerifiedQrSession>(raw);
  if (!payload) return null;
  return {
    qrCodeId: payload.qrCodeId,
    targetType: payload.targetType,
    locationCode: payload.locationCode,
    label: payload.label,
    roomId: payload.roomId ?? null,
    tableId: payload.tableId ?? null,
    verifiedAt: payload.verifiedAt,
  };
}

export async function clearQrSessionCookie(): Promise<void> {
  const jar = await cookies();
  jar.delete(COOKIE_NAMES.qrContext);
}

export async function getOrderAccessTokens(): Promise<Record<string, string>> {
  const jar = await cookies();
  const raw = jar.get(COOKIE_NAMES.orderTokens)?.value;
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as Record<string, string>;
    return typeof parsed === 'object' && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

export async function rememberOrderAccessToken(orderNumber: string, accessToken: string): Promise<void> {
  const existing = await getOrderAccessTokens();
  const next: Record<string, string> = {
    ...existing,
    [orderNumber]: accessToken,
  };
  // Keep at most 25 recent order tokens to bound cookie size
  const keys = Object.keys(next);
  if (keys.length > 25) {
    for (const oldKey of keys.slice(0, keys.length - 25)) {
      delete next[oldKey];
    }
  }
  const jar = await cookies();
  jar.set(COOKIE_NAMES.orderTokens, JSON.stringify(next), {
    httpOnly: true,
    sameSite: 'lax',
    secure: shouldUseSecureCookie(),
    path: '/',
    maxAge: 60 * 60 * 24 * 30, // 30 days
  });
}
