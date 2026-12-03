import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, CanActivateFn, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { adminOnly, membersOnly, notInvitedOnly, signedOutOnly } from './access.guard';
import { ResolvedSessionState, Session } from './session';

const member: ResolvedSessionState = { status: 'member', email: 'capo@example.com', isAdmin: false };
const adminMember: ResolvedSessionState = { status: 'member', email: 'admin@example.com', isAdmin: true };
const notInvited: ResolvedSessionState = { status: 'not-invited', email: 'esterno@example.com', isAdmin: false };
const adminNotInvited: ResolvedSessionState = { status: 'not-invited', email: 'admin@example.com', isAdmin: true };
const signedOut: ResolvedSessionState = { status: 'signed-out' };

async function run(guard: CanActivateFn, state: ResolvedSessionState): Promise<boolean | string> {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [provideRouter([]), { provide: Session, useValue: { resolved: async () => state } }],
  });
  const result = await TestBed.runInInjectionContext(() =>
    guard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
  );
  return result instanceof UrlTree ? result.toString() : (result as boolean);
}

describe('guardie di accesso', () => {
  it('home: solo per i capi', async () => {
    expect(await run(membersOnly, member)).toBe(true);
    expect(await run(membersOnly, signedOut)).toBe('/accesso');
  });

  it('home: chi non è invitato va sulla pagina dedicata', async () => {
    expect(await run(membersOnly, notInvited)).toBe('/non-invitato');
  });

  it('admin: solo per l\'amministratore, anche se non è tra i capi', async () => {
    expect(await run(adminOnly, adminMember)).toBe(true);
    expect(await run(adminOnly, adminNotInvited)).toBe(true);
    expect(await run(adminOnly, member)).toBe('/');
    expect(await run(adminOnly, signedOut)).toBe('/accesso');
  });

  it('accesso: chi è già collegato viene rimandato alla sua pagina', async () => {
    expect(await run(signedOutOnly, signedOut)).toBe(true);
    expect(await run(signedOutOnly, member)).toBe('/');
  });

  it('non invitato: solo per chi non è tra i capi', async () => {
    expect(await run(notInvitedOnly, notInvited)).toBe(true);
    expect(await run(notInvitedOnly, member)).toBe('/');
  });

  it('se la verifica dell\'accesso fallisce, la navigazione si ferma', async () => {
    expect(await run(membersOnly, { status: 'error' })).toBe(false);
  });
});
