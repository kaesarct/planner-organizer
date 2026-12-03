import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { dayFromInput, todayInput } from '../core/dates';
import { Report, Reports } from '../core/reports';
import { Session } from '../core/session';
import { Task, Tasks } from '../core/tasks';
import { CALENDAR_URL, Home } from './home';

const ME = 'capo@example.com';

function task(id: string, extra: Partial<Task> = {}): Task {
  return {
    id,
    title: id,
    description: '',
    assignees: [ME],
    dueDate: null,
    status: 'todo',
    reportId: null,
    createdBy: ME,
    createdAt: null,
    updatedBy: ME,
    updatedAt: null,
    ...extra,
  };
}

const REPORT: Report = {
  id: 'r1',
  date: dayFromInput('2026-12-01')!,
  meetingType: 'coca',
  body: 'Testo',
  createdBy: ME,
  createdAt: null,
  updatedBy: ME,
  updatedAt: null,
};

describe('Home', () => {
  let asked: string[];

  async function render(listMine: () => Promise<Task[]>, latest: () => Promise<Report[]>): Promise<HTMLElement> {
    asked = [];
    TestBed.configureTestingModule({
      imports: [Home],
      providers: [
        provideRouter([]),
        {
          provide: Tasks,
          useValue: {
            listMine: (email: string) => {
              asked.push(`listMine ${email}`);
              return listMine();
            },
          },
        },
        {
          provide: Reports,
          useValue: {
            latest: (count: number) => {
              asked.push(`latest ${count}`);
              return latest();
            },
          },
        },
        { provide: Session, useValue: { state: signal({ status: 'member', email: ME, isAdmin: false }) } },
      ],
    });
    const fixture = TestBed.createComponent(Home);
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('mostra i miei incarichi aperti, gli ultimi 3 resoconti e il calendario in una nuova scheda', async () => {
    const element = await render(
      async () => [task('aperto', { dueDate: dayFromInput('2020-01-10') }), task('fatto', { status: 'done' })],
      async () => [REPORT],
    );
    expect(asked).toEqual([`listMine ${ME}`, 'latest 3']);
    expect(element.querySelector('a[href="/incarichi/aperto"]')).not.toBeNull();
    expect(element.textContent).toContain('entro il 10/01/2020 (scaduto)');
    expect(element.querySelector('a[href="/incarichi/fatto"]')).toBeNull();
    expect(element.querySelector('a[href="/resoconti/r1"]')?.textContent).toContain('Co.Ca. — 01/12/2026');
    const calendar = element.querySelector<HTMLAnchorElement>('a[target="_blank"]')!;
    expect(calendar.href).toBe(CALENDAR_URL);
    expect(calendar.rel).toBe('noopener noreferrer');
  });

  it('il promemoria conta i miei incarichi scaduti e in scadenza, con singolare e plurale', async () => {
    const today = dayFromInput(todayInput());
    const element = await render(
      async () => [
        task('scaduto', { dueDate: dayFromInput('2020-01-10') }),
        task('oggi', { dueDate: today }),
        task('anche-oggi', { dueDate: today, status: 'doing' }),
        task('oggi-ma-fatto', { dueDate: today, status: 'done' }),
        task('senza-scadenza'),
      ],
      async () => [],
    );
    expect(element.querySelector('.reminder')?.textContent).toBe(
      'Hai 1 incarico scaduto e 2 incarichi in scadenza nei prossimi 7 giorni.',
    );
  });

  it('solo in scadenza: il promemoria dice solo quello', async () => {
    const element = await render(async () => [task('oggi', { dueDate: dayFromInput(todayInput()) })], async () => []);
    expect(element.querySelector('.reminder')?.textContent).toBe('Hai 1 incarico in scadenza nei prossimi 7 giorni.');
  });

  it('senza dati lo dice, e il promemoria non compare', async () => {
    const element = await render(async () => [], async () => []);
    expect(element.querySelector('.reminder')).toBeNull();
    expect(element.textContent).toContain('Nessun incarico aperto.');
    expect(element.textContent).toContain('Nessun resoconto.');
  });

  it("se gli incarichi non si caricano, i resoconti restano visibili", async () => {
    const element = await render(
      async () => {
        throw new Error('offline');
      },
      async () => [REPORT],
    );
    expect(element.querySelector('[role="alert"]')?.textContent).toContain('Non è stato possibile caricare gli incarichi');
    expect(element.querySelector('a[href="/resoconti/r1"]')).not.toBeNull();
  });
});
