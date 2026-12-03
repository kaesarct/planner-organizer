export interface AuthUser {
  uid: string;
  email: string | null;
  emailVerified: boolean;
}

// Confine verso Firebase: la logica di sessione dipende solo da questa classe, così si può provare con un finto.
export abstract class AuthGateway {
  abstract onUserChanged(callback: (user: AuthUser | null) => void): void;
  abstract isMember(email: string): Promise<boolean>;
  abstract isAdmin(uid: string): Promise<boolean>;
  abstract signInWithGoogle(): Promise<AuthUser>;
  abstract sendSignInLink(email: string, continueUrl: string): Promise<void>;
  abstract isSignInLink(url: string): boolean;
  abstract completeSignInLink(email: string, url: string): Promise<AuthUser>;
  abstract signOut(): Promise<void>;
}
