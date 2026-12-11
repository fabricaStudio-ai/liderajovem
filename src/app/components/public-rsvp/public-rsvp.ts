import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import {
  EventsService,
  InviteRsvpStatus,
  PublicRsvpAnswer,
  PublicRsvpData,
  PublicRsvpResult
} from '../../services/events.service';
import { LiderJovemService } from '../../services/lider-jovem.service';
import { ConfettiService } from '../../services/confetti.service';
import { UiLogo } from '../../ui/ui-logo';
import { UiIcon, UiIconName } from '../../ui/ui-icon';
import { UiButton } from '../../ui/ui-button';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-public-rsvp',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    UiLogo,
    UiIcon,
    UiButton
  ],
  template: `
    <div class="min-h-[100dvh] bg-[#F6F7FB] dark:bg-[#0A0F1E] text-slate-900 dark:text-slate-100 flex flex-col font-sans selection:bg-[#6D5DFB] selection:text-white transition-colors duration-200 relative overflow-x-hidden max-w-[100vw]">
      <!-- Ambient Aurora Top Glow -->
      <div class="pointer-events-none fixed inset-x-0 top-0 h-72 bg-gradient-to-b from-[#6D5DFB]/14 via-[#A855F7]/8 to-transparent dark:from-[#6D5DFB]/22 dark:via-[#A855F7]/10"></div>

      <!-- Compact Public Header -->
      <header class="relative z-10 max-w-lg w-full mx-auto px-3 sm:px-4 pt-4 pb-2 flex items-center justify-between gap-3 min-w-0">
        <app-ui-logo variant="full" [size]="34" textSize="md" />
        <button
          type="button"
          (click)="toggleTheme()"
          [attr.aria-label]="isDarkActive() ? 'Mudar para modo claro' : 'Mudar para modo escuro'"
          class="w-12 h-12 min-w-[48px] min-h-[48px] rounded-2xl bg-white dark:bg-[#131A2E] border border-slate-200/80 dark:border-white/[0.08] text-slate-600 dark:text-[#E8B84A] flex items-center justify-center shadow-xs transition active:scale-95 cursor-pointer shrink-0"
        >
          <app-ui-icon [name]="isDarkActive() ? 'sun' : 'moon'" [size]="20" />
        </button>
      </header>

      <!-- Mobile-first Centered Container -->
      <main class="relative z-10 flex-1 max-w-lg w-full mx-auto px-3 sm:px-4 py-3 pb-8 flex flex-col justify-center min-w-0">
        @if (loading()) {
          <!-- Loading Skeleton -->
          <div class="lj-card p-6 space-y-5 animate-pulse">
            <div class="flex items-center gap-3">
              <div class="w-12 h-12 rounded-2xl bg-slate-200 dark:bg-white/[0.08]"></div>
              <div class="flex-1 space-y-2">
                <div class="h-4 w-32 rounded-lg bg-slate-200 dark:bg-white/[0.08]"></div>
                <div class="h-6 w-48 rounded-lg bg-slate-200 dark:bg-white/[0.08]"></div>
              </div>
            </div>
            <div class="space-y-2.5">
              <div class="h-14 rounded-2xl bg-slate-100 dark:bg-white/[0.05]"></div>
              <div class="h-14 rounded-2xl bg-slate-100 dark:bg-white/[0.05]"></div>
            </div>
            <div class="grid grid-cols-1 gap-3 pt-2">
              <div class="h-14 rounded-2xl bg-slate-200 dark:bg-white/[0.08]"></div>
              <div class="h-14 rounded-2xl bg-slate-200 dark:bg-white/[0.08]"></div>
            </div>
          </div>
        } @else if (errorState(); as err) {
          <!-- Error States (Link Inválido / Cancelado / Encerrado / Rede) -->
          <div class="lj-card p-6 sm:p-8 text-center space-y-5">
            <div
              class="w-16 h-16 mx-auto rounded-3xl flex items-center justify-center"
              [class]="errorBoxClass(err.errorCode)"
            >
              <app-ui-icon [name]="errorIcon(err.errorCode)" [size]="32" />
            </div>

            <div class="space-y-2">
              <h1 class="font-display text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                {{ errorTitle(err.errorCode) }}
              </h1>
              <p class="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-sm mx-auto">
                {{ err.errorMessage }}
              </p>
            </div>

            @if (err.errorCode === 'network') {
              <div class="pt-1">
                <app-ui-button variant="primary" size="lg" icon="refresh-cw" [fullWidth]="true" (clicked)="reload()">
                  Tentar novamente
                </app-ui-button>
              </div>
            } @else {
              <div class="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] text-xs text-slate-500 dark:text-slate-400">
                Se achar que houve um engano, fale com a liderança do seu grupo de jovens.
              </div>
            }
          </div>
        } @else if (rsvp(); as info) {
          <div class="space-y-4">
            <!-- Greeting & Event Hero Banner -->
            <section class="lj-aurora rounded-3xl p-5 sm:p-6 text-white shadow-[var(--lj-shadow-lg)] relative overflow-hidden">
              <div class="absolute -right-8 -top-10 w-40 h-40 rounded-full bg-white/15 blur-2xl pointer-events-none"></div>
              <div class="relative z-10 space-y-2 min-w-0">
                <div class="flex items-start justify-between gap-2 text-xs font-bold text-white/85">
                  <span class="uppercase tracking-wider shrink-0">{{ info.eventType || 'Evento' }}</span>
                  @if (info.orgName) {
                    <span class="break-words text-right opacity-90 min-w-0">{{ info.orgName }}</span>
                  }
                </div>
                <p class="text-base sm:text-lg font-bold text-white/95 break-words">
                  Oi, {{ info.firstName }}!
                </p>
                <h1 class="font-display text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight break-words">
                  {{ info.eventTitle }}
                </h1>
              </div>
            </section>

            <!-- Event Info Card -->
            <section class="lj-card p-4 sm:p-5 space-y-3.5">
              <div class="grid grid-cols-1 min-[380px]:grid-cols-2 gap-3 text-sm">
                <div class="flex items-start gap-2.5 p-3 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/[0.05]">
                  <div class="w-8 h-8 rounded-xl bg-[#6D5DFB]/12 text-[#6D5DFB] dark:text-indigo-300 flex items-center justify-center shrink-0">
                    <app-ui-icon name="calendar" [size]="16" />
                  </div>
                  <div class="min-w-0">
                    <span class="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">Data e horário</span>
                    <strong class="text-sm text-slate-900 dark:text-white tabular-nums block mt-0.5">
                      {{ formatDateBr(info.eventDate) }}
                    </strong>
                    @if (info.startTime) {
                      <span class="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                        {{ info.startTime }}@if (info.endTime) { às {{ info.endTime }} }
                      </span>
                    }
                  </div>
                </div>

                <div class="flex items-start gap-2.5 p-3 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/[0.05]">
                  <div class="w-8 h-8 rounded-xl bg-sky-500/12 text-sky-600 dark:text-sky-300 flex items-center justify-center shrink-0">
                    <app-ui-icon name="map-pin" [size]="16" />
                  </div>
                  <div class="min-w-0">
                    <span class="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">Local</span>
                    <strong class="text-sm text-slate-900 dark:text-white block mt-0.5 break-words">
                      {{ info.location || 'A definir' }}
                    </strong>
                  </div>
                </div>

                @if (info.meetingPoint) {
                  <div class="flex items-start gap-2.5 p-3 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/[0.05]">
                    <div class="w-8 h-8 rounded-xl bg-amber-500/12 text-amber-600 dark:text-[#E8B84A] flex items-center justify-center shrink-0">
                      <app-ui-icon name="flag" [size]="16" />
                    </div>
                    <div class="min-w-0">
                      <span class="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">Ponto de encontro</span>
                      <strong class="text-sm text-slate-900 dark:text-white block mt-0.5 break-words">
                        {{ info.meetingPoint }}
                      </strong>
                    </div>
                  </div>
                }

                <div class="flex items-start gap-2.5 p-3 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/[0.05]">
                  <div class="w-8 h-8 rounded-xl bg-[#22C55E]/12 text-[#22C55E] flex items-center justify-center shrink-0">
                    <app-ui-icon name="banknote" [size]="16" />
                  </div>
                  <div class="min-w-0">
                    <span class="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">Valor</span>
                    <strong class="text-sm text-slate-900 dark:text-white tabular-nums block mt-0.5">
                      {{ info.pricePerPerson > 0 ? formatCurrency(info.pricePerPerson) : 'Gratuito' }}
                    </strong>
                  </div>
                </div>
              </div>

              @if (info.whatToBring) {
                <div class="p-3.5 rounded-2xl bg-indigo-50/70 dark:bg-[#6D5DFB]/10 border border-[#6D5DFB]/20 flex items-start gap-2.5 text-sm">
                  <app-ui-icon name="package" [size]="18" iconClass="text-[#6D5DFB] dark:text-indigo-300 shrink-0 mt-0.5" />
                  <div class="min-w-0">
                    <span class="font-bold text-[#6D5DFB] dark:text-indigo-300 block">O que levar</span>
                    <p class="text-slate-800 dark:text-slate-100 mt-0.5 leading-relaxed break-words">{{ info.whatToBring }}</p>
                  </div>
                </div>
              }

              @if (info.description) {
                <p class="text-sm text-slate-600 dark:text-slate-300 whitespace-pre-line leading-relaxed pt-1 border-t border-slate-200/60 dark:border-white/[0.06] break-words">
                  {{ info.description }}
                </p>
              }
            </section>

            <!-- Success Screen OR RSVP Selection Form -->
            @if (showSuccessView()) {
              <section class="lj-card p-5 sm:p-6 text-center space-y-5">
                <div class="w-16 h-16 mx-auto rounded-3xl bg-[#22C55E]/15 text-[#22C55E] flex items-center justify-center">
                  <app-ui-icon [name]="statusIcon(info.rsvpStatus)" [size]="32" />
                </div>

                <div class="space-y-1.5">
                  <h2 class="font-display text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                    Resposta registrada! 🎉
                  </h2>
                  <p class="text-sm text-slate-500 dark:text-slate-400">
                    @if (info.respondedAt) {
                      Atualizado em {{ info.respondedAt | date:'dd/MM/yyyy HH:mm' }}
                    } @else {
                      Sua confirmação já aparece para a liderança.
                    }
                  </p>
                </div>

                <div class="p-4 rounded-2xl border space-y-2" [class]="answerCardClass(info.rsvpStatus)">
                  <div class="text-xs font-semibold uppercase tracking-wider opacity-80">Sua resposta atual</div>
                  <div class="font-display text-xl font-extrabold">
                    {{ answerLabel(info.rsvpStatus) }}
                  </div>
                  @if (info.rsvpMessage) {
                    <div class="pt-2 border-t border-current/15 text-sm text-left">
                      <span class="font-bold block opacity-80">Seu recado:</span>
                      <p class="mt-0.5 leading-relaxed break-words">{{ info.rsvpMessage }}</p>
                    </div>
                  }
                </div>

                @if (info.canChangeAnswer) {
                  <div class="space-y-2 pt-1">
                    <app-ui-button variant="outline" size="md" icon="pencil" [fullWidth]="true" (clicked)="startEditing()">
                      Mudar minha resposta
                    </app-ui-button>
                    <p class="text-xs text-slate-400 dark:text-slate-500">
                      Você pode atualizar sua resposta até o evento acontecer.
                    </p>
                  </div>
                }
              </section>
            } @else {
              <section class="lj-card p-4 sm:p-5 space-y-4">
                @if (info.locked) {
                  <div class="p-3.5 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-sm font-bold text-amber-800 dark:text-amber-200 text-center">
                    As confirmações deste evento foram encerradas.
                  </div>
                }

                <div class="space-y-1">
                  <h2 class="font-display text-lg font-extrabold text-slate-900 dark:text-white">
                    Você vai participar?
                  </h2>
                  <p class="text-sm text-slate-500 dark:text-slate-400">
                    Toque em uma das opções abaixo para confirmar rapidinho.
                  </p>
                </div>

                @if (submitError()) {
                  <div class="p-3 rounded-2xl bg-[#EF4444]/10 border border-[#EF4444]/30 text-sm font-semibold text-[#EF4444] text-center break-words">
                    {{ submitError() }}
                  </div>
                }

                <!-- T-shirt Selection if hasShirt -->
                @if (info.hasShirt) {
                  <div class="p-4 rounded-2xl bg-indigo-50/70 dark:bg-[#6D5DFB]/10 border border-[#6D5DFB]/25 space-y-3">
                    <div class="flex items-center justify-between text-xs">
                      <span class="font-bold text-[#6D5DFB] dark:text-indigo-300 flex items-center gap-1.5">
                        <app-ui-icon name="shopping-bag" [size]="15" />
                        Escolha o tamanho da camiseta
                      </span>
                      @if (info.shirtPrice && info.shirtPrice > 0) {
                        <span class="font-extrabold text-slate-900 dark:text-white tabular-nums">
                          R$ {{ info.shirtPrice.toFixed(2) }}
                        </span>
                      }
                    </div>

                    <div class="flex flex-wrap gap-2">
                      @for (sz of (info.shirtSizes || ['PP', 'P', 'M', 'G', 'GG', 'XG', '2', '4', '6', '8', '10', '12', '14']); track sz) {
                        <button
                          type="button"
                          (click)="selectedShirtSize.set(sz)"
                          class="min-h-[48px] min-w-[48px] px-3.5 py-2 rounded-xl text-sm font-extrabold transition cursor-pointer"
                          [class]="selectedShirtSize() === sz
                            ? 'bg-[#6D5DFB] text-white shadow-xs'
                            : 'bg-white dark:bg-[#131A2E] text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-white/[0.08] hover:border-[#6D5DFB]/50'"
                        >
                          {{ sz }}
                        </button>
                      }
                    </div>
                  </div>
                }

                <!-- Optional Recado -->
                <div class="lj-field">
                  <textarea
                    id="rsvpMsg"
                    rows="2"
                    [formControl]="msgControl"
                    placeholder=" "
                    maxlength="300"
                    class="lj-field-input min-h-[84px] text-base"
                  ></textarea>
                  <label for="rsvpMsg" class="lj-field-label">Quer deixar um recado? (opcional)</label>
                </div>

                <!-- 3 Large Touch Buttons -->
                @if (!info.locked) {
                  <div class="grid grid-cols-1 gap-3">
                    <button
                      type="button"
                      [disabled]="submitting() !== null"
                      (click)="submitAnswer('confirmado')"
                      class="w-full min-h-[56px] px-5 py-3.5 rounded-2xl bg-[#22C55E] hover:bg-emerald-600 text-white font-display font-extrabold text-base shadow-[0_8px_20px_rgba(34,197,94,0.28)] transition active:scale-[0.98] disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2"
                    >
                      @if (submitting() === 'confirmado') {
                        <span>Salvando...</span>
                      } @else {
                        <span>✅ Vou</span>
                      }
                    </button>

                    <button
                      type="button"
                      [disabled]="submitting() !== null"
                      (click)="submitAnswer('talvez')"
                      class="w-full min-h-[56px] px-5 py-3.5 rounded-2xl bg-sky-500/12 hover:bg-sky-500/20 border-2 border-sky-500/35 text-sky-700 dark:text-sky-300 font-display font-extrabold text-base transition active:scale-[0.98] disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2"
                    >
                      @if (submitting() === 'talvez') {
                        <span>Salvando...</span>
                      } @else {
                        <span>🤔 Talvez</span>
                      }
                    </button>

                    <button
                      type="button"
                      [disabled]="submitting() !== null"
                      (click)="submitAnswer('nao_vai')"
                      class="w-full min-h-[56px] px-5 py-3.5 rounded-2xl bg-[#EF4444]/10 hover:bg-[#EF4444]/18 border-2 border-[#EF4444]/30 text-rose-700 dark:text-rose-300 font-display font-extrabold text-base transition active:scale-[0.98] disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2"
                    >
                      @if (submitting() === 'nao_vai') {
                        <span>Salvando...</span>
                      } @else {
                        <span>❌ Não vou</span>
                      }
                    </button>
                  </div>
                }

                @if (editingAnswer() && info.rsvpStatus !== 'convidado') {
                  <button
                    type="button"
                    (click)="editingAnswer.set(false)"
                    class="w-full min-h-[48px] py-2.5 text-sm font-bold text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  >
                    Cancelar alteração
                  </button>
                }
              </section>
            }
          </div>
        }
      </main>

      <footer class="relative z-10 pb-6 px-4 text-center">
        <p class="text-[11px] font-medium text-slate-400 dark:text-slate-500">
          CuidaJovem · Confirmação rápida de presença
        </p>
      </footer>
    </div>
  `
})
export class PublicRsvpComponent {
  private eventsService = inject(EventsService);
  private liderService = inject(LiderJovemService);
  private confetti = inject(ConfettiService);

  token = input.required<string>();

  loading = signal(true);
  errorState = signal<PublicRsvpResult | null>(null);
  rsvp = signal<PublicRsvpData | null>(null);
  submitting = signal<PublicRsvpAnswer | null>(null);
  submitError = signal<string | null>(null);
  justSubmitted = signal(false);
  editingAnswer = signal(false);

  msgControl = new FormControl('', { nonNullable: true });
  selectedShirtSize = signal<string>('P');
  selectedShirtQty = signal<number>(1);

  isDarkActive = computed(() => {
    const mode = this.liderService.themeMode();
    if (mode === 'escuro') return true;
    if (mode === 'claro') return false;
    return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  showSuccessView = computed(() => {
    const info = this.rsvp();
    if (!info) return false;
    if (this.editingAnswer()) return false;
    return this.justSubmitted() || (info.rsvpStatus !== 'convidado' && !info.locked);
  });

  constructor() {
    effect(() => {
      const t = this.token();
      void this.loadInvite(t);
    });
  }

  toggleTheme() {
    this.liderService.setThemeMode(this.isDarkActive() ? 'claro' : 'escuro');
  }

  reload() {
    void this.loadInvite(this.token());
  }

  private async loadInvite(token: string) {
    this.loading.set(true);
    this.errorState.set(null);
    this.submitError.set(null);
    this.justSubmitted.set(false);
    this.editingAnswer.set(false);

    const res = await this.eventsService.getPublicRsvp(token);
    if (res.ok && res.data) {
      this.rsvp.set(res.data);
      this.msgControl.setValue(res.data.rsvpMessage || '');
      if (res.data.selectedShirtSize) {
        this.selectedShirtSize.set(res.data.selectedShirtSize);
      } else if (res.data.shirtSizes?.length) {
        this.selectedShirtSize.set(res.data.shirtSizes[1] || res.data.shirtSizes[0]);
      }
    } else {
      this.rsvp.set(null);
      this.errorState.set(res);
    }
    this.loading.set(false);
  }

  startEditing() {
    const info = this.rsvp();
    this.msgControl.setValue(info?.rsvpMessage || '');
    this.submitError.set(null);
    this.editingAnswer.set(true);
  }

  async submitAnswer(answer: PublicRsvpAnswer) {
    if (this.submitting()) return;
    this.submitError.set(null);
    this.submitting.set(answer);

    const info = this.rsvp();
    const sizeToPass = answer === 'confirmado' && info?.hasShirt ? this.selectedShirtSize() : null;
    const qtyToPass = answer === 'confirmado' && info?.hasShirt ? this.selectedShirtQty() : 1;

    const res = await this.eventsService.setPublicRsvp(
      this.token(),
      answer,
      this.msgControl.value,
      sizeToPass,
      qtyToPass
    );

    this.submitting.set(null);
    if (res.ok && res.data) {
      this.rsvp.set(res.data);
      this.msgControl.setValue(res.data.rsvpMessage || '');
      this.editingAnswer.set(false);
      this.justSubmitted.set(true);
      if (answer === 'confirmado') {
        this.confetti.burst(0.5, 0.35);
      }
      return;
    }

    if (res.errorCode === 'invalid_link' || res.errorCode === 'cancelled' || res.errorCode === 'ended') {
      this.rsvp.set(null);
      this.errorState.set(res);
      return;
    }

    this.submitError.set(res.errorMessage || 'Não foi possível salvar sua resposta. Tente novamente.');
  }

  formatDateBr(dateStr: string): string {
    return this.eventsService.formatDateBr(dateStr);
  }

  formatCurrency(val: number): string {
    return this.eventsService.formatCurrency(val);
  }

  answerLabel(status: InviteRsvpStatus): string {
    switch (status) {
      case 'confirmado': return '✅ Vou';
      case 'talvez': return '🤔 Talvez';
      case 'nao_vai': return '❌ Não vou';
      default: return 'Aguardando resposta';
    }
  }

  answerCardClass(status: InviteRsvpStatus): string {
    switch (status) {
      case 'confirmado':
        return 'bg-[#22C55E]/10 border-[#22C55E]/30 text-emerald-800 dark:text-emerald-200';
      case 'talvez':
        return 'bg-sky-500/10 border-sky-500/30 text-sky-800 dark:text-sky-200';
      case 'nao_vai':
        return 'bg-[#EF4444]/10 border-[#EF4444]/30 text-rose-800 dark:text-rose-200';
      default:
        return 'bg-slate-100 dark:bg-white/[0.04] border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200';
    }
  }

  statusIcon(status: InviteRsvpStatus): UiIconName {
    switch (status) {
      case 'confirmado': return 'check-circle-2';
      case 'talvez': return 'help-circle';
      case 'nao_vai': return 'x-circle';
      default: return 'calendar';
    }
  }

  errorIcon(code?: 'invalid_link' | 'cancelled' | 'ended' | 'network'): UiIconName {
    switch (code) {
      case 'cancelled': return 'alert-triangle';
      case 'ended': return 'clock';
      case 'network': return 'refresh-cw';
      default: return 'x-circle';
    }
  }

  errorBoxClass(code?: 'invalid_link' | 'cancelled' | 'ended' | 'network'): string {
    switch (code) {
      case 'cancelled':
        return 'bg-[#EF4444]/12 text-[#EF4444]';
      case 'ended':
        return 'bg-amber-500/15 text-amber-600 dark:text-[#E8B84A]';
      case 'network':
        return 'bg-sky-500/12 text-sky-600 dark:text-sky-400';
      default:
        return 'bg-slate-200/80 dark:bg-white/[0.08] text-slate-600 dark:text-slate-300';
    }
  }

  errorTitle(code?: 'invalid_link' | 'cancelled' | 'ended' | 'network'): string {
    switch (code) {
      case 'cancelled': return 'Evento cancelado';
      case 'ended': return 'Evento encerrado';
      case 'network': return 'Falha na conexão';
      default: return 'Link inválido';
    }
  }
}
