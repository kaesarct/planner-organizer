import { dayFromInput, dayToInput } from './dates';
import { Task, isDueSoon, isOverdue, sortByDueDate } from './tasks';

function task(id: string, extra: Partial<Task> = {}): Task {
  return {
    id,
    title: id,
    description: '',
    assignees: ['capo@example.com'],
    dueDate: null,
    status: 'todo',
    reportId: null,
    createdBy: 'capo@example.com',
    createdAt: new Date('2026-12-01T10:00:00Z'),
    updatedBy: 'capo@example.com',
    updatedAt: new Date('2026-12-01T10:00:00Z'),
    ...extra,
  };
}

describe('tasks', () => {
  it('ordina per scadenza, senza scadenza in fondo, a parità dal più vecchio', () => {
    const sorted = sortByDueDate([
      task('senza-nuovo', { createdAt: new Date('2026-12-02T10:00:00Z') }),
      task('tardi', { dueDate: dayFromInput('2026-12-20') }),
      task('senza-vecchio'),
      task('presto', { dueDate: dayFromInput('2026-12-05') }),
    ]);
    expect(sorted.map((t) => t.id)).toEqual(['presto', 'tardi', 'senza-vecchio', 'senza-nuovo']);
  });

  it('la scadenza resta lo stesso giorno andata e ritorno', () => {
    expect(dayToInput(dayFromInput('2026-12-31'))).toBe('2026-12-31');
    expect(dayFromInput('')).toBeNull();
    expect(dayToInput(null)).toBe('');
  });

  it('è scaduto solo se non fatto e la scadenza è prima di oggi (ora italiana)', () => {
    const now = new Date('2026-12-03T23:30:00Z'); // in Italia è già il 4 dicembre
    expect(isOverdue(task('ieri', { dueDate: dayFromInput('2026-12-03') }), now)).toBe(true);
    expect(isOverdue(task('oggi', { dueDate: dayFromInput('2026-12-04') }), now)).toBe(false);
    expect(isOverdue(task('fatto', { dueDate: dayFromInput('2026-12-01'), status: 'done' }), now)).toBe(false);
    expect(isOverdue(task('senza'), now)).toBe(false);
  });

  it('è in scadenza se non fatto e scade entro 7 giorni, oggi compreso (ora italiana)', () => {
    const now = new Date('2026-12-03T23:30:00Z'); // in Italia è già il 4 dicembre
    const due = (day: string, extra: Partial<Task> = {}) => isDueSoon(task(day, { dueDate: dayFromInput(day), ...extra }), now);
    expect(due('2026-12-03')).toBe(false);
    expect(due('2026-12-04')).toBe(true);
    expect(due('2026-12-10')).toBe(true);
    expect(due('2026-12-11')).toBe(false);
    expect(due('2026-12-05', { status: 'done' })).toBe(false);
    expect(isDueSoon(task('senza'), now)).toBe(false);
  });
});
