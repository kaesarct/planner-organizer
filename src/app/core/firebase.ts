import { EnvironmentProviders, InjectionToken, makeEnvironmentProviders } from '@angular/core';
import { FirebaseOptions, initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { Firestore, connectFirestoreEmulator, getFirestore } from 'firebase/firestore/lite';
import { environment } from '../../environments/environment';
import { AuthGateway } from './auth-gateway';
import { FirebaseAuthGateway } from './firebase-auth-gateway';

export const FIRESTORE = new InjectionToken<Firestore>('FIRESTORE');

export async function loadFirebaseOptions(): Promise<FirebaseOptions> {
  if (environment.firebase) {
    return environment.firebase;
  }
  const response = await fetch('/__/firebase/init.json');
  if (!response.ok) {
    throw new Error(`Configurazione Firebase non disponibile (HTTP ${response.status})`);
  }
  return response.json();
}

export function provideFirebase(options: FirebaseOptions): EnvironmentProviders {
  const app = initializeApp(options);
  const auth = getAuth(app);
  const firestore = getFirestore(app);

  if (environment.useEmulators) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099');
    connectFirestoreEmulator(firestore, '127.0.0.1', 8080);
  }

  return makeEnvironmentProviders([
    { provide: FIRESTORE, useValue: firestore },
    { provide: AuthGateway, useValue: new FirebaseAuthGateway(auth, firestore) },
  ]);
}
