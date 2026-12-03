import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { Members } from '../core/members';
import { Reports } from '../core/reports';
import { Session } from '../core/session';
import { Task, TaskInput, Tasks } from '../core/tasks';
import { dayFromInput } from '../core/dates';
import { TaskForm } from './task-form';

const ME = 'capo@example.com';

const EXISTING: Task = {
  id: 't1',
  title: 'Prenotare la sede',
  description: 'Chiamare il parroco',
  assignees: ['altro@example.com', 'ex@example.com'],
  dueDate: dayFromInput('2026-12-20'),
  status: 'doing',
  reportId: 'r1',
  createdBy: 'altro@example.com',
  createdAt: new Date('2026-12-01T10:00:00Z'),
  updatedBy: ME,
  updatedAt: new Date('2026-12-02T10:00:00Z'),
};

class FakeTasks {
  calls: string[] = [];
  saved: TaskInput | null = null;
  task: Task | null = EXISTING;

  get = async () => this.task;
  create = async (input: TaskInput, reportId: string | null, me: string) => {
    this.saved = input;
    this.calls.push(`create ${reportId} ${me}`);
    return 'nuovo';
  };
  update = async (id: string, input: TaskInput, me: string) => {
    this.saved = input;
    this.calls.push(`update ${id} ${me}`);
  };
  remove = async (id: string) => {
    this.calls.push(`remove ${id}`);
  };
}

interface Page {
  form: { setValue(value: Record<string, unknown>): void; patchValue(value: Record<string, unknown>): void; valid: boolean };
  save(): Promise<void>;
}

describe('TaskForm', () => {
  let fixture: ComponentFixture<TaskForm>;
  let tasks: FakeTasks;
  let navigate: ReturnType<typeof vi.spyOn>;

  async function render(
    params: { id?: string; resoconto?: string },
    isAdmin = false,
    task: Task | null = EXISTING,
    reportExists = true,
  ) {
    tasks = new FakeTasks();
    tasks.task = task;
    TestBed.configureTestingModule({
      imports: [TaskForm],
      providers: [
        provideRouter([]),
        { provide: Tasks, useValue: tasks },
        { provide: Reports, useValue: { get: async (id: string) => (reportExists ? { id } : null) } },
        {
          provide: Members,
          useValue: {
            list: async () => [
              { email: 'altro@example.com', name: 'Altro' },
              { email: ME, name: 'Capo' },
            ],
          },
        },
        { provide: Session, useValue: { state: signal({ status: 'member', email: ME, isAdmin }) } },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap(params.id ? { id: params.id } : {}),
              queryParamMap: convertToParamMap(params.resoconto ? { resoconto: params.resoconto } : {}),
            },
          },
        },
      ],
    });
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture = TestBed.createComponent(TaskForm);
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  function page(): Page {
    return fixture.componentInstance as unknown as Page;
  }

  afterEach(() => vi.restoreAllMocks());

  it('nuovo incarico da un resoconto: io come responsabile, testi ripuliti, scadenza a mezzogiorno UTC', async () => {
    const element = await render({ resoconto: 'r1' });
    expect(element.textContent).toContain('Nato dal resoconto della riunione');
    page().form.patchValue({ title: '  Comprare il materiale ', description: ' ', dueDate: '2026-12-24' });
    await page().save();
    expect(tasks.calls).toEqual([`create r1 ${ME}`]);
    expect(tasks.saved).toEqual({
      title: 'Comprare il materiale',
      description: '',
      assignees: [ME],
      dueDate: new Date('2026-12-24T12:00:00Z'),
      status: 'todo',
    });
    expect(navigate).toHaveBeenCalledWith(['/incarichi', 'nuovo'], { state: { notice: 'Incarico creato.' } });
  });

  it('da un resoconto che non esiste più: lo dice e crea senza collegamento', async () => {
    const element = await render({ resoconto: 'sparito' }, false, EXISTING, false);
    expect(element.textContent).toContain("Il resoconto indicato non esiste più: l'incarico verrà creato senza collegamento.");
    page().form.patchValue({ title: 'Titolo' });
    await page().save();
    expect(tasks.calls).toEqual([`create null ${ME}`]);
  });

  it('un id di resoconto non valido non viene neanche cercato', async () => {
    const element = await render({ resoconto: 'a/b' });
    expect(element.textContent).toContain('Il resoconto indicato non esiste più');
  });

  it('senza responsabili il modulo non è valido', async () => {
    await render({});
    page().form.patchValue({ title: 'Titolo', assignees: [] });
    expect(page().form.valid).toBe(false);
  });

  it("modifica: carica i dati, mostra chi è ex capo con l'email e salva con la mia firma", async () => {
    const element = await render({ id: 't1' });
    expect(element.textContent).toContain('Creato da Altro il 01/12/2026');
    expect(element.textContent).toContain('ultima modifica di Capo');
    page().form.patchValue({ status: 'done' });
    await page().save();
    fixture.detectChanges();
    expect(tasks.calls).toEqual([`update t1 ${ME}`]);
    expect(tasks.saved?.assignees).toEqual(['altro@example.com', 'ex@example.com']);
    expect(element.textContent).toContain('Modifiche salvate.');
  });

  it('"Elimina" non compare a chi non è autore né amministratore', async () => {
    const element = await render({ id: 't1' });
    expect(Array.from(element.querySelectorAll('button')).map((b) => b.textContent?.trim())).not.toContain('Elimina');
  });

  it("l'amministratore vede \"Elimina\" e, confermando, elimina", async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const element = await render({ id: 't1' }, true);
    const button = Array.from(element.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'Elimina')!;
    button.click();
    await fixture.whenStable();
    expect(tasks.calls).toEqual(['remove t1']);
  });

  it("l'autore vede \"Elimina\"", async () => {
    const element = await render({ id: 't1' }, false, { ...EXISTING, createdBy: ME });
    expect(Array.from(element.querySelectorAll('button')).map((b) => b.textContent?.trim())).toContain('Elimina');
  });

  it('avvisa di non scrivere dati dei ragazzi; "Condividi" manda solo il titolo e il link', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const element = await render({ id: 't1' });
    expect(element.textContent).toContain('Non scrivere dati sanitari o informazioni personali dei ragazzi');
    Array.from(element.querySelectorAll('button'))
      .find((b) => b.textContent?.trim() === 'Condividi')!
      .click();
    await fixture.whenStable();
    const url = decodeURIComponent(open.mock.calls[0][0] as string);
    expect(url).toBe(`https://wa.me/?text=Incarico: Prenotare la sede: ${location.origin}/incarichi/t1`);
    expect(url).not.toContain('parroco');
  });

  it('se il resoconto di origine è stato eliminato lo dice al posto del link', async () => {
    const element = await render({ id: 't1' }, false, EXISTING, false);
    expect(element.textContent).toContain('Nato da un resoconto che è stato eliminato.');
    expect(element.querySelector('a[href="/resoconti/r1"]')).toBeNull();
  });

  it('con il resoconto ancora presente mostra il link', async () => {
    const element = await render({ id: 't1' });
    expect(element.querySelector('a[href="/resoconti/r1"]')).not.toBeNull();
  });

  it('se l\'incarico non esiste più lo dice', async () => {
    const element = await render({ id: 'sparito' }, false, null);
    expect(element.textContent).toContain('Questo incarico non esiste più');
    expect(element.querySelector('form')).toBeNull();
  });
});
