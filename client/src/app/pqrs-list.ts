import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute, ParamMap, Router, RouterLink } from '@angular/router';
import { catchError, debounceTime, distinctUntilChanged, filter, map, of, switchMap, tap } from 'rxjs';
import { PqrsService } from './pqrs.service';
import {
  PagedResult, PqrsListItem, PqrsQuery, PqrsStatus, PqrsType, STATUS_LABELS, apiErrorMessage,
} from './models';

const DEFAULT_PAGE_SIZE = 20;
const PAGE_SIZES = [10, 20, 50, 100];
const EMPTY: PagedResult<PqrsListItem> = { items: [], total: 0, page: 1, pageSize: DEFAULT_PAGE_SIZE };

/**
 * PQRS list. The URL query string is the single source of truth for filters, sort and page:
 * form edits are debounced into the URL, and URL changes (incl. back/forward) drive one
 * request at a time (switchMap cancels stale ones). The server filters and paginates.
 */
@Component({
  selector: 'app-pqrs-list',
  imports: [ReactiveFormsModule, RouterLink, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card">
      <div class="row-between">
        <h2>Consultar PQRS</h2>
        <a routerLink="/pqrs/nueva" class="button">+ Radicar PQRS</a>
      </div>

      <form class="filters" [formGroup]="filters">
        <label>Radicado <input formControlName="radicado" placeholder="PQRS-2026…" autocomplete="off" /></label>
        <label>Cédula <input formControlName="cedula" inputmode="numeric" autocomplete="off" /></label>
        <label>Crédito <input formControlName="credito" placeholder="CR-1001" autocomplete="off" /></label>
        <label>Tipo
          <select formControlName="tipo">
            <option value="">Todos</option>
            @for (t of types(); track t.type) { <option [value]="t.type">{{ t.label }}</option> }
          </select>
        </label>
        <label>Estado
          <select formControlName="status">
            <option value="">Todos</option>
            @for (s of statuses; track s) { <option [value]="s">{{ statusLabels[s] }}</option> }
          </select>
        </label>
        <label>Desde <input type="date" formControlName="desde" /></label>
        <label>Hasta <input type="date" formControlName="hasta" /></label>
        <label class="check"><input type="checkbox" formControlName="vencidas" /> Solo vencidas</label>
        <button type="button" class="secondary" (click)="clear()">Limpiar</button>
      </form>
      @if (filters.invalid) {
        <small class="error">
          @if (filters.errors?.['range']) { La fecha 'hasta' no puede ser anterior a 'desde'. }
          @else { Revise los filtros: cédula solo números; radicado y crédito solo letras, números y guion. }
        </small>
      }
      @if (error()) { <p class="error">{{ error() }}</p> }
    </section>

    <section class="card" [class.loading]="loading()">
      <div class="row-between">
        <span class="muted">
          @if (result().total > 0) { {{ from() }}–{{ to() }} de {{ result().total }} } @else { Sin resultados }
          @if (loading()) { · cargando… }
        </span>
        <label class="inline">Por página
          <select [value]="query().pageSize" (change)="go({ pageSize: +$any($event.target).value, page: 1 })">
            @for (s of pageSizes; track s) { <option [value]="s">{{ s }}</option> }
          </select>
        </label>
      </div>

      <table>
        <thead>
          <tr>
            <th>Radicado</th><th>Tipo</th><th>Cédula</th><th>Crédito</th>
            <th class="sortable" (click)="sortBy('Radicada')">Radicada {{ sortIcon('Radicada') }}</th>
            <th class="sortable" (click)="sortBy('Vence')">Vence {{ sortIcon('Vence') }}</th>
            <th>Estado</th>
          </tr>
        </thead>
        <tbody>
          @for (p of result().items; track p.radicado) {
            <tr class="clickable" [routerLink]="['/pqrs', p.radicado]" [title]="p.resumen">
              <td class="mono">{{ p.radicado }}</td>
              <td>{{ typeLabels()[p.tipo] ?? p.tipo }}</td>
              <td>{{ p.cedula }}</td>
              <td>{{ p.credito }}</td>
              <td>{{ p.radicada | date: 'dd/MM/yyyy HH:mm' }}</td>
              <td [class.error]="p.vencida">{{ p.vence | date: 'dd/MM/yyyy' }}@if (p.vencida) { · vencida }</td>
              <td><span class="badge" [attr.data-status]="p.status">{{ statusLabels[p.status] }}</span></td>
            </tr>
          } @empty {
            <tr><td colspan="7" class="muted">No hay PQRS que coincidan con los filtros.</td></tr>
          }
        </tbody>
      </table>

      <div class="pager">
        <button type="button" class="secondary" [disabled]="query().page! <= 1 || loading()"
                (click)="go({ page: query().page! - 1 })">‹ Anterior</button>
        <span class="muted">Página {{ query().page }} de {{ pages() }}</span>
        <button type="button" class="secondary" [disabled]="query().page! >= pages() || loading()"
                (click)="go({ page: query().page! + 1 })">Siguiente ›</button>
      </div>
    </section>
  `,
})
export class PqrsList {
  private readonly api = inject(PqrsService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly statuses = Object.keys(STATUS_LABELS) as PqrsStatus[];
  protected readonly statusLabels = STATUS_LABELS;
  protected readonly pageSizes = PAGE_SIZES;

  protected readonly types = toSignal(this.api.types$, { initialValue: [] });
  protected readonly typeLabels = computed(() =>
    Object.fromEntries(this.types().map((t) => [t.type, t.label])) as Record<string, string>);

  protected readonly filters = inject(FormBuilder).nonNullable.group(
    {
      radicado: ['', Validators.pattern(/^[A-Za-z0-9-]*$/)],
      cedula: ['', Validators.pattern(/^\d{0,10}$/)],
      credito: ['', Validators.pattern(/^[A-Za-z0-9-]{0,20}$/)],
      tipo: [''],
      status: [''],
      desde: [''],
      hasta: [''],
      vencidas: [false],
    },
    { validators: dateRange },
  );

  protected readonly query = toSignal(this.route.queryParamMap.pipe(map(toQuery)), { requireSync: true });
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly result = toSignal(
    this.route.queryParamMap.pipe(
      map(toQuery),
      tap((q) => {
        // Keep the form in sync with the URL (e.g. back/forward) without re-triggering navigation.
        this.filters.patchValue(toFormValue(q), { emitEvent: false });
        this.loading.set(true);
        this.error.set(null);
      }),
      switchMap((q) =>
        this.api.list(q).pipe(
          catchError((err) => { this.error.set(apiErrorMessage(err)); return of(EMPTY); }),
        ),
      ),
      tap(() => this.loading.set(false)),
    ),
    { initialValue: EMPTY },
  );

  protected readonly pages = computed(() => Math.max(1, Math.ceil(this.result().total / this.result().pageSize)));
  protected readonly from = computed(() => (this.result().page - 1) * this.result().pageSize + 1);
  protected readonly to = computed(() => this.from() + this.result().items.length - 1);

  constructor() {
    this.filters.valueChanges
      .pipe(
        debounceTime(300),
        filter(() => this.filters.valid),
        map(() => fromFormValue(this.filters.getRawValue())),
        distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
        takeUntilDestroyed(),
      )
      .subscribe((f) => this.go({ ...f, page: 1 }, true));
  }

  /** Merges a change into the current query and writes it to the URL. */
  protected go(patch: Partial<PqrsQuery>, replaceUrl = false): void {
    const next = { ...this.query(), ...patch };
    this.router.navigate([], { relativeTo: this.route, queryParams: toParams(next), replaceUrl });
  }

  protected sortBy(sort: 'Radicada' | 'Vence'): void {
    const q = this.query();
    const dir = q.sort === sort && q.dir === 'Desc' ? 'Asc' : 'Desc';
    this.go({ sort, dir, page: 1 });
  }

  protected sortIcon(sort: 'Radicada' | 'Vence'): string {
    const q = this.query();
    return q.sort !== sort ? '' : q.dir === 'Asc' ? '▲' : '▼';
  }

  protected clear(): void {
    this.router.navigate([], { relativeTo: this.route, queryParams: {} });
  }
}

function dateRange(group: AbstractControl): ValidationErrors | null {
  const { desde, hasta } = group.value as { desde?: string; hasta?: string };
  return desde && hasta && hasta < desde ? { range: true } : null;
}

function toQuery(p: ParamMap): PqrsQuery {
  const pageSize = Number(p.get('pageSize'));
  return {
    radicado: p.get('radicado') ?? undefined,
    cedula: p.get('cedula') ?? undefined,
    credito: p.get('credito') ?? undefined,
    tipo: (p.get('tipo') as PqrsType) ?? undefined,
    status: (p.get('status') as PqrsStatus) ?? undefined,
    vencidas: p.get('vencidas') === 'true' || undefined,
    desde: p.get('desde') ?? undefined,
    hasta: p.get('hasta') ?? undefined,
    sort: p.get('sort') === 'Vence' ? 'Vence' : 'Radicada',
    dir: p.get('dir') === 'Asc' ? 'Asc' : 'Desc',
    page: Math.max(1, Number(p.get('page')) || 1),
    pageSize: PAGE_SIZES.includes(pageSize) ? pageSize : DEFAULT_PAGE_SIZE,
  };
}

function toFormValue(q: PqrsQuery) {
  return {
    radicado: q.radicado ?? '', cedula: q.cedula ?? '', credito: q.credito ?? '',
    tipo: q.tipo ?? '', status: q.status ?? '', desde: q.desde ?? '', hasta: q.hasta ?? '',
    vencidas: !!q.vencidas,
  };
}

function fromFormValue(v: ReturnType<typeof toFormValue>): Partial<PqrsQuery> {
  return {
    radicado: v.radicado.trim() || undefined,
    cedula: v.cedula.trim() || undefined,
    credito: v.credito.trim() || undefined,
    tipo: (v.tipo as PqrsType) || undefined,
    status: (v.status as PqrsStatus) || undefined,
    desde: v.desde || undefined,
    hasta: v.hasta || undefined,
    vencidas: v.vencidas || undefined,
  };
}

/** Drops empty values and defaults so URLs stay short. */
function toParams(q: PqrsQuery): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(q)) {
    if (v === undefined || v === null || v === '' || v === false) continue;
    if (k === 'page' && v === 1) continue;
    if (k === 'pageSize' && v === DEFAULT_PAGE_SIZE) continue;
    if (k === 'sort' && v === 'Radicada') continue;
    if (k === 'dir' && v === 'Desc') continue;
    out[k] = String(v);
  }
  return out;
}
