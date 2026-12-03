import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore/lite';
import { asUser, closeAll, unauthenticated } from './emulator';
import { ADMIN, ALTRO_CAPO, CAPO, denied, ESTERNO, REPORT_ID, seed, TASK_ID } from './seed';

function task(extra: Record<string, unknown> = {}) {
  return {
    title: 'Prenotare la sede',
    description: '',
    assignees: [CAPO.email, ALTRO_CAPO],
    dueDate: null,
    status: 'todo',
    reportId: null,
    createdBy: CAPO.email,
    createdAt: serverTimestamp(),
    updatedBy: CAPO.email,
    updatedAt: serverTimestamp(),
    ...extra,
  };
}

function edit(extra: Record<string, unknown> = {}) {
  return { status: 'doing', updatedBy: CAPO.email, updatedAt: serverTimestamp(), ...extra };
}

beforeEach(seed);
afterEach(closeAll);

describe('lettura', () => {
  it('i capi leggono tutti i task, i propri e quelli di un resoconto', async () => {
    const db = asUser(CAPO);
    expect((await getDocs(collection(db, 'tasks'))).size).toBe(1);
    expect((await getDocs(query(collection(db, 'tasks'), where('assignees', 'array-contains', CAPO.email)))).size).toBe(1);
    expect((await getDocs(query(collection(db, 'tasks'), where('reportId', '==', REPORT_ID)))).size).toBe(1);
  });

  it('nega la lettura a chi non è autenticato o non è capo', async () => {
    await denied(getDocs(collection(unauthenticated(), 'tasks')));
    await denied(getDoc(doc(asUser(ESTERNO), 'tasks', TASK_ID)));
  });
});

describe('creazione', () => {
  it('un capo crea task validi, con o senza scadenza e resoconto', async () => {
    const tasks = collection(asUser(CAPO), 'tasks');
    await addDoc(tasks, task());
    await addDoc(
      tasks,
      task({
        title: 't'.repeat(120),
        description: 'd'.repeat(2000),
        assignees: Array.from({ length: 10 }, (_, i) => `capo${i}@example.com`),
        dueDate: Timestamp.fromDate(new Date('2026-12-20T00:00:00Z')),
        status: 'done',
        reportId: REPORT_ID,
      }),
    );
  });

  it('chi non è capo non crea task', async () => {
    await denied(addDoc(collection(asUser(ESTERNO), 'tasks'), task({ createdBy: ESTERNO.email, updatedBy: ESTERNO.email })));
  });

  it("non si può firmare a nome di un altro né scegliere l'ora", async () => {
    const tasks = collection(asUser(CAPO), 'tasks');
    await denied(addDoc(tasks, task({ createdBy: ALTRO_CAPO })));
    await denied(addDoc(tasks, task({ updatedBy: ALTRO_CAPO })));
    await denied(addDoc(tasks, task({ createdAt: Timestamp.now() })));
  });

  it('rifiuta campi in più o mancanti', async () => {
    const tasks = collection(asUser(CAPO), 'tasks');
    await denied(addDoc(tasks, task({ priority: 'alta' })));
    const { description: _description, ...withoutDescription } = task();
    await denied(addDoc(tasks, withoutDescription));
  });

  it('rifiuta titolo, descrizione, responsabili, scadenza e stato non validi', async () => {
    const tasks = collection(asUser(CAPO), 'tasks');
    await denied(addDoc(tasks, task({ title: '' })));
    await denied(addDoc(tasks, task({ title: 't'.repeat(121) })));
    await denied(addDoc(tasks, task({ description: 'd'.repeat(2001) })));
    await denied(addDoc(tasks, task({ assignees: [] })));
    await denied(addDoc(tasks, task({ assignees: Array.from({ length: 11 }, (_, i) => `c${i}@example.com`) })));
    await denied(addDoc(tasks, task({ assignees: CAPO.email })));
    await denied(addDoc(tasks, task({ dueDate: '2026-12-20' })));
    await denied(addDoc(tasks, task({ status: 'fatto' })));
  });

  it('il resoconto collegato deve esistere e avere un id valido', async () => {
    const tasks = collection(asUser(CAPO), 'tasks');
    await denied(addDoc(tasks, task({ reportId: 'inesistente' })));
    await denied(addDoc(tasks, task({ reportId: `${REPORT_ID}/x` })));
    await denied(addDoc(tasks, task({ reportId: 42 })));
  });
});

describe('modifica', () => {
  it('un capo aggiorna lo stato di un task altrui e ne diventa l\'ultimo autore', async () => {
    const db = asUser(CAPO);
    await updateDoc(doc(db, 'tasks', TASK_ID), edit());
    expect((await getDoc(doc(db, 'tasks', TASK_ID))).get('status')).toBe('doing');
  });

  it("chi modifica deve risultare come ultimo autore, all'ora del server", async () => {
    const ref = doc(asUser(CAPO), 'tasks', TASK_ID);
    await denied(updateDoc(ref, { status: 'done' }));
    await denied(updateDoc(ref, edit({ updatedBy: ALTRO_CAPO })));
    await denied(updateDoc(ref, edit({ updatedAt: Timestamp.now() })));
  });

  it('autore, data di creazione e resoconto collegato non cambiano', async () => {
    const ref = doc(asUser(CAPO), 'tasks', TASK_ID);
    await denied(updateDoc(ref, edit({ createdBy: CAPO.email })));
    await denied(updateDoc(ref, edit({ createdAt: serverTimestamp() })));
    await denied(updateDoc(ref, edit({ reportId: null })));
  });

  it('rifiuta valori non validi anche in modifica', async () => {
    const ref = doc(asUser(CAPO), 'tasks', TASK_ID);
    await denied(updateDoc(ref, edit({ status: 'fatto' })));
    await denied(updateDoc(ref, edit({ assignees: [] })));
  });

  it('chi non è capo non modifica', async () => {
    await denied(updateDoc(doc(asUser(ESTERNO), 'tasks', TASK_ID), edit({ updatedBy: ESTERNO.email })));
  });
});

describe('eliminazione', () => {
  it("l'autore elimina il proprio task", async () => {
    const ref = doc(asUser(CAPO), 'tasks', 'taskCapo');
    await setDoc(ref, task());
    await deleteDoc(ref);
  });

  it('un capo non elimina il task di un altro; l\'amministratore sì', async () => {
    await denied(deleteDoc(doc(asUser(CAPO), 'tasks', TASK_ID)));
    await denied(deleteDoc(doc(asUser(ESTERNO), 'tasks', TASK_ID)));
    await deleteDoc(doc(asUser(ADMIN), 'tasks', TASK_ID));
  });
});
