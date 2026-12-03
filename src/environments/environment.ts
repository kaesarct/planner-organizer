import type { FirebaseOptions } from 'firebase/app';

export const environment: { useEmulators: boolean; firebase: FirebaseOptions | null } = {
  useEmulators: false,
  // In produzione la configurazione arriva da /__/firebase/init.json (Firebase Hosting).
  firebase: null,
};
