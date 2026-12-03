import { Injectable, inject } from '@angular/core';
import {
  DocumentSnapshot,
  Query,
  Timestamp,
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore/lite';
import { dayFromInput, dayToInput, toDate, todayInput } from './dates';
import { FIRESTORE } from './firebase';

export type TaskStatus = 'todo' | 'doing' | 'done';

export const TASK_STATUSES: { value: TaskStatus; label: string }[] = [
  { value: 'todo', label: 'Da fare' },
  { value: 'doing', label: 'In corso' },
  { value: 'done', label: 'Fatto' },
];

export const MAX_ASSIGNEES = 10;

export interface TaskInput {
  title: string;
  description: string;
  assignees: string[];
  dueDate: Date | null;
  status: TaskStatus;
}

export interface Task extends TaskInput {
  id: string;
  reportId: string | null;
  createdBy: string;
  createdAt: Date | null;
  updatedBy: string;
  updatedAt: Date | null;
}

// Prima chi ha una scadenza, dalla più vicina; a parità, il più vecchio.
export function sortByDueDate(tasks: Task[]): Task[] {
  const time = (date: Date | null, fallback: number) => date?.getTime() ?? fallback;
  return [...tasks].sort(
    (a, b) =>
      time(a.dueDate, Infinity) - time(b.dueDate, Infinity) || time(a.createdAt, 0) - time(b.createdAt, 0),
  );
}

export function isOverdue(task: Task, now = new Date()): boolean {
  return task.status !== 'done' && task.dueDate !== null && dayToInput(task.dueDate) < todayInput(now);
}

export const DUE_SOON_DAYS = 7;

// In scadenza: entro i prossimi DUE_SOON_DAYS giorni, oggi compreso (ora italiana).
export function isDueSoon(task: Task, now = new Date()): boolean {
  if (task.status === 'done' || task.dueDate === null) {
    return false;
  }
  const today = todayInput(now);
  const last = dayFromInput(today)!;
  last.setUTCDate(last.getUTCDate() + DUE_SOON_DAYS - 1);
  const day = dayToInput(task.dueDate);
  return day >= today && day <= dayToInput(last);
}

function toTask(snapshot: DocumentSnapshot): Task {
  const data = snapshot.data()!;
  return {
    id: snapshot.id,
    title: data['title'],
    description: data['description'],
    assignees: data['assignees'],
    dueDate: toDate(data['dueDate']),
    status: data['status'],
    reportId: data['reportId'],
    createdBy: data['createdBy'],
    createdAt: toDate(data['createdAt']),
    updatedBy: data['updatedBy'],
    updatedAt: toDate(data['updatedAt']),
  };
}

@Injectable({ providedIn: 'root' })
export class Tasks {
  private readonly firestore = inject(FIRESTORE);
  private readonly tasks = collection(this.firestore, 'tasks');

  listMine(email: string): Promise<Task[]> {
    return this.fetch(query(this.tasks, where('assignees', 'array-contains', email)));
  }

  list(statuses: TaskStatus[]): Promise<Task[]> {
    return this.fetch(query(this.tasks, where('status', 'in', statuses)));
  }

  listForReport(reportId: string): Promise<Task[]> {
    return this.fetch(query(this.tasks, where('reportId', '==', reportId)));
  }

  async get(id: string): Promise<Task | null> {
    const snapshot = await getDoc(doc(this.tasks, id));
    return snapshot.exists() ? toTask(snapshot) : null;
  }

  async create(input: TaskInput, reportId: string | null, me: string): Promise<string> {
    const created = await addDoc(this.tasks, {
      ...this.fields(input),
      reportId,
      createdBy: me,
      createdAt: serverTimestamp(),
      updatedBy: me,
      updatedAt: serverTimestamp(),
    });
    return created.id;
  }

  async update(id: string, input: TaskInput, me: string): Promise<void> {
    await updateDoc(doc(this.tasks, id), { ...this.fields(input), updatedBy: me, updatedAt: serverTimestamp() });
  }

  async setStatus(id: string, status: TaskStatus, me: string): Promise<void> {
    await updateDoc(doc(this.tasks, id), { status, updatedBy: me, updatedAt: serverTimestamp() });
  }

  async remove(id: string): Promise<void> {
    await deleteDoc(doc(this.tasks, id));
  }

  private fields(input: TaskInput) {
    return { ...input, dueDate: input.dueDate ? Timestamp.fromDate(input.dueDate) : null };
  }

  private async fetch(source: Query): Promise<Task[]> {
    return sortByDueDate((await getDocs(source)).docs.map(toTask));
  }
}
