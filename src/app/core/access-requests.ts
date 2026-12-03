import { Injectable, inject } from '@angular/core';
import { Timestamp, collection, doc, getDoc, getDocs, serverTimestamp, setDoc } from 'firebase/firestore/lite';
import { FIRESTORE } from './firebase';

export interface AccessRequest {
  email: string;
  name: string;
  requestedAt: Date | null;
}

export function formatDate(date: Date | null): string | null {
  return date?.toLocaleDateString('it-IT', { timeZone: 'Europe/Rome' }) ?? null;
}

// Richieste di accesso, ognuno per sé: le vede, approva o rifiuta solo l'amministratore.
@Injectable({ providedIn: 'root' })
export class AccessRequests {
  private readonly firestore = inject(FIRESTORE);

  async exists(email: string): Promise<boolean> {
    return (await getDoc(doc(this.firestore, 'requests', email))).exists();
  }

  async list(): Promise<AccessRequest[]> {
    const snapshot = await getDocs(collection(this.firestore, 'requests'));
    return snapshot.docs
      .map((request) => ({
        email: request.id,
        name: request.get('name') as string,
        requestedAt: (request.get('requestedAt') as Timestamp | undefined)?.toDate() ?? null,
      }))
      .sort((a, b) => (a.requestedAt?.getTime() ?? 0) - (b.requestedAt?.getTime() ?? 0));
  }

  async create(email: string, name: string): Promise<void> {
    await setDoc(doc(this.firestore, 'requests', email), { name, requestedAt: serverTimestamp() });
  }
}
