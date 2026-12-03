import { deleteApp, FirebaseApp, initializeApp } from 'firebase/app';
import { connectFirestoreEmulator, Firestore, getFirestore } from 'firebase/firestore/lite';

export const PROJECT_ID = 'demo-trec1planner';

const [HOST, PORT] = (process.env['FIRESTORE_EMULATOR_HOST'] ?? '127.0.0.1:8080').split(':');
const apps: FirebaseApp[] = [];
let appCounter = 0;

export interface TestUser {
  uid: string;
  email: string;
  emailVerified?: boolean;
}

type MockToken = string | { sub: string; email: string; email_verified: boolean };

function connect(mockUserToken?: MockToken): Firestore {
  const app = initializeApp({ projectId: PROJECT_ID, apiKey: 'demo-api-key' }, `test-${appCounter++}`);
  apps.push(app);
  const db = getFirestore(app);
  connectFirestoreEmulator(db, HOST, Number(PORT), mockUserToken ? { mockUserToken } : {});
  return db;
}

export function unauthenticated(): Firestore {
  return connect();
}

export function asUser(user: TestUser): Firestore {
  return connect({ sub: user.uid, email: user.email, email_verified: user.emailVerified ?? true });
}

// Il token "owner" dell'emulatore ignora le Security Rules: solo per preparare i dati di prova.
export function withoutRules(): Firestore {
  return connect('owner');
}

export async function clearFirestore(): Promise<void> {
  const url = `http://${HOST}:${PORT}/emulator/v1/projects/${PROJECT_ID}/databases/(default)/documents`;
  let response: Response;
  try {
    response = await fetch(url, { method: 'DELETE' });
  } catch {
    throw new Error(`Emulatore Firestore non raggiungibile su ${HOST}:${PORT}: avvialo con "npm run emulators"`);
  }
  if (!response.ok) {
    throw new Error(`Pulizia dell'emulatore fallita (HTTP ${response.status})`);
  }
}

export async function closeAll(): Promise<void> {
  await Promise.all(apps.splice(0).map((app) => deleteApp(app)));
}
