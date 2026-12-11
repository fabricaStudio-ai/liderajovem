import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  FinancialEvent,
  FinancialTransaction,
  LiderJovemService,
  Youth
} from '../../services/lider-jovem.service';
import { SupabaseService } from '../../services/supabase.service';
import { ToastService } from '../../services/toast.service';
import { ConfettiService } from '../../services/confetti.service';
import { normalizeWhatsAppDigits } from '../../utils/validation';
import { UiIcon } from '../../ui/ui-icon';
import { UiAvatar } from '../../ui/ui-avatar';
import { UiButton } from '../../ui/ui-button';
import { UiBottomSheet } from '../../ui/ui-bottom-sheet';
import { UiEmptyState } from '../../ui/ui-empty-state';

interface PaymentEditTarget {
  event: FinancialEvent;
  youth: Youth;
  paidAmount: number;
}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-finance',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    UiIcon,
    UiAvatar,
    UiButton,
    UiBottomSheet,
    UiEmptyState
  ],
  template: `
    <div class="max-w-5xl mx-auto px-3 sm:px-6 pt-3 pb-8 space-y-5 min-w-0">
      <!-- Module Header -->
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="min-w-0">
          <span class="text-xs uppercase tracking-wider text-[#22C55E] dark:text-emerald-400 font-bold">
            Módulo Financeiro
          </span>
          <h1 class="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Caixa & Tesouraria
          </h1>
        </div>
        @if (canEdit()) {
          <app-ui-button variant="emerald" size="md" icon="wallet" (clicked)="openNewEventModal()">
            Novo Evento
          </app-ui-button>
        }
      </div>

      <!-- Financial Overview Bento Cards -->
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div class="bg-gradient-to-br from-[#0F172A] via-[#132238] to-[#0B2E22] text-white rounded-3xl p-5 sm:p-6 shadow-[var(--lj-shadow-md)] border border-white/[0.06] relative overflow-hidden">
          <div class="absolute right-0 top-0 translate-x-6 -translate-y-6 w-32 h-32 bg-[#22C55E]/15 rounded-full blur-2xl pointer-events-none"></div>
          <div class="flex items-center justify-between">
            <span class="text-xs text-slate-300 font-semibold uppercase tracking-wider">Saldo Geral do Caixa</span>
            <span class="w-9 h-9 rounded-2xl bg-[#22C55E]/20 text-emerald-300 flex items-center justify-center">
              <app-ui-icon name="wallet" [size]="18" />
            </span>
          </div>
          <div class="font-display text-3xl sm:text-[36px] font-extrabold text-[#22C55E] mt-2 tabular-nums tracking-tight">
            {{ summary().saldoGeral | currency:'BRL':'symbol':'1.2-2' }}
          </div>
          <div class="flex items-center gap-2 mt-4 pt-3 border-t border-white/10 text-xs text-slate-300">
            <span class="w-2 h-2 rounded-full bg-[#22C55E]"></span>
            <span>Entradas totais:</span>
            <span class="text-emerald-300 font-bold tabular-nums">{{ summary().totalEntradas | currency:'BRL':'symbol':'1.2-2' }}</span>
          </div>
        </div>

        <div class="lj-card p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div class="flex items-center justify-between">
              <span class="text-xs text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider">Pendente a Receber</span>
              <span class="w-9 h-9 rounded-2xl bg-[#EF4444]/12 text-[#EF4444] flex items-center justify-center">
                <app-ui-icon name="banknote" [size]="18" />
              </span>
            </div>
            <div class="font-display text-3xl sm:text-[36px] font-extrabold text-[#EF4444] mt-2 tabular-nums tracking-tight">
              {{ summary().totalPendenteReceber | currency:'BRL':'symbol':'1.2-2' }}
            </div>
          </div>
          <div class="flex items-center gap-2 mt-4 pt-3 border-t border-slate-100 dark:border-white/[0.06] text-xs text-slate-500 dark:text-slate-400">
            <span class="w-2 h-2 rounded-full bg-[#EF4444]"></span>
            <span>Saídas totais:</span>
            <span class="text-[#EF4444] font-bold tabular-nums">{{ summary().totalSaidas | currency:'BRL':'symbol':'1.2-2' }}</span>
          </div>
        </div>
      </div>

      <!-- Events List -->
      <div class="space-y-4">
        <div class="flex items-center justify-between">
          <h2 class="font-display font-bold text-slate-900 dark:text-white text-base">Eventos & Campanhas</h2>
          <span class="text-xs font-medium text-slate-400 tabular-nums">{{ financialEvents().length }} cadastrados</span>
        </div>

        @if (financialEvents().length === 0) {
          <app-ui-empty-state
            variant="finance"
            title="Nenhum evento financeiro"
            description="Crie eventos para organizar cobranças por jovem, entradas, saídas e prestação de contas."
            [ctaLabel]="canEdit() ? 'Criar Primeiro Evento' : null"
            ctaIcon="plus"
            (ctaClick)="openNewEventModal()"
          />
        } @else {
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            @for (ev of financialEvents(); track ev.id) {
              @let evStats = getEventStats(ev.id);
              <div class="lj-card lj-card-hover p-5 space-y-4 flex flex-col justify-between">
                <div class="space-y-4">
                  <div class="flex flex-col min-[380px]:flex-row min-[380px]:items-start justify-between gap-3">
                    <div class="min-w-0 flex-1">
                      <span class="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300">
                        <app-ui-icon name="calendar" [size]="12" />
                        <span>{{ ev.date | date:'dd/MM/yyyy' }}</span>
                      </span>
                      <h3 class="font-display font-bold text-slate-900 dark:text-white text-lg mt-2 break-words line-clamp-2 leading-snug">{{ ev.name }}</h3>
                    </div>
                    <div class="flex items-center gap-2 shrink-0 flex-wrap">
                      <app-ui-button variant="outline" size="md" icon="eye" (clicked)="openEventDetail(ev)">
                        Gerenciar
                      </app-ui-button>
                      @if (canEdit()) {
                        <button
                          type="button"
                          (click)="openEditEventModal(ev)"
                          aria-label="Editar evento"
                          class="w-12 h-12 min-w-[48px] min-h-[48px] rounded-2xl hover:bg-indigo-500/10 text-slate-400 hover:text-[#6D5DFB] flex items-center justify-center transition active:scale-95 cursor-pointer"
                          title="Editar evento"
                        >
                          <app-ui-icon name="pencil" [size]="17" />
                        </button>
                      }
                      @if (isAdmin()) {
                        <button
                          type="button"
                          (click)="askDeleteEvent(ev)"
                          aria-label="Excluir evento"
                          class="w-12 h-12 min-w-[48px] min-h-[48px] rounded-2xl hover:bg-rose-500/10 text-slate-400 hover:text-[#EF4444] flex items-center justify-center transition active:scale-95 cursor-pointer"
                          title="Excluir evento"
                        >
                          <app-ui-icon name="trash-2" [size]="17" />
                        </button>
                      }
                    </div>
                  </div>

                  <!-- Progress & Balances -->
                  <div class="grid grid-cols-1 min-[340px]:grid-cols-3 gap-2 py-3 px-3 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-100 dark:border-white/[0.04] text-center text-xs">
                    <div class="min-w-0">
                      <span class="text-slate-400 block text-[10px] font-semibold uppercase tracking-wider">Entradas</span>
                      <span class="font-bold text-[#22C55E] tabular-nums mt-0.5 block">{{ evStats.entradas | currency:'BRL':'symbol':'1.2-2' }}</span>
                    </div>
                    <div class="min-w-0">
                      <span class="text-slate-400 block text-[10px] font-semibold uppercase tracking-wider">Saídas</span>
                      <span class="font-bold text-[#EF4444] tabular-nums mt-0.5 block">{{ evStats.saidas | currency:'BRL':'symbol':'1.2-2' }}</span>
                    </div>
                    <div class="min-w-0">
                      <span class="text-slate-400 block text-[10px] font-semibold uppercase tracking-wider">Saldo</span>
                      <span class="font-bold text-slate-900 dark:text-white tabular-nums mt-0.5 block">{{ evStats.saldo | currency:'BRL':'symbol':'1.2-2' }}</span>
                    </div>
                  </div>

                  @if (ev.goalAmount > 0) {
                    <div class="space-y-1.5">
                      <div class="flex justify-between text-xs font-semibold text-slate-600 dark:text-slate-400 tabular-nums">
                        <span>Meta: {{ ev.goalAmount | currency:'BRL':'symbol':'1.2-2' }}</span>
                        <span [class.text-[#E8B84A]]="evStats.goalPercent >= 100" [class.text-[#22C55E]]="evStats.goalPercent < 100" class="font-bold">
                          {{ evStats.goalPercent }}%
                        </span>
                      </div>
                      <div class="w-full bg-slate-100 dark:bg-white/[0.06] h-2.5 rounded-full overflow-hidden">
                        <div
                          class="h-full rounded-full transition-all duration-500"
                          [class.bg-[#E8B84A]]="evStats.goalPercent >= 100"
                          [class.bg-[#22C55E]]="evStats.goalPercent < 100"
                          [style.width.%]="evStats.goalPercent"
                        ></div>
                      </div>
                    </div>
                  }
                </div>

                <app-ui-button variant="emerald" size="md" icon="share-2" [fullWidth]="true" (clicked)="shareReport(ev)">
                  Compartilhar Prestação de Contas
                </app-ui-button>
              </div>
            }
          </div>

          @if (canEdit()) {
            <div class="pt-2">
              <app-ui-button variant="emerald" size="lg" icon="wallet" [fullWidth]="true" (clicked)="openNewEventModal()">
                Novo Evento Financeiro
              </app-ui-button>
            </div>
          }
        }
      </div>

      <!-- Event Detail & Management Bottom Sheet -->
      @if (selectedEvent()) {
        @let curEv = selectedEvent()!;
        <app-ui-bottom-sheet
          [title]="curEv.name"
          subtitle="Gestão do Evento"
          size="lg"
          (closed)="selectedEvent.set(null)"
        >
          <div sheet-header-actions class="flex items-center gap-1">
            @if (canEdit()) {
              <app-ui-button variant="secondary" size="sm" icon="pencil" (clicked)="openEditEventModal(curEv)">
                Editar
              </app-ui-button>
            }
          </div>

          <div class="space-y-4">
            <!-- Subtabs inside Event Sheet -->
            <div class="flex gap-1.5 bg-slate-100 dark:bg-white/[0.04] p-1 rounded-2xl">
              <button
                type="button"
                (click)="eventTab.set('cobrancas')"
                [class.bg-white]="eventTab() === 'cobrancas'"
                [class.dark:bg-[#1A2440]]="eventTab() === 'cobrancas'"
                [class.shadow-sm]="eventTab() === 'cobrancas'"
                class="flex-1 min-h-[48px] py-2.5 px-2 rounded-xl text-xs sm:text-sm font-bold transition text-slate-800 dark:text-white cursor-pointer"
              >
                Cobranças (R$ {{ curEv.perPersonAmount }})
              </button>
              <button
                type="button"
                (click)="eventTab.set('caixa')"
                [class.bg-white]="eventTab() === 'caixa'"
                [class.dark:bg-[#1A2440]]="eventTab() === 'caixa'"
                [class.shadow-sm]="eventTab() === 'caixa'"
                class="flex-1 min-h-[48px] py-2.5 px-2 rounded-xl text-xs sm:text-sm font-bold transition text-slate-800 dark:text-white cursor-pointer"
              >
                Entradas & Saídas
              </button>
            </div>

            <!-- Tab 1: Cobranças por Jovem -->
            @if (eventTab() === 'cobrancas') {
              <div class="space-y-3">
                <div class="flex items-center justify-between text-xs">
                  <span class="font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Status de Contribuição</span>
                  <span class="text-slate-400 tabular-nums">Por pessoa: <strong class="text-slate-700 dark:text-slate-200">{{ curEv.perPersonAmount | currency:'BRL':'symbol':'1.2-2' }}</strong></span>
                </div>

                <div class="space-y-2.5">
                  @if (curEv.participantIds.length === 0) {
                    <p class="text-center py-8 text-slate-400 text-xs">Nenhum participante vinculado a este evento.</p>
                  } @else {
                    @for (youthId of curEv.participantIds; track youthId) {
                      @let youth = getYouth(youthId);
                      @let payment = getYouthPayment(curEv.id, youthId);
                      @if (youth) {
                        <div class="p-3.5 bg-slate-50 dark:bg-white/[0.03] rounded-2xl border border-slate-200/70 dark:border-white/[0.06] flex flex-col min-[420px]:flex-row min-[420px]:items-center justify-between gap-3">
                          <div class="flex items-center gap-3 min-w-0 flex-1">
                            <div class="relative shrink-0">
                              <app-ui-avatar
                                [name]="youth.name"
                                size="sm"
                                [tone]="payment.status === 'pago' ? 'emerald' : payment.status === 'parcial' ? 'gold' : 'slate'"
                              />
                              <span
                                class="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-white dark:border-[#131A2E]"
                                [class.bg-[#22C55E]]="payment.status === 'pago'"
                                [class.bg-[#F59E0B]]="payment.status === 'parcial'"
                                [class.bg-[#EF4444]]="payment.status === 'pendente'"
                              ></span>
                            </div>
                            <div class="min-w-0 flex-1">
                              <div class="font-semibold text-slate-900 dark:text-white text-sm break-words line-clamp-2">{{ youth.name }}</div>
                              <div class="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                                Pago: <strong class="text-slate-800 dark:text-slate-200">{{ payment.paidAmount | currency:'BRL':'symbol':'1.2-2' }}</strong>
                                @if (payment.paidAmount < curEv.perPersonAmount) {
                                  <span class="text-[#EF4444] ml-1">(Falta: {{ (curEv.perPersonAmount - payment.paidAmount) | currency:'BRL':'symbol':'1.2-2' }})</span>
                                }
                              </div>
                            </div>
                          </div>

                          <div class="flex items-center gap-2 shrink-0 flex-wrap">
                            @if (canEdit()) {
                              <app-ui-button variant="emerald" size="md" (clicked)="quickPay(curEv, youth)">
                                Pagar
                              </app-ui-button>
                              <button
                                type="button"
                                (click)="openEditPaymentModal(curEv, youth, payment.paidAmount)"
                                aria-label="Editar valor pago"
                                class="w-12 h-12 min-w-[48px] min-h-[48px] rounded-xl bg-white dark:bg-white/[0.06] border border-slate-200/70 dark:border-white/[0.06] text-slate-500 dark:text-slate-300 hover:text-[#6D5DFB] flex items-center justify-center transition active:scale-95 cursor-pointer"
                                title="Editar valor pago"
                              >
                                <app-ui-icon name="pencil" [size]="17" />
                              </button>
                            }
                            <a
                              [href]="getWhatsAppCobrancaLink(curEv, youth, payment.paidAmount)"
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label="Cobrar no WhatsApp"
                              class="w-12 h-12 min-w-[48px] min-h-[48px] bg-[#22C55E]/12 text-[#22C55E] rounded-xl flex items-center justify-center hover:bg-[#22C55E]/20 transition active:scale-95"
                              title="Cobrar no WhatsApp"
                            >
                              <app-ui-icon name="message-circle" [size]="18" />
                            </a>
                          </div>
                        </div>
                      }
                    }
                  }
                </div>
              </div>
            }

            <!-- Tab 2: Entradas & Saídas -->
            @if (eventTab() === 'caixa') {
              <div class="space-y-3">
                <div class="flex items-center justify-between">
                  <span class="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Lançamentos do Evento</span>
                  @if (canEdit()) {
                    <app-ui-button variant="emerald" size="sm" icon="plus" (clicked)="openAddTxModal(curEv.id)">
                      Lançamento
                    </app-ui-button>
                  }
                </div>

                <div class="space-y-2">
                  @let txs = getEventTransactions(curEv.id);
                  @if (txs.length === 0) {
                    <p class="text-center py-8 text-slate-400 text-xs">Nenhum lançamento registrado neste evento.</p>
                  } @else {
                    @for (tx of txs; track tx.id) {
                      <div class="p-3.5 bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] rounded-2xl flex flex-col min-[380px]:flex-row min-[380px]:items-center justify-between gap-2.5 text-xs">
                        <div class="flex items-center gap-3 min-w-0 flex-1">
                          <div
                            class="w-10 h-10 rounded-xl flex items-center justify-center font-bold shrink-0 text-sm"
                            [class.bg-emerald-500/15]="tx.type === 'entrada'"
                            [class.text-[#22C55E]]="tx.type === 'entrada'"
                            [class.bg-rose-500/15]="tx.type === 'saida'"
                            [class.text-[#EF4444]]="tx.type === 'saida'"
                          >
                            {{ tx.type === 'entrada' ? '+' : '−' }}
                          </div>
                          <div class="min-w-0 flex-1">
                            <div class="font-semibold text-slate-900 dark:text-white break-words text-sm">{{ tx.description }}</div>
                            <div class="text-xs text-slate-400 break-words">{{ tx.date | date:'dd/MM' }} · {{ tx.category }} · {{ tx.paymentMethod }}</div>
                          </div>
                        </div>
                        <div class="flex items-center justify-end gap-2 shrink-0">
                          <span class="font-extrabold tabular-nums mr-1 text-sm" [class.text-[#22C55E]]="tx.type === 'entrada'" [class.text-[#EF4444]]="tx.type === 'saida'">
                            {{ tx.type === 'entrada' ? '+' : '-' }}{{ tx.amount | currency:'BRL':'symbol':'1.2-2' }}
                          </span>
                          @if (canEdit()) {
                            <button
                              type="button"
                              (click)="openEditTxModal(tx)"
                              aria-label="Editar lançamento"
                              class="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl hover:bg-indigo-500/10 text-slate-400 hover:text-[#6D5DFB] flex items-center justify-center cursor-pointer"
                              title="Editar lançamento"
                            >
                              <app-ui-icon name="pencil" [size]="16" />
                            </button>
                          }
                          @if (isAdmin()) {
                            <button
                              type="button"
                              (click)="askDeleteTx(tx)"
                              aria-label="Excluir lançamento"
                              class="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl hover:bg-rose-500/10 text-slate-400 hover:text-[#EF4444] flex items-center justify-center cursor-pointer"
                              title="Excluir lançamento"
                            >
                              <app-ui-icon name="trash-2" [size]="16" />
                            </button>
                          }
                        </div>
                      </div>
                    }
                  }
                </div>
              </div>
            }
          </div>
        </app-ui-bottom-sheet>
      }

      <!-- Create / Edit Event Bottom Sheet -->
      @if (showEventModal()) {
        <app-ui-bottom-sheet
          [title]="editingEventId() ? 'Editar Evento Financeiro' : 'Criar Evento Financeiro'"
          subtitle="Módulo Financeiro"
          size="md"
          [zIndex]="60"
          (closed)="closeEventModal()"
        >
          <form id="financeEventForm" [formGroup]="eventForm" (submit)="$event.preventDefault(); saveEvent()" class="space-y-4">
            <div class="lj-field">
              <input id="evName" type="text" formControlName="name" placeholder=" " class="lj-field-input" />
              <label for="evName" class="lj-field-label">Nome do Evento *</label>
            </div>

            <div class="grid grid-cols-1 min-[360px]:grid-cols-2 gap-3">
              <div class="lj-field">
                <input id="evDate" type="date" formControlName="date" class="lj-field-input" />
                <label for="evDate" class="lj-field-label">Data *</label>
              </div>
              <div class="lj-field">
                <input id="evPerPerson" type="number" min="0" step="0.01" formControlName="perPersonAmount" placeholder=" " class="lj-field-input" />
                <label for="evPerPerson" class="lj-field-label">Por Pessoa (R$) *</label>
              </div>
            </div>

            <div class="lj-field">
              <input id="evGoal" type="number" min="0" step="0.01" formControlName="goalAmount" placeholder=" " class="lj-field-input" />
              <label for="evGoal" class="lj-field-label">Meta de Arrecadação (R$)</label>
            </div>

            <!-- Participants Selection -->
            <div class="space-y-2">
              <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span class="font-semibold text-slate-600 dark:text-slate-300">Participantes ({{ selectedParticipantIds().length }})</span>
                <div class="flex gap-3">
                  <button type="button" (click)="selectAllActiveParticipants()" class="min-h-[40px] font-bold text-[#6D5DFB] dark:text-indigo-400 hover:underline cursor-pointer">Todos ativos</button>
                  <button type="button" (click)="selectedParticipantIds.set([])" class="min-h-[40px] font-bold text-slate-400 hover:underline cursor-pointer">Limpar</button>
                </div>
              </div>
              <div class="max-h-44 overflow-y-auto space-y-1.5 p-2.5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.06]">
                @for (y of activeYouths(); track y.id) {
                  <label class="flex items-center gap-2.5 p-2.5 min-h-[48px] rounded-xl hover:bg-white dark:hover:bg-white/[0.06] cursor-pointer text-sm">
                    <input
                      type="checkbox"
                      [checked]="isParticipantSelected(y.id)"
                      (change)="toggleParticipant(y.id)"
                      class="w-5 h-5 accent-[#22C55E] shrink-0"
                    />
                    <span class="text-slate-800 dark:text-white font-medium break-words flex-1 min-w-0">{{ y.name }}</span>
                    <span class="text-xs text-slate-400 ml-auto shrink-0">{{ y.cellGroup }}</span>
                  </label>
                }
              </div>
            </div>
          </form>

          <div sheet-footer class="flex gap-3">
            <app-ui-button variant="secondary" size="md" [fullWidth]="true" (clicked)="closeEventModal()">
              Cancelar
            </app-ui-button>
            <app-ui-button
              variant="emerald"
              size="md"
              [fullWidth]="true"
              [loading]="saving()"
              (clicked)="saveEvent()"
            >
              {{ editingEventId() ? 'Salvar Alterações' : 'Criar Evento' }}
            </app-ui-button>
          </div>
        </app-ui-bottom-sheet>
      }

      <!-- Create / Edit Transaction Bottom Sheet -->
      @if (showTxModal()) {
        <app-ui-bottom-sheet
          [title]="editingTxId() ? 'Editar Lançamento' : 'Novo Lançamento'"
          subtitle="Caixa do Evento"
          size="md"
          [zIndex]="60"
          (closed)="closeTxModal()"
        >
          <form [formGroup]="txForm" (submit)="$event.preventDefault(); saveTx()" class="space-y-4">
            <div class="grid grid-cols-1 min-[360px]:grid-cols-2 gap-3">
              <div class="lj-field">
                <select id="txType" formControlName="type" class="lj-field-input">
                  <option value="entrada">Entrada (Receita)</option>
                  <option value="saida">Saída (Despesa)</option>
                </select>
                <label for="txType" class="lj-field-label">Tipo *</label>
              </div>
              <div class="lj-field">
                <input id="txAmount" type="number" min="0.01" step="0.01" formControlName="amount" placeholder=" " class="lj-field-input" />
                <label for="txAmount" class="lj-field-label">Valor (R$) *</label>
              </div>
            </div>

            <div class="lj-field">
              <input id="txDesc" type="text" formControlName="description" placeholder=" " class="lj-field-input" />
              <label for="txDesc" class="lj-field-label">Descrição *</label>
            </div>

            <div class="grid grid-cols-1 min-[360px]:grid-cols-2 gap-3">
              <div class="lj-field">
                <select id="txCat" formControlName="category" class="lj-field-input">
                  <option value="alimentacao">Alimentação</option>
                  <option value="transporte">Transporte</option>
                  <option value="material">Material</option>
                  <option value="camisetas">Camisetas</option>
                  <option value="contribuicao">Contribuição</option>
                  <option value="lembrancinhas">Lembrancinhas</option>
                  <option value="outros">Outros</option>
                </select>
                <label for="txCat" class="lj-field-label">Categoria *</label>
              </div>
              <div class="lj-field">
                <select id="txMethod" formControlName="paymentMethod" class="lj-field-input">
                  <option value="pix">Pix</option>
                  <option value="dinheiro">Dinheiro</option>
                  <option value="cartao">Cartão</option>
                </select>
                <label for="txMethod" class="lj-field-label">Forma Pagto *</label>
              </div>
            </div>

            <div class="lj-field">
              <input id="txDate" type="date" formControlName="date" class="lj-field-input" />
              <label for="txDate" class="lj-field-label">Data *</label>
            </div>
          </form>

          <div sheet-footer class="flex gap-3">
            <app-ui-button variant="secondary" size="md" [fullWidth]="true" (clicked)="closeTxModal()">
              Cancelar
            </app-ui-button>
            <app-ui-button variant="emerald" size="md" [fullWidth]="true" [loading]="saving()" (clicked)="saveTx()">
              {{ editingTxId() ? 'Salvar Alterações' : 'Salvar Lançamento' }}
            </app-ui-button>
          </div>
        </app-ui-bottom-sheet>
      }

      <!-- Edit Payment / Cobrança Bottom Sheet -->
      @if (paymentEditTarget()) {
        @let target = paymentEditTarget()!;
        <app-ui-bottom-sheet
          [title]="target.youth.name"
          subtitle="Editar Cobrança"
          size="sm"
          [zIndex]="60"
          (closed)="closePaymentEditModal()"
        >
          <div class="space-y-4 text-xs">
            <div class="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06]">
              <span class="text-slate-500 dark:text-slate-400">Valor total esperado</span>
              <strong class="text-slate-900 dark:text-white tabular-nums text-sm">{{ target.event.perPersonAmount | currency:'BRL':'symbol':'1.2-2' }}</strong>
            </div>

            <div class="space-y-1.5">
              <div class="flex justify-end">
                <button
                  type="button"
                  (click)="paymentAmountControl.setValue(target.event.perPersonAmount)"
                  class="min-h-[44px] inline-flex items-center text-xs font-bold text-[#22C55E] hover:underline cursor-pointer"
                >
                  Preencher valor integral
                </button>
              </div>
              <div class="lj-field">
                <input
                  id="payAmount"
                  type="number"
                  min="0"
                  step="0.01"
                  [formControl]="paymentAmountControl"
                  placeholder=" "
                  class="lj-field-input"
                />
                <label for="payAmount" class="lj-field-label">Valor já pago (R$)</label>
              </div>
            </div>

            @if (confirmingPaymentDelete()) {
              <div class="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/25 space-y-2.5">
                <p class="text-[#EF4444] font-semibold">Remover registro de pagamento de {{ target.youth.name }}?</p>
                <div class="flex gap-2">
                  <app-ui-button variant="secondary" size="sm" [fullWidth]="true" (clicked)="confirmingPaymentDelete.set(false)">
                    Cancelar
                  </app-ui-button>
                  <app-ui-button variant="danger" size="sm" [fullWidth]="true" (clicked)="confirmDeletePayment()">
                    Remover
                  </app-ui-button>
                </div>
              </div>
            }

            @if (isAdmin() && !confirmingPaymentDelete()) {
              <div class="text-center pt-1">
                <button type="button" (click)="confirmingPaymentDelete.set(true)" class="min-h-[44px] inline-flex items-center text-xs text-[#EF4444] hover:underline font-semibold cursor-pointer">
                  Remover cobrança
                </button>
              </div>
            }
          </div>

          <div sheet-footer class="flex gap-3">
            <app-ui-button variant="secondary" size="md" [fullWidth]="true" (clicked)="closePaymentEditModal()">
              Cancelar
            </app-ui-button>
            <app-ui-button variant="emerald" size="md" [fullWidth]="true" [loading]="saving()" (clicked)="savePaymentEdit()">
              Salvar
            </app-ui-button>
          </div>
        </app-ui-bottom-sheet>
      }

      <!-- Delete Event Confirmation Bottom Sheet -->
      @if (eventToDelete()) {
        <app-ui-bottom-sheet
          title="Excluir evento?"
          subtitle="Ação definitiva"
          size="sm"
          [zIndex]="70"
          (closed)="eventToDelete.set(null)"
        >
          <div class="flex items-start gap-3">
            <div class="w-11 h-11 rounded-2xl bg-rose-500/15 text-[#EF4444] flex items-center justify-center shrink-0">
              <app-ui-icon name="alert-triangle" [size]="20" />
            </div>
            <p class="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              O evento <strong class="text-slate-900 dark:text-white">{{ eventToDelete()!.name }}</strong>, suas cobranças e lançamentos serão excluídos definitivamente.
            </p>
          </div>

          <div sheet-footer class="flex gap-3">
            <app-ui-button variant="secondary" size="md" [fullWidth]="true" (clicked)="eventToDelete.set(null)">
              Cancelar
            </app-ui-button>
            <app-ui-button variant="danger" size="md" [fullWidth]="true" icon="trash-2" (clicked)="confirmDeleteEvent()">
              Excluir
            </app-ui-button>
          </div>
        </app-ui-bottom-sheet>
      }

      <!-- Delete Transaction Confirmation Bottom Sheet -->
      @if (txToDelete()) {
        <app-ui-bottom-sheet
          title="Excluir lançamento?"
          subtitle="Ação definitiva"
          size="sm"
          [zIndex]="70"
          (closed)="txToDelete.set(null)"
        >
          <div class="flex items-start gap-3">
            <div class="w-11 h-11 rounded-2xl bg-rose-500/15 text-[#EF4444] flex items-center justify-center shrink-0">
              <app-ui-icon name="alert-triangle" [size]="20" />
            </div>
            <p class="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Deseja excluir <strong class="text-slate-900 dark:text-white">{{ txToDelete()!.description }}</strong>?
            </p>
          </div>

          <div sheet-footer class="flex gap-3">
            <app-ui-button variant="secondary" size="md" [fullWidth]="true" (clicked)="txToDelete.set(null)">
              Cancelar
            </app-ui-button>
            <app-ui-button variant="danger" size="md" [fullWidth]="true" icon="trash-2" (clicked)="confirmDeleteTx()">
              Excluir
            </app-ui-button>
          </div>
        </app-ui-bottom-sheet>
      }

      <!-- Share Text Fallback Bottom Sheet -->
      @if (shareTextModal()) {
        <app-ui-bottom-sheet
          title="Prestação de Contas"
          subtitle="Compartilhar"
          size="md"
          [zIndex]="70"
          (closed)="shareTextModal.set(null)"
        >
          <textarea
            readonly
            rows="7"
            [value]="shareTextModal()!"
            class="w-full p-3.5 bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.06] rounded-2xl text-base text-slate-900 dark:text-white leading-relaxed"
          ></textarea>

          <div sheet-footer>
            <app-ui-button variant="primary" size="md" [fullWidth]="true" (clicked)="shareTextModal.set(null)">
              Fechar
            </app-ui-button>
          </div>
        </app-ui-bottom-sheet>
      }
    </div>
  `,
})
export class FinanceComponent {
  private liderService = inject(LiderJovemService);
  private supabaseService = inject(SupabaseService);
  private toastService = inject(ToastService);
  private confetti = inject(ConfettiService);

  canEdit = computed(() => this.supabaseService.userRole() !== 'viewer');
  isAdmin = computed(() => this.supabaseService.userRole() === 'admin');

  financialEvents = this.liderService.financialEvents;
  financialTransactions = this.liderService.financialTransactions;
  youthPayments = this.liderService.youthPayments;
  youths = this.liderService.youths;
  activeYouths = this.liderService.activeYouths;
  pixSettings = this.liderService.pixSettings;

  summary = this.liderService.getFinancialSummary;

  selectedEvent = signal<FinancialEvent | null>(null);
  eventTab = signal<'cobrancas' | 'caixa'>('cobrancas');

  showEventModal = signal(false);
  editingEventId = signal<string | null>(null);
  selectedParticipantIds = signal<string[]>([]);
  eventToDelete = signal<FinancialEvent | null>(null);

  showTxModal = signal(false);
  editingTxId = signal<string | null>(null);
  activeTxEventId = '';
  txToDelete = signal<FinancialTransaction | null>(null);

  paymentEditTarget = signal<PaymentEditTarget | null>(null);
  paymentAmountControl = new FormControl(0, { nonNullable: true, validators: [Validators.min(0)] });
  confirmingPaymentDelete = signal(false);

  shareTextModal = signal<string | null>(null);
  saving = signal(false);

  eventForm = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    date: new FormControl(new Date().toISOString().split('T')[0], { nonNullable: true, validators: [Validators.required] }),
    goalAmount: new FormControl(1000, { nonNullable: true }),
    perPersonAmount: new FormControl(50, { nonNullable: true, validators: [Validators.min(0)] })
  });

  txForm = new FormGroup({
    type: new FormControl<'entrada' | 'saida'>('entrada', { nonNullable: true }),
    amount: new FormControl(0, { nonNullable: true, validators: [Validators.required, Validators.min(0.01)] }),
    description: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    category: new FormControl<FinancialTransaction['category']>('alimentacao', { nonNullable: true }),
    date: new FormControl(new Date().toISOString().split('T')[0], { nonNullable: true, validators: [Validators.required] }),
    paymentMethod: new FormControl<'pix' | 'dinheiro' | 'cartao'>('pix', { nonNullable: true })
  });

  getYouth(youthId: string): Youth | undefined {
    return this.youths().find(y => y.id === youthId);
  }

  getYouthPayment(eventId: string, youthId: string) {
    const record = this.youthPayments().find(p => p.eventId === eventId && p.youthId === youthId);
    return record || { paidAmount: 0, status: 'pendente' as const };
  }

  getEventStats(eventId: string) {
    const txs = this.financialTransactions().filter(t => t.eventId === eventId);
    const entradas = txs.filter(t => t.type === 'entrada').reduce((acc, t) => acc + t.amount, 0);
    const saidas = txs.filter(t => t.type === 'saida').reduce((acc, t) => acc + t.amount, 0);
    const saldo = entradas - saidas;

    const ev = this.financialEvents().find(e => e.id === eventId);
    let goalPercent = 0;
    if (ev && ev.goalAmount > 0) {
      goalPercent = Math.min(100, Math.round((entradas / ev.goalAmount) * 100));
    }

    return { entradas, saidas, saldo, goalPercent };
  }

  getEventTransactions(eventId: string) {
    return this.financialTransactions().filter(t => t.eventId === eventId);
  }

  isParticipantSelected(id: string): boolean {
    return this.selectedParticipantIds().includes(id);
  }

  toggleParticipant(id: string) {
    this.selectedParticipantIds.update(list =>
      list.includes(id) ? list.filter(x => x !== id) : [...list, id]
    );
  }

  selectAllActiveParticipants() {
    this.selectedParticipantIds.set(this.activeYouths().map(y => y.id));
  }

  openNewEventModal() {
    if (!this.canEdit()) return;
    this.editingEventId.set(null);
    this.eventForm.reset({
      name: '',
      date: new Date().toISOString().split('T')[0],
      goalAmount: 1000,
      perPersonAmount: 50
    });
    this.selectAllActiveParticipants();
    this.showEventModal.set(true);
  }

  openEditEventModal(ev: FinancialEvent) {
    if (!this.canEdit()) return;
    this.editingEventId.set(ev.id);
    this.eventForm.reset({
      name: ev.name,
      date: ev.date,
      goalAmount: ev.goalAmount,
      perPersonAmount: ev.perPersonAmount
    });
    this.selectedParticipantIds.set([...ev.participantIds]);
    this.showEventModal.set(true);
  }

  closeEventModal() {
    this.showEventModal.set(false);
    this.editingEventId.set(null);
  }

  async saveEvent() {
    if (this.eventForm.invalid) {
      this.toastService.error('Preencha o nome e a data do evento.');
      return;
    }
    const v = this.eventForm.getRawValue();
    this.saving.set(true);
    try {
      const editId = this.editingEventId();
      if (editId) {
        await this.liderService.updateFinancialEvent(editId, {
          name: v.name,
          date: v.date,
          goalAmount: Number(v.goalAmount) || 0,
          perPersonAmount: Number(v.perPersonAmount) || 0,
          participantIds: this.selectedParticipantIds()
        });
        const refreshed = this.financialEvents().find(e => e.id === editId);
        if (refreshed && this.selectedEvent()?.id === editId) {
          this.selectedEvent.set(refreshed);
        }
        this.closeEventModal();
        this.toastService.success('Cadastro atualizado');
      } else {
        await this.liderService.addFinancialEvent({
          name: v.name,
          date: v.date,
          goalAmount: Number(v.goalAmount) || 0,
          perPersonAmount: Number(v.perPersonAmount) || 0,
          participantIds: this.selectedParticipantIds()
        });
        this.closeEventModal();
        this.toastService.success('Evento financeiro criado!');
      }
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.toastService.error(err.message || 'Erro ao salvar evento.');
    } finally {
      this.saving.set(false);
    }
  }

  askDeleteEvent(ev: FinancialEvent) {
    if (!this.isAdmin()) return;
    this.eventToDelete.set(ev);
  }

  async confirmDeleteEvent() {
    const ev = this.eventToDelete();
    if (!ev || !this.isAdmin()) return;
    try {
      await this.liderService.deleteFinancialEvent(ev.id);
      if (this.selectedEvent()?.id === ev.id) {
        this.selectedEvent.set(null);
      }
      this.eventToDelete.set(null);
      this.toastService.success('Evento financeiro excluído!');
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.toastService.error(err.message || 'Erro ao excluir evento.');
    }
  }

  openEventDetail(ev: FinancialEvent) {
    this.selectedEvent.set(ev);
    this.eventTab.set('cobrancas');
  }

  openAddTxModal(eventId: string) {
    if (!this.canEdit()) return;
    this.editingTxId.set(null);
    this.activeTxEventId = eventId;
    this.txForm.reset({
      type: 'entrada',
      amount: 0,
      description: '',
      category: 'alimentacao',
      date: new Date().toISOString().split('T')[0],
      paymentMethod: 'pix'
    });
    this.showTxModal.set(true);
  }

  openEditTxModal(tx: FinancialTransaction) {
    if (!this.canEdit()) return;
    this.editingTxId.set(tx.id);
    this.activeTxEventId = tx.eventId;
    this.txForm.reset({
      type: tx.type,
      amount: tx.amount,
      description: tx.description,
      category: tx.category,
      date: tx.date,
      paymentMethod: tx.paymentMethod
    });
    this.showTxModal.set(true);
  }

  closeTxModal() {
    this.showTxModal.set(false);
    this.editingTxId.set(null);
  }

  async saveTx() {
    if (this.txForm.invalid) {
      this.toastService.error('Informe a descrição e um valor válido.');
      return;
    }
    const v = this.txForm.getRawValue();
    const prevPercent = this.getEventStats(this.activeTxEventId).goalPercent;
    this.saving.set(true);
    try {
      const editId = this.editingTxId();
      if (editId) {
        await this.liderService.updateTransaction(editId, {
          eventId: this.activeTxEventId,
          type: v.type,
          amount: Number(v.amount),
          description: v.description,
          category: v.category,
          date: v.date,
          paymentMethod: v.paymentMethod
        });
        this.closeTxModal();
        this.toastService.success('Cadastro atualizado');
      } else {
        await this.liderService.addTransaction({
          eventId: this.activeTxEventId,
          type: v.type,
          amount: Number(v.amount),
          description: v.description,
          category: v.category,
          date: v.date,
          paymentMethod: v.paymentMethod
        });
        this.closeTxModal();
        this.toastService.success('Lançamento salvo!');
      }
      const nextPercent = this.getEventStats(this.activeTxEventId).goalPercent;
      if (prevPercent < 100 && nextPercent >= 100) {
        this.confetti.burst(0.5, 0.35);
      }
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.toastService.error(err.message || 'Erro ao salvar lançamento.');
    } finally {
      this.saving.set(false);
    }
  }

  askDeleteTx(tx: FinancialTransaction) {
    if (!this.isAdmin()) return;
    this.txToDelete.set(tx);
  }

  async confirmDeleteTx() {
    const tx = this.txToDelete();
    if (!tx || !this.isAdmin()) return;
    try {
      await this.liderService.deleteTransaction(tx.id);
      this.txToDelete.set(null);
      this.toastService.success('Lançamento excluído!');
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.toastService.error(err.message || 'Erro ao excluir lançamento.');
    }
  }

  async quickPay(ev: FinancialEvent, youth: Youth) {
    if (!this.canEdit()) return;
    const prevPercent = this.getEventStats(ev.id).goalPercent;
    try {
      await this.liderService.updateYouthPayment(ev.id, youth.id, ev.perPersonAmount);
      this.toastService.success(`Pagamento de ${youth.name.split(' ')[0]} atualizado!`);
      const nextPercent = this.getEventStats(ev.id).goalPercent;
      if (prevPercent < 100 && nextPercent >= 100) {
        this.confetti.burst(0.5, 0.35);
      }
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.toastService.error(err.message || 'Erro ao atualizar pagamento.');
    }
  }

  openEditPaymentModal(ev: FinancialEvent, youth: Youth, paidAmount: number) {
    if (!this.canEdit()) return;
    this.confirmingPaymentDelete.set(false);
    this.paymentAmountControl.setValue(paidAmount);
    this.paymentEditTarget.set({ event: ev, youth, paidAmount });
  }

  closePaymentEditModal() {
    this.paymentEditTarget.set(null);
    this.confirmingPaymentDelete.set(false);
  }

  async savePaymentEdit() {
    const target = this.paymentEditTarget();
    if (!target || !this.canEdit()) return;
    const amount = Math.max(0, Number(this.paymentAmountControl.value) || 0);
    const prevPercent = this.getEventStats(target.event.id).goalPercent;
    this.saving.set(true);
    try {
      await this.liderService.updateYouthPayment(target.event.id, target.youth.id, amount);
      this.closePaymentEditModal();
      this.toastService.success('Cadastro atualizado');
      const nextPercent = this.getEventStats(target.event.id).goalPercent;
      if (prevPercent < 100 && nextPercent >= 100) {
        this.confetti.burst(0.5, 0.35);
      }
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.toastService.error(err.message || 'Erro ao atualizar cobrança.');
    } finally {
      this.saving.set(false);
    }
  }

  async confirmDeletePayment() {
    const target = this.paymentEditTarget();
    if (!target || !this.isAdmin()) return;
    try {
      await this.liderService.deleteYouthPayment(target.event.id, target.youth.id);
      this.closePaymentEditModal();
      this.toastService.success('Cobrança removida!');
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.toastService.error(err.message || 'Erro ao remover cobrança.');
    }
  }

  getWhatsAppCobrancaLink(ev: FinancialEvent, youth: Youth, paidAmount: number): string {
    const firstName = youth.name.split(' ')[0];
    const due = Math.max(0, ev.perPersonAmount - paidAmount);
    const pix = this.pixSettings().pixKey;
    const receiver = this.pixSettings().receiverName;
    const msg = `Oi, ${firstName}! Passando para lembrar da contribuição do evento *${ev.name}*: R$ ${due.toFixed(2)}. Chave Pix (${receiver}): \`${pix}\`. Pix copia e cola. Deus abençoe! 🙏`;
    const cleanNum = normalizeWhatsAppDigits(youth.whatsapp);
    return `https://wa.me/55${cleanNum}?text=${encodeURIComponent(msg)}`;
  }

  async shareReport(ev: FinancialEvent) {
    const stats = this.getEventStats(ev.id);
    const msg = `📊 *Prestação de Contas - ${ev.name}*\n📅 Data: ${ev.date}\n\n🟢 Entradas: R$ ${stats.entradas.toFixed(2)}\n🔴 Saídas: R$ ${stats.saidas.toFixed(2)}\n💰 *Saldo Atual: R$ ${stats.saldo.toFixed(2)}*\n\nDeus abençoe a todos pela generosidade! 🙌`;
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(msg);
        this.toastService.success('Relatório copiado! Cole no WhatsApp.');
        return;
      } catch {
        // Fallback to modal
      }
    }
    this.shareTextModal.set(msg);
  }
}
