import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from './auth.service';
import { AuthStore } from './auth.store';
import { RULES, apiErrorMessage } from './models';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="login-page">
      <form class="card login" [formGroup]="form" (ngSubmit)="submit()">
        <img class="login-logo" src="brand/logo-on-light.webp" alt="Autofinanciera" width="228" height="26" />
        <h1>Peticiones, Quejas, Reclamos y Sugerencias</h1>
        <p class="muted">Ingresa con tu número de cédula para radicar y consultar tus PQRS.</p>

        <label for="nationalId">Cédula</label>
        <input id="nationalId" formControlName="nationalId" inputmode="numeric" autocomplete="off" placeholder="1234567890" />
        @if (nationalId.touched && nationalId.errors; as e) {
          <small class="error">
            @if (e['required']) { La cédula es obligatoria. } @else { Ingrese solo números. }
          </small>
        }

        <button type="submit" class="block" [disabled]="loading()">{{ loading() ? 'Ingresando…' : 'Ingresar' }}</button>
        @if (error()) { <p class="error">{{ error() }}</p> }
      </form>
    </div>
  `,
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly store = inject(AuthStore);
  private readonly router = inject(Router);

  protected readonly nationalId = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.pattern(RULES.loginPattern)],
  });
  // [formGroup] makes Angular own the <form>'s submit; without it the browser does a native GET submit.
  protected readonly form = new FormGroup({ nationalId: this.nationalId });
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);

  protected submit(): void {
    this.nationalId.markAsTouched();
    if (this.nationalId.invalid) return;

    this.loading.set(true);
    this.error.set(null);
    this.auth.login(this.nationalId.value.trim()).subscribe({
      next: (user) => {
        this.store.set(user);
        this.router.navigate(['/inicio']);
      },
      error: (err) => { this.loading.set(false); this.error.set(apiErrorMessage(err)); },
    });
  }
}
