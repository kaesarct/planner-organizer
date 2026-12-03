import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { dayFromInput } from '../core/dates';
import { Report, Reports } from '../core/reports';
import { ReportsList } from './reports-list';

const REPORT: Report = {
  id: 'r1',
  date: dayFromInput('2026-12-01')!,
  meetingType: 'coca',
  body: 'Testo',
  createdBy: 'capo@example.com',
  createdAt: null,
  updatedBy: 'capo@example.com',
  updatedAt: null,
};

describe('ReportsList', () => {
  async function render(list: () => Promise<Report[]>): Promise<HTMLElement> {
    TestBed.configureTestingModule({
      imports: [ReportsList],
      providers: [provideRouter([]), { provide: Reports, useValue: { list } }],
    });
    const fixture = TestBed.createComponent(ReportsList);
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('mostra i resoconti con tipo e data, collegati al dettaglio', async () => {
    const element = await render(async () => [REPORT]);
    const link = element.querySelector('a[href="/resoconti/r1"]');
    expect(link?.textContent).toContain('Co.Ca. — 01/12/2026');
  });

  it('senza resoconti lo dice', async () => {
    const element = await render(async () => []);
    expect(element.textContent).toContain('Nessun resoconto.');
  });

  it("se il caricamento fallisce mostra l'errore", async () => {
    const element = await render(async () => {
      throw new Error('offline');
    });
    expect(element.querySelector('[role="alert"]')?.textContent).toContain('Non è stato possibile caricare i resoconti');
  });
});
