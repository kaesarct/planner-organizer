import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Members } from '../core/members';
import { Session } from '../core/session';
import { Task, TaskStatus, Tasks } from '../core/tasks';
import { dayFromInput } from '../core/dates';
import { TasksList } from './tasks-list';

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
    createdAt: new Date('2026-12-01T10:00:00Z'),
    updatedBy: ME,
    updatedAt: new Date('2026-12-01T10:00:00Z'),
    ...extra,
  };
}

class FakeTasks {
  calls: string[] = [];
  failNext = false;
  data: Task[] = [
    task('mio-da-fare', { dueDate: dayFromInput('2020-01-10') }),
    task('mio-fatto', { status: 'done' }),
    task('altrui-in-corso', { assignees: ['altro@example.com', 'ex@example.com'], status: 'doing' }),
  ];

  listMine = async (email: string) => this.data.filter((t) => t.assignees.includes(email));
  list = async (statuses: TaskStatus[]) => {
    this.calls.push(`list ${statuses.join(',')}`);
    return this.data.filter((t) => statuses.includes(t.status));
  };
  setStatus = async (id: string, status: TaskStatus, me: string) => {
    if (this.failNext) {
      this.failNext = false;
      throw new Error('permission-denied');
    }
    this.calls.push(`setStatus ${id} ${status} ${me}`);
    this.data = this.data.map((t) => (t.id === id ? { ...t, status } : t));
  };
}

interface Page {
  setView(view: 'mine' | 'all'): Promise<void>;
  setFilter(filter: string): Promise<void>;
  changeStatus(task: Task, status: TaskStatus): Promise<void>;
}

describe('TasksList', () => {
  let fixture: ComponentFixture<TasksList>;
  let tasks: FakeTasks;

  async function render(): Promise<HTMLElement> {
    tasks = new FakeTasks();
    TestBed.configureTestingModule({
      imports: [TasksList],
      providers: [
        provideRouter([]),
        { provide: Tasks, useValue: tasks },
        {
          provide: Members,
          useValue: {
            list: async () => [
              { email: ME, name: 'Capo' },
              { email: 'altro@example.com', name: 'Altro' },
            ],
          },
        },
        { provide: Session, useValue: { state: signal({ status: 'member', email: ME, isAdmin: false }) } },
      ],
    });
    fixture = TestBed.createComponent(TasksList);
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  async function act(action: (page: Page) => Promise<void>): Promise<string> {
    await action(fixture.componentInstance as unknown as Page);
    fixture.detectChanges();
    return (fixture.nativeElement as HTMLElement).textContent!;
  }

  it('di base mostra i miei incarichi aperti, con scadenza superata evidenziata', async () => {
    const text = (await render()).textContent!;
    expect(text).toContain('mio-da-fare');
    expect(text).toContain('entro il 10/01/2020 (scaduto)');
    expect(text).not.toContain('mio-fatto');
    expect(text).not.toContain('altrui-in-corso');
  });

  it('"Tutti" chiede gli stati del filtro e mostra i nomi, o l\'email di chi non è più capo', async () => {
    await render();
    const text = await act((page) => page.setView('all'));
    expect(tasks.calls).toEqual(['list todo,doing']);
    expect(text).toContain('altrui-in-corso');
    expect(text).toContain('Altro, ex@example.com');
  });

  it('il filtro "Fatti" mostra solo i completati', async () => {
    await render();
    const text = await act((page) => page.setFilter('done'));
    expect(text).toContain('mio-fatto');
    expect(text).not.toContain('mio-da-fare');
  });

  it("cambia lo stato firmando con la mia email e ricarica l'elenco", async () => {
    await render();
    const text = await act((page) => page.changeStatus(tasks.data[0], 'done'));
    expect(tasks.calls).toEqual([`setStatus mio-da-fare done ${ME}`]);
    expect(text).toContain('«mio-da-fare»: fatto.');
    expect(text).toContain('Nessun incarico.');
  });

  it("se il cambio di stato fallisce mostra l'errore", async () => {
    await render();
    tasks.failNext = true;
    await act((page) => page.changeStatus(tasks.data[0], 'done'));
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain(
      'Non è stato possibile cambiare lo stato',
    );
  });
});
