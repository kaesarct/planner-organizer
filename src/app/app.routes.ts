import { Routes } from '@angular/router';
import { adminOnly, membersOnly, notInvitedOnly, signedOutOnly } from './core/access.guard';

export const routes: Routes = [
  {
    path: 'accesso',
    loadComponent: () => import('./pages/sign-in').then((m) => m.SignIn),
    canActivate: [signedOutOnly],
    title: 'Accedi · Trec1 Planner',
  },
  {
    path: 'accesso/completa',
    loadComponent: () => import('./pages/complete-sign-in').then((m) => m.CompleteSignIn),
    title: 'Accesso · Trec1 Planner',
  },
  {
    path: 'non-invitato',
    loadComponent: () => import('./pages/not-invited').then((m) => m.NotInvited),
    canActivate: [notInvitedOnly],
    title: 'Non invitato · Trec1 Planner',
  },
  {
    path: 'admin',
    loadComponent: () => import('./pages/admin').then((m) => m.Admin),
    canActivate: [adminOnly],
    title: 'Amministrazione · Trec1 Planner',
  },
  {
    path: 'incarichi',
    loadComponent: () => import('./pages/tasks-list').then((m) => m.TasksList),
    canActivate: [membersOnly],
    title: 'Incarichi · Trec1 Planner',
  },
  {
    path: 'incarichi/nuovo',
    loadComponent: () => import('./pages/task-form').then((m) => m.TaskForm),
    canActivate: [membersOnly],
    title: 'Nuovo incarico · Trec1 Planner',
  },
  {
    path: 'incarichi/:id',
    loadComponent: () => import('./pages/task-form').then((m) => m.TaskForm),
    canActivate: [membersOnly],
    title: 'Incarico · Trec1 Planner',
  },
  {
    path: 'resoconti',
    loadComponent: () => import('./pages/reports-list').then((m) => m.ReportsList),
    canActivate: [membersOnly],
    title: 'Resoconti · Trec1 Planner',
  },
  {
    path: 'resoconti/nuovo',
    loadComponent: () => import('./pages/report-form').then((m) => m.ReportForm),
    canActivate: [membersOnly],
    title: 'Nuovo resoconto · Trec1 Planner',
  },
  {
    path: 'resoconti/:id',
    loadComponent: () => import('./pages/report-detail').then((m) => m.ReportDetail),
    canActivate: [membersOnly],
    title: 'Resoconto · Trec1 Planner',
  },
  {
    path: 'resoconti/:id/modifica',
    loadComponent: () => import('./pages/report-form').then((m) => m.ReportForm),
    canActivate: [membersOnly],
    title: 'Modifica resoconto · Trec1 Planner',
  },
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./pages/home').then((m) => m.Home),
    canActivate: [membersOnly],
    title: 'Trec1 Planner',
  },
  { path: '**', redirectTo: '' },
];
