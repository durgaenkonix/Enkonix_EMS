/**
 * ENKONIX EMS — local emulator seed (two roles: admin | employee).
 * Uses Firebase Admin SDK against local emulators only (trusted backend).
 */
process.env.FIRESTORE_EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8082';
process.env.FIREBASE_AUTH_EMULATOR_HOST = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';
if (!/^(localhost|127\.0\.0\.1):8082$/.test(process.env.FIRESTORE_EMULATOR_HOST)
  || !/^(localhost|127\.0\.0\.1):9099$/.test(process.env.FIREBASE_AUTH_EMULATOR_HOST)) {
  throw new Error('Refusing to seed outside local emulators (8082 / 9099).');
}

const admin = (await import('firebase-admin')).default;
const { getFirestore } = await import('firebase-admin/firestore');
const { getAuth } = await import('firebase-admin/auth');
admin.initializeApp({ projectId: 'enkonix-6dd6c' });
const db = getFirestore();
const auth = getAuth();

export const ACCOUNTS = [
  { email: process.env.SEED_ADMIN_EMAIL || 'hr@enkonix.in', password: process.env.SEED_ADMIN_PASSWORD || 'password123', role: 'admin', name: 'HR Admin' },
  { email: process.env.SEED_EMPLOYEE_EMAIL || 'emp.rbac@enkonix.com', password: process.env.SEED_EMPLOYEE_PASSWORD || 'password123', role: 'employee', name: 'RBAC Employee' },
  { email: process.env.SEED_SECOND_EMPLOYEE_EMAIL || 'mgr.rbac@enkonix.com', password: process.env.SEED_EMPLOYEE_PASSWORD || 'password123', role: 'employee', name: 'Second RBAC Employee' },
];

async function seedAccount({ email, password, role, name }) {
  let uid;
  try {
    const existing = await auth.getUserByEmail(email);
    uid = existing.uid;
    await auth.updateUser(uid, { password });
  } catch (err) {
    if (err.code === 'auth/user-not-found') {
      const created = await auth.createUser({ email, password, displayName: name });
      uid = created.uid;
    } else {
      throw err;
    }
  }
  await auth.setCustomUserClaims(uid, { role });
  await db.collection('users').doc(uid).set({
    uid,
    email,
    role,
    fullName: name,
    status: 'active',
  }, { merge: true });
  console.log(`Seeded ${email} (${role}) -> uid=${uid}`);
}

if (process.argv[1] && process.argv[1].endsWith('seed-emulator.mjs')) {
  for (const acc of ACCOUNTS) await seedAccount(acc);
  // Normalize roles config to the two final roles
  for (const doc of (await db.collection('roles').get()).docs) {
    const name = String(doc.data().name || '');
    if (/^(admin|super admin|hr)$/i.test(name)) {
      await doc.ref.update({ name: 'Admin' });
    } else if (!/^employee$/i.test(name)) {
      await doc.ref.update({ name: 'Employee' });
    }
  }
  console.log('Two-role seed complete.');
}
