import { Injectable, inject, signal } from '@angular/core';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getCount,
  getDocs,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore/lite';
import { AccessRequest } from './access-requests';
import { FIRESTORE } from './firebase';

export interface BlockedEmail {
  email: string;
  blockedAt: Date | null;
}

// Operazioni riservate all'amministratore: le regole Firestore le negano a chiunque altro.
@Injectable({ providedIn: 'root' })
export class Administration {
  private readonly firestore = inject(FIRESTORE);
  private readonly count = signal(0);

  readonly pendingCount = this.count.asReadonly();

  async refreshPendingCount(): Promise<void> {
    const snapshot = await getCount(collection(this.firestore, 'requests'));
    this.count.set(snapshot.data().count);
  }

  async approve(request: AccessRequest): Promise<void> {
    const batch = writeBatch(this.firestore);
    batch.set(doc(this.firestore, 'members', request.email), { name: request.name, approvedAt: serverTimestamp() });
    batch.delete(doc(this.firestore, 'requests', request.email));
    await batch.commit();
  }

  async addMember(email: string, name: string): Promise<void> {
    await setDoc(doc(this.firestore, 'members', email), { name, approvedAt: serverTimestamp() });
  }

  async reject(email: string): Promise<void> {
    await deleteDoc(doc(this.firestore, 'requests', email));
  }

  async rejectAndBlock(email: string): Promise<void> {
    await this.deleteAndBlock('requests', email);
  }

  async removeAndBlock(email: string): Promise<void> {
    await this.deleteAndBlock('members', email);
  }

  async listBlocked(): Promise<BlockedEmail[]> {
    const snapshot = await getDocs(collection(this.firestore, 'blocked'));
    return snapshot.docs
      .map((blocked) => ({
        email: blocked.id,
        blockedAt: (blocked.get('blockedAt') as Timestamp | undefined)?.toDate() ?? null,
      }))
      .sort((a, b) => a.email.localeCompare(b.email));
  }

  async unblock(email: string): Promise<void> {
    await deleteDoc(doc(this.firestore, 'blocked', email));
  }

  private async deleteAndBlock(collectionName: 'requests' | 'members', email: string): Promise<void> {
    const batch = writeBatch(this.firestore);
    batch.delete(doc(this.firestore, collectionName, email));
    batch.set(doc(this.firestore, 'blocked', email), { blockedAt: serverTimestamp() });
    await batch.commit();
  }
}
