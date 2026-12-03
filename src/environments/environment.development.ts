import type { FirebaseOptions } from 'firebase/app';

// Progetto "demo-": esiste solo negli emulatori, non può raggiungere i dati di produzione.
export const environment: { useEmulators: boolean; firebase: FirebaseOptions | null } = {
  useEmulators: true,
  firebase: {
    apiKey: 'demo-api-key',
    authDomain: 'demo-trec1planner.firebaseapp.com',
    projectId: 'demo-trec1planner',
    appId: 'demo-app-id',
  },
};
