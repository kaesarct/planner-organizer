import { Routes } from '@angular/router';
import { adminOnly, membersOnly, notInvitedOnly, signedOutOnly } from './core/access.guard';
import { Admin } from './pages/admin';
import { CompleteSignIn } from './pages/complete-sign-in';
import { Home } from './pages/home';
import { NotInvited } from './pages/not-invited';
import { SignIn } from './pages/sign-in';

export const routes: Routes = [
  { path: 'accesso', component: SignIn, canActivate: [signedOutOnly], title: 'Accedi · Trec1 Planner' },
  { path: 'accesso/completa', component: CompleteSignIn, title: 'Accesso · Trec1 Planner' },
  { path: 'non-invitato', component: NotInvited, canActivate: [notInvitedOnly], title: 'Non invitato · Trec1 Planner' },
  { path: 'admin', component: Admin, canActivate: [adminOnly], title: 'Amministrazione · Trec1 Planner' },
  { path: '', pathMatch: 'full', component: Home, canActivate: [membersOnly], title: 'Trec1 Planner' },
  { path: '**', redirectTo: '' },
];
