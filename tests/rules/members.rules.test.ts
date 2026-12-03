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
  updateDoc,
  writeBatch,
} from 'firebase/firestore/lite';
import { asUser, closeAll, unauthenticated } from './emulator';
import { ADMIN, ALTRO_CAPO, BLOCCATO, CAPO, denied, ESTERNO, IN_ATTESA, seed } from './seed';

function member(extra: Record<string, unknown> = {}) {
  return { name: 'Nuovo Capo', approvedAt: serverTimestamp(), ...extra };
}

beforeEach(seed);
afterEach(closeAll);

describe('accesso', () => {
  it('nega la lettura a chi non è autenticato', async () => {
    await denied(getDocs(collection(unauthenticated(), 'members')));
  });

  it('nega la lettura a un capo con email non verificata', async () => {
    await denied(getDocs(collection(asUser({ ...CAPO, emailVerified: false }), 'members')));
  });

  it('nega la lettura e la creazione di capi a chi non è capo', async () => {
    const db = asUser(ESTERNO);
    await denied(getDocs(collection(db, 'members')));
    await denied(setDoc(doc(db, 'members', ESTERNO.email), member()));
  });

  it("riconosce il capo anche se l'email del token ha maiuscole", async () => {
    const db = asUser({ ...CAPO, email: 'Capo@Example.com' });
    await expect(getDocs(collection(db, 'members'))).resolves.toBeDefined();
  });
});

describe('ingresso di nuovi capi', () => {
  it('un capo non può far entrare nessuno direttamente', async () => {
    await denied(setDoc(doc(asUser(CAPO), 'members', 'nuovo@example.com'), member()));
  });

  it("l'amministratore approva una richiesta: crea il capo e cancella la richiesta insieme", async () => {
    const db = asUser(ADMIN);
    const batch = writeBatch(db);
    batch.set(doc(db, 'members', IN_ATTESA), member({ name: 'In attesa' }));
    batch.delete(doc(db, 'requests', IN_ATTESA));
    await expect(batch.commit()).resolves.toBeUndefined();
  });

  it('nega un capo con un campo non previsto', async () => {
    await denied(setDoc(doc(asUser(ADMIN), 'members', 'nuovo@example.com'), member({ role: 'admin' })));
  });

  it("nega un capo con l'email in maiuscolo come identificativo", async () => {
    await denied(setDoc(doc(asUser(ADMIN), 'members', 'Nuovo@example.com'), member()));
  });

  it('nega un capo senza nome o con data impostata dal client', async () => {
    const db = asUser(ADMIN);
    await denied(setDoc(doc(db, 'members', 'nuovo@example.com'), member({ name: '' })));
    await denied(setDoc(doc(db, 'members', 'nuovo@example.com'), member({ approvedAt: Timestamp.now() })));
  });

  it("nega l'ingresso di un'email bloccata", async () => {
    await denied(setDoc(doc(asUser(ADMIN), 'members', BLOCCATO), member()));
  });
});

describe('modifiche e rimozioni', () => {
  it("l'amministratore cambia il nome di un capo", async () => {
    await expect(updateDoc(doc(asUser(ADMIN), 'members', CAPO.email), { name: 'Nuovo nome' })).resolves.toBeUndefined();
  });

  it('un capo non cambia nessun nome, nemmeno il proprio', async () => {
    const db = asUser(CAPO);
    await denied(updateDoc(doc(db, 'members', CAPO.email), { name: 'Nuovo nome' }));
    await denied(updateDoc(doc(db, 'members', ALTRO_CAPO), { name: 'Nome falso' }));
  });

  it("nega all'amministratore la modifica di campi diversi dal nome o un nome vuoto", async () => {
    const db = asUser(ADMIN);
    await denied(updateDoc(doc(db, 'members', CAPO.email), { approvedAt: serverTimestamp() }));
    await denied(updateDoc(doc(db, 'members', CAPO.email), { name: '' }));
  });

  it("solo l'amministratore rimuove un capo", async () => {
    await denied(deleteDoc(doc(asUser(CAPO), 'members', ALTRO_CAPO)));
    await expect(deleteDoc(doc(asUser(ADMIN), 'members', ALTRO_CAPO))).resolves.toBeUndefined();
  });

  it("l'amministratore aggiunge direttamente un capo senza richiesta", async () => {
    await expect(setDoc(doc(asUser(ADMIN), 'members', 'nuovo@example.com'), member())).resolves.toBeUndefined();
  });
});

describe('email bloccate', () => {
  it('un capo non legge né crea email bloccate', async () => {
    const db = asUser(CAPO);
    await denied(getDocs(collection(db, 'blocked')));
    await denied(setDoc(doc(db, 'blocked', 'altro-ancora@example.com'), { blockedAt: serverTimestamp() }));
  });

  it("l'amministratore legge l'elenco dei capi senza essere capo", async () => {
    await expect(getDocs(collection(asUser(ADMIN), 'members'))).resolves.toBeDefined();
  });

  it("l'amministratore blocca un capo rimuovendolo in un'unica operazione", async () => {
    const db = asUser(ADMIN);
    const batch = writeBatch(db);
    batch.delete(doc(db, 'members', ALTRO_CAPO));
    batch.set(doc(db, 'blocked', ALTRO_CAPO), { blockedAt: serverTimestamp() });
    await expect(batch.commit()).resolves.toBeUndefined();
  });

  it("l'amministratore legge e sblocca le email bloccate", async () => {
    const db = asUser(ADMIN);
    await expect(getDocs(collection(db, 'blocked'))).resolves.toBeDefined();
    await expect(deleteDoc(doc(db, 'blocked', BLOCCATO))).resolves.toBeUndefined();
  });

  it('nega un blocco con campi non previsti', async () => {
    await denied(
      setDoc(doc(asUser(ADMIN), 'blocked', 'altro-ancora@example.com'), { blockedAt: serverTimestamp(), reason: 'x' }),
    );
  });
});

describe('configurazione amministratore', () => {
  it("solo l'amministratore legge config/admin", async () => {
    await expect(getDoc(doc(asUser(ADMIN), 'config/admin'))).resolves.toBeDefined();
    await denied(getDoc(doc(asUser(CAPO), 'config/admin')));
    await denied(getDoc(doc(asUser(ESTERNO), 'config/admin')));
  });

  it("nessuno può scrivere config/admin, nemmeno l'amministratore", async () => {
    await denied(setDoc(doc(asUser(ADMIN), 'config/admin'), { uid: ADMIN.uid }));
    await denied(setDoc(doc(asUser(CAPO), 'config/admin'), { uid: CAPO.uid }));
  });
});
