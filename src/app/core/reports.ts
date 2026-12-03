import { Injectable, inject } from '@angular/core';
import {
  DocumentSnapshot,
  Timestamp,
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore/lite';
import { formatDate, toDate } from './dates';
import { FIRESTORE } from './firebase';

export type MeetingType = 'coca' | 'consiglio' | 'altro';

export const MEETING_TYPES: { value: MeetingType; label: string }[] = [
  { value: 'coca', label: 'Co.Ca.' },
  { value: 'consiglio', label: 'Consiglio di Gruppo' },
  { value: 'altro', label: 'Altro' },
];

export const MAX_BODY_LENGTH = 20000;

export interface ReportInput {
  date: Date;
  meetingType: MeetingType;
  body: string;
}

export interface Report extends ReportInput {
  id: string;
  createdBy: string;
  createdAt: Date | null;
  updatedBy: string;
  updatedAt: Date | null;
}

export function reportTitle(report: ReportInput): string {
  return `${MEETING_TYPES.find((type) => type.value === report.meetingType)!.label} — ${formatDate(report.date)}`;
}

// Dalla riunione più recente; a parità di data, l'ultimo scritto.
export function sortByDate(reports: Report[]): Report[] {
  const time = (date: Date | null) => date?.getTime() ?? 0;
  return [...reports].sort((a, b) => time(b.date) - time(a.date) || time(b.createdAt) - time(a.createdAt));
}

function toReport(snapshot: DocumentSnapshot): Report {
  const data = snapshot.data()!;
  return {
    id: snapshot.id,
    date: toDate(data['date'])!,
    meetingType: data['meetingType'],
    body: data['body'],
    createdBy: data['createdBy'],
    createdAt: toDate(data['createdAt']),
    updatedBy: data['updatedBy'],
    updatedAt: toDate(data['updatedAt']),
  };
}

@Injectable({ providedIn: 'root' })
export class Reports {
  private readonly firestore = inject(FIRESTORE);
  private readonly reports = collection(this.firestore, 'reports');

  async list(): Promise<Report[]> {
    return sortByDate((await getDocs(this.reports)).docs.map(toReport));
  }

  async latest(count: number): Promise<Report[]> {
    return sortByDate((await getDocs(query(this.reports, orderBy('date', 'desc'), limit(count)))).docs.map(toReport));
  }

  async get(id: string): Promise<Report | null> {
    const snapshot = await getDoc(doc(this.reports, id));
    return snapshot.exists() ? toReport(snapshot) : null;
  }

  async create(input: ReportInput, me: string): Promise<string> {
    const created = await addDoc(this.reports, {
      ...this.fields(input),
      createdBy: me,
      createdAt: serverTimestamp(),
      updatedBy: me,
      updatedAt: serverTimestamp(),
    });
    return created.id;
  }

  async update(id: string, input: ReportInput, me: string): Promise<void> {
    await updateDoc(doc(this.reports, id), { ...this.fields(input), updatedBy: me, updatedAt: serverTimestamp() });
  }

  async remove(id: string): Promise<void> {
    await deleteDoc(doc(this.reports, id));
  }

  private fields(input: ReportInput) {
    return { ...input, date: Timestamp.fromDate(input.date) };
  }
}
