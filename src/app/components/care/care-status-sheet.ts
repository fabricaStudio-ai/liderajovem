import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { CareStatus, LiderJovemService, StatusMode, Youth } from '../../services/lider-jovem.service';
import { ToastService } from '../../services/toast.service';
import { UiBottomSheet } from '../../ui/ui-bottom-sheet';
import { UiButton } from '../../ui/ui-button';
import { UiIcon } from '../../ui/ui-icon';
import { UiAvatar, AvatarTone } from '../../ui/ui-avatar';
import { UiChip } from '../../ui/ui-chip';
import { CareStatusLegendSheet } from '../../ui/care-status-legend-sheet';

const CARE_REASON_CHIPS = [
  'Faltas',
  'Problema familiar',
  'Saúde',
  'Desânimo',
  'Dificuldade financeira',
  'Outro'
] as const;

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-care-status-sheet',
  imports: [CommonModule, ReactiveFormsModule, UiBottomSheet, UiButton, UiIcon, UiAvatar, UiChip, CareStatusLegendSheet],
  template: `
    <app-ui-bottom-sheet
      title="Status de Cuidado"
      [subtitle]="youth().name"
      size="md"
      [zIndex]="70"
      (closed)="closed.emit()"
    >
      <!-- Youth Context -->
      <div class="flex items-start gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] min-w-0">
        <app-ui-avatar [name]="youth().name" size="md" [tone]="avatarTone()" />
        <div class="min-w-0 flex-1">
          <div class="font-bold text-sm text-slate-900 dark:text-white break-words leading-snug">{{ youth().name }}</div>
          <div class="text-xs text-slate-600 dark:text-slate-400 break-words mt-0.5">
            {{ youth().cellGroup }} · Automático: <strong>{{ statusLabel(autoStatus()) }}</strong>
          </div>
        </div>
      </div>

      @if (errorMsg()) {
        <div class="p-3.5 rounded-2xl bg-[#EF4444]/10 border border-[#EF4444]/25 text-[#EF4444] text-sm font-semibold flex items-start gap-2">
          <app-ui-icon name="alert-triangle" [size]="17" iconClass="shrink-0 mt-0.5" />
          <span class="break-words">{{ errorMsg() }}</span>
        </div>
      }

      <!-- 3 Big Status Options -->
      <div
        class="space-y-2.5 p-3 rounded-2xl border transition"
        [class]="statusError()
          ? 'border-[#EF4444] bg-[#EF4444]/5'
          : 'border-transparent'"
      >
        <div class="flex items-center justify-between gap-2">
          <span class="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            Escolha o status atual
          </span>
          <button
            type="button"
            (click)="showLegendSheet.set(true)"
            aria-label="Ver legenda dos status"
            class="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-full bg-slate-100 dark:bg-white/[0.06] text-xs font-bold text-[#6D5DFB] dark:text-indigo-300 hover:bg-slate-200 dark:hover:bg-white/10 transition cursor-pointer shrink-0"
          >
            <app-ui-icon name="info" [size]="14" />
            <span>Legenda</span>
          </button>
        </div>

        <div class="grid grid-cols-1 min-[340px]:grid-cols-3 gap-2">
          <button
            type="button"
            (click)="selectStatus('verde')"
            class="p-3 rounded-2xl border text-center flex flex-col items-center gap-1 transition active:scale-[0.97] cursor-pointer min-h-[104px] justify-center"
            [class]="selectedStatus() === 'verde'
              ? 'bg-[#22C55E] border-[#22C55E] text-white shadow-[0_8px_20px_rgba(34,197,94,0.3)]'
              : 'bg-slate-50 dark:bg-white/[0.03] border-slate-200/80 dark:border-white/[0.08] text-slate-800 dark:text-slate-100 hover:border-[#22C55E]/60'"
          >
            <app-ui-icon name="check-circle-2" [size]="20" [iconClass]="selectedStatus() === 'verde' ? 'text-white' : 'text-[#22C55E]'" />
            <span class="text-xs font-extrabold break-words">Bem</span>
            <span class="text-[11px] leading-snug opacity-90 break-words">Frequente e sem preocupações</span>
          </button>

          <button
            type="button"
            (click)="selectStatus('amarelo')"
            class="p-3 rounded-2xl border text-center flex flex-col items-center gap-1 transition active:scale-[0.97] cursor-pointer min-h-[104px] justify-center"
            [class]="selectedStatus() === 'amarelo'
              ? 'bg-[#F59E0B] border-[#F59E0B] text-slate-950 shadow-[0_8px_20px_rgba(245,158,11,0.3)]'
              : 'bg-slate-50 dark:bg-white/[0.03] border-slate-200/80 dark:border-white/[0.08] text-slate-800 dark:text-slate-100 hover:border-[#F59E0B]/60'"
          >
            <app-ui-icon name="clock" [size]="20" [iconClass]="selectedStatus() === 'amarelo' ? 'text-slate-950' : 'text-[#F59E0B]'" />
            <span class="text-xs font-extrabold break-words">Atenção</span>
            <span class="text-[11px] leading-snug opacity-90 break-words">Faltou ou deu sinais de afastamento</span>
          </button>

          <button
            type="button"
            (click)="selectStatus('vermelho')"
            class="p-3 rounded-2xl border text-center flex flex-col items-center gap-1 transition active:scale-[0.97] cursor-pointer min-h-[104px] justify-center"
            [class]="selectedStatus() === 'vermelho'
              ? 'bg-[#EF4444] border-[#EF4444] text-white shadow-[0_8px_20px_rgba(239,68,68,0.3)]'
              : 'bg-slate-50 dark:bg-white/[0.03] border-slate-200/80 dark:border-white/[0.08] text-slate-800 dark:text-slate-100 hover:border-[#EF4444]/60'"
          >
            <app-ui-icon name="alert-triangle" [size]="20" [iconClass]="selectedStatus() === 'vermelho' ? 'text-white' : 'text-[#EF4444]'" />
            <span class="text-xs font-extrabold break-words">Preocupante</span>
            <span class="text-[11px] leading-snug opacity-90 break-words">Ausente ou situação delicada</span>
          </button>
        </div>

        @if (statusError()) {
          <p class="text-xs font-bold text-[#EF4444] flex items-center gap-1.5">
            <app-ui-icon name="alert-triangle" [size]="15" />
            <span>Escolha o status do jovem</span>
          </p>
        }
      </div>

      <!-- Mode Selector: Automático vs Manual -->
      <div class="space-y-2">
        <span class="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
          Modo de acompanhamento
        </span>
        <div class="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-slate-100 dark:bg-white/[0.04] border border-slate-200/60 dark:border-white/[0.06]">
          <button
            type="button"
            (click)="setMode('manual')"
            class="py-2.5 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer min-h-[48px]"
            [class]="selectedMode() === 'manual'
              ? 'bg-white dark:bg-[#131A2E] text-[#6D5DFB] dark:text-indigo-300 shadow-xs'
              : 'text-slate-600 dark:text-slate-400'"
          >
            <app-ui-icon name="sliders-horizontal" [size]="15" />
            <span>Manual</span>
          </button>

          <button
            type="button"
            (click)="setMode('automatico')"
            class="py-2.5 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer min-h-[48px]"
            [class]="selectedMode() === 'automatico'
              ? 'bg-white dark:bg-[#131A2E] text-[#6D5DFB] dark:text-indigo-300 shadow-xs'
              : 'text-slate-600 dark:text-slate-400'"
          >
            <app-ui-icon name="refresh-cw" [size]="15" />
            <span>Automático</span>
          </button>
        </div>
        <p class="text-xs text-slate-600 dark:text-slate-400 leading-relaxed break-words">
          @if (selectedMode() === 'manual') {
            O líder define o status e o app respeita sua escolha mesmo com variações na chamada.
          } @else {
            Calculado pela frequência: Bem (presente nos últimos 2 encontros), Atenção (1 falta), Preocupante (2+ faltas).
          }
        </p>
      </div>

      <!-- Optional Reason Chips + Free Input -->
      <div class="space-y-2.5">
        <span class="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
          Motivo (opcional)
        </span>
        <div class="flex flex-wrap gap-2">
          @for (chip of reasonChips; track chip) {
            <app-ui-chip
              [active]="selectedChip() === chip"
              tone="indigo"
              (clicked)="toggleReasonChip(chip)"
            >
              {{ chip }}
            </app-ui-chip>
          }
        </div>

        <div class="lj-field mt-2">
          <textarea
            id="careReasonText"
            rows="2"
            [formControl]="reasonControl"
            placeholder=" "
            class="lj-field-input min-h-[82px]"
          ></textarea>
          <label for="careReasonText" class="lj-field-label">Detalhes do motivo (visível só para liderança)</label>
        </div>
      </div>

      <div sheet-footer class="flex gap-3">
        <app-ui-button variant="secondary" size="md" [fullWidth]="true" [disabled]="saving()" (clicked)="closed.emit()">
          Cancelar
        </app-ui-button>
        <app-ui-button variant="primary" size="md" [fullWidth]="true" [loading]="saving()" icon="check" (clicked)="save()">
          {{ saving() ? 'Salvando...' : 'Salvar Status' }}
        </app-ui-button>
      </div>
    </app-ui-bottom-sheet>

    @if (showLegendSheet()) {
      <app-care-status-legend-sheet (closed)="showLegendSheet.set(false)" />
    }
  `
})
export class CareStatusSheet {
  private liderService = inject(LiderJovemService);
  private toastService = inject(ToastService);

  youth = input.required<Youth>();
  initialStatus = input<CareStatus | null>(null);

  closed = output<void>();
  saved = output<void>();

  readonly reasonChips = CARE_REASON_CHIPS;

  selectedStatus = signal<CareStatus | null>(null);
  selectedMode = signal<StatusMode>('manual');
  selectedChip = signal<string | null>(null);
  reasonControl = new FormControl('', { nonNullable: true });
  saving = signal(false);
  errorMsg = signal<string | null>(null);
  statusError = signal(false);
  showLegendSheet = signal(false);

  autoStatus = computed<CareStatus>(() => {
    const summary = this.liderService.youthCareSummaries()[this.youth().id];
    return summary?.autoStatus ?? 'verde';
  });

  avatarTone = computed<AvatarTone>(() => {
    const st = this.selectedStatus();
    if (st === 'verde') return 'emerald';
    if (st === 'amarelo') return 'amber';
    if (st === 'vermelho') return 'rose';
    return 'slate';
  });

  constructor() {
    effect(() => {
      const y = this.youth();
      const requested = this.initialStatus();
      untracked(() => {
        const summary = this.liderService.youthCareSummaries()[y.id];
        const currentEffective = summary?.effectiveStatus ?? null;
        const target = requested ?? currentEffective;

        this.selectedStatus.set(target);
        this.statusError.set(false);

        const initialMode: StatusMode =
          requested && requested !== (summary?.autoStatus ?? 'verde')
            ? 'manual'
            : requested
              ? 'manual'
              : (summary?.statusMode ?? 'automatico');
        this.selectedMode.set(initialMode);

        const existingReason = y.careReason || '';
        const matchedChip = CARE_REASON_CHIPS.find(c => existingReason === c);
        this.selectedChip.set(matchedChip || null);
        this.reasonControl.setValue(existingReason);
        this.errorMsg.set(null);
      });
    });
  }

  statusLabel(status: CareStatus | null): string {
    if (status === 'verde') return 'Bem (Verde)';
    if (status === 'amarelo') return 'Atenção (Amarelo)';
    if (status === 'vermelho') return 'Preocupante (Vermelho)';
    return 'Sem status';
  }

  selectStatus(status: CareStatus) {
    this.selectedStatus.set(status);
    this.statusError.set(false);
    this.errorMsg.set(null);
    if (status !== this.autoStatus()) {
      this.selectedMode.set('manual');
    }
  }

  setMode(mode: StatusMode) {
    this.selectedMode.set(mode);
    if (mode === 'automatico') {
      this.selectedStatus.set(this.autoStatus());
      this.statusError.set(false);
    }
  }

  toggleReasonChip(chip: string) {
    if (this.selectedChip() === chip) {
      this.selectedChip.set(null);
      if (this.reasonControl.value.trim() === chip) {
        this.reasonControl.setValue('');
      }
      return;
    }

    this.selectedChip.set(chip);
    if (chip !== 'Outro') {
      const current = this.reasonControl.value.trim();
      if (!current || (CARE_REASON_CHIPS as readonly string[]).includes(current)) {
        this.reasonControl.setValue(chip);
      }
    } else if ((CARE_REASON_CHIPS as readonly string[]).includes(this.reasonControl.value.trim())) {
      this.reasonControl.setValue('');
    }
  }

  async save() {
    this.errorMsg.set(null);
    const chosen = this.selectedStatus();
    if (!chosen) {
      this.statusError.set(true);
      this.errorMsg.set('Escolha o status do jovem');
      return;
    }

    const chip = this.selectedChip();
    const typed = this.reasonControl.value.trim();

    let combinedReason = typed;
    if (chip && chip !== 'Outro' && typed && !typed.toLowerCase().includes(chip.toLowerCase())) {
      combinedReason = `${chip}: ${typed}`;
    } else if (!combinedReason && chip && chip !== 'Outro') {
      combinedReason = chip;
    }

    this.saving.set(true);
    try {
      await this.liderService.updateYouthCareStatus(this.youth().id, {
        status: chosen,
        mode: this.selectedMode(),
        reason: combinedReason || undefined
      });
      this.toastService.success('Status de cuidado atualizado!');
      this.saved.emit();
      this.closed.emit();
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.errorMsg.set(err.message || 'Erro ao atualizar status de cuidado.');
    } finally {
      this.saving.set(false);
    }
  }
}
