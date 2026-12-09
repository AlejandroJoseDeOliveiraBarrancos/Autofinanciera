import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { AuthStore } from './auth.store';

const authGuard: CanActivateFn = () =>
  inject(AuthStore).isLoggedIn() || inject(Router).createUrlTree(['/login']);

const guestGuard: CanActivateFn = () =>
  !inject(AuthStore).isLoggedIn() || inject(Router).createUrlTree(['/inicio']);

// Views are lazy-loaded so the initial bundle only carries the login screen.
export const routes: Routes = [
  { path: 'login', canActivate: [guestGuard], loadComponent: () => import('./login').then((m) => m.Login) },
  { path: 'inicio', canActivate: [authGuard], loadComponent: () => import('./dashboard').then((m) => m.Dashboard) },
  {
    path: 'pqrs',
    canActivate: [authGuard],
    children: [
      { path: '', loadComponent: () => import('./pqrs-list').then((m) => m.PqrsList) },
      { path: 'nueva', loadComponent: () => import('./pqrs-new').then((m) => m.PqrsNew) },
      { path: ':radicado', loadComponent: () => import('./pqrs-detail').then((m) => m.PqrsDetail) },
    ],
  },
  { path: '', pathMatch: 'full', redirectTo: 'inicio' },
  { path: '**', redirectTo: 'inicio' },
];
