import { Injectable, computed, signal } from '@angular/core';
import { LoginResponse } from './models';

const KEY = 'autofinanciera.user';

/** Holds the logged-in user; persisted in sessionStorage so a page reload keeps the session. */
@Injectable({ providedIn: 'root' })
export class AuthStore {
  private readonly _user = signal<LoginResponse | null>(read());
  readonly user = this._user.asReadonly();
  readonly isLoggedIn = computed(() => this._user() !== null);

  set(user: LoginResponse): void {
    sessionStorage.setItem(KEY, JSON.stringify(user));
    this._user.set(user);
  }

  clear(): void {
    sessionStorage.removeItem(KEY);
    this._user.set(null);
  }
}

function read(): LoginResponse | null {
  try { return JSON.parse(sessionStorage.getItem(KEY) ?? 'null'); } catch { return null; }
}
