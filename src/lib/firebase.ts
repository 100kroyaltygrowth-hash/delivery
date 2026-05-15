import { initializeApp, getApps } from "firebase/app";
import {
  getDatabase,
  ref,
  onValue,
  set,
  push,
  update,
  remove,
  off,
  type DatabaseReference,
  type DataSnapshot,
} from "firebase/database";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const firebaseReady = Boolean(firebaseConfig.databaseURL);

if (firebaseReady && getApps().length === 0) {
  initializeApp(firebaseConfig);
}

export const db = firebaseReady ? getDatabase() : null;

export function nodeRef(path: string): DatabaseReference | null {
  return db ? ref(db, path) : null;
}

export function subscribe<T = unknown>(
  path: string,
  cb: (val: T | null, snap: DataSnapshot) => void
): () => void {
  const r = nodeRef(path);
  if (!r) {
    cb(null, null as unknown as DataSnapshot);
    return () => {};
  }
  const handler = (snap: DataSnapshot) => cb(snap.val() as T | null, snap);
  onValue(r, handler);
  return () => off(r, "value", handler);
}

export async function writeNode(path: string, value: unknown) {
  const r = nodeRef(path);
  if (!r) return;
  await set(r, value);
}

export async function updateNode(path: string, value: object) {
  const r = nodeRef(path);
  if (!r) return;
  await update(r, value as Record<string, unknown>);
}

export async function pushNode(path: string, value: unknown): Promise<string | null> {
  const r = nodeRef(path);
  if (!r) return null;
  const newRef = push(r, value);
  return newRef.key;
}

export async function deleteNode(path: string) {
  const r = nodeRef(path);
  if (!r) return;
  await remove(r);
}
