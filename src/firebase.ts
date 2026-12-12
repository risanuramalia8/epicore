import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, type Auth } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type QueryConstraint,
} from 'firebase/firestore';
import {
  deleteObject,
  getDownloadURL,
  getStorage,
  ref,
  uploadBytes,
} from 'firebase/storage';
import appletConfig from '../firebase-applet-config.json';
import { PRODI_ID } from './types/prodi';

const env = import.meta.env;
const fallbackConfig =
  appletConfig.projectId === 'epicore-7de00' ? appletConfig : undefined;

const resolvedProjectId = (
  env.VITE_FIREBASE_PROJECT_ID ||
  fallbackConfig?.projectId ||
  'epicore-7de00'
).trim();

const resolvedDatabaseId = (
  env.VITE_FIREBASE_FIRESTORE_DATABASE_ID ||
  fallbackConfig?.firestoreDatabaseId ||
  '(default)'
).trim();

const resolvedMeasurementId = (
  env.VITE_FIREBASE_MEASUREMENT_ID ||
  fallbackConfig?.measurementId ||
  ''
).trim();

const firebaseConfig = {
  apiKey: (env.VITE_FIREBASE_API_KEY || fallbackConfig?.apiKey || '').trim(),
  authDomain: (
    env.VITE_FIREBASE_AUTH_DOMAIN ||
    fallbackConfig?.authDomain ||
    `${resolvedProjectId}.firebaseapp.com`
  ).trim(),
  projectId: resolvedProjectId,
  storageBucket: (
    env.VITE_FIREBASE_STORAGE_BUCKET ||
    fallbackConfig?.storageBucket ||
    ''
  ).trim(),
  messagingSenderId: (
    env.VITE_FIREBASE_MESSAGING_SENDER_ID ||
    fallbackConfig?.messagingSenderId ||
    ''
  ).trim(),
  appId: (env.VITE_FIREBASE_APP_ID || fallbackConfig?.appId || '').trim(),
  ...(resolvedMeasurementId ? { measurementId: resolvedMeasurementId } : {}),
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId
);

const app = initializeApp(firebaseConfig);
export const db =
  resolvedDatabaseId && resolvedDatabaseId !== '(default)'
    ? getFirestore(app, resolvedDatabaseId)
    : getFirestore(app);
export const auth: Auth | null = isFirebaseConfigured ? getAuth(app) : null;
export const storage = getStorage(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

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
      userId: auth?.currentUser?.uid ?? null,
      email: auth?.currentUser?.email ?? null,
      emailVerified: auth?.currentUser?.emailVerified ?? null,
      isAnonymous: auth?.currentUser?.isAnonymous ?? null,
      tenantId: auth?.currentUser?.tenantId ?? null,
      providerInfo:
        auth?.currentUser?.providerData?.map((provider) => ({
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

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    return true;
  }
}

export function generateSafeId(prefix = 'rec'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export async function emailToInviteId(email: string): Promise<string> {
  const normalized = email.trim().toLowerCase();
  const data = new TextEncoder().encode(normalized);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashHex = Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    return `inv_${hashHex}`;
  }
  const encoded = Array.from(data)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 120);
  return `inv_${encoded}`;
}

export function sanitizeStr(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

export function sanitizeOptStr(value: unknown, maxLen: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return trimmed.slice(0, maxLen);
}

export function stripUndefined<T extends object>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    if (v !== undefined) {
      out[k] = v;
    }
  }
  return out;
}

export async function listProdiCollection<T>(
  collectionName: string,
  extraConstraints: QueryConstraint[] = [],
  maxDocs = 200
): Promise<T[]> {
  if (!auth?.currentUser) return [];
  try {
    const q = query(
      collection(db, collectionName),
      where('prodiId', '==', PRODI_ID),
      ...extraConstraints,
      limit(maxDocs)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as T);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionName);
  }
}

export async function getProdiDoc<T>(collectionName: string, docId: string): Promise<T | null> {
  if (!auth?.currentUser) return null;
  const path = `${collectionName}/${docId}`;
  try {
    const snap = await getDoc(doc(db, collectionName, docId));
    return snap.exists() ? (snap.data() as T) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function logProdiActivity(
  action: string,
  collectionName: string,
  targetId: string,
  summary: string
): Promise<void> {
  const user = auth?.currentUser;
  if (!user) return;
  const logId = generateSafeId('log');
  try {
    await setDoc(doc(db, 'activityLogs', logId), {
      id: logId,
      prodiId: PRODI_ID,
      actorUid: user.uid,
      actorName: sanitizeStr(user.displayName || user.email || 'Pengguna', 120),
      action: sanitizeStr(action, 64),
      collectionName: sanitizeStr(collectionName, 64),
      targetId: sanitizeStr(targetId, 128),
      summary: sanitizeStr(summary, 500),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking audit log attempt
  }
}

export async function createProdiDoc<T extends object>(
  collectionName: string,
  docId: string,
  payload: Omit<T, 'id' | 'prodiId' | 'createdAt' | 'updatedAt' | 'createdBy' | 'updatedBy'>,
  auditSummary?: string
): Promise<void> {
  const user = auth?.currentUser;
  if (!user) throw new Error('Pengguna belum terautentikasi.');
  const path = `${collectionName}/${docId}`;
  try {
    const clean = stripUndefined({
      ...payload,
      id: docId,
      prodiId: PRODI_ID,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      createdBy: user.uid,
      updatedBy: user.uid,
    });
    await setDoc(doc(db, collectionName, docId), clean);
    if (auditSummary && collectionName !== 'activityLogs') {
      await logProdiActivity('CREATE', collectionName, docId, auditSummary);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateProdiDoc(
  collectionName: string,
  docId: string,
  updates: Record<string, unknown>,
  auditSummary?: string
): Promise<void> {
  const user = auth?.currentUser;
  if (!user) throw new Error('Pengguna belum terautentikasi.');
  const path = `${collectionName}/${docId}`;
  try {
    const clean = stripUndefined({
      ...updates,
      updatedAt: serverTimestamp(),
      updatedBy: user.uid,
    });
    await updateDoc(doc(db, collectionName, docId), clean);
    if (auditSummary && collectionName !== 'activityLogs') {
      await logProdiActivity('UPDATE', collectionName, docId, auditSummary);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProdiDoc(
  collectionName: string,
  docId: string,
  auditSummary?: string
): Promise<void> {
  const user = auth?.currentUser;
  if (!user) throw new Error('Pengguna belum terautentikasi.');
  const path = `${collectionName}/${docId}`;
  try {
    await deleteDoc(doc(db, collectionName, docId));
    if (auditSummary && collectionName !== 'activityLogs') {
      await logProdiActivity('DELETE', collectionName, docId, auditSummary);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function listRecentActivityLogs(maxLogs = 25): Promise<unknown[]> {
  if (!auth?.currentUser) return [];
  try {
    const q = query(
      collection(db, 'activityLogs'),
      where('prodiId', '==', PRODI_ID),
      orderBy('createdAt', 'desc'),
      limit(maxLogs)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data());
  } catch {
    // Fallback without composite index if index not yet built
    return listProdiCollection('activityLogs', [], maxLogs);
  }
}

export async function uploadProdiFile(
  folder: string,
  file: File
): Promise<{ fileUrl: string; storagePath: string; fileName: string; fileSize: number; mimeType: string }> {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storagePath = `prodi/${PRODI_ID}/${folder}/${Date.now()}_${safeName}`;
  const storageRef = ref(storage, storagePath);
  const snapshot = await uploadBytes(storageRef, file);
  const fileUrl = await getDownloadURL(snapshot.ref);
  return {
    fileUrl,
    storagePath,
    fileName: file.name.slice(0, 240),
    fileSize: file.size,
    mimeType: (file.type || 'application/octet-stream').slice(0, 120),
  };
}

export async function deleteProdiFile(storagePath: string): Promise<void> {
  if (!storagePath) return;
  try {
    await deleteObject(ref(storage, storagePath));
  } catch {
    // Ignore missing object
  }
}
