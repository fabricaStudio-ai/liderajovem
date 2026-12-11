import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CareStatus } from '../services/lider-jovem.service';
import { UiIcon, UiIconName } from './ui-icon';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-care-status-badge',
  imports: [UiIcon],
  template: `
    <span [class]="badgeClass()" [attr.aria-label]="'Status de cuidado: ' + label()">
      <app-ui-icon [name]="iconName()" [size]="compact() ? 12 : 14" />
      <span>{{ label() }}</span>
    </span>
  `
})
export class CareStatusBadge {
  status = input<CareStatus | null | undefined>(null);
  compact = input<boolean>(false);

  label = computed(() => {
    switch (this.status()) {
      case 'verde': return 'Bem';
      case 'amarelo': return 'Atenção';
      case 'vermelho': return 'Preocupante';
      default: return 'Sem status';
    }
  });

  iconName = computed<UiIconName>(() => {
    switch (this.status()) {
      case 'verde': return 'check-circle-2';
      case 'amarelo': return 'clock';
      case 'vermelho': return 'alert-triangle';
      default: return 'help-circle';
    }
  });

  badgeClass = computed(() => {
    const pad = this.compact() ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-[11px]';
    const base = `inline-flex items-center gap-1 rounded-full font-bold whitespace-nowrap shrink-0 ${pad}`;
    switch (this.status()) {
      case 'verde':
        return `${base} bg-[#22C55E]/15 text-emerald-700 dark:text-emerald-300`;
      case 'amarelo':
        return `${base} bg-[#F59E0B]/15 text-amber-700 dark:text-amber-300`;
      case 'vermelho':
        return `${base} bg-[#EF4444]/15 text-rose-700 dark:text-rose-300`;
      default:
        return `${base} bg-slate-200/80 dark:bg-white/[0.08] text-slate-600 dark:text-slate-300`;
    }
  });
}
