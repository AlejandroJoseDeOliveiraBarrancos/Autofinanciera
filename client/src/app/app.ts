import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthStore } from './auth.store';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (auth.user(); as u) {
      <header class="topbar">
        <a routerLink="/inicio" class="brand">
          <img src="brand/logo-on-dark.webp" alt="Autofinanciera" width="182" height="20" />
          <span class="brand-tag">PQRS</span>
        </a>
        <nav>
          <a routerLink="/inicio" routerLinkActive="active">Inicio</a>
          <a routerLink="/pqrs" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">Consultar</a>
          <a routerLink="/pqrs/nueva" routerLinkActive="active">Radicar</a>
        </nav>
        <span class="user">{{ u.name }} · CC {{ u.nationalId }}</span>
        <button type="button" class="ghost" (click)="logout()">Salir</button>
      </header>
    }
    <main [class.app-main]="auth.isLoggedIn()"><router-outlet /></main>
  `,
})
export class App {
  protected readonly auth = inject(AuthStore);
  private readonly router = inject(Router);

  protected logout(): void {
    this.auth.clear();
    this.router.navigate(['/login']);
  }
}
