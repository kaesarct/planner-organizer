import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { dayFromInput, todayInput } from '../core/dates';
import { Report, ReportInput, Reports } from '../core/reports';
import { Session } from '../core/session';
import { ReportForm } from './report-form';

const ME = 'capo@example.com';

const EXISTING: Report = {
  id: 'r1',
  date: dayFromInput('2026-12-01')!,
  meetingType: 'consiglio',
  body: 'Testo vecchio',
  createdBy: 'altro@example.com',
  createdAt: null,
  updatedBy: 'altro@example.com',
  updatedAt: null,
};

class FakeReports {
  calls: string[] = [];
  saved: ReportInput | null = null;
  report: Report | null = EXISTING;

  get = async () => this.report;
  create = async (input: ReportInput, me: string) => {
    this.saved = input;
    this.calls.push(`create ${me}`);
    return 'nuovo';
  };
  update = async (id: string, input: ReportInput, me: string) => {
    this.saved = input;
    this.calls.push(`update ${id} ${me}`);
  };
}

interface Page {
  form: { value: Record<string, unknown>; patchValue(value: Record<string, unknown>): void; valid: boolean };
  save(): Promise<void>;
}

describe('ReportForm', () => {
  let fixture: ComponentFixture<ReportForm>;
  let reports: FakeReports;
  let navigate: ReturnType<typeof vi.spyOn>;

  async function render(id: string | null, report: Report | null = EXISTING): Promise<HTMLElement> {
    reports = new FakeReports();
    reports.report = report;
    TestBed.configureTestingModule({
      imports: [ReportForm],
      providers: [
        provideRouter([]),
        { provide: Reports, useValue: reports },
        { provide: Session, useValue: { state: signal({ status: 'member', email: ME, isAdmin: false }) } },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap(id ? { id } : {}) } },
        },
      ],
    });
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(ReportForm);
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  function page(): Page {
    return fixture.componentInstance as unknown as Page;
  }

  afterEach(() => vi.restoreAllMocks());

  it('nuovo: data di oggi, avviso sui dati dei ragazzi, testo ripulito e data a mezzogiorno UTC', async () => {
    const element = await render(null);
    expect(element.textContent).toContain('Non scrivere dati sanitari o informazioni personali dei ragazzi.');
    expect(page().form.value['date']).toBe(todayInput());
    page().form.patchValue({ date: '2026-12-02', body: '  Riga uno\nRiga due  ' });
    await page().save();
    expect(reports.calls).toEqual([`create ${ME}`]);
    expect(reports.saved).toEqual({
      date: new Date('2026-12-02T12:00:00Z'),
      meetingType: 'coca',
      body: 'Riga uno\nRiga due',
    });
    expect(navigate).toHaveBeenCalledWith(['/resoconti', 'nuovo'], { state: { notice: 'Resoconto salvato.' } });
  });

  it('un testo di soli spazi non è valido', async () => {
    await render(null);
    page().form.patchValue({ body: '   ' });
    expect(page().form.valid).toBe(false);
  });

  it('modifica: carica i dati e salva con la mia firma', async () => {
    await render('r1');
    expect(page().form.value).toEqual({ date: '2026-12-01', meetingType: 'consiglio', body: 'Testo vecchio' });
    page().form.patchValue({ body: 'Testo nuovo' });
    await page().save();
    expect(reports.calls).toEqual([`update r1 ${ME}`]);
    expect(navigate).toHaveBeenCalledWith(['/resoconti', 'r1'], { state: { notice: 'Modifiche salvate.' } });
  });

  it('se il resoconto non esiste più lo dice', async () => {
    const element = await render('sparito', null);
    expect(element.textContent).toContain('Questo resoconto non esiste più');
    expect(element.querySelector('form')).toBeNull();
  });
});
