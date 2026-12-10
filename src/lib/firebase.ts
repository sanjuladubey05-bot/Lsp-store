import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { BLUEPRINT_CONSTRAINTS } from './validation.ts';

const app = initializeApp(firebaseConfig);
export const db = getFirestoreWithDatabaseId();
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

function getFirestoreWithDatabaseId() {
  // Dynamic import avoidance: use standard getFirestore with explicit firestoreDatabaseId
  return getFirestoreInstance();
}

import { getFirestore } from 'firebase/firestore';
function getFirestoreInstance() {
  return getFirestore(app, firebaseConfig.firestoreDatabaseId);
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

/**
 * Ensures the signed-in user's public profile (/users/{uid}) and isolated PII (/users/{uid}/private/info) exist.
 */
export async function syncUserProfileOnSignIn(user: User): Promise<void> {
  if (!user.uid || !BLUEPRINT_CONSTRAINTS.ID_REGEX.test(user.uid)) return;
  const userPath = `users/${user.uid}`;
  try {
    const existingSnap = await getDoc(doc(db, 'users', user.uid));
    const displayName = (user.displayName || user.email?.split('@')[0] || 'Nexus Gamer').slice(0, 100);
    if (!existingSnap.exists()) {
      await setDoc(doc(db, 'users', user.uid), {
        uid: user.uid.slice(0, BLUEPRINT_CONSTRAINTS.UID_MAX_LEN),
        displayName,
        role: 'customer',
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    if (user.email) {
      await setDoc(doc(db, 'users', user.uid, 'private', 'info'), {
        uid: user.uid.slice(0, BLUEPRINT_CONSTRAINTS.UID_MAX_LEN),
        email: user.email.slice(0, 200),
        phone: (user.phoneNumber || '').slice(0, 32),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onAuthStateChanged,
  query,
  serverTimestamp,
  setDoc,
  signInWithPopup,
  signOut,
  where,
  type User,
};
