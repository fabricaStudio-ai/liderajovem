import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { LiderJovemService } from '../../services/lider-jovem.service';
import { normalizeWhatsAppDigits } from '../../utils/validation';
import { UiIcon } from '../../ui/ui-icon';

interface MessageTemplate {
  id: string;
  title: string;
  text: string;
}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-whatsapp',
  imports: [CommonModule, ReactiveFormsModule, UiIcon],
  template: `
    <div class="space-y-4 pb-28 px-4 pt-4 max-w-2xl mx-auto">
      <!-- Header -->
      <div class="flex items-center justify-between">
        <div>
          <h1 class="font-display text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">Mensagens WhatsApp</h1>
          <p class="text-xs text-slate-500 dark:text-slate-400">Envio rápido de mensagens com modelos prontos</p>
        </div>
      </div>

      <!-- Step 1: Select Template -->
      <div class="lj-card p-5 space-y-3">
        <span class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">1. Escolha o Modelo de Mensagem</span>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          @for (template of templates; track template.id) {
            <button
              type="button"
              (click)="selectTemplate(template)"
              [class]="selectedTemplateId === template.id
                ? 'border-[#22C55E] bg-[#22C55E]/10'
                : 'border-slate-200/80 dark:border-white/[0.06] bg-slate-50/70 dark:bg-[#0A0F1E]/50 hover:border-[#22C55E]/60'"
              class="p-3.5 rounded-2xl border text-left transition flex items-start gap-3 cursor-pointer"
            >
              <div class="w-9 h-9 rounded-full bg-[#22C55E]/15 text-[#22C55E] flex items-center justify-center shrink-0">
                <app-ui-icon name="message-circle" [size]="17" />
              </div>
              <div class="min-w-0">
                <div class="font-bold text-slate-900 dark:text-white text-sm">{{ template.title }}</div>
                <div class="text-xs text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">{{ template.text }}</div>
              </div>
            </button>
          }
        </div>
      </div>

      <!-- Step 2: Select Youth -->
      <div class="lj-card p-5 space-y-3">
        <span class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">2. Selecione o Jovem Destinatário</span>

        @if (youths().length === 0) {
          <p class="text-xs text-slate-400 italic">Nenhum jovem ativo cadastrado.</p>
        } @else {
          <div class="lj-field">
            <select
              id="wa-youth-select"
              [formControl]="selectedYouthControl"
              (change)="onYouthChange()"
              class="lj-field-input"
            >
              <option value="" disabled>-- Selecione um Jovem --</option>
              @for (youth of youths(); track youth.id) {
                <option [value]="youth.id">{{ youth.name }} ({{ youth.cellGroup }} · {{ youth.whatsapp }})</option>
              }
            </select>
            <label for="wa-youth-select" class="lj-field-label">Jovem destinatário</label>
          </div>
        }
      </div>

      <!-- Step 3: Customize & Send -->
      <div class="lj-card p-5 space-y-4">
        <span class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">3. Mensagem Pronta (Editável)</span>

        <div class="lj-field">
          <textarea
            id="wa-custom-msg"
            [formControl]="customMessageControl"
            rows="5"
            placeholder=" "
            class="lj-field-input min-h-[120px] leading-relaxed"
          ></textarea>
          <label for="wa-custom-msg" class="lj-field-label">Personalizar mensagem</label>
        </div>

        <a
          [href]="getWhatsAppUrl()"
          target="_blank"
          rel="noopener noreferrer"
          [class.opacity-50]="!selectedYouthControl.value || !customMessageControl.value.trim()"
          [class.pointer-events-none]="!selectedYouthControl.value || !customMessageControl.value.trim()"
          class="w-full py-3.5 bg-[#22C55E] hover:brightness-105 text-white rounded-2xl text-sm font-bold flex items-center justify-center gap-2 shadow-[0_10px_22px_rgba(34,197,94,0.28)] transition active:scale-95 min-h-[48px]"
        >
          <app-ui-icon name="message-circle" [size]="18" />
          Abrir no WhatsApp e Enviar
        </a>
      </div>
    </div>
  `,
})
export class WhatsAppComponent {
  private liderService = inject(LiderJovemService);

  youths = this.liderService.activeYouths;

  templates: MessageTemplate[] = [
    {
      id: 't1',
      title: 'Sentimos sua falta!',
      text: 'Olá, [NOME]! Sentimos sua falta nos nossos últimos encontros! Está tudo bem com você? Queremos muito te ver em breve. Um abraço! 🙏'
    },
    {
      id: 't2',
      title: 'Feliz Aniversário! 🎂',
      text: 'Olá, [NOME]! Passando para te desejar um feliz aniversário! Que o Senhor abençoe muito a sua vida e seus caminhos. Estamos muito felizes por ter você conosco! 🎉'
    },
    {
      id: 't3',
      title: 'Lembrete do Próximo Encontro',
      text: 'Fala, [NOME]! Passando para lembrar do nosso encontro de jovens. Conto com a sua presença! Vai ser bênção! 🔥'
    },
    {
      id: 't4',
      title: 'Convite Especial Célula',
      text: 'Olá, [NOME]! Nesta semana teremos nossa célula e queremos muito a sua presença. Vamos juntos? Um abraço! ✨'
    }
  ];

  selectedTemplateId = 't1';
  selectedYouthControl = new FormControl('', { nonNullable: true });
  customMessageControl = new FormControl('', { nonNullable: true });

  constructor() {
    if (this.youths().length > 0) {
      this.selectedYouthControl.setValue(this.youths()[0].id);
    }
    this.applyTemplate(this.templates[0]);
  }

  selectTemplate(template: MessageTemplate) {
    this.selectedTemplateId = template.id;
    this.applyTemplate(template);
  }

  applyTemplate(template: MessageTemplate) {
    const youth = this.youths().find(y => y.id === this.selectedYouthControl.value);
    const firstName = youth ? youth.name.split(' ')[0] : 'Jovem';
    this.customMessageControl.setValue(template.text.replace('[NOME]', firstName));
  }

  onYouthChange() {
    const template = this.templates.find(t => t.id === this.selectedTemplateId);
    if (template) {
      this.applyTemplate(template);
    }
  }

  getWhatsAppUrl(): string {
    const id = this.selectedYouthControl.value;
    if (!id) return '#';
    const youth = this.youths().find(y => y.id === id);
    if (!youth) return '#';
    const cleanNum = normalizeWhatsAppDigits(youth.whatsapp);
    return `https://wa.me/55${cleanNum}?text=${encodeURIComponent(this.customMessageControl.value)}`;
  }
}
