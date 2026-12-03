import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { ResolvedSessionState, Session } from './session';

type AccessState = Exclude<ResolvedSessionState, { status: 'error' }>;

export function landingFor(state: AccessState): string {
  switch (state.status) {
    case 'member':
      return '/';
    case 'not-invited':
      return '/non-invitato';
    case 'signed-out':
      return '/accesso';
  }
}

// Solo esperienza d'uso: la protezione dei dati è nelle Security Rules.
export function allowOnly(isAllowed: (state: AccessState) => boolean): CanActivateFn {
  return async () => {
    const session = inject(Session);
    const router = inject(Router);
    const state = await session.resolved();
    if (state.status === 'error') {
      return false;
    }
    return isAllowed(state) || router.parseUrl(landingFor(state));
  };
}

export const membersOnly = allowOnly((state) => state.status === 'member');
export const adminOnly = allowOnly((state) => state.status !== 'signed-out' && state.isAdmin);
export const signedOutOnly = allowOnly((state) => state.status === 'signed-out');
export const notInvitedOnly = allowOnly((state) => state.status === 'not-invited');
