import { ChangeDetectionStrategy, Component, Directive, Injectable, input, signal } from '@angular/core';

export interface TipContent {
  value: string;        // the strong part (values lead)
  label: string;        // secondary line (category / series)
  color?: string;       // line key in the series color
  hint?: string;        // e.g. "Clic para ver el listado"
}

interface TipState extends TipContent { x: number; y: number }

/** One tooltip per page, shared by every chart mark. */
@Injectable({ providedIn: 'root' })
export class TooltipService {
  readonly state = signal<TipState | null>(null);
  show(content: TipContent, x: number, y: number) { this.state.set({ ...content, x, y }); }
  hide() { this.state.set(null); }
}

/**
 * Put on any chart mark: shows the tooltip on hover AND on keyboard focus
 * (tooltips enhance, never gate — values are also in each chart's table view).
 */
@Directive({
  selector: '[chartTip]',
  host: {
    '(pointermove)': 'move($event)',
    '(pointerleave)': 'tips.hide()',
    '(focus)': 'focus($event)',
    '(blur)': 'tips.hide()',
  },
})
export class ChartTipDirective {
  readonly chartTip = input.required<TipContent>();
  constructor(protected readonly tips: TooltipService) {}

  protected move(e: PointerEvent) { this.tips.show(this.chartTip(), e.clientX, e.clientY); }
  protected focus(e: FocusEvent) {
    const r = (e.target as HTMLElement).getBoundingClientRect();
    this.tips.show(this.chartTip(), r.left + r.width / 2, r.top);
  }
}

@Component({
  selector: 'app-chart-tooltip',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (tips.state(); as t) {
      <div class="chart-tip" role="status" [style.left.px]="t.x" [style.top.px]="t.y">
        <div class="tip-row">
          @if (t.color) { <span class="tip-key" [style.background]="t.color"></span> }
          <strong>{{ t.value }}</strong>
        </div>
        <div class="tip-label">{{ t.label }}</div>
        @if (t.hint) { <div class="tip-hint">{{ t.hint }}</div> }
      </div>
    }
  `,
})
export class ChartTooltip {
  constructor(protected readonly tips: TooltipService) {}
}
