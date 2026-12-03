import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AccessRequest, AccessRequests } from '../core/access-requests';
import { Administration, BlockedEmail } from '../core/administration';
import { Member, Members } from '../core/members';
import { Session } from '../core/session';
import { Admin } from './admin';

const REQUEST: AccessRequest = {
  email: 'attesa@example.com',
  name: 'In Attesa',
  requestedAt: new Date('2026-12-03T10:00:00Z'),
};

class FakeData {
  calls: string[] = [];
  pending: AccessRequest[] = [REQUEST];
  members: Member[] = [
    { email: 'admin@example.com', name: 'Admin' },
    { email: 'capo@example.com', name: 'Capo' },
  ];
  blocked: BlockedEmail[] = [{ email: 'bloccato@example.com', blockedAt: new Date('2026-12-01T10:00:00Z') }];
  failNext = false;

  private async act(call: string, change: () => void): Promise<void> {
    if (this.failNext) {
      this.failNext = false;
      throw new Error('permission-denied');
    }
    this.calls.push(call);
    change();
  }

  requests = { list: async () => [...this.pending] };
  membersService = {
    list: async () => [...this.members],
    remove: (email: string) => this.act(`remove ${email}`, () => (this.members = this.members.filter((m) => m.email !== email))),
    rename: (email: string, name: string) =>
      this.act(`rename ${email} ${name}`, () => (this.members = this.members.map((m) => (m.email === email ? { ...m, name } : m)))),
  };
  administration = {
    pendingCount: signal(0),
    refreshPendingCount: async () => this.administration.pendingCount.set(this.pending.length),
    listBlocked: async () => [...this.blocked],
    approve: (request: AccessRequest) =>
      this.act(`approve ${request.email}`, () => {
        this.pending = [];
        this.members = [...this.members, { email: request.email, name: request.name }];
      }),
    addMember: (email: string, name: string) =>
      this.act(`addMember ${email} ${name}`, () => (this.members = [...this.members, { email, name }])),
    reject: (email: string) => this.act(`reject ${email}`, () => (this.pending = [])),
    rejectAndBlock: (email: string) => this.act(`rejectAndBlock ${email}`, () => (this.pending = [])),
    removeAndBlock: (email: string) => this.act(`removeAndBlock ${email}`, () => (this.members = this.members.filter((m) => m.email !== email))),
    unblock: (email: string) => this.act(`unblock ${email}`, () => (this.blocked = [])),
  };
}

describe('Admin', () => {
  let fixture: ComponentFixture<Admin>;
  let data: FakeData;

  async function render(): Promise<HTMLElement> {
    data = new FakeData();
    TestBed.configureTestingModule({
      imports: [Admin],
      providers: [
        { provide: AccessRequests, useValue: data.requests },
        { provide: Members, useValue: data.membersService },
        { provide: Administration, useValue: data.administration },
        { provide: Session, useValue: { state: signal({ status: 'member', email: 'admin@example.com', isAdmin: true }) } },
      ],
    });
    fixture = TestBed.createComponent(Admin);
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  function button(element: HTMLElement, label: string): HTMLButtonElement {
    const found = Array.from(element.querySelectorAll('button')).find((b) => b.textContent?.trim() === label);
    expect(found, `pulsante "${label}"`).toBeDefined();
    return found!;
  }

  async function click(element: HTMLElement, label: string): Promise<HTMLElement> {
    button(element, label).click();
    await fixture.whenStable();
    fixture.detectChanges();
    return element;
  }

  afterEach(() => vi.restoreAllMocks());

  it('mostra richieste, capi e bloccati; accanto al proprio nome solo "Modifica nome"', async () => {
    const element = await render();
    expect(element.textContent).toContain('attesa@example.com — chiesta il 03/12/2026');
    expect(element.textContent).toContain('bloccato@example.com — bloccata il 01/12/2026');
    const own = Array.from(element.querySelectorAll('.people li')).find((li) => li.textContent?.includes('(tu)'));
    expect(Array.from(own!.querySelectorAll('button')).map((b) => b.textContent?.trim())).toEqual(['Modifica nome']);
    expect(data.administration.pendingCount()).toBe(1);
  });

  it('approva senza conferma, aggiorna gli elenchi e il contatore', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm');
    const element = await click(await render(), 'Approva');
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(data.calls).toEqual(['approve attesa@example.com']);
    expect(element.textContent).toContain('In Attesa ora è tra i capi.');
    expect(element.textContent).toContain('Nessuna richiesta in attesa.');
    expect(data.administration.pendingCount()).toBe(0);
  });

  it('"Rifiuta e blocca" e "Rimuovi e blocca" chiedono conferma e non fanno nulla se annullati', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    const element = await render();
    await click(element, 'Rifiuta e blocca');
    await click(element, 'Rimuovi e blocca');
    expect(data.calls).toEqual([]);
  });

  it('con conferma esegue "Rifiuta e blocca", "Rimuovi e blocca" e "Sblocca"', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const element = await render();
    await click(element, 'Rifiuta e blocca');
    await click(element, 'Rimuovi e blocca');
    await click(element, 'Sblocca');
    expect(data.calls).toEqual([
      'rejectAndBlock attesa@example.com',
      'removeAndBlock capo@example.com',
      'unblock bloccato@example.com',
    ]);
  });

  it("se l'operazione viene rifiutata mostra l'errore e ricarica i dati", async () => {
    const element = await render();
    data.failNext = true;
    await click(element, 'Approva');
    expect(element.querySelector('[role="alert"]')?.textContent).toContain('Operazione non riuscita');
    expect(element.textContent).toContain('attesa@example.com');
  });

  async function addMember(name: string, email: string): Promise<HTMLElement> {
    const page = fixture.componentInstance as unknown as {
      addForm: { setValue(value: { name: string; email: string }): void };
      add(formDirective: { resetForm(): void }): Promise<void>;
    };
    page.addForm.setValue({ name, email });
    await page.add({ resetForm: () => undefined });
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('aggiunge un capo direttamente, con email in minuscolo e nome ripulito', async () => {
    await render();
    const element = await addMember('  Nuova Persona ', ' Nuova@Example.com ');
    expect(data.calls).toEqual(['addMember nuova@example.com Nuova Persona']);
    expect(element.textContent).toContain('Nuova Persona è stato aggiunto ai capi.');
  });

  it('non aggiunge chi è già capo, ha una richiesta in attesa o è bloccato', async () => {
    await render();
    expect((await addMember('Capo', 'Capo@example.com')).textContent).toContain('è già tra i capi');
    expect((await addMember('Attesa', 'attesa@example.com')).textContent).toContain('approvala dall');
    expect((await addMember('Bloccato', 'bloccato@example.com')).textContent).toContain('sbloccala prima');
    expect(data.calls).toEqual([]);
  });

  it('modifica il nome di un capo', async () => {
    const element = await render();
    const row = Array.from(element.querySelectorAll('.people li')).find((li) => li.textContent?.includes('capo@example.com'))!;
    (Array.from(row.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'Modifica nome') as HTMLButtonElement).click();
    fixture.detectChanges();
    const page = fixture.componentInstance as unknown as { nameForm: { setValue(v: { name: string }): void } };
    page.nameForm.setValue({ name: ' Capo Rinominato ' });
    fixture.detectChanges();
    await click(element, 'Salva');
    expect(data.calls).toEqual(['rename capo@example.com Capo Rinominato']);
    expect(element.textContent).toContain('Capo Rinominato · capo@example.com');
  });
});
