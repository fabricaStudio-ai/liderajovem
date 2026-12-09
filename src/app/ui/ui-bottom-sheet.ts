import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { UiIcon } from './ui-icon';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-ui-bottom-sheet',
  imports: [UiIcon],
  template: `
    <div
      class="fixed inset-0 flex items-end sm:items-center justify-center sm:p-4"
      [style.zIndex]="zIndex()"
    >
      <button
        type="button"
        aria-label="Fechar painel"
        (click)="onBackdropClick()"
        class="fixed inset-0 bg-slate-950/65 backdrop-blur-sm transition-opacity cursor-default"
      ></button>
      <div
        role="dialog"
        aria-modal="true"
        [class]="panelClass()"
      >
        <!-- Drag handle (mobile) -->
        <div class="sm:hidden flex justify-center pt-3 pb-1 shrink-0">
          <div class="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-white/20"></div>
        </div>

        <!-- Sticky Header -->
        <div class="flex items-center justify-between gap-3 px-5 sm:px-6 pt-3 sm:pt-5 pb-3.5 border-b border-slate-100 dark:border-white/[0.06] shrink-0">
          <div class="min-w-0">
            @if (subtitle()) {
              <span class="block text-[11px] font-semibold uppercase tracking-wider text-[#6D5DFB] dark:text-indigo-400">
                {{ subtitle() }}
              </span>
            }
            <h2 class="text-lg font-extrabold text-slate-900 dark:text-white truncate">
              {{ title() }}
            </h2>
          </div>

          <div class="flex items-center gap-1.5 shrink-0">
            <ng-content select="[sheet-header-actions]" />
            <button
              type="button"
              (click)="closed.emit()"
              aria-label="Fechar painel"
              class="w-10 h-10 rounded-full bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200 dark:hover:bg-white/10 text-slate-500 dark:text-slate-300 flex items-center justify-center transition active:scale-95 cursor-pointer"
            >
              <app-ui-icon name="x" [size]="18" />
            </button>
          </div>
        </div>

        <!-- Scrollable Body -->
        <div class="px-5 sm:px-6 py-4 overflow-y-auto flex-1 min-h-0 space-y-4">
          <ng-content />
        </div>

        <!-- Optional Footer -->
        <div class="px-5 sm:px-6 pt-3 pb-5 pb-safe border-t border-slate-100 dark:border-white/[0.06] bg-white/90 dark:bg-[#131A2E]/95 shrink-0 empty:hidden">
          <ng-content select="[sheet-footer]" />
        </div>
      </div>
    </div>
  `,
  host: {
    '(document:keydown.escape)': 'closed.emit()'
  }
})
export class UiBottomSheet {
  title = input.required<string>();
  subtitle = input<string | null>(null);
  size = input<'sm' | 'md' | 'lg'>('md');
  zIndex = input<number>(60);
  closeOnBackdrop = input<boolean>(true);

  closed = output<void>();

  panelClass = computed(() => {
    const maxW =
      this.size() === 'sm'
        ? 'sm:max-w-sm'
        : this.size() === 'lg'
          ? 'sm:max-w-xl'
          : 'sm:max-w-lg';
    return `relative z-10 lj-sheet-enter w-full ${maxW} bg-white dark:bg-[#131A2E] border-t sm:border border-slate-200/80 dark:border-white/[0.06] rounded-t-3xl sm:rounded-3xl shadow-[var(--lj-shadow-float)] max-h-[92dvh] flex flex-col overflow-hidden`;
  });

  onBackdropClick() {
    if (this.closeOnBackdrop()) {
      this.closed.emit();
    }
  }
}
