import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore/lite';
import { asUser, closeAll, unauthenticated } from './emulator';
import { ADMIN, ALTRO_CAPO, CAPO, denied, ESTERNO, REPORT_ID, seed } from './seed';

function report(extra: Record<string, unknown> = {}) {
  return {
    date: Timestamp.fromDate(new Date('2026-12-01T19:00:00Z')),
    meetingType: 'coca',
    body: 'Decisioni della riunione',
    createdBy: CAPO.email,
    createdAt: serverTimestamp(),
    updatedBy: CAPO.email,
    updatedAt: serverTimestamp(),
    ...extra,
  };
}

function edit(extra: Record<string, unknown> = {}) {
  return { body: 'Testo corretto', updatedBy: CAPO.email, updatedAt: serverTimestamp(), ...extra };
}

beforeEach(seed);
afterEach(closeAll);

describe('lettura', () => {
  it('i capi leggono elenco e dettaglio', async () => {
    const db = asUser(CAPO);
    expect((await getDocs(collection(db, 'reports'))).size).toBe(1);
    expect((await getDoc(doc(db, 'reports', REPORT_ID))).exists()).toBe(true);
  });

  it('nega la lettura a chi non è autenticato, non è capo o non ha verificato l\'email', async () => {
    await denied(getDocs(collection(unauthenticated(), 'reports')));
    await denied(getDocs(collection(asUser(ESTERNO), 'reports')));
    await denied(getDoc(doc(asUser({ ...CAPO, emailVerified: false }), 'reports', REPORT_ID)));
  });
});

describe('creazione', () => {
  it('un capo crea un resoconto valido, anche con 20.000 caratteri', async () => {
    const db = asUser(CAPO);
    await addDoc(collection(db, 'reports'), report());
    await addDoc(collection(db, 'reports'), report({ meetingType: 'consiglio', body: 'x'.repeat(20000) }));
    await addDoc(collection(db, 'reports'), report({ meetingType: 'altro' }));
  });

  it('chi non è capo non crea resoconti', async () => {
    await denied(addDoc(collection(asUser(ESTERNO), 'reports'), report({ createdBy: ESTERNO.email, updatedBy: ESTERNO.email })));
  });

  it("non si può firmare a nome di un altro né scegliere l'ora", async () => {
    const reports = collection(asUser(CAPO), 'reports');
    await denied(addDoc(reports, report({ createdBy: ALTRO_CAPO })));
    await denied(addDoc(reports, report({ updatedBy: ALTRO_CAPO })));
    await denied(addDoc(reports, report({ createdAt: Timestamp.now() })));
    await denied(addDoc(reports, report({ updatedAt: Timestamp.now() })));
  });

  it('rifiuta campi in più o mancanti', async () => {
    const reports = collection(asUser(CAPO), 'reports');
    await denied(addDoc(reports, report({ title: 'extra' })));
    const { body: _body, ...withoutBody } = report();
    await denied(addDoc(reports, withoutBody));
  });

  it('rifiuta tipo di riunione, testo e data non validi', async () => {
    const reports = collection(asUser(CAPO), 'reports');
    await denied(addDoc(reports, report({ meetingType: 'gita' })));
    await denied(addDoc(reports, report({ body: '' })));
    await denied(addDoc(reports, report({ body: 'x'.repeat(20001) })));
    await denied(addDoc(reports, report({ body: 42 })));
    await denied(addDoc(reports, report({ date: '2026-12-01' })));
  });
});

describe('modifica', () => {
  it('un capo modifica il resoconto di un altro e ne diventa l\'ultimo autore', async () => {
    const db = asUser(CAPO);
    await updateDoc(doc(db, 'reports', REPORT_ID), edit({ meetingType: 'consiglio' }));
    const saved = await getDoc(doc(db, 'reports', REPORT_ID));
    expect(saved.get('updatedBy')).toBe(CAPO.email);
    expect(saved.get('createdBy')).toBe(ALTRO_CAPO);
  });

  it("chi modifica deve risultare come ultimo autore, all'ora del server", async () => {
    const ref = doc(asUser(CAPO), 'reports', REPORT_ID);
    await denied(updateDoc(ref, { body: 'Senza firma' }));
    await denied(updateDoc(ref, edit({ updatedBy: ALTRO_CAPO })));
    await denied(updateDoc(ref, edit({ updatedAt: Timestamp.now() })));
  });

  it('autore e data di creazione non cambiano', async () => {
    const ref = doc(asUser(CAPO), 'reports', REPORT_ID);
    await denied(updateDoc(ref, edit({ createdBy: CAPO.email })));
    await denied(updateDoc(ref, edit({ createdAt: serverTimestamp() })));
  });

  it('rifiuta valori non validi e campi in più anche in modifica', async () => {
    const ref = doc(asUser(CAPO), 'reports', REPORT_ID);
    await denied(updateDoc(ref, edit({ meetingType: 'gita' })));
    await denied(updateDoc(ref, edit({ body: '' })));
    await denied(updateDoc(ref, edit({ extra: true })));
  });

  it('chi non è capo non modifica', async () => {
    await denied(updateDoc(doc(asUser(ESTERNO), 'reports', REPORT_ID), edit({ updatedBy: ESTERNO.email })));
  });
});

describe('eliminazione', () => {
  it("l'autore elimina il proprio resoconto", async () => {
    const db = asUser(CAPO);
    const ref = doc(db, 'reports', 'reportCapo');
    await setDoc(ref, report());
    await deleteDoc(ref);
  });

  it('un capo non elimina il resoconto di un altro; l\'amministratore sì', async () => {
    await denied(deleteDoc(doc(asUser(CAPO), 'reports', REPORT_ID)));
    await denied(deleteDoc(doc(asUser(ESTERNO), 'reports', REPORT_ID)));
    await deleteDoc(doc(asUser(ADMIN), 'reports', REPORT_ID));
  });
});
