import { doc, setDoc, Timestamp } from 'firebase/firestore/lite';
import { expect } from 'vitest';
import { clearFirestore, withoutRules } from './emulator';

export const ADMIN = { uid: 'admin-uid', email: 'admin@example.com' };
export const CAPO = { uid: 'capo-uid', email: 'capo@example.com' };
export const ALTRO_CAPO = 'altro@example.com';
export const ALTRO = { uid: 'altro-uid', email: ALTRO_CAPO };
export const REPORT_ID = 'reportAltro';
export const TASK_ID = 'taskAltro';
export const BLOCCATO = 'bloccato@example.com';
export const ESTERNO = { uid: 'esterno-uid', email: 'esterno@example.com' };
export const IN_ATTESA = 'attesa@example.com';

export async function denied(operation: Promise<unknown>): Promise<void> {
  await expect(operation).rejects.toMatchObject({ code: 'permission-denied' });
}

export async function seed(): Promise<void> {
  await clearFirestore();
  const db = withoutRules();
  const at = Timestamp.now();
  await setDoc(doc(db, 'config/admin'), { uid: ADMIN.uid });
  await setDoc(doc(db, 'members', CAPO.email), { name: 'Capo', approvedAt: at });
  await setDoc(doc(db, 'members', ALTRO_CAPO), { name: 'Altro', approvedAt: at });
  await setDoc(doc(db, 'blocked', BLOCCATO), { blockedAt: at });
  await setDoc(doc(db, 'requests', IN_ATTESA), { name: 'In attesa', requestedAt: at });
  const authored = { createdBy: ALTRO_CAPO, createdAt: at, updatedBy: ALTRO_CAPO, updatedAt: at };
  await setDoc(doc(db, 'reports', REPORT_ID), { date: at, meetingType: 'coca', body: 'Resoconto di Altro', ...authored });
  await setDoc(doc(db, 'tasks', TASK_ID), {
    title: 'Incarico di Altro',
    description: '',
    assignees: [CAPO.email],
    dueDate: null,
    status: 'todo',
    reportId: REPORT_ID,
    ...authored,
  });
}
