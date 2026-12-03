import { Injectable, inject, signal } from '@angular/core';
import { AuthGateway, AuthUser } from './auth-gateway';

export type SessionState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'signed-out' }
  | { status: 'not-invited'; email: string; isAdmin: boolean }
  | { status: 'member'; email: string; isAdmin: boolean };

export type ResolvedSessionState = Exclude<SessionState, { status: 'loading' }>;

export function signedInUser(state: SessionState): { email: string; isAdmin: boolean } {
  return state.status === 'member' || state.status === 'not-invited'
    ? { email: state.email, isAdmin: state.isAdmin }
    : { email: '', isAdmin: false };
}

const LINK_EMAIL_KEY = 'trec1.emailForSignInLink';

interface Evaluation {
  uid: string | null;
  state: Promise<ResolvedSessionState>;
}

@Injectable({ providedIn: 'root' })
export class Session {
  private readonly gateway = inject(AuthGateway);
  private readonly stateSignal = signal<SessionState>({ status: 'loading' });
  private current: Evaluation | undefined;
  private markInitialized!: () => void;
  private readonly initialized = new Promise<void>((resolve) => (this.markInitialized = resolve));

  readonly state = this.stateSignal.asReadonly();

  constructor() {
    this.gateway.onUserChanged((user) => {
      void this.evaluate(user);
      this.markInitialized();
    });
  }

  async resolved(): Promise<ResolvedSessionState> {
    await this.initialized;
    return this.current!.state;
  }

  async signInWithGoogle(): Promise<ResolvedSessionState> {
    return this.evaluate(await this.gateway.signInWithGoogle());
  }

  // L'email resta su questo dispositivo finché il link non viene usato: se il link si apre altrove, va reinserita.
  async sendSignInLink(email: string, continueUrl: string): Promise<void> {
    await this.gateway.sendSignInLink(email, continueUrl);
    localStorage.setItem(LINK_EMAIL_KEY, email);
  }

  storedLinkEmail(): string | null {
    return localStorage.getItem(LINK_EMAIL_KEY);
  }

  isSignInLink(url: string): boolean {
    return this.gateway.isSignInLink(url);
  }

  async completeSignInLink(email: string, url: string): Promise<ResolvedSessionState> {
    const user = await this.gateway.completeSignInLink(email, url);
    localStorage.removeItem(LINK_EMAIL_KEY);
    return this.evaluate(user);
  }

  async signOut(): Promise<void> {
    await this.gateway.signOut();
    await this.evaluate(null);
  }

  // Lo stesso utente può arrivare sia dal listener sia dal risultato del login: lo si valuta una volta sola.
  // Se nel frattempo l'utente cambia, il risultato vecchio viene scartato.
  private evaluate(user: AuthUser | null): Promise<ResolvedSessionState> {
    const uid = user?.uid ?? null;
    if (this.current?.uid === uid) {
      return this.current.state;
    }
    this.stateSignal.set({ status: 'loading' });
    const evaluation: Evaluation = { uid, state: this.check(user) };
    this.current = evaluation;
    void evaluation.state.then((state) => {
      if (this.current === evaluation) {
        this.stateSignal.set(state);
      }
    });
    return evaluation.state;
  }

  private async check(user: AuthUser | null): Promise<ResolvedSessionState> {
    if (!user) {
      return { status: 'signed-out' };
    }
    const email = user.email?.toLowerCase() ?? '';
    if (!email || !user.emailVerified) {
      return { status: 'not-invited', email, isAdmin: false };
    }
    try {
      const [isMember, isAdmin] = await Promise.all([
        this.gateway.isMember(email),
        this.gateway.isAdmin(user.uid),
      ]);
      return { status: isMember ? 'member' : 'not-invited', email, isAdmin };
    } catch {
      return { status: 'error' };
    }
  }
}
