import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { toSignal } from '@angular/core/rxjs-interop';
import { PqrsService } from './pqrs.service';
import { Pqrs, PqrsHistory, STATUS_LABELS, apiErrorMessage } from './models';

@Component({
  selector: 'app-pqrs-detail',
  imports: [RouterLink, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card narrow">
      <a routerLink="/pqrs" class="muted">‹ Volver al listado</a>
      @if (created) { <p class="success">PQRS radicada correctamente.</p> }
      @if (error()) { <p class="error">{{ error() }}</p> }

      @if (pqrs(); as p) {
        <div class="row-between">
          <h2 class="mono">{{ p.radicado }}</h2>
          <span class="badge" [attr.data-status]="p.status">{{ statusLabels[p.status] }}</span>
        </div>

        <dl class="details">
          <dt>Tipo</dt><dd>{{ typeLabel() }}</dd>
          <dt>Radicada</dt><dd>{{ p.radicada | date: 'dd/MM/yyyy HH:mm' }}</dd>
          <dt>Vence</dt>
          <dd [class.error]="p.vencida">{{ p.vence | date: 'dd/MM/yyyy' }}@if (p.vencida) { · vencida }</dd>
          <dt>Cédula</dt><dd>{{ p.cedula }}</dd>
          <dt>Crédito</dt><dd>{{ p.credito }}</dd>
        </dl>
        <h3>Descripción</h3>
        <p class="descripcion">{{ p.descripcion }}</p>

        @if (p.siguienteEstado; as next) {
          <button type="button" [disabled]="busy()" (click)="advance(next)">
            Pasar a «{{ statusLabels[next] }}»
          </button>
        }

        <h3>Historial</h3>
        <ol class="timeline">
          @for (h of history(); track $index) {
            <li>
              <strong>{{ statusLabels[h.toStatus] }}</strong>
              <span class="muted"> · {{ h.changedAt | date: 'dd/MM/yyyy HH:mm' }} · {{ h.changedBy }}</span>
              @if (h.comment) { <div class="muted">{{ h.comment }}</div> }
            </li>
          }
        </ol>
      } @else if (!error()) {
        <p class="muted">Cargando…</p>
      }
    </section>
  `,
})
export class PqrsDetail {
  private readonly api = inject(PqrsService);

  /** Bound from the :radicado route param (withComponentInputBinding). */
  readonly radicado = input.required<string>();

  protected readonly statusLabels = STATUS_LABELS;
  protected readonly created = !!inject(Router).getCurrentNavigation()?.extras.state?.['created'];
  protected readonly pqrs = signal<Pqrs | null>(null);
  protected readonly history = signal<PqrsHistory[]>([]);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  private readonly types = toSignal(this.api.types$, { initialValue: [] });
  protected readonly typeLabel = computed(() => {
    const tipo = this.pqrs()?.tipo;
    return this.types().find((t) => t.type === tipo)?.label ?? tipo;
  });

  constructor() {
    effect(() => this.load(this.radicado()));
  }

  protected advance(next: Pqrs['status']): void {
    this.busy.set(true);
    this.error.set(null);
    this.api.transition(this.radicado(), next).subscribe({
      next: () => { this.busy.set(false); this.load(this.radicado()); },
      error: (err) => { this.busy.set(false); this.error.set(apiErrorMessage(err)); },
    });
  }

  private load(radicado: string): void {
    forkJoin({ pqrs: this.api.get(radicado), history: this.api.history(radicado) }).subscribe({
      next: ({ pqrs, history }) => { this.pqrs.set(pqrs); this.history.set(history); },
      error: (err) => this.error.set(err?.status === 404 ? 'La PQRS no existe.' : apiErrorMessage(err)),
    });
  }
}
