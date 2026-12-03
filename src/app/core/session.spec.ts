import { TestBed } from '@angular/core/testing';
import { AuthGateway, AuthUser } from './auth-gateway';
import { Session } from './session';

class FakeAuthGateway extends AuthGateway {
  members = new Set<string>();
  adminUid: string | null = null;
  readError: unknown = null;
  reads = 0;
  memberCheck: ((email: string) => Promise<boolean>) | null = null;
  googleUser: AuthUser | null = null;
  sentLinks: { email: string; continueUrl: string }[] = [];
  private listener: ((user: AuthUser | null) => void) | undefined;

  emit(user: AuthUser | null): void {
    this.listener?.(user);
  }

  onUserChanged(callback: (user: AuthUser | null) => void): void {
    this.listener = callback;
  }

  async isMember(email: string): Promise<boolean> {
    this.reads++;
    if (this.readError) throw this.readError;
    return this.memberCheck ? this.memberCheck(email) : this.members.has(email);
  }

  async isAdmin(uid: string): Promise<boolean> {
    if (this.readError) throw this.readError;
    return uid === this.adminUid;
  }

  async signInWithGoogle(): Promise<AuthUser> {
    return this.googleUser!;
  }

  async sendSignInLink(email: string, continueUrl: string): Promise<void> {
    this.sentLinks.push({ email, continueUrl });
  }

  isSignInLink(url: string): boolean {
    return url.includes('oobCode=');
  }

  async completeSignInLink(email: string): Promise<AuthUser> {
    return { uid: 'link-uid', email, emailVerified: true };
  }

  async signOut(): Promise<void> {}
}

const capo: AuthUser = { uid: 'capo-uid', email: 'Capo@Example.com', emailVerified: true };

describe('Session', () => {
  let gateway: FakeAuthGateway;
  let session: Session;

  beforeEach(() => {
    localStorage.clear();
    gateway = new FakeAuthGateway();
    gateway.members.add('capo@example.com');
    TestBed.configureTestingModule({ providers: [{ provide: AuthGateway, useValue: gateway }] });
    session = TestBed.inject(Session);
  });

  it("resta in caricamento finché Firebase non comunica l'utente", async () => {
    expect(session.state()).toEqual({ status: 'loading' });
    const resolved = session.resolved();
    gateway.emit(null);
    expect(await resolved).toEqual({ status: 'signed-out' });
    expect(session.state()).toEqual({ status: 'signed-out' });
  });

  it("riconosce un capo invitato, con l'email in minuscolo", async () => {
    gateway.emit(capo);
    expect(await session.resolved()).toEqual({ status: 'member', email: 'capo@example.com', isAdmin: false });
  });

  it("riconosce l'amministratore dal suo UID", async () => {
    gateway.adminUid = 'capo-uid';
    gateway.emit(capo);
    expect(await session.resolved()).toEqual({ status: 'member', email: 'capo@example.com', isAdmin: true });
  });

  it('segna come non invitato chi non è tra i capi', async () => {
    gateway.emit({ uid: 'x', email: 'esterno@example.com', emailVerified: true });
    expect(await session.resolved()).toEqual({ status: 'not-invited', email: 'esterno@example.com', isAdmin: false });
  });

  it("non legge nulla per un'email non verificata", async () => {
    gateway.emit({ ...capo, emailVerified: false });
    expect(await session.resolved()).toEqual({ status: 'not-invited', email: 'capo@example.com', isAdmin: false });
    expect(gateway.reads).toBe(0);
  });

  it('segnala un errore se la verifica non riesce per motivi diversi dai permessi', async () => {
    gateway.readError = new Error('rete assente');
    gateway.emit(capo);
    expect(await session.resolved()).toEqual({ status: 'error' });
  });

  it('scarta il risultato di un utente nel frattempo uscito', async () => {
    let finishCheck!: (isMember: boolean) => void;
    gateway.memberCheck = () => new Promise((resolve) => (finishCheck = resolve));
    gateway.emit(capo);
    await Promise.resolve();
    gateway.emit(null);
    finishCheck(true);
    await new Promise((resolve) => setTimeout(resolve));
    expect(session.state()).toEqual({ status: 'signed-out' });
  });

  it("accesso con Google: valuta l'utente una volta sola anche se arriva anche dal listener", async () => {
    gateway.emit(null);
    gateway.googleUser = capo;
    const state = await session.signInWithGoogle();
    gateway.emit(capo);
    expect(state).toEqual({ status: 'member', email: 'capo@example.com', isAdmin: false });
    expect(gateway.reads).toBe(1);
  });

  it("link via email: ricorda l'email fino al completamento dell'accesso", async () => {
    gateway.emit(null);
    await session.sendSignInLink('capo@example.com', 'http://localhost/accesso/completa');
    expect(gateway.sentLinks).toEqual([{ email: 'capo@example.com', continueUrl: 'http://localhost/accesso/completa' }]);
    expect(session.storedLinkEmail()).toBe('capo@example.com');

    const state = await session.completeSignInLink('capo@example.com', 'http://localhost/accesso/completa?oobCode=x');
    expect(state.status).toBe('member');
    expect(session.storedLinkEmail()).toBeNull();
  });

  it('logout: torna allo stato non collegato', async () => {
    gateway.emit(capo);
    await session.resolved();
    await session.signOut();
    expect(session.state()).toEqual({ status: 'signed-out' });
  });
});
