import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

const useEmulators = process.env.VITE_USE_FIREBASE_EMULATORS !== 'false' && process.env.NODE_ENV !== 'production';
if (useEmulators) {
  process.env.FIRESTORE_EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8082';
  process.env.FIREBASE_AUTH_EMULATOR_HOST = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';
}

const projectId = process.env.VITE_FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID || 'enkonix-6dd6c';

if (!getApps().length) {
  initializeApp({ projectId });
}

export const adminAuth = getAuth();
export const adminDb = getFirestore();

/**
 * Verifies the Firebase ID token from Authorization: Bearer <token>
 * and resolves the caller's authoritative role from Firestore users/{uid}.
 */
export async function verifyCallerToken(authHeader) {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    const err = new Error('Missing or invalid Authorization header');
    err.status = 401;
    throw err;
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
  const decoded = await adminAuth.verifyIdToken(idToken);
  const userSnap = await adminDb.collection('users').doc(decoded.uid).get();
  const userData = userSnap.exists ? userSnap.data() : {};
  const rawRole = String(userData?.role || decoded.role || 'employee').toLowerCase();
  const role = rawRole === 'admin' ? 'admin' : 'employee';
  const status = String(userData?.status || 'active').toLowerCase();

  if (['inactive', 'deactivated', 'terminated'].includes(status)) {
    const err = new Error('Account is inactive');
    err.status = 403;
    throw err;
  }

  return {
    uid: decoded.uid,
    email: decoded.email || userData?.email || '',
    name: userData?.fullName || userData?.name || decoded.name || decoded.email || 'Employee',
    role,
  };
}
