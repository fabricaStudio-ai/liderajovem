import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-ui-card',
  template: `
    <div [class]="cardClass()">
      <ng-content />
    </div>
  `
})
export class UiCard {
  padding = input<'none' | 'sm' | 'md' | 'lg'>('md');
  interactive = input<boolean>(false);
  highlight = input<'none' | 'gold' | 'indigo' | 'emerald' | 'amber' | 'rose'>('none');

  cardClass = computed(() => {
    const pad =
      this.padding() === 'none'
        ? 'p-0'
        : this.padding() === 'sm'
          ? 'p-3.5'
          : this.padding() === 'lg'
            ? 'p-6'
            : 'p-4 sm:p-5';

    const inter = this.interactive()
      ? 'cursor-pointer transition duration-150 hover:-translate-y-0.5 active:scale-[0.985]'
      : '';

    let hl = 'bg-white dark:bg-[#131A2E] border border-slate-200/70 dark:border-white/[0.06]';
    if (this.highlight() === 'gold') {
      hl = 'bg-amber-50/90 dark:bg-[#1B191C] border border-[#E8B84A]/60 dark:border-[#E8B84A]/35';
    } else if (this.highlight() === 'indigo') {
      hl = 'bg-indigo-50/60 dark:bg-[#161C36] border border-[#6D5DFB]/25';
    } else if (this.highlight() === 'emerald') {
      hl = 'bg-emerald-50/70 dark:bg-emerald-950/25 border border-[#22C55E]/30';
    } else if (this.highlight() === 'amber') {
      hl = 'bg-amber-50/70 dark:bg-amber-950/20 border border-[#F59E0B]/30';
    } else if (this.highlight() === 'rose') {
      hl = 'bg-rose-50/70 dark:bg-rose-950/20 border border-[#EF4444]/30';
    }

    return `${hl} rounded-3xl shadow-[var(--lj-shadow-sm)] ${pad} ${inter}`;
  });
}
