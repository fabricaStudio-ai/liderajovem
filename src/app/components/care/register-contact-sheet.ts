import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { LiderJovemService, Youth } from '../../services/lider-jovem.service';
import { ToastService } from '../../services/toast.service';
import { UiBottomSheet } from '../../ui/ui-bottom-sheet';
import { UiButton } from '../../ui/ui-button';
import { UiIcon } from '../../ui/ui-icon';
import { UiAvatar } from '../../ui/ui-avatar';
import { UiChip } from '../../ui/ui-chip';

const QUICK_CONTACT_NOTES = [
  'Mensagem enviada no WhatsApp',
  'Ligação realizada',
  'Conversamos após o culto',
  'Visita realizada',
  'Oração juntos'
] as const;

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-register-contact-sheet',
  imports: [CommonModule, ReactiveFormsModule, UiBottomSheet, UiButton, UiIcon, UiAvatar, UiChip],
  template: `
    <app-ui-bottom-sheet
      title="Registrar contato"
      [subtitle]="youth().name"
      size="sm"
      [zIndex]="70"
      (closed)="closed.emit()"
    >
      <div class="flex items-start gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] min-w-0">
        <app-ui-avatar [name]="youth().name" size="md" tone="emerald" />
        <div class="min-w-0 flex-1">
          <div class="font-bold text-sm text-slate-900 dark:text-white break-words leading-snug">{{ youth().name }}</div>
          <div class="text-xs text-slate-600 dark:text-slate-400 break-words mt-0.5">{{ lastContactLabel() }}</div>
        </div>
      </div>

      @if (errorMsg()) {
        <div class="p-3 rounded-2xl bg-[#EF4444]/10 border border-[#EF4444]/25 text-[#EF4444] text-xs font-semibold flex items-start gap-2">
          <app-ui-icon name="alert-triangle" [size]="16" iconClass="shrink-0 mt-0.5" />
          <span>{{ errorMsg() }}</span>
        </div>
      }

      <div class="space-y-2.5">
        <span class="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Sugestões rápidas
        </span>
        <div class="flex flex-wrap gap-2">
          @for (item of quickOptions; track item) {
            <app-ui-chip
              [active]="noteControl.value.trim() === item"
              tone="emerald"
              (clicked)="noteControl.setValue(item)"
            >
              {{ item }}
            </app-ui-chip>
          }
        </div>
      </div>

      <div class="lj-field">
        <textarea
          id="quickContactNote"
          rows="3"
          [formControl]="noteControl"
          placeholder=" "
          class="lj-field-input min-h-[96px]"
        ></textarea>
        <label for="quickContactNote" class="lj-field-label">Anotação rápida do contato</label>
      </div>

      <div sheet-footer class="flex gap-3">
        <app-ui-button variant="secondary" size="md" [fullWidth]="true" [disabled]="saving()" (clicked)="closed.emit()">
          Cancelar
        </app-ui-button>
        <app-ui-button variant="emerald" size="md" [fullWidth]="true" [loading]="saving()" icon="check" (clicked)="saveContact()">
          {{ saving() ? 'Salvando...' : 'Confirmar contato' }}
        </app-ui-button>
      </div>
    </app-ui-bottom-sheet>
  `
})
export class RegisterContactSheet {
  private liderService = inject(LiderJovemService);
  private toastService = inject(ToastService);

  youth = input.required<Youth>();

  closed = output<void>();
  saved = output<void>();

  readonly quickOptions = QUICK_CONTACT_NOTES;

  noteControl = new FormControl('Mensagem enviada no WhatsApp', { nonNullable: true });
  saving = signal(false);
  errorMsg = signal<string | null>(null);

  lastContactLabel = computed(() => {
    const summary = this.liderService.youthCareSummaries()[this.youth().id];
    const days = summary?.daysSinceLastContact;
    if (days === null || days === undefined) return 'Sem contato anterior registrado';
    if (days === 0) return 'Último contato: hoje';
    if (days === 1) return 'Último contato: há 1 dia';
    return `Sem contato há ${days} dias`;
  });

  async saveContact() {
    this.errorMsg.set(null);
    this.saving.set(true);
    try {
      await this.liderService.registerYouthContact(this.youth().id, this.noteControl.value);
      this.toastService.success('Contato registrado e salvo nas anotações!');
      this.saved.emit();
      this.closed.emit();
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.errorMsg.set(err.message || 'Erro ao registrar contato.');
    } finally {
      this.saving.set(false);
    }
  }
}
