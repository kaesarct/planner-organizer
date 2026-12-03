import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { dayFromInput } from '../core/dates';
import { Members } from '../core/members';
import { Report, Reports } from '../core/reports';
import { Session } from '../core/session';
import { Task, Tasks } from '../core/tasks';
import { ReportDetail } from './report-detail';

const ME = 'capo@example.com';

const REPORT: Report = {
  id: 'r1',
  date: dayFromInput('2026-12-01')!,
  meetingType: 'coca',
  body: 'Prima riga\n<b>non è HTML</b>',
  createdBy: 'altro@example.com',
  createdAt: new Date('2026-12-01T20:00:00Z'),
  updatedBy: ME,
  updatedAt: new Date('2026-12-02T20:00:00Z'),
};

const TASK: Task = {
  id: 't1',
  title: 'Prenotare la sede',
  description: '',
  assignees: [ME],
  dueDate: null,
  status: 'doing',
  reportId: 'r1',
  createdBy: ME,
  createdAt: null,
  updatedBy: ME,
  updatedAt: null,
};

describe('ReportDetail', () => {
  let fixture: ComponentFixture<ReportDetail>;
  let calls: string[];

  async function render(report: Report | null, isAdmin = false): Promise<HTMLElement> {
    calls = [];
    TestBed.configureTestingModule({
      imports: [ReportDetail],
      providers: [
        provideRouter([]),
        {
          provide: Reports,
          useValue: {
            get: async () => report,
            remove: async (id: string) => {
              calls.push(`remove ${id}`);
            },
          },
        },
        { provide: Tasks, useValue: { listForReport: async () => [TASK] } },
        { provide: Members, useValue: { list: async () => [{ email: 'altro@example.com', name: 'Altro' }] } },
        { provide: Session, useValue: { state: signal({ status: 'member', email: ME, isAdmin }) } },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: 'r1' }) } } },
      ],
    });
    vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture = TestBed.createComponent(ReportDetail);
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  function buttons(element: HTMLElement): string[] {
    return Array.from(element.querySelectorAll('button')).map((b) => b.textContent!.trim());
  }

  afterEach(() => vi.restoreAllMocks());

  it('mostra titolo, testo come testo semplice, autori e incarichi collegati', async () => {
    const element = await render(REPORT);
    expect(element.querySelector('h1')?.textContent).toBe('Co.Ca. — 01/12/2026');
    const body = element.querySelector('.body')!;
    expect(body.textContent).toBe('Prima riga\n<b>non è HTML</b>');
    expect(body.querySelector('b')).toBeNull();
    expect(element.textContent).toContain('Scritto da Altro il 01/12/2026');
    expect(element.textContent).toContain(`ultima modifica di ${ME} il 02/12/2026`);
    expect(element.querySelector('a[href="/incarichi/t1"]')?.textContent).toContain('Prenotare la sede');
    expect(element.textContent).toContain('In corso');
    expect(element.querySelector('a[href="/incarichi/nuovo?resoconto=r1"]')?.textContent).toContain('Aggiungi incarico');
    expect(element.querySelector('a[href="/resoconti/r1/modifica"]')).not.toBeNull();
  });

  it('"Elimina" non compare a chi non è autore né amministratore', async () => {
    expect(buttons(await render(REPORT))).not.toContain('Elimina');
  });

  it("l'autore vede \"Elimina\"", async () => {
    expect(buttons(await render({ ...REPORT, createdBy: ME }))).toContain('Elimina');
  });

  it("l'amministratore elimina dopo la conferma, che avvisa che gli incarichi restano", async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const element = await render(REPORT, true);
    Array.from(element.querySelectorAll('button'))
      .find((b) => b.textContent?.trim() === 'Elimina')!
      .click();
    await fixture.whenStable();
    expect(confirm.mock.calls[0][0]).toContain('Gli incarichi collegati restano');
    expect(calls).toEqual(['remove r1']);
  });

  it('"Condividi" manda solo tipo, data e link, mai il testo', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const element = await render(REPORT);
    Array.from(element.querySelectorAll('button'))
      .find((b) => b.textContent?.trim() === 'Condividi')!
      .click();
    await fixture.whenStable();
    const url = decodeURIComponent(open.mock.calls[0][0] as string);
    expect(url).toBe(`https://wa.me/?text=Resoconto Co.Ca. — 01/12/2026: ${location.origin}/resoconti/r1`);
    expect(url).not.toContain('Prima riga');
  });

  it('se il resoconto non esiste più lo dice', async () => {
    const element = await render(null);
    expect(element.textContent).toContain('Questo resoconto non esiste più');
    expect(element.textContent).not.toContain('Aggiungi incarico');
  });
});
