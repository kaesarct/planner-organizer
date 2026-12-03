import { Timestamp } from 'firebase/firestore/lite';

const TIME_ZONE = 'Europe/Rome';

export function toDate(value: unknown): Date | null {
  return value instanceof Timestamp ? value.toDate() : null;
}

export function formatDate(date: Date | null): string | null {
  return date?.toLocaleDateString('it-IT', { timeZone: TIME_ZONE }) ?? null;
}

// Scadenze e date delle riunioni sono giorni, non istanti: si salvano a mezzogiorno UTC, che in Europa resta lo stesso giorno.
export function dayFromInput(value: string): Date | null {
  return value ? new Date(`${value}T12:00:00Z`) : null;
}

export function dayToInput(date: Date | null): string {
  return date ? date.toISOString().slice(0, 10) : '';
}

export function todayInput(now = new Date()): string {
  return now.toLocaleDateString('sv-SE', { timeZone: TIME_ZONE });
}
