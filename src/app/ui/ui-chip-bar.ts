import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
  viewChild
} from '@angular/core';
import { UiIcon } from './ui-icon';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-ui-chip-bar',
  imports: [UiIcon],
  template: `
    <div class="relative min-w-0 max-w-full">
      @if (canScrollLeft()) {
        <div
          aria-hidden="true"
          class="pointer-events-none absolute inset-y-0 left-0 w-10 z-10 rounded-l-2xl"
          [class]="surface() === 'card' ? 'cj-chip-bar-fade-card-left' : 'cj-chip-bar-fade-left'"
        ></div>
        <button
          type="button"
          (click)="scrollBy(-180)"
          aria-label="Rolar filtros para a esquerda"
          class="absolute left-0.5 top-1/2 -translate-y-1/2 z-20 w-7 h-7 rounded-full bg-white/95 dark:bg-[#1A2440]/95 border border-slate-200/80 dark:border-white/15 text-slate-700 dark:text-slate-200 shadow-sm flex items-center justify-center cursor-pointer active:scale-90 transition"
        >
          <app-ui-icon name="chevron-left" [size]="15" />
        </button>
      }

      <div
        #scroller
        (scroll)="onScroll()"
        class="flex items-center gap-2 overflow-x-auto snap-x snap-mandatory no-scrollbar py-0.5 px-0.5 scroll-smooth"
        [class.pl-8]="canScrollLeft()"
        [class.pr-8]="canScrollRight()"
      >
        <ng-content />
      </div>

      @if (canScrollRight()) {
        <div
          aria-hidden="true"
          class="pointer-events-none absolute inset-y-0 right-0 w-10 z-10 rounded-r-2xl"
          [class]="surface() === 'card' ? 'cj-chip-bar-fade-card-right' : 'cj-chip-bar-fade-right'"
        ></div>
        <button
          type="button"
          (click)="scrollBy(180)"
          aria-label="Ver mais filtros à direita"
          class="absolute right-0.5 top-1/2 -translate-y-1/2 z-20 w-7 h-7 rounded-full bg-white/95 dark:bg-[#1A2440]/95 border border-slate-200/80 dark:border-white/15 text-slate-700 dark:text-slate-200 shadow-sm flex items-center justify-center cursor-pointer active:scale-90 transition"
        >
          <app-ui-icon name="chevron-right" [size]="15" />
        </button>
      }
    </div>
  `
})
export class UiChipBar {
  private destroyRef = inject(DestroyRef);

  scrollerRef = viewChild<ElementRef<HTMLDivElement>>('scroller');
  surface = input<'page' | 'card'>('page');

  private scrollState = signal({ left: false, right: false });
  canScrollLeft = computed(() => this.scrollState().left);
  canScrollRight = computed(() => this.scrollState().right);

  constructor() {
    afterNextRender(() => {
      const el = this.scrollerRef()?.nativeElement;
      if (!el) return;

      this.onScroll();

      if (typeof ResizeObserver !== 'undefined') {
        const ro = new ResizeObserver(() => this.onScroll());
        ro.observe(el);
        this.destroyRef.onDestroy(() => ro.disconnect());
      }

      if (typeof MutationObserver !== 'undefined') {
        const mo = new MutationObserver(() => this.onScroll());
        mo.observe(el, { childList: true, subtree: true, characterData: true });
        this.destroyRef.onDestroy(() => mo.disconnect());
      }
    });
  }

  scrollBy(delta: number) {
    const el = this.scrollerRef()?.nativeElement;
    if (!el) return;
    el.scrollBy({ left: delta, behavior: 'smooth' });
  }

  onScroll() {
    const el = this.scrollerRef()?.nativeElement;
    if (!el) return;
    const left = el.scrollLeft > 8;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 8;
    const prev = this.scrollState();
    if (prev.left !== left || prev.right !== right) {
      this.scrollState.set({ left, right });
    }
  }
}
