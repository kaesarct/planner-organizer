import { Injectable, inject } from '@angular/core';
import { collection, deleteDoc, doc, getDocs, updateDoc } from 'firebase/firestore/lite';
import { FIRESTORE } from './firebase';

export interface Member {
  email: string;
  name: string;
}

@Injectable({ providedIn: 'root' })
export class Members {
  private readonly firestore = inject(FIRESTORE);

  async list(): Promise<Member[]> {
    const snapshot = await getDocs(collection(this.firestore, 'members'));
    return snapshot.docs
      .map((member) => ({ email: member.id, name: member.get('name') as string }))
      .sort((a, b) => a.name.localeCompare(b.name, 'it'));
  }

  async rename(email: string, name: string): Promise<void> {
    await updateDoc(doc(this.firestore, 'members', email), { name });
  }

  async remove(email: string): Promise<void> {
    await deleteDoc(doc(this.firestore, 'members', email));
  }
}
