import { initializeApp, getApps, cert, type App } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';

/**
 * Server-only Firebase Admin SDK module.
 * NEVER import this file inside any 'use client' component.
 *
 * Reads credentials from either:
 *   1. FIREBASE_SERVICE_ACCOUNT_KEY (full JSON string — convenient for Vercel)
 *   2. FIREBASE_PROJECT_ID + FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY
 */
function resolveServiceAccount(): {
  projectId: string;
  clientEmail: string;
  privateKey: string;
} | null {
  const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson) as {
        project_id?: string;
        client_email?: string;
        private_key?: string;
      };
      if (parsed.project_id && parsed.client_email && parsed.private_key) {
        return {
          projectId: parsed.project_id,
          clientEmail: parsed.client_email,
          privateKey: parsed.private_key.replace(/\\n/g, '\n'),
        };
      }
    } catch {
      return null;
    }
  }

  const projectId = process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');

  if (projectId && clientEmail && privateKey) {
    return { projectId, clientEmail, privateKey };
  }
  return null;
}

export function isFirebaseAdminConfigured(): boolean {
  return resolveServiceAccount() !== null;
}

let cachedAdminApp: App | null = null;
let cachedAdminAuth: Auth | null = null;
let cachedAdminDb: Firestore | null = null;

export function getFirebaseAdminApp(): App | null {
  const creds = resolveServiceAccount();
  if (!creds) return null;

  if (!cachedAdminApp) {
    cachedAdminApp =
      getApps().length > 0
        ? getApps()[0]
        : initializeApp({
            credential: cert({
              projectId: creds.projectId,
              clientEmail: creds.clientEmail,
              privateKey: creds.privateKey,
            }),
            projectId: creds.projectId,
          });
  }
  return cachedAdminApp;
}

export function getFirebaseAdminAuth(): Auth | null {
  const app = getFirebaseAdminApp();
  if (!app) return null;
  if (!cachedAdminAuth) cachedAdminAuth = getAuth(app);
  return cachedAdminAuth;
}

export function getFirebaseAdminDb(): Firestore | null {
  const app = getFirebaseAdminApp();
  if (!app) return null;
  if (!cachedAdminDb) {
    cachedAdminDb = getFirestore(app);
    try {
      cachedAdminDb.settings({ ignoreUndefinedProperties: true });
    } catch {
      // Already initialized
    }
  }
  return cachedAdminDb;
}
