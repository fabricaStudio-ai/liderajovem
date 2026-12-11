import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, input, output } from '@angular/core';
import { UiIcon, UiIconName } from './ui-icon';

export type ChipTone = 'indigo' | 'gold' | 'emerald' | 'amber' | 'rose' | 'cyan' | 'orange' | 'pink' | 'teal' | 'slate';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-ui-chip',
  imports: [UiIcon],
  template: `
    <button type="button" (click)="onTap($event)" [class]="chipClass()">
      @if (icon()) {
        <app-ui-icon [name]="icon()!" [size]="15" />
      }
      <ng-content />
    </button>
  `,
  host: {
    class: 'snap-center shrink-0'
  }
})
export class UiChip {
  private el = inject(ElementRef<HTMLElement>);
  private initialized = false;

  active = input<boolean>(false);
  tone = input<ChipTone>('indigo');
  icon = input<UiIconName | null>(null);

  clicked = output<MouseEvent>();

  constructor() {
    effect(() => {
      const isActive = this.active();
      if (!this.initialized) {
        this.initialized = true;
        return;
      }
      if (isActive) {
        this.centerInScroller();
      }
    });
  }

  onTap(event: MouseEvent) {
    this.clicked.emit(event);
    this.centerInScroller();
  }

  private centerInScroller() {
    const button = this.el.nativeElement.querySelector('button');
    const target = button ?? this.el.nativeElement;
    target.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }

  chipClass = computed(() => {
    const base =
      'inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-2xl text-[13px] font-semibold whitespace-nowrap shrink-0 min-h-[48px] transition duration-150 active:scale-[0.97] cursor-pointer';

    if (!this.active()) {
      return `${base} bg-white dark:bg-[#131A2E] text-slate-700 dark:text-slate-200 border border-slate-200/90 dark:border-white/[0.08] hover:border-slate-300 dark:hover:border-white/15`;
    }

    switch (this.tone()) {
      case 'gold':
        return `${base} bg-[#E8B84A] text-[#0A0F1E] border border-[#E8B84A] shadow-xs`;
      case 'emerald':
        return `${base} bg-[#22C55E] text-white border border-[#22C55E] shadow-xs`;
      case 'amber':
        return `${base} bg-[#F59E0B] text-slate-950 border border-[#F59E0B] shadow-xs`;
      case 'rose':
        return `${base} bg-[#EF4444] text-white border border-[#EF4444] shadow-xs`;
      case 'cyan':
        return `${base} bg-sky-500 text-white border border-sky-500 shadow-xs`;
      case 'orange':
        return `${base} bg-orange-500 text-white border border-orange-500 shadow-xs`;
      case 'pink':
        return `${base} bg-pink-500 text-white border border-pink-500 shadow-xs`;
      case 'teal':
        return `${base} bg-teal-500 text-white border border-teal-500 shadow-xs`;
      case 'slate':
        return `${base} bg-slate-200/90 dark:bg-white/[0.12] text-slate-800 dark:text-slate-100 border border-slate-300/80 dark:border-white/15 shadow-xs`;
      default:
        return `${base} lj-gradient-primary text-white border border-transparent shadow-[0_4px_12px_rgba(109,93,251,0.28)]`;
    }
  });
}
