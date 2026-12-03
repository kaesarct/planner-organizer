import {
  Auth,
  GoogleAuthProvider,
  User,
  isSignInWithEmailLink,
  onAuthStateChanged,
  sendSignInLinkToEmail,
  signInWithEmailLink,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { Firestore, doc, getDoc } from 'firebase/firestore/lite';
import { AuthGateway, AuthUser } from './auth-gateway';

function toAuthUser(user: User): AuthUser {
  return { uid: user.uid, email: user.email, emailVerified: user.emailVerified };
}

// Le regole negano la lettura a chi non è capo/amministratore: il rifiuto equivale a "no".
async function readAllowed<T>(read: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await read();
  } catch (error) {
    if ((error as { code?: string }).code === 'permission-denied') {
      return fallback;
    }
    throw error;
  }
}

export class FirebaseAuthGateway extends AuthGateway {
  constructor(
    private readonly auth: Auth,
    private readonly firestore: Firestore,
  ) {
    super();
  }

  onUserChanged(callback: (user: AuthUser | null) => void): void {
    onAuthStateChanged(this.auth, (user) => callback(user ? toAuthUser(user) : null));
  }

  isMember(email: string): Promise<boolean> {
    return readAllowed(async () => (await getDoc(doc(this.firestore, 'members', email))).exists(), false);
  }

  isAdmin(uid: string): Promise<boolean> {
    return readAllowed(
      async () => (await getDoc(doc(this.firestore, 'config', 'admin'))).get('uid') === uid,
      false,
    );
  }

  async signInWithGoogle(): Promise<AuthUser> {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    return toAuthUser((await signInWithPopup(this.auth, provider)).user);
  }

  sendSignInLink(email: string, continueUrl: string): Promise<void> {
    return sendSignInLinkToEmail(this.auth, email, { url: continueUrl, handleCodeInApp: true });
  }

  isSignInLink(url: string): boolean {
    return isSignInWithEmailLink(this.auth, url);
  }

  async completeSignInLink(email: string, url: string): Promise<AuthUser> {
    return toAuthUser((await signInWithEmailLink(this.auth, email, url)).user);
  }

  signOut(): Promise<void> {
    return signOut(this.auth);
  }
}
