import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  Timestamp,
  writeBatch,
} from 'firebase/firestore/lite';
import { asUser, closeAll, unauthenticated } from './emulator';
import { ADMIN, BLOCCATO, CAPO, denied, ESTERNO, IN_ATTESA, seed } from './seed';

function request(extra: Record<string, unknown> = {}) {
  return { name: 'Nuova Persona', requestedAt: serverTimestamp(), ...extra };
}

beforeEach(seed);
afterEach(closeAll);

describe('richiesta di accesso', () => {
  it('chi non è capo chiede l’accesso per sé e rilegge la propria richiesta', async () => {
    const db = asUser(ESTERNO);
    await expect(setDoc(doc(db, 'requests', ESTERNO.email), request())).resolves.toBeUndefined();
    expect((await getDoc(doc(db, 'requests', ESTERNO.email))).exists()).toBe(true);
  });

  it("vale anche se l'email del token ha maiuscole", async () => {
    const db = asUser({ ...ESTERNO, email: 'Esterno@Example.com' });
    await expect(setDoc(doc(db, 'requests', ESTERNO.email), request())).resolves.toBeUndefined();
  });

  it('nessuno chiede per altri, nemmeno un capo', async () => {
    await denied(setDoc(doc(asUser(ESTERNO), 'requests', 'altra@example.com'), request()));
    await denied(setDoc(doc(asUser(CAPO), 'requests', 'altra@example.com'), request()));
  });

  it('solo l’amministratore legge le richieste altrui e l’elenco', async () => {
    for (const user of [ESTERNO, CAPO]) {
      const db = asUser(user);
      await denied(getDoc(doc(db, 'requests', IN_ATTESA)));
      await denied(getDocs(collection(db, 'requests')));
    }
    expect((await getDocs(collection(asUser(ADMIN), 'requests'))).size).toBe(1);
  });

  it('nega la richiesta a chi non è autenticato o non ha l’email verificata', async () => {
    await denied(setDoc(doc(unauthenticated(), 'requests', ESTERNO.email), request()));
    const unverified = asUser({ ...ESTERNO, emailVerified: false });
    await denied(setDoc(doc(unverified, 'requests', ESTERNO.email), request()));
  });

  it('nega la richiesta a chi è già capo o è bloccato', async () => {
    await denied(setDoc(doc(asUser(CAPO), 'requests', CAPO.email), request()));
    await denied(setDoc(doc(asUser({ uid: 'bloccato-uid', email: BLOCCATO }), 'requests', BLOCCATO), request()));
  });

  it('nega una seconda richiesta per la stessa email', async () => {
    await denied(setDoc(doc(asUser({ uid: 'attesa-uid', email: IN_ATTESA }), 'requests', IN_ATTESA), request()));
  });
});

describe('validazione', () => {
  it('nega campi non previsti (anche il vecchio requestedBy), nome vuoto e data del client', async () => {
    const db = asUser(ESTERNO);
    await denied(setDoc(doc(db, 'requests', ESTERNO.email), request({ requestedBy: ESTERNO.email })));
    await denied(setDoc(doc(db, 'requests', ESTERNO.email), request({ name: '' })));
    await denied(setDoc(doc(db, 'requests', ESTERNO.email), request({ requestedAt: Timestamp.now() })));
  });
});

describe('decisione', () => {
  it('solo l’amministratore cancella una richiesta', async () => {
    await denied(deleteDoc(doc(asUser(CAPO), 'requests', IN_ATTESA)));
    await expect(deleteDoc(doc(asUser(ADMIN), 'requests', IN_ATTESA))).resolves.toBeUndefined();
  });

  it('chi ha chiesto non può ritirare né modificare la propria richiesta', async () => {
    const db = asUser(ESTERNO);
    await setDoc(doc(db, 'requests', ESTERNO.email), request());
    await denied(setDoc(doc(db, 'requests', ESTERNO.email), request({ name: 'Altro nome' })));
    await denied(deleteDoc(doc(db, 'requests', ESTERNO.email)));
  });

  it("l'amministratore rifiuta bloccando in un'unica operazione", async () => {
    const db = asUser(ADMIN);
    const batch = writeBatch(db);
    batch.delete(doc(db, 'requests', IN_ATTESA));
    batch.set(doc(db, 'blocked', IN_ATTESA), { blockedAt: serverTimestamp() });
    await expect(batch.commit()).resolves.toBeUndefined();
  });
});
