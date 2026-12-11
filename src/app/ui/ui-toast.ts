import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ToastMessage, ToastService } from '../services/toast.service';
import { UiIcon } from './ui-icon';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-ui-toast',
  imports: [UiIcon],
  template: `
    @if (toastService.toast(); as t) {
      <div class="fixed top-3 pt-safe left-1/2 -translate-x-1/2 z-[100] w-[calc(100%-1.5rem)] max-w-md pointer-events-none">
        <div
          role="status"
          aria-live="polite"
          class="pointer-events-auto lj-sheet-enter rounded-2xl px-3.5 py-3 shadow-[var(--lj-shadow-float)] border backdrop-blur-xl flex items-center gap-2.5 text-sm font-semibold"
          [class]="t.type === 'error'
            ? 'bg-red-600/95 text-white border-red-400/50'
            : t.type === 'warning'
              ? 'bg-amber-500/95 text-slate-950 border-amber-300/60'
              : t.type === 'info'
                ? 'bg-slate-900/95 dark:bg-[#1B2542]/95 text-white border-white/15'
                : 'bg-[#22C55E]/95 text-white border-emerald-300/50'"
        >
          <div class="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
            <app-ui-icon
              [name]="t.type === 'error' ? 'alert-triangle' : t.type === 'warning' ? 'alert-triangle' : t.type === 'info' ? 'info' : 'check-circle-2'"
              [size]="18"
            />
          </div>
          <span class="flex-1 min-w-0 leading-snug break-words">{{ t.text }}</span>
          @if (t.actionLabel && t.onAction) {
            <button
              type="button"
              (click)="triggerAction(t)"
              class="shrink-0 min-h-[40px] px-3 rounded-xl bg-white/20 hover:bg-white/30 font-extrabold text-xs uppercase tracking-wide transition active:scale-95 cursor-pointer"
            >
              {{ t.actionLabel }}
            </button>
          }
          <button
            type="button"
            (click)="toastService.clear()"
            aria-label="Fechar aviso"
            class="w-10 h-10 rounded-xl hover:bg-white/15 flex items-center justify-center shrink-0 transition cursor-pointer"
          >
            <app-ui-icon name="x" [size]="16" />
          </button>
        </div>
      </div>
    }
  `
})
export class UiToast {
  toastService = inject(ToastService);

  triggerAction(t: ToastMessage) {
    const fn = t.onAction;
    this.toastService.clear();
    fn?.();
  }
}
