import { ChangeDetectionStrategy, Component, ElementRef, computed, input, output, signal, viewChild } from '@angular/core';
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
        <div class="flex items-center justify-between gap-2 px-4 sm:px-6 pt-3 sm:pt-5 pb-3.5 border-b border-slate-100 dark:border-white/[0.06] shrink-0">
          <div class="min-w-0 flex-1">
            @if (subtitle()) {
              <span class="block text-xs font-semibold uppercase tracking-wider text-[#6D5DFB] dark:text-indigo-400 break-words">
                {{ subtitle() }}
              </span>
            }
            <h2 class="text-lg font-extrabold text-slate-900 dark:text-white break-words leading-snug">
              {{ title() }}
            </h2>
          </div>

          <div class="flex items-center gap-2 shrink-0 max-w-[55%]">
            <ng-content select="[sheet-header-actions]" />
            <button
              type="button"
              (click)="closed.emit()"
              aria-label="Fechar painel"
              class="w-12 h-12 shrink-0 rounded-full bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200 dark:hover:bg-white/10 text-slate-600 dark:text-slate-200 flex items-center justify-center transition active:scale-95 cursor-pointer"
            >
              <app-ui-icon name="x" [size]="20" />
            </button>
          </div>
        </div>

        <!-- Scrollable Body -->
        <div
          #scrollBody
          (focusin)="onFocusIn($event)"
          (touchstart)="onTouchStart($event)"
          (touchmove)="onTouchMove($event)"
          (touchend)="onTouchEnd()"
          (touchcancel)="onTouchEnd()"
          class="px-4 sm:px-6 py-4 overflow-y-auto overflow-x-hidden flex-1 min-h-0 space-y-4"
        >
          @if (pullToRefresh() && (pullDistance() > 8 || refreshing())) {
            <div
              class="flex items-center justify-center gap-2 text-xs font-bold text-[#6D5DFB] dark:text-indigo-300 transition-all overflow-hidden"
              [style.height.px]="refreshing() ? 36 : Math.min(48, Math.round(pullDistance() * 0.65))"
            >
              <app-ui-icon
                name="refresh-cw"
                [size]="14"
                [iconClass]="refreshing() ? 'animate-spin' : (pullDistance() >= 56 ? 'rotate-180 transition-transform' : 'transition-transform')"
              />
              <span>
                @if (refreshing()) {
                  Atualizando...
                } @else if (pullDistance() >= 56) {
                  Solte para atualizar
                } @else {
                  Puxe para atualizar
                }
              </span>
            </div>
          }
          <ng-content />
        </div>

        <!-- Optional Footer -->
        <div class="px-4 sm:px-6 pt-3 pb-4 pb-safe border-t border-slate-100 dark:border-white/[0.06] bg-white/95 dark:bg-[#131A2E]/95 shrink-0 empty:hidden">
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
  protected readonly Math = Math;
  scrollBodyRef = viewChild<ElementRef<HTMLDivElement>>('scrollBody');

  title = input.required<string>();
  subtitle = input<string | null>(null);
  size = input<'sm' | 'md' | 'lg'>('md');
  zIndex = input<number>(60);
  closeOnBackdrop = input<boolean>(true);
  pullToRefresh = input<boolean>(false);
  refreshing = input<boolean>(false);

  closed = output<void>();
  refreshed = output<void>();

  pullDistance = signal(0);
  private touchStartY: number | null = null;

  panelClass = computed(() => {
    const maxW =
      this.size() === 'sm'
        ? 'sm:max-w-sm'
        : this.size() === 'lg'
          ? 'sm:max-w-xl'
          : 'sm:max-w-lg';
    return `relative z-10 lj-sheet-enter w-full ${maxW} bg-white dark:bg-[#131A2E] border-t sm:border border-slate-200/80 dark:border-white/[0.06] rounded-t-3xl sm:rounded-3xl shadow-[var(--lj-shadow-float)] max-h-[90dvh] flex flex-col overflow-hidden`;
  });

  onFocusIn(event: FocusEvent) {
    const target = event.target as HTMLElement | null;
    if (!target) return;
    const tag = target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
      setTimeout(() => {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 240);
    }
  }

  onTouchStart(event: TouchEvent) {
    if (!this.pullToRefresh() || this.refreshing()) return;
    const body = this.scrollBodyRef()?.nativeElement;
    if (!body || body.scrollTop > 2) {
      this.touchStartY = null;
      return;
    }
    this.touchStartY = event.touches[0]?.clientY ?? null;
  }

  onTouchMove(event: TouchEvent) {
    if (!this.pullToRefresh() || this.touchStartY === null || this.refreshing()) return;
    const body = this.scrollBodyRef()?.nativeElement;
    if (!body || body.scrollTop > 2) {
      this.touchStartY = null;
      this.pullDistance.set(0);
      return;
    }
    const currentY = event.touches[0]?.clientY ?? this.touchStartY;
    const delta = currentY - this.touchStartY;
    if (delta > 0) {
      this.pullDistance.set(Math.min(84, delta));
    } else {
      this.pullDistance.set(0);
    }
  }

  onTouchEnd() {
    if (!this.pullToRefresh()) return;
    if (this.pullDistance() >= 56 && !this.refreshing()) {
      this.refreshed.emit();
    }
    this.touchStartY = null;
    this.pullDistance.set(0);
  }

  onBackdropClick() {
    if (this.closeOnBackdrop()) {
      this.closed.emit();
    }
  }
}
