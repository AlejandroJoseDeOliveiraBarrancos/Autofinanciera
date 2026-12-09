import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthStore } from './auth.store';
import { PqrsService } from './pqrs.service';
import { PqrsType, RULES, apiErrorMessage } from './models';

@Component({
  selector: 'app-pqrs-new',
  imports: [ReactiveFormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card narrow">
      <a routerLink="/pqrs" class="muted">‹ Volver al listado</a>
      <h2>Radicar PQRS</h2>
      <form [formGroup]="form" (ngSubmit)="submit()">
        <label for="tipo">Tipo</label>
        <select id="tipo" formControlName="tipo">
          <option value="" disabled>Seleccione…</option>
          @for (t of types(); track t.type) {
            <option [value]="t.type">{{ t.label }} ({{ t.deadlineBusinessDays }} días hábiles)</option>
          }
        </select>
        @if (selectedType(); as t) { <small class="muted">{{ t.description }}</small> }
        @if (showError('tipo')) { <small class="error">Seleccione un tipo.</small> }

        <label for="credito">Crédito</label>
        <input id="credito" formControlName="credito" placeholder="CR-1001" autocomplete="off" />
        @if (showError('credito')) {
          <small class="error">El crédito es obligatorio (4–20 caracteres: letras, números o guion).</small>
        }

        <label for="cedula">Cédula</label>
        <input id="cedula" formControlName="cedula" inputmode="numeric" />
        @if (showError('cedula')) { <small class="error">La cédula debe tener entre 6 y 10 dígitos.</small> }

        <label for="descripcion">Descripción</label>
        <textarea id="descripcion" formControlName="descripcion" rows="6"
                  placeholder="Describa su solicitud con el mayor detalle posible"></textarea>
        <small class="muted" [class.error]="showError('descripcion')">
          {{ descripcionLength() }}/{{ rules.descripcionMax }} (mínimo {{ rules.descripcionMin }} caracteres)
        </small>

        <button type="submit" [disabled]="saving()">{{ saving() ? 'Radicando…' : 'Radicar' }}</button>
        @if (error()) { <p class="error">{{ error() }}</p> }
      </form>
    </section>
  `,
})
export class PqrsNew {
  private readonly api = inject(PqrsService);
  private readonly router = inject(Router);
  private readonly user = inject(AuthStore).user;

  protected readonly rules = RULES;
  protected readonly types = toSignal(this.api.types$, { initialValue: [] });
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    tipo: ['' as PqrsType | '', Validators.required],
    credito: ['', [Validators.required, Validators.pattern(RULES.creditoPattern)]],
    cedula: [this.user()?.nationalId ?? '', [Validators.required, Validators.pattern(RULES.cedulaPattern)]],
    descripcion: ['', [Validators.required, trimmedLength(RULES.descripcionMin, RULES.descripcionMax)]],
  });

  private readonly value = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });
  protected readonly selectedType = computed(() => this.types().find((t) => t.type === this.value().tipo));
  protected readonly descripcionLength = computed(() => (this.value().descripcion ?? '').trim().length);

  protected showError(name: keyof typeof this.form.controls): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || c.dirty);
  }

  protected submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;

    const v = this.form.getRawValue();
    this.saving.set(true);
    this.error.set(null);
    this.api.create({
      tipo: v.tipo as PqrsType,
      credito: v.credito.trim(),
      cedula: v.cedula.trim(),
      descripcion: v.descripcion.trim(),
    }).subscribe({
      next: (p) => this.router.navigate(['/pqrs', p.radicado], { state: { created: true } }),
      error: (err) => { this.saving.set(false); this.error.set(apiErrorMessage(err)); },
    });
  }
}

/** Length validator on the trimmed value, matching the server's Trim() before checking. */
function trimmedLength(min: number, max: number) {
  return (control: { value: string }) => {
    const len = (control.value ?? '').trim().length;
    return len < min || len > max ? { trimmedLength: { min, max, actual: len } } : null;
  };
}
