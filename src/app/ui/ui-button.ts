import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { UiIcon, UiIconName } from './ui-icon';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'emerald' | 'danger' | 'gold';
export type ButtonSize = 'sm' | 'md' | 'lg';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-ui-button',
  imports: [UiIcon],
  template: `
    <button
      [type]="type()"
      [disabled]="disabled() || loading()"
      (click)="clicked.emit($event)"
      [class]="btnClass()"
    >
      @if (loading()) {
        <app-ui-icon name="refresh-cw" [size]="iconSize()" iconClass="animate-spin" />
      } @else if (icon()) {
        <app-ui-icon [name]="icon()!" [size]="iconSize()" />
      }
      <ng-content />
    </button>
  `
})
export class UiButton {
  variant = input<ButtonVariant>('primary');
  size = input<ButtonSize>('md');
  type = input<'button' | 'submit'>('button');
  disabled = input<boolean>(false);
  loading = input<boolean>(false);
  fullWidth = input<boolean>(false);
  icon = input<UiIconName | null>(null);

  clicked = output<MouseEvent>();

  iconSize = computed(() => (this.size() === 'sm' ? 15 : 18));

  btnClass = computed(() => {
    const base =
      'inline-flex items-center justify-center gap-1.5 font-semibold text-center leading-tight min-w-0 max-w-full rounded-2xl transition duration-150 active:scale-[0.97] disabled:opacity-55 disabled:pointer-events-none cursor-pointer';
    const width = this.fullWidth() ? 'w-full' : '';
    const sizing =
      this.size() === 'sm'
        ? 'px-3 py-2 text-xs min-h-[40px]'
        : this.size() === 'lg'
          ? 'px-5 py-3.5 text-sm min-h-[52px]'
          : 'px-3.5 sm:px-4 py-2.5 sm:py-3 text-xs sm:text-sm min-h-[44px] sm:min-h-[48px]';

    let style = '';
    switch (this.variant()) {
      case 'primary':
        style =
          'lj-gradient-primary text-white shadow-[0_6px_18px_rgba(109,93,251,0.32)] hover:brightness-105';
        break;
      case 'secondary':
        style =
          'bg-slate-100 dark:bg-white/[0.06] text-slate-800 dark:text-slate-100 hover:bg-slate-200/80 dark:hover:bg-white/[0.1]';
        break;
      case 'outline':
        style =
          'bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-white/[0.08] text-slate-700 dark:text-slate-200 hover:border-[#6D5DFB]/50';
        break;
      case 'ghost':
        style = 'bg-transparent text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06]';
        break;
      case 'emerald':
        style = 'bg-[#22C55E] hover:bg-emerald-600 text-white shadow-[0_6px_16px_rgba(34,197,94,0.28)]';
        break;
      case 'danger':
        style = 'bg-[#EF4444] hover:bg-red-600 text-white shadow-[0_6px_16px_rgba(239,68,68,0.28)]';
        break;
      case 'gold':
        style = 'bg-[#E8B84A] hover:brightness-105 text-[#0A0F1E] shadow-[0_6px_16px_rgba(232,184,74,0.3)]';
        break;
    }

    return `${base} ${width} ${sizing} ${style}`;
  });
}
