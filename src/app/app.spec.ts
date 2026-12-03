import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { Administration } from './core/administration';
import { Session, SessionState } from './core/session';

async function render(state: SessionState, pending = 0): Promise<HTMLElement> {
  const count = signal(0);
  TestBed.configureTestingModule({
    imports: [App],
    providers: [
      provideRouter([]),
      { provide: Session, useValue: { state: signal(state) } },
      {
        provide: Administration,
        useValue: { pendingCount: count, refreshPendingCount: async () => count.set(pending) },
      },
    ],
  });
  const fixture = TestBed.createComponent(App);
  await fixture.whenStable();
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('App', () => {
  it('chi non è collegato non vede "Esci" né "Amministrazione"', async () => {
    const text = (await render({ status: 'signed-out' })).querySelector('mat-toolbar')!.textContent!;
    expect(text).toContain('Trec1 Planner');
    expect(text).not.toContain('Esci');
    expect(text).not.toContain('Amministrazione');
  });

  it('un capo vede Resoconti e Incarichi, chi non è ancora invitato no', async () => {
    const member = (await render({ status: 'member', email: 'c@example.com', isAdmin: false })).querySelector('.inline-nav')!;
    expect(member.textContent).toContain('Resoconti');
    expect(member.textContent).toContain('Incarichi');
    expect(member.textContent).not.toContain('Amministrazione');
    TestBed.resetTestingModule();
    const guest = (await render({ status: 'not-invited', email: 'n@example.com', isAdmin: false })).querySelector('.inline-nav')!;
    expect(guest.textContent).not.toContain('Resoconti');
    expect(guest.textContent).toContain('Esci');
  });

  it("l'amministratore vede il link all'amministrazione, senza numero se non ci sono richieste", async () => {
    const text = (await render({ status: 'member', email: 'a@example.com', isAdmin: true })).textContent!;
    expect(text).toContain('Esci');
    expect(text).toContain('Amministrazione');
    expect(text).not.toContain('(0)');
  });

  it("accanto ad \"Amministrazione\" mostra quante richieste sono in attesa", async () => {
    const text = (await render({ status: 'member', email: 'a@example.com', isAdmin: true }, 2)).textContent!;
    expect(text).toContain('Amministrazione (2)');
  });

  it('se la verifica fallisce mostra il messaggio e "Riprova"', async () => {
    expect((await render({ status: 'error' })).textContent).toContain('Riprova');
  });
});
