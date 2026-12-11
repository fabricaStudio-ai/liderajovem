import { ChangeDetectionStrategy, Component, output } from '@angular/core';
import { UiBottomSheet } from './ui-bottom-sheet';
import { UiButton } from './ui-button';
import { UiIcon, UiIconName } from './ui-icon';

export interface CareStatusLegendItem {
  key: 'verde' | 'amarelo' | 'vermelho' | 'sem_status';
  colorName: string;
  label: string;
  shortDescription: string;
  fullDescription: string;
  icon: UiIconName;
  dotClass: string;
  cardClass: string;
  iconClass: string;
}

export const CARE_STATUS_LEGEND: readonly CareStatusLegendItem[] = [
  {
    key: 'verde',
    colorName: 'Verde',
    label: 'Bem',
    shortDescription: 'frequente e sem preocupações.',
    fullDescription: 'Verde, Bem: frequente e sem preocupações.',
    icon: 'check-circle-2',
    dotClass: 'bg-[#22C55E]',
    cardClass: 'bg-[#22C55E]/10 border-[#22C55E]/25 text-emerald-800 dark:text-emerald-200',
    iconClass: 'text-[#22C55E]'
  },
  {
    key: 'amarelo',
    colorName: 'Amarelo',
    label: 'Atenção',
    shortDescription: 'faltou ou deu sinais de afastamento, vale um contato.',
    fullDescription: 'Amarelo, Atenção: faltou ou deu sinais de afastamento, vale um contato.',
    icon: 'clock',
    dotClass: 'bg-[#F59E0B]',
    cardClass: 'bg-[#F59E0B]/10 border-[#F59E0B]/25 text-amber-800 dark:text-amber-200',
    iconClass: 'text-[#F59E0B]'
  },
  {
    key: 'vermelho',
    colorName: 'Vermelho',
    label: 'Preocupante',
    shortDescription: 'ausente há 2 ou mais encontros ou situação delicada, precisa de cuidado urgente.',
    fullDescription: 'Vermelho, Preocupante: ausente há 2 ou mais encontros ou situação delicada, precisa de cuidado urgente.',
    icon: 'alert-triangle',
    dotClass: 'bg-[#EF4444]',
    cardClass: 'bg-[#EF4444]/10 border-[#EF4444]/25 text-rose-800 dark:text-rose-200',
    iconClass: 'text-[#EF4444]'
  },
  {
    key: 'sem_status',
    colorName: 'Cinza',
    label: 'Sem status',
    shortDescription: 'cadastro antigo ainda sem classificação definida.',
    fullDescription: 'Cinza, Sem status: cadastro antigo ainda sem classificação definida. Escolha uma cor ao editar.',
    icon: 'help-circle',
    dotClass: 'bg-slate-400',
    cardClass: 'bg-slate-100 dark:bg-white/[0.04] border-slate-200/80 dark:border-white/[0.08] text-slate-700 dark:text-slate-300',
    iconClass: 'text-slate-500 dark:text-slate-400'
  }
] as const;

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-care-status-legend-sheet',
  imports: [UiBottomSheet, UiButton, UiIcon],
  template: `
    <app-ui-bottom-sheet
      title="Legenda do Status"
      subtitle="Cuidado pastoral"
      size="sm"
      [zIndex]="85"
      (closed)="closed.emit()"
    >
      <div class="space-y-2.5">
        @for (item of items; track item.key) {
          <div class="p-3.5 rounded-2xl border flex items-start gap-3" [class]="item.cardClass">
            <div class="w-9 h-9 rounded-xl bg-white/80 dark:bg-[#0A0F1E]/60 flex items-center justify-center shrink-0">
              <app-ui-icon [name]="item.icon" [size]="18" [iconClass]="item.iconClass" />
            </div>
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-2 flex-wrap">
                <span class="w-2.5 h-2.5 rounded-full shrink-0" [class]="item.dotClass"></span>
                <span class="text-sm font-extrabold break-words">{{ item.colorName }} · {{ item.label }}</span>
              </div>
              <p class="text-sm mt-1 leading-relaxed opacity-90 break-words">
                {{ item.fullDescription }}
              </p>
            </div>
          </div>
        }
      </div>

      <div sheet-footer>
        <app-ui-button variant="primary" size="md" [fullWidth]="true" icon="check" (clicked)="closed.emit()">
          Entendi
        </app-ui-button>
      </div>
    </app-ui-bottom-sheet>
  `
})
export class CareStatusLegendSheet {
  readonly items = CARE_STATUS_LEGEND;
  closed = output<void>();
}
