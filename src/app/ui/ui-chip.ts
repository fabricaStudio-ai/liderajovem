import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { UiIcon, UiIconName } from './ui-icon';

export type ChipTone = 'indigo' | 'gold' | 'emerald' | 'amber' | 'rose' | 'cyan' | 'orange' | 'pink' | 'teal' | 'slate';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-ui-chip',
  imports: [UiIcon],
  template: `
    <button type="button" (click)="clicked.emit($event)" [class]="chipClass()">
      @if (icon()) {
        <app-ui-icon [name]="icon()!" [size]="14" />
      }
      <ng-content />
    </button>
  `
})
export class UiChip {
  active = input<boolean>(false);
  tone = input<ChipTone>('indigo');
  icon = input<UiIconName | null>(null);

  clicked = output<MouseEvent>();

  chipClass = computed(() => {
    const base =
      'inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs font-semibold whitespace-nowrap shrink-0 min-h-[40px] transition duration-150 active:scale-[0.97] cursor-pointer';

    if (!this.active()) {
      return `${base} bg-white dark:bg-[#131A2E] text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-white/[0.06] hover:border-slate-300 dark:hover:border-white/15`;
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
        return `${base} bg-slate-200/90 dark:bg-white/[0.1] text-slate-700 dark:text-slate-200 border border-slate-300/80 dark:border-white/10 shadow-xs`;
      default:
        return `${base} lj-gradient-primary text-white border border-transparent shadow-[0_4px_12px_rgba(109,93,251,0.28)]`;
    }
  });
}
