import {
  ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, effect, inject, signal, viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, map, of, switchMap, tap } from 'rxjs';
import { AuthStore } from './auth.store';
import { ChartTipDirective, ChartTooltip } from './chart-tooltip';
import { PqrsService } from './pqrs.service';
import { PqrsStats, PqrsStatus, PqrsType, STATUS_COLORS, STATUS_LABELS, apiErrorMessage } from './models';

type Rango = '30' | '90' | '365' | 'todo';
const RANGOS: { id: Rango; label: string }[] = [
  { id: '30', label: 'Últimos 30 días' },
  { id: '90', label: 'Últimos 90 días' },
  { id: '365', label: 'Último año' },
  { id: 'todo', label: 'Todo' },
];
const STATUSES: PqrsStatus[] = ['Radicada', 'EnGestion', 'Respondida', 'Cerrada'];
const MONTH = new Intl.DateTimeFormat('es-CO', { month: 'short' });
const MONTH_LONG = new Intl.DateTimeFormat('es-CO', { month: 'long', year: 'numeric' });
const NUM = new Intl.NumberFormat('es-CO');
const PCT = new Intl.NumberFormat('es-CO', { style: 'percent', maximumFractionDigits: 0 });

/**
 * "Inicio": the person's own PQRS at a glance. Every figure is scoped to their cédula and the
 * date range in the single filter row; every mark is hoverable/focusable and clicks through to
 * the filtered list (or the PQRS detail). Each chart has a "Ver datos" table as the non-hover path.
 */
@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, ChartTipDirective, ChartTooltip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-chart-tooltip />

    <div class="dash-head">
      <div>
        <h1>Hola, {{ firstName() }}</h1>
        <p class="muted">Así van tus PQRS · CC {{ user()?.nationalId }}</p>
      </div>
      <a routerLink="/pqrs/nueva" class="button">+ Radicar PQRS</a>
    </div>

    <!-- One filter row, above everything it scopes -->
    <div class="range" role="radiogroup" aria-label="Periodo">
      @for (r of rangos; track r.id) {
        <button type="button" role="radio" class="range-opt" [class.on]="rango() === r.id"
                [attr.aria-checked]="rango() === r.id" (click)="setRango(r.id)">{{ r.label }}</button>
      }
    </div>

    @if (error()) { <p class="error">{{ error() }}</p> }

    @if (stats(); as s) {
      <div class="dash" [class.refetching]="loading()">
        @if (s.total === 0) {
          <section class="card empty">
            <h2>Aún no tienes PQRS en este periodo</h2>
            <p class="muted">Cuando radiques una petición, queja, reclamo o sugerencia, aquí verás cómo avanza.</p>
            <a routerLink="/pqrs/nueva" class="button">Radicar mi primera PQRS</a>
          </section>
        } @else {
          <!-- Hero + KPI row -->
          <section class="kpis">
            <button type="button" class="card kpi hero" (click)="openList({})"
                    [chartTip]="{ value: num(s.pendientes) + ' en trámite', label: 'Radicadas o en gestión', hint: 'Clic para ver el listado' }">
              <span class="kpi-label">PQRS en trámite</span>
              <span class="hero-value">{{ num(s.pendientes) }}</span>
              <span class="muted">de {{ num(s.total) }} radicadas en el periodo</span>
            </button>

            <button type="button" class="card kpi" (click)="openList({ vencidas: true })"
                    [chartTip]="{ value: num(s.vencidas), label: 'Pendientes con el plazo vencido', color: '#dc3c3d', hint: 'Clic para verlas' }">
              <span class="kpi-label">Vencidas</span>
              <span class="kpi-value">{{ num(s.vencidas) }}</span>
              <span class="status-chip" [class.critical]="s.vencidas > 0" [class.good]="s.vencidas === 0">
                @if (s.vencidas > 0) { <span aria-hidden="true">⚠</span> Requieren atención }
                @else { <span aria-hidden="true">✓</span> Ninguna vencida }
              </span>
            </button>

            <div class="card kpi" tabindex="0"
                 [chartTip]="{ value: num(s.porVencer), label: 'Vencen en los próximos 3 días hábiles', color: '#fbb315' }">
              <span class="kpi-label">Por vencer</span>
              <span class="kpi-value">{{ num(s.porVencer) }}</span>
              <span class="status-chip" [class.warning]="s.porVencer > 0">
                <span aria-hidden="true">⏱</span> En ≤ 3 días hábiles
              </span>
            </div>

            <div class="card kpi" tabindex="0"
                 [chartTip]="{ value: onTimeLabel(), label: num(s.respondidasATiempo) + ' de ' + num(s.respondidas) + ' respondidas dentro del plazo', color: onTimeColor() }">
              <span class="kpi-label">Respondidas a tiempo</span>
              <span class="kpi-value">{{ onTimeLabel() }}</span>
              <div class="meter" role="img" [attr.aria-label]="onTimeLabel() + ' respondidas a tiempo'">
                <div class="meter-fill" [style.width.%]="onTimeRatio() * 100" [style.background]="onTimeColor()"></div>
              </div>
              <span class="muted small">{{ num(s.respondidasATiempo) }} de {{ num(s.respondidas) }} respondidas</span>
            </div>
          </section>

          <!-- State machine: one whole, 4 ordered parts → tall segmented bar -->
          <section class="card">
            <div class="card-head">
              <h2>Estado de tus PQRS</h2>
              <span class="muted">{{ num(s.total) }} en total</span>
            </div>
            <div class="seg" #seg role="group" aria-label="Distribución por estado">
              @for (p of segments(); track p.status) {
                @if (p.count > 0) {
                  <button type="button" class="seg-block grow-x" [style.flex-grow]="p.count"
                          [style.background]="p.fill" [style.color]="p.ink"
                          [attr.aria-label]="p.label + ': ' + p.count + ' (' + p.pctLabel + ')'"
                          [chartTip]="{ value: num(p.count) + ' · ' + p.pctLabel, label: p.label, color: p.fill, hint: 'Clic para ver el listado' }"
                          (click)="openList({ status: p.status })">
                    @if (p.fits) { <span>{{ p.pctLabel }}</span> }
                  </button>
                }
              }
            </div>
            <ul class="legend">
              @for (p of segments(); track p.status) {
                <li><span class="swatch" [style.background]="p.fill"></span>{{ p.label }}</li>
              }
            </ul>
            <p class="muted small flow">Radicada → En gestión → Respondida → Cerrada</p>
            <details class="data">
              <summary>Ver datos</summary>
              <table>
                <thead><tr><th>Estado</th><th class="num">PQRS</th><th class="num">%</th></tr></thead>
                <tbody>
                  @for (p of segments(); track p.status) {
                    <tr><td>{{ p.label }}</td><td class="num">{{ num(p.count) }}</td><td class="num">{{ p.pctLabel }}</td></tr>
                  }
                </tbody>
              </table>
            </details>
          </section>

          <div class="grid-2">
            <!-- Ranked horizontal bars, one hue -->
            <section class="card">
              <div class="card-head"><h2>Por tipo</h2></div>
              <ul class="hbars">
                @for (t of tipos(); track t.tipo) {
                  <li>
                    <button type="button" class="hbar-row" (click)="openList({ tipo: t.tipo })"
                            [attr.aria-label]="t.label + ': ' + t.count"
                            [chartTip]="{ value: num(t.count) + ' · ' + t.pctLabel, label: t.label, color: '#00958d', hint: 'Clic para ver el listado' }">
                      <span class="hbar-name">{{ t.label }}</span>
                      <span class="hbar-track">
                        <span class="hbar grow-x" [style.width.%]="t.width"></span>
                        <span class="hbar-value">{{ num(t.count) }}</span>
                      </span>
                    </button>
                  </li>
                }
              </ul>
              <details class="data">
                <summary>Ver datos</summary>
                <table>
                  <thead><tr><th>Tipo</th><th class="num">PQRS</th></tr></thead>
                  <tbody>
                    @for (t of tipos(); track t.tipo) { <tr><td>{{ t.label }}</td><td class="num">{{ num(t.count) }}</td></tr> }
                  </tbody>
                </table>
              </details>
            </section>

            <!-- Columns over time, single series -->
            <section class="card">
              <div class="card-head"><h2>Radicadas por mes</h2></div>
              <div class="cols" role="group" aria-label="PQRS radicadas por mes">
                <div class="cols-grid" aria-hidden="true">
                  @for (t of colTicks(); track t) {
                    <div class="gridline" [style.bottom.%]="(t / colMax()) * 100"><span>{{ num(t) }}</span></div>
                  }
                </div>
                <div class="cols-plot">
                  @for (m of months(); track m.mes) {
                    <button type="button" class="col-slot" (click)="openMonth(m.mes)"
                            [attr.aria-label]="m.long + ': ' + m.count"
                            [chartTip]="{ value: num(m.count) + ' radicadas', label: m.long, color: '#00958d', hint: 'Clic para ver el listado' }">
                      <span class="col-bar-area">
                        @if (m.labeled) { <span class="col-value" [style.bottom.%]="m.height">{{ num(m.count) }}</span> }
                        <span class="col grow-y" [style.height.%]="m.height"></span>
                      </span>
                      <span class="col-label">{{ m.short }}</span>
                    </button>
                  }
                </div>
              </div>
              <details class="data">
                <summary>Ver datos</summary>
                <table>
                  <thead><tr><th>Mes</th><th class="num">Radicadas</th></tr></thead>
                  <tbody>
                    @for (m of months(); track m.mes) { <tr><td>{{ m.long }}</td><td class="num">{{ num(m.count) }}</td></tr> }
                  </tbody>
                </table>
              </details>
            </section>
          </div>

          <!-- Meter list: each pending PQRS against its own deadline -->
          <section class="card">
            <div class="card-head">
              <h2>Próximas a vencer</h2>
              <a class="muted" [routerLink]="['/pqrs']" [queryParams]="{ cedula: user()?.nationalId, sort: 'Vence', dir: 'Asc' }">Ver todas ›</a>
            </div>
            @if (proximas().length === 0) {
              <p class="muted">No tienes PQRS pendientes. 🎉</p>
            } @else {
              <ul class="meters">
                @for (p of proximas(); track p.radicado) {
                  <li>
                    <a class="meter-row" [routerLink]="['/pqrs', p.radicado]"
                       [chartTip]="{ value: p.figure, label: p.radicado + ' · ' + p.tipoLabel + ' · ' + p.statusLabel, color: p.color, hint: 'Clic para ver el detalle' }">
                      <span class="meter-name">
                        <span class="mono">{{ p.radicado }}</span>
                        <span class="muted small">{{ p.tipoLabel }} · {{ p.statusLabel }}</span>
                      </span>
                      <span class="meter" role="img" [attr.aria-label]="p.figure">
                        <span class="meter-fill grow-x" [style.width.%]="p.consumed * 100" [style.background]="p.color"></span>
                      </span>
                      <span class="meter-figure" [class.critical-text]="p.vencida">
                        @if (p.vencida) { <span aria-hidden="true">⚠ </span> }
                        @else if (p.soon) { <span aria-hidden="true">⏱ </span> }
                        {{ p.figure }}
                      </span>
                    </a>
                  </li>
                }
              </ul>
            }
          </section>
        }
      </div>
    } @else if (!error()) {
      <p class="muted">Cargando tu resumen…</p>
    }
  `,
})
export class Dashboard {
  private readonly api = inject(PqrsService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly user = inject(AuthStore).user;
  protected readonly rangos = RANGOS;
  protected readonly firstName = computed(() => (this.user()?.name ?? '').split(' ')[0]);

  private readonly rango$ = this.route.queryParamMap.pipe(map((p) => toRango(p.get('rango'))));
  protected readonly rango = toSignal(this.rango$, { requireSync: true });

  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);

  /** Range → request; switchMap drops stale responses; previous render stays visible (dimmed) while refetching. */
  protected readonly stats = toSignal(
    this.rango$.pipe(
      tap(() => { this.loading.set(true); this.error.set(null); }),
      switchMap((r) =>
        this.api.stats(this.user()!.nationalId, desdeFor(r)).pipe(
          catchError((err) => { this.error.set(apiErrorMessage(err)); return of(null); }),
        ),
      ),
      tap(() => this.loading.set(false)),
    ),
    { initialValue: null as PqrsStats | null },
  );

  private readonly types = toSignal(this.api.types$, { initialValue: [] });
  private readonly typeLabel = (t: PqrsType) => this.types().find((x) => x.type === t)?.label ?? t;

  // ---- segmented bar: labels print inside a block only if they measurably fit ----
  private readonly segEl = viewChild<ElementRef<HTMLElement>>('seg');
  private readonly segWidth = signal(0);

  protected readonly segments = computed(() => {
    const s = this.stats();
    const total = s?.total || 1;
    const width = this.segWidth();
    return STATUSES.map((status) => {
      const count = s?.porEstado.find((e) => e.status === status)?.count ?? 0;
      const share = count / total;
      const pctLabel = PCT.format(share);
      const blockPx = share * width;
      return {
        status, count, pctLabel, label: STATUS_LABELS[status], ...STATUS_COLORS[status],
        fits: blockPx >= pctLabel.length * 8 + 20, // ~8px per glyph at 13px semibold + 10px padding each side
      };
    });
  });

  protected readonly tipos = computed(() => {
    const s = this.stats();
    if (!s) return [];
    const max = Math.max(1, ...s.porTipo.map((t) => t.count));
    return s.porTipo.map((t) => ({
      ...t, label: this.typeLabel(t.tipo), width: (t.count / max) * 88, // leave room for the tip value
      pctLabel: PCT.format(t.count / (s.total || 1)),
    }));
  });

  protected readonly colMax = computed(() => niceMax(Math.max(0, ...(this.stats()?.porMes ?? []).map((m) => m.count))));
  protected readonly colTicks = computed(() => {
    const max = this.colMax();
    return [0, max / 2, max].filter((v, i, a) => Number.isInteger(v) && a.indexOf(v) === i);
  });

  protected readonly months = computed(() => {
    const rows = this.stats()?.porMes ?? [];
    const max = this.colMax();
    const peak = Math.max(...rows.map((r) => r.count));
    const peakIndex = rows.findIndex((r) => r.count === peak);
    return rows.map((m, i) => {
      const d = monthDate(m.mes);
      return {
        ...m,
        short: MONTH.format(d).replace('.', ''),
        long: MONTH_LONG.format(d),
        height: max ? (m.count / max) * 100 : 0,
        labeled: m.count > 0 && (i === peakIndex || i === rows.length - 1), // label the peak and the latest only
      };
    });
  });

  protected readonly proximas = computed(() =>
    (this.stats()?.proximas ?? []).map((p) => {
      const left = p.diasHabilesRestantes;
      const soon = !p.vencida && left <= 3;
      return {
        ...p,
        soon,
        tipoLabel: this.typeLabel(p.tipo),
        statusLabel: STATUS_LABELS[p.status],
        consumed: p.vencida ? 1 : Math.min(1, Math.max(0.04, (p.diasHabilesPlazo - left) / p.diasHabilesPlazo)),
        color: p.vencida ? '#dc3c3d' : soon ? '#fbb315' : '#00958d',
        figure: p.vencida
          ? `Vencida hace ${Math.abs(left)} ${Math.abs(left) === 1 ? 'día hábil' : 'días hábiles'}`
          : left === 0 ? 'Vence hoy' : `${left} ${left === 1 ? 'día hábil' : 'días hábiles'}`,
      };
    }),
  );

  protected readonly onTimeRatio = computed(() => {
    const s = this.stats();
    return s && s.respondidas ? s.respondidasATiempo / s.respondidas : 0;
  });
  protected readonly onTimeLabel = computed(() => (this.stats()?.respondidas ? PCT.format(this.onTimeRatio()) : '—'));
  protected readonly onTimeColor = computed(() => {
    const r = this.onTimeRatio();
    return r >= 0.9 ? '#00958d' : r >= 0.7 ? '#fbb315' : '#dc3c3d';
  });

  constructor() {
    // The bar is rendered only once data arrives; observe whichever element is current.
    const ro = new ResizeObserver(([e]) => this.segWidth.set(e.contentRect.width));
    effect(() => {
      ro.disconnect();
      const el = this.segEl()?.nativeElement;
      if (el) ro.observe(el);
    });
    inject(DestroyRef).onDestroy(() => ro.disconnect());
  }

  protected num(n: number): string { return NUM.format(n); }

  protected setRango(r: Rango): void {
    this.router.navigate([], { relativeTo: this.route, queryParams: { rango: r === '365' ? null : r }, replaceUrl: true });
  }

  /** Click-through: the list view, pre-filtered to this person and the clicked slice. */
  protected openList(extra: Record<string, string | boolean>): void {
    const desde = desdeFor(this.rango());
    this.router.navigate(['/pqrs'], { queryParams: { cedula: this.user()?.nationalId, ...(desde ? { desde } : {}), ...extra } });
  }

  protected openMonth(mes: string): void {
    const d = monthDate(mes);
    const last = new Date(d.getFullYear(), d.getMonth() + 1, 0);
    this.router.navigate(['/pqrs'], {
      queryParams: { cedula: this.user()?.nationalId, desde: iso(d), hasta: iso(last) },
    });
  }
}

function toRango(v: string | null): Rango {
  return RANGOS.some((r) => r.id === v) ? (v as Rango) : '365';
}

function desdeFor(r: Rango): string | undefined {
  if (r === 'todo') return undefined;
  const d = new Date();
  d.setDate(d.getDate() - Number(r));
  return iso(d);
}

function iso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function monthDate(mes: string): Date {
  const [y, m] = mes.split('-').map(Number);
  return new Date(y, m - 1, 1);
}

/** Round the axis max up to a clean number (1, 2, 5 × 10^n) so ticks are readable. */
function niceMax(v: number): number {
  if (v <= 0) return 2;
  const pow = 10 ** Math.floor(Math.log10(v));
  const n = v / pow;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  const max = step * pow;
  return max % 2 === 0 ? max : max * 2; // even, so the half tick is an integer
}
