import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  OnDestroy,
  signal,
  viewChild
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  AGENDA_EVENT_STATUSES,
  AGENDA_EVENT_TYPES,
  AgendaEvent,
  AgendaEventStatus,
  AgendaEventType,
  DEFAULT_SHIRT_SIZES,
  EventInvite,
  EventsService,
  InviteRsvpStatus,
  MESSAGE_PLACEHOLDERS,
  MESSAGE_TEMPLATE_TYPES,
  MessageTemplate,
  MessageTemplateType
} from '../../services/events.service';
import { RealtimeChannel } from '@supabase/supabase-js';
import { LiderJovemService, Youth } from '../../services/lider-jovem.service';
import { SupabaseService } from '../../services/supabase.service';
import { ToastService } from '../../services/toast.service';
import { ConfettiService } from '../../services/confetti.service';
import { translateSupabaseError } from '../../utils/validation';
import { UiIcon } from '../../ui/ui-icon';
import { UiAvatar } from '../../ui/ui-avatar';
import { UiButton } from '../../ui/ui-button';
import { UiBottomSheet } from '../../ui/ui-bottom-sheet';
import { UiEmptyState } from '../../ui/ui-empty-state';
import { UiChip } from '../../ui/ui-chip';
import { UiChipBar } from '../../ui/ui-chip-bar';

type EventListFilter = 'abertos' | 'encerrados' | 'cancelados';
type EventDetailTab = 'painel' | 'convidados' | 'camisetas' | 'mensagens';
type GuestFilter = 'todos' | InviteRsvpStatus | 'faltam_autorizacao';
type QueueFilter = 'todos' | 'nao_respondeu' | 'nao_pagou' | 'confirmados';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-eventos',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    UiIcon,
    UiAvatar,
    UiButton,
    UiBottomSheet,
    UiEmptyState,
    UiChip,
    UiChipBar
  ],
  host: {
    '(window:focus)': 'handleWindowReturn()',
    '(document:visibilitychange)': 'handleVisibilityReturn()'
  },
  template: `
    <div class="max-w-5xl mx-auto px-3 sm:px-6 pt-3 pb-8 space-y-5 print:hidden min-w-0">
      <!-- Header -->
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span class="text-xs uppercase tracking-wider text-[#6D5DFB] dark:text-indigo-400 font-bold">
            Agenda & Programação
          </span>
          <h1 class="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Eventos e Saídas
          </h1>
        </div>

        <div class="flex items-center gap-2">
          @if (upcomingEventsCount() > 0) {
            <app-ui-button variant="outline" size="sm" icon="download" (clicked)="exportAllUpcomingIcs()">
              .ics
            </app-ui-button>
          }
          @if (canEdit()) {
            <app-ui-button variant="primary" size="md" icon="plus" (clicked)="openCreateEventModal()">
              Novo Evento
            </app-ui-button>
          }
        </div>
      </div>

      <!-- Filter Chips -->
      <app-ui-chip-bar>
        <app-ui-chip [active]="listFilter() === 'abertos'" tone="emerald" icon="calendar" (clicked)="listFilter.set('abertos')">
          Abertos ({{ counts().abertos }})
        </app-ui-chip>
        <app-ui-chip [active]="listFilter() === 'encerrados'" tone="slate" icon="lock" (clicked)="listFilter.set('encerrados')">
          Encerrados ({{ counts().encerrados }})
        </app-ui-chip>
        <app-ui-chip [active]="listFilter() === 'cancelados'" tone="rose" icon="x" (clicked)="listFilter.set('cancelados')">
          Cancelados ({{ counts().cancelados }})
        </app-ui-chip>
      </app-ui-chip-bar>

      <!-- Events List -->
      @if (filteredEvents().length === 0) {
        <app-ui-empty-state
          variant="attendance"
          [title]="emptyTitle()"
          [description]="emptyDescription()"
          [ctaLabel]="canEdit() && listFilter() === 'abertos' ? 'Criar primeiro evento' : null"
          ctaIcon="plus"
          (ctaClick)="openCreateEventModal()"
        />
      } @else {
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          @for (ev of filteredEvents(); track ev.id) {
            @let stats = getStats(ev);
            @let dateBadge = getDateBadgeParts(ev.event_date);
            @let evClosed = isClosed(ev);
            <div class="lj-card lj-card-hover p-5 flex flex-col justify-between gap-4">
              <div class="space-y-3.5">
                <!-- Top Row: Date Block + Title + Badges -->
                <div class="flex items-start gap-3.5">
                  <div class="w-14 h-16 rounded-2xl lj-gradient-primary text-white flex flex-col items-center justify-center shrink-0 shadow-[0_6px_16px_rgba(109,93,251,0.28)]">
                    <span class="font-display text-xl font-extrabold leading-none tabular-nums">{{ dateBadge.day }}</span>
                    <span class="text-[10px] font-bold uppercase tracking-wider mt-1 opacity-90">{{ dateBadge.month }}</span>
                  </div>

                  <div class="min-w-0 flex-1 space-y-1.5">
                    <div class="flex items-center gap-1.5 flex-wrap">
                      <span class="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#6D5DFB]/12 text-[#6D5DFB] dark:text-indigo-300">
                        {{ ev.event_type }}
                      </span>
                      @if (ev.status !== 'Cancelado') {
                        <span
                          class="px-2 py-0.5 rounded-full text-[10px] font-extrabold inline-flex items-center gap-1"
                          [class]="evClosed
                            ? 'bg-slate-200/80 dark:bg-white/[0.08] text-slate-600 dark:text-slate-300'
                            : 'bg-[#22C55E]/15 text-emerald-700 dark:text-emerald-300'"
                        >
                          <app-ui-icon [name]="evClosed ? 'lock' : 'check-circle-2'" [size]="11" />
                          <span>{{ evClosed ? 'Encerrado' : 'Aberto' }}</span>
                        </span>
                      }
                      <span [class]="statusPillClass(ev.status)">
                        {{ ev.status }}
                      </span>
                      @if (ev.has_shirt) {
                        <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/12 text-[#6D5DFB] dark:text-indigo-300 inline-flex items-center gap-1">
                          <app-ui-icon name="shirt" [size]="11" />
                          <span>Camiseta</span>
                        </span>
                      }
                      @if (!evClosed && stats.daysUntil !== null) {
                        <span
                          class="px-2 py-0.5 rounded-full text-[10px] font-extrabold tabular-nums"
                          [class]="stats.daysUntil === 0
                            ? 'bg-[#E8B84A] text-[#0A0F1E]'
                            : stats.daysUntil > 0 && stats.daysUntil <= 3
                              ? 'bg-[#F59E0B]/15 text-amber-700 dark:text-amber-300'
                              : 'bg-slate-100 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300'"
                        >
                          {{ formatCountdown(stats.daysUntil) }}
                        </span>
                      }
                    </div>

                    <h2 class="font-display font-extrabold text-slate-900 dark:text-white text-lg leading-snug line-clamp-2">
                      {{ ev.title }}
                    </h2>

                    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                      @if (ev.start_time) {
                        <span class="inline-flex items-center gap-1 tabular-nums">
                          <app-ui-icon name="clock" [size]="13" />
                          {{ ev.start_time }}@if (ev.end_time) { - {{ ev.end_time }} }
                        </span>
                      }
                      @if (ev.location) {
                        <span class="inline-flex items-start gap-1 break-words min-w-0">
                          <app-ui-icon name="map-pin" [size]="13" iconClass="shrink-0 mt-0.5" />
                          <span class="break-words">{{ ev.location }}</span>
                        </span>
                      }
                      @if (ev.price_per_person > 0) {
                        <span class="inline-flex items-center gap-1 font-bold text-[#22C55E] tabular-nums">
                          <app-ui-icon name="banknote" [size]="13" />
                          {{ ev.price_per_person | currency:'BRL':'symbol':'1.2-2' }}
                        </span>
                      } @else {
                        <span class="text-emerald-600 dark:text-emerald-400 font-semibold">Gratuito</span>
                      }
                    </div>
                  </div>

                  @if (canEdit()) {
                    <button
                      type="button"
                      [disabled]="evClosed"
                      (click)="openEditEventModal(ev)"
                      class="w-12 h-12 min-w-[48px] min-h-[48px] rounded-2xl hover:bg-slate-100 dark:hover:bg-white/10 text-slate-400 hover:text-[#6D5DFB] flex items-center justify-center transition cursor-pointer shrink-0 disabled:opacity-40 disabled:pointer-events-none"
                      [title]="evClosed ? 'Evento encerrado (somente leitura)' : 'Editar evento'"
                      aria-label="Editar evento"
                    >
                      <app-ui-icon name="pencil" [size]="17" />
                    </button>
                  }
                </div>

                <!-- Urgent Alert Banner (Payment deadline < 3d or missing authorizations) -->
                @if (stats.hasUrgentAlert && !evClosed) {
                  <div class="p-3 rounded-2xl bg-[#F59E0B]/12 border border-[#F59E0B]/30 flex items-start gap-2 text-xs text-amber-900 dark:text-amber-200 font-semibold">
                    <app-ui-icon name="alert-triangle" [size]="15" iconClass="text-[#F59E0B] shrink-0 mt-0.5" />
                    <span class="break-words min-w-0">
                      @if (stats.paymentDeadlineDaysLeft !== null && stats.paymentDeadlineDaysLeft < 3 && stats.unpaidCount > 0) {
                        Prazo de pagamento próximo · {{ stats.unpaidCount }} pendente(s)
                      } @else {
                        Faltam {{ stats.missingAuthCount }} autorização(ões) dos responsáveis
                      }
                    </span>
                  </div>
                }

                <!-- Capacity & Confirmations Progress -->
                <div class="p-3.5 rounded-2xl bg-slate-50/90 dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/[0.05] space-y-2">
                  <div class="flex items-center justify-between gap-2 text-xs">
                    <span class="font-semibold text-slate-600 dark:text-slate-300 tabular-nums break-words">
                      <strong>{{ stats.confirmedCount }}</strong> confirmados de {{ stats.totalInvited }} convidados
                      @if (ev.max_capacity) {
                        <span class="text-slate-400"> · Vagas: {{ ev.max_capacity }}</span>
                      }
                    </span>
                    <span class="font-extrabold text-[#6D5DFB] dark:text-indigo-400 tabular-nums shrink-0">
                      {{ stats.confirmedPercent }}%
                    </span>
                  </div>
                  <div class="w-full h-2 rounded-full bg-slate-200/80 dark:bg-white/[0.08] overflow-hidden">
                    <div
                      class="h-full rounded-full lj-gradient-primary transition-all duration-300"
                      [style.width.%]="stats.confirmedPercent"
                    ></div>
                  </div>
                </div>
              </div>

              <!-- Card Footer Actions -->
              <div class="flex flex-wrap items-center gap-2 pt-1">
                <app-ui-button variant="primary" size="md" [fullWidth]="true" icon="users" (clicked)="openEventDetail(ev, 'convidados')" class="flex-1 min-w-[140px]">
                  {{ evClosed ? 'Ver detalhes' : 'Gerenciar' }}
                </app-ui-button>
                @if (!evClosed) {
                  <app-ui-button variant="emerald" size="md" icon="send" (clicked)="openEventDetail(ev, 'mensagens')">
                    Mensagens
                  </app-ui-button>
                } @else if (ev.has_shirt) {
                  <app-ui-button variant="outline" size="md" icon="shirt" (clicked)="openEventDetail(ev, 'camisetas')">
                    Camisetas
                  </app-ui-button>
                }
                <button
                  type="button"
                  (click)="exportEventIcs(ev)"
                  class="w-12 h-12 min-w-[48px] min-h-[48px] rounded-2xl bg-slate-100 dark:bg-white/[0.06] hover:bg-[#6D5DFB]/15 text-slate-600 dark:text-slate-300 flex items-center justify-center transition cursor-pointer shrink-0"
                  title="Exportar para o calendário (.ics)"
                  aria-label="Exportar para o calendário"
                >
                  <app-ui-icon name="download" [size]="18" />
                </button>
              </div>
            </div>
          }
        </div>

        @if (canEdit()) {
          <div class="pt-2">
            <app-ui-button variant="primary" size="lg" icon="plus" [fullWidth]="true" (clicked)="openCreateEventModal()">
              Novo Evento
            </app-ui-button>
          </div>
        }
      }

      <!-- Bottom Sheet: Create / Edit Event -->
      @if (showEventFormModal()) {
        <app-ui-bottom-sheet
          [title]="editingEventId() ? 'Editar Evento' : 'Novo Evento / Saída'"
          subtitle="Agenda dos Jovens"
          size="lg"
          (closed)="closeEventFormModal()"
        >
          <form [formGroup]="eventForm" (submit)="$event.preventDefault(); saveEvent()" class="space-y-4">
            <div class="lj-field">
              <input id="evTitle" type="text" formControlName="title" placeholder=" " class="lj-field-input" />
              <label for="evTitle" class="lj-field-label">Título do Evento *</label>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div class="lj-field">
                <select id="evType" formControlName="event_type" class="lj-field-input">
                  @for (t of eventTypes; track t) {
                    <option [value]="t">{{ t }}</option>
                  }
                </select>
                <label for="evType" class="lj-field-label">Tipo *</label>
              </div>

              <div class="lj-field">
                <select id="evStatus" formControlName="status" class="lj-field-input">
                  @for (s of eventStatuses; track s) {
                    <option [value]="s">{{ s }}</option>
                  }
                </select>
                <label for="evStatus" class="lj-field-label">Status *</label>
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div class="lj-field">
                <input id="evDate" type="date" formControlName="event_date" class="lj-field-input" />
                <label for="evDate" class="lj-field-label">Data *</label>
              </div>
              <div class="lj-field">
                <input id="evStart" type="time" formControlName="start_time" placeholder=" " class="lj-field-input" />
                <label for="evStart" class="lj-field-label">Horário início</label>
              </div>
              <div class="lj-field">
                <input id="evEnd" type="time" formControlName="end_time" placeholder=" " class="lj-field-input" />
                <label for="evEnd" class="lj-field-label">Horário fim</label>
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div class="lj-field">
                <input id="evLocation" type="text" formControlName="location" placeholder=" " class="lj-field-input" />
                <label for="evLocation" class="lj-field-label">Local</label>
              </div>
              <div class="lj-field">
                <input id="evMeetPoint" type="text" formControlName="meeting_point" placeholder=" " class="lj-field-input" />
                <label for="evMeetPoint" class="lj-field-label">Ponto de encontro</label>
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div class="lj-field">
                <input id="evPrice" type="number" step="0.01" min="0" formControlName="price_per_person" placeholder=" " class="lj-field-input tabular-nums" />
                <label for="evPrice" class="lj-field-label">Valor por pessoa (R$)</label>
              </div>
              <div class="lj-field">
                <input id="evDeadline" type="date" formControlName="payment_deadline" class="lj-field-input" />
                <label for="evDeadline" class="lj-field-label">Prazo de pagamento</label>
              </div>
              <div class="lj-field">
                <input id="evCap" type="number" min="1" formControlName="max_capacity" placeholder=" " class="lj-field-input tabular-nums" />
                <label for="evCap" class="lj-field-label">Limite de vagas</label>
              </div>
            </div>

            <div class="lj-field">
              <input id="evBring" type="text" formControlName="what_to_bring" placeholder=" " class="lj-field-input" />
              <label for="evBring" class="lj-field-label">O que levar (ex.: Bíblia, garrafa de água, documento)</label>
            </div>

            <div class="lj-field">
              <textarea id="evDesc" rows="3" formControlName="description" placeholder=" " class="lj-field-input min-h-[88px]"></textarea>
              <label for="evDesc" class="lj-field-label">Descrição e detalhes</label>
            </div>

            <!-- Registration Open / Closed Toggle -->
            <div class="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.06] flex items-center justify-between gap-3 text-xs">
              <div class="flex items-center gap-2.5 min-w-0">
                <app-ui-icon
                  [name]="eventForm.controls.registration_status.value === 'aberto' ? 'check-circle-2' : 'lock'"
                  [size]="18"
                  [iconClass]="eventForm.controls.registration_status.value === 'aberto' ? 'text-[#22C55E] shrink-0' : 'text-slate-400 shrink-0'"
                />
                <div class="min-w-0">
                  <span class="font-bold text-slate-800 dark:text-slate-100 block">
                    {{ eventForm.controls.registration_status.value === 'aberto' ? 'Confirmações abertas' : 'Confirmações encerradas' }}
                  </span>
                  <span class="text-[11px] text-slate-500 dark:text-slate-400 block">
                    Controla se jovens ainda podem confirmar presença pelo link
                  </span>
                </div>
              </div>
              <button
                type="button"
                (click)="toggleFormRegistrationStatus()"
                class="min-h-[44px] px-3.5 py-2 rounded-xl font-bold text-xs border transition cursor-pointer shrink-0"
                [class]="eventForm.controls.registration_status.value === 'aberto'
                  ? 'bg-[#22C55E]/15 border-[#22C55E]/35 text-emerald-700 dark:text-emerald-300'
                  : 'bg-slate-200/80 dark:bg-white/[0.08] border-slate-300/60 dark:border-white/10 text-slate-700 dark:text-slate-300'"
              >
                {{ eventForm.controls.registration_status.value === 'aberto' ? 'Aberto' : 'Encerrado' }}
              </button>
            </div>

            <!-- Requires Authorization Toggle -->
            <label class="flex items-center justify-between gap-3 p-3.5 min-h-[48px] rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.06] cursor-pointer text-xs">
              <div class="flex items-center gap-2.5 min-w-0">
                <app-ui-icon name="shield-alert" [size]="18" iconClass="text-[#F59E0B] shrink-0" />
                <div class="min-w-0">
                  <span class="font-bold text-slate-800 dark:text-slate-100 block">Exigir autorização dos responsáveis</span>
                  <span class="text-[11px] text-slate-500 dark:text-slate-400">Mostra selo "Autorização OK" por jovem e filtro de pendências</span>
                </div>
              </div>
              <input type="checkbox" formControlName="requires_authorization" class="w-5 h-5 accent-[#6D5DFB] shrink-0" />
            </label>

            <!-- T-Shirt Sale Toggle & Configuration -->
            <div class="p-3.5 rounded-2xl bg-indigo-50/60 dark:bg-[#6D5DFB]/10 border border-[#6D5DFB]/25 space-y-3 text-xs">
              <label class="flex items-center justify-between gap-3 min-h-[48px] cursor-pointer">
                <div class="flex items-center gap-2.5 min-w-0">
                  <app-ui-icon name="shirt" [size]="18" iconClass="text-[#6D5DFB] dark:text-indigo-300 shrink-0" />
                  <div class="min-w-0">
                    <span class="font-bold text-slate-800 dark:text-slate-100 block">Vender camiseta neste evento</span>
                    <span class="text-[11px] text-slate-500 dark:text-slate-400">Permite escolher tamanho na confirmação e controlar entregas/pagamentos</span>
                  </div>
                </div>
                <input type="checkbox" formControlName="has_shirt" class="w-5 h-5 accent-[#6D5DFB] shrink-0" />
              </label>

              @if (eventForm.controls.has_shirt.value) {
                <div class="space-y-3 pt-2 border-t border-[#6D5DFB]/15">
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div class="lj-field">
                      <input id="evShirtPrice" type="number" step="0.01" min="0" formControlName="shirt_price" placeholder=" " class="lj-field-input tabular-nums" />
                      <label for="evShirtPrice" class="lj-field-label">Valor da camiseta (R$)</label>
                    </div>
                    <div class="lj-field">
                      <input id="evShirtDeadline" type="date" formControlName="shirt_deadline" class="lj-field-input" />
                      <label for="evShirtDeadline" class="lj-field-label">Prazo para pedir camiseta</label>
                    </div>
                  </div>

                  <div class="space-y-2">
                    <span class="text-[11px] font-bold text-slate-700 dark:text-slate-200 block">
                      Tamanhos disponíveis (toque para ativar/desativar)
                    </span>
                    <div class="flex flex-wrap gap-1.5">
                      @for (sz of allPresetShirtSizes(); track sz) {
                        @let active = formShirtSizes().includes(sz);
                        <button
                          type="button"
                          (click)="toggleFormShirtSize(sz)"
                          class="min-h-[44px] min-w-[44px] px-3 py-2 rounded-xl text-xs font-extrabold border transition cursor-pointer"
                          [class]="active
                            ? 'bg-[#6D5DFB] border-[#6D5DFB] text-white'
                            : 'bg-white dark:bg-[#131A2E] border-slate-200/80 dark:border-white/10 text-slate-500 dark:text-slate-400'"
                        >
                          {{ sz }}
                        </button>
                      }
                    </div>

                    <div class="flex gap-2 pt-1">
                      <input
                        type="text"
                        [formControl]="customShirtSizeControl"
                        placeholder="Outro tamanho (ex.: XXG)"
                        class="flex-1 min-h-[48px] px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#0A0F1E] border border-slate-200 dark:border-white/10 text-base text-slate-900 dark:text-white"
                      />
                      <button
                        type="button"
                        (click)="addCustomFormShirtSize()"
                        class="min-h-[48px] px-4 py-2 rounded-xl bg-[#6D5DFB] text-white text-xs font-bold cursor-pointer shrink-0"
                      >
                        + Adicionar
                      </button>
                    </div>
                  </div>
                </div>
              }
            </div>

            <!-- Financial Box Creation Option -->
            @if (!editingEventHasFinBox()) {
              <label class="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-500/10 border border-[#22C55E]/30 cursor-pointer text-xs">
                <div class="flex items-center gap-2.5">
                  <app-ui-icon name="wallet" [size]="18" iconClass="text-[#22C55E]" />
                  <div>
                    <span class="font-bold text-slate-800 dark:text-slate-100 block">Criar caixa financeiro deste evento</span>
                    <span class="text-[11px] text-slate-500 dark:text-slate-400">Gera evento no Caixa e cobranças automáticas para os convidados</span>
                  </div>
                </div>
                <input type="checkbox" formControlName="create_fin_box" class="w-5 h-5 accent-[#22C55E] shrink-0" />
              </label>
            } @else {
              <div class="p-3 rounded-2xl bg-[#22C55E]/10 border border-[#22C55E]/30 flex items-center gap-2 text-xs text-emerald-800 dark:text-emerald-300 font-semibold">
                <app-ui-icon name="check-circle-2" [size]="16" />
                <span>Caixa financeiro já vinculado a este evento.</span>
              </div>
            }
          </form>

          <div sheet-footer class="flex gap-3">
            <app-ui-button variant="secondary" size="md" [fullWidth]="true" [disabled]="saving()" (clicked)="closeEventFormModal()">
              Cancelar
            </app-ui-button>
            <app-ui-button variant="primary" size="md" [fullWidth]="true" [loading]="saving()" (clicked)="saveEvent()">
              {{ saving() ? 'Salvando...' : (editingEventId() ? 'Salvar Alterações' : 'Criar Evento') }}
            </app-ui-button>
          </div>
        </app-ui-bottom-sheet>
      }

      <!-- Bottom Sheet: Event Detail (Painel, Convidados, Camisetas, Mensagens) -->
      @if (selectedEvent(); as ev) {
        @let stats = getStats(ev);
        @let invites = currentEventInvites();
        @let evClosed = isClosed(ev);
        @let canWriteEvent = canEdit() && !evClosed;
        <app-ui-bottom-sheet
          [title]="ev.title"
          [subtitle]="ev.event_type + ' · ' + formatDateBr(ev.event_date)"
          size="lg"
          [pullToRefresh]="true"
          [refreshing]="invitesLoading()"
          (refreshed)="atualizarLista(ev.id)"
          (closed)="closeDetailModal()"
        >
          <div sheet-header-actions class="flex items-center gap-1">
            <button
              type="button"
              (click)="atualizarLista(ev.id)"
              [disabled]="invitesLoading()"
              class="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full hover:bg-slate-100 dark:hover:bg-white/10 text-slate-500 flex items-center justify-center cursor-pointer disabled:opacity-50"
              title="Atualizar lista de convidados"
              aria-label="Atualizar lista de convidados"
            >
              <app-ui-icon name="refresh-cw" [size]="17" [iconClass]="invitesLoading() ? 'animate-spin text-[#6D5DFB]' : ''" />
            </button>
            <button
              type="button"
              (click)="exportEventIcs(ev)"
              class="hidden sm:flex w-11 h-11 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 text-slate-500 items-center justify-center cursor-pointer"
              title="Exportar .ics"
              aria-label="Exportar para o calendário"
            >
              <app-ui-icon name="download" [size]="17" />
            </button>
            @if (canEdit()) {
              <app-ui-button
                variant="secondary"
                size="sm"
                icon="pencil"
                [disabled]="evClosed"
                (clicked)="openEditEventModal(ev)"
              >
                <span class="hidden sm:inline">Editar</span>
              </app-ui-button>
            }
            @if (isAdmin()) {
              <button
                type="button"
                (click)="askDeleteEvent(ev)"
                class="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full hover:bg-rose-500/10 text-slate-400 hover:text-[#EF4444] flex items-center justify-center cursor-pointer"
                title="Excluir evento"
                aria-label="Excluir evento"
              >
                <app-ui-icon name="trash-2" [size]="17" />
              </button>
            }
          </div>

          <div class="space-y-4">
            <!-- Closed Event Read-Only Banner + Admin Reopen Button -->
            @if (evClosed) {
              <div class="p-3.5 rounded-2xl bg-slate-100 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2.5 text-xs">
                <div class="flex items-center gap-2 min-w-0 flex-1 text-slate-700 dark:text-slate-200">
                  <app-ui-icon name="lock" [size]="16" iconClass="text-slate-500 shrink-0" />
                  <span class="font-semibold break-words">
                    Evento encerrado (somente leitura). Respostas, chamada, camisetas e caixa permanecem visíveis.
                  </span>
                </div>
                @if (isAdmin() && ev.status !== 'Cancelado') {
                  <app-ui-button
                    variant="emerald"
                    size="sm"
                    icon="refresh-cw"
                    [loading]="reopening()"
                    (clicked)="reopenEvent(ev)"
                  >
                    Reabrir evento
                  </app-ui-button>
                }
              </div>
            }

            <!-- Sub-navigation inside Detail -->
            <div
              class="grid gap-1 bg-slate-100 dark:bg-white/[0.04] p-1 rounded-2xl"
              [class]="ev.has_shirt ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'"
            >
              <button
                type="button"
                (click)="selectDetailTab('convidados', ev.id)"
                [class.bg-white]="detailTab() === 'convidados'"
                [class.dark:bg-[#1A2440]]="detailTab() === 'convidados'"
                [class.shadow-sm]="detailTab() === 'convidados'"
                class="min-h-[48px] py-2 px-2 rounded-xl text-xs font-bold transition text-slate-800 dark:text-white cursor-pointer flex items-center justify-center text-center leading-tight"
              >
                Convidados ({{ invites.length }})
              </button>
              <button
                type="button"
                (click)="selectDetailTab('painel', ev.id)"
                [class.bg-white]="detailTab() === 'painel'"
                [class.dark:bg-[#1A2440]]="detailTab() === 'painel'"
                [class.shadow-sm]="detailTab() === 'painel'"
                class="min-h-[48px] py-2 px-2 rounded-xl text-xs font-bold transition text-slate-800 dark:text-white cursor-pointer flex items-center justify-center text-center leading-tight"
              >
                Painel
              </button>
              @if (ev.has_shirt) {
                <button
                  type="button"
                  (click)="selectDetailTab('camisetas', ev.id)"
                  [class.bg-white]="detailTab() === 'camisetas'"
                  [class.dark:bg-[#1A2440]]="detailTab() === 'camisetas'"
                  [class.shadow-sm]="detailTab() === 'camisetas'"
                  class="min-h-[48px] py-2 px-2 rounded-xl text-xs font-bold transition text-slate-800 dark:text-white cursor-pointer flex items-center justify-center text-center leading-tight"
                >
                  Camisetas
                </button>
              }
              <button
                type="button"
                (click)="selectDetailTab('mensagens', ev.id)"
                [class.bg-white]="detailTab() === 'mensagens'"
                [class.dark:bg-[#1A2440]]="detailTab() === 'mensagens'"
                [class.shadow-sm]="detailTab() === 'mensagens'"
                class="min-h-[48px] py-2 px-2 rounded-xl text-xs font-bold transition text-slate-800 dark:text-white cursor-pointer flex items-center justify-center text-center leading-tight"
              >
                Mensagens
              </button>
            </div>

            @if (invitesError(); as errMsg) {
              <div class="p-3 rounded-2xl bg-[#EF4444]/10 border border-[#EF4444]/30 flex flex-wrap items-center justify-between gap-2 text-xs text-rose-700 dark:text-rose-300">
                <div class="flex items-center gap-2 min-w-0 flex-1">
                  <app-ui-icon name="alert-triangle" [size]="16" iconClass="text-[#EF4444] shrink-0" />
                  <span class="font-semibold break-words">{{ errMsg }}</span>
                </div>
                <app-ui-button variant="outline" size="sm" icon="refresh-cw" [loading]="invitesLoading()" (clicked)="atualizarLista(ev.id)">
                  Tentar novamente
                </app-ui-button>
              </div>
            }

            <!-- TAB 1: PAINEL DO EVENTO -->
            @if (detailTab() === 'painel') {
              @let pctConfirmed = stats.totalInvited > 0 ? (stats.confirmedCount * 100 / stats.totalInvited) : 0;
              @let pctMaybe = stats.totalInvited > 0 ? (stats.maybeCount * 100 / stats.totalInvited) : 0;
              @let pctDeclined = stats.totalInvited > 0 ? (stats.declinedCount * 100 / stats.totalInvited) : 0;
              <div class="space-y-4 text-xs">
                <!-- 4 RSVP Counters Grid -->
                <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <button
                    type="button"
                    (click)="panelRsvpFilter.set('confirmado')"
                    class="p-3.5 rounded-2xl bg-[#22C55E]/10 border text-left transition cursor-pointer"
                    [class]="panelRsvpFilter() === 'confirmado' ? 'border-[#22C55E] ring-2 ring-[#22C55E]/20' : 'border-[#22C55E]/25'"
                  >
                    <span class="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 block">Confirmados</span>
                    <span class="font-display text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums mt-0.5 block">
                      {{ stats.confirmedCount }}
                    </span>
                  </button>

                  <button
                    type="button"
                    (click)="panelRsvpFilter.set('talvez')"
                    class="p-3.5 rounded-2xl bg-sky-500/10 border text-left transition cursor-pointer"
                    [class]="panelRsvpFilter() === 'talvez' ? 'border-sky-500 ring-2 ring-sky-500/20' : 'border-sky-500/25'"
                  >
                    <span class="text-[11px] font-semibold text-sky-700 dark:text-sky-300 block">Talvez</span>
                    <span class="font-display text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums mt-0.5 block">
                      {{ stats.maybeCount }}
                    </span>
                  </button>

                  <button
                    type="button"
                    (click)="panelRsvpFilter.set('nao_vai')"
                    class="p-3.5 rounded-2xl bg-[#EF4444]/10 border text-left transition cursor-pointer"
                    [class]="panelRsvpFilter() === 'nao_vai' ? 'border-[#EF4444] ring-2 ring-[#EF4444]/20' : 'border-[#EF4444]/25'"
                  >
                    <span class="text-[11px] font-semibold text-rose-700 dark:text-rose-300 block">Não vão</span>
                    <span class="font-display text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums mt-0.5 block">
                      {{ stats.declinedCount }}
                    </span>
                  </button>

                  <button
                    type="button"
                    (click)="panelRsvpFilter.set('convidado')"
                    class="p-3.5 rounded-2xl bg-amber-500/10 border text-left transition cursor-pointer"
                    [class]="panelRsvpFilter() === 'convidado' ? 'border-amber-500 ring-2 ring-amber-500/20' : 'border-amber-500/25'"
                  >
                    <span class="text-[11px] font-semibold text-amber-800 dark:text-amber-300 block">Sem resposta</span>
                    <span class="font-display text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums mt-0.5 block">
                      {{ stats.pendingResponseCount }}
                    </span>
                  </button>
                </div>

                <!-- Segmented RSVP Progress Bar + Quick Actions -->
                <div class="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] space-y-3">
                  <div class="flex items-center justify-between gap-2 flex-wrap">
                    <span class="font-bold text-slate-800 dark:text-slate-100">
                      Respostas dos convidados ({{ stats.totalInvited }})
                    </span>
                    <span class="font-extrabold text-[#22C55E] tabular-nums">
                      {{ stats.confirmedPercent }}% confirmados
                    </span>
                  </div>

                  <div class="w-full h-3 rounded-full bg-slate-200/80 dark:bg-white/[0.08] overflow-hidden flex">
                    @if (stats.totalInvited > 0) {
                      <div class="bg-[#22C55E] transition-all duration-300" [style.width.%]="pctConfirmed" title="Confirmados"></div>
                      <div class="bg-sky-500 transition-all duration-300" [style.width.%]="pctMaybe" title="Talvez"></div>
                      <div class="bg-[#EF4444] transition-all duration-300" [style.width.%]="pctDeclined" title="Não vão"></div>
                    }
                  </div>

                  <div class="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <div class="flex flex-wrap items-center gap-3">
                      <span class="inline-flex items-center gap-1.5"><span class="w-2 h-2 rounded-full bg-[#22C55E]"></span>Vou</span>
                      <span class="inline-flex items-center gap-1.5"><span class="w-2 h-2 rounded-full bg-sky-500"></span>Talvez</span>
                      <span class="inline-flex items-center gap-1.5"><span class="w-2 h-2 rounded-full bg-[#EF4444]"></span>Não vão</span>
                      <span class="inline-flex items-center gap-1.5"><span class="w-2 h-2 rounded-full bg-slate-300 dark:bg-white/25"></span>Sem resposta</span>
                    </div>

                    <div class="flex items-center gap-2 tabular-nums">
                      @if (ev.price_per_person > 0) {
                        <span class="font-semibold text-[#6D5DFB] dark:text-indigo-300">Pagos: {{ stats.paidCount }}</span>
                      }
                      @if (ev.requires_authorization) {
                        <span class="font-semibold text-amber-700 dark:text-amber-300">· Faltam autoriz.: {{ stats.missingAuthCount }}</span>
                      }
                    </div>
                  </div>

                  <!-- Primary Leader Event Shortcuts -->
                  <div class="flex flex-wrap gap-2 pt-1">
                    @if (stats.pendingResponseCount > 0) {
                      <app-ui-button
                        variant="gold"
                        size="sm"
                        icon="send"
                        [disabled]="evClosed"
                        (clicked)="remindNonResponders(ev)"
                      >
                        Lembrar quem não respondeu ({{ stats.pendingResponseCount }})
                      </app-ui-button>
                    }
                    <app-ui-button
                      variant="primary"
                      size="sm"
                      icon="clipboard-check"
                      [loading]="openingAttendance()"
                      (clicked)="openEventAttendance(ev)"
                    >
                      {{ evClosed ? 'Ver chamada do evento' : 'Fazer chamada do evento' }}
                    </app-ui-button>
                  </div>
                </div>

                <!-- Event Attendance Summary (if linked meeting has attendance) -->
                @let attSummary = currentEventAttendanceSummary();
                @if (attSummary.hasMeeting) {
                  <div class="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] space-y-2">
                    <div class="flex items-center justify-between gap-2 flex-wrap">
                      <span class="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <app-ui-icon name="clipboard-check" [size]="15" iconClass="text-[#22C55E]" />
                        <span>Presença na chamada ({{ attSummary.presentNames.length }})</span>
                      </span>
                      <span class="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        {{ attSummary.meetingName }}
                      </span>
                    </div>
                    @if (attSummary.presentNames.length === 0) {
                      <p class="text-[11px] text-slate-400">Nenhuma presença marcada nesta chamada ainda.</p>
                    } @else {
                      <div class="flex flex-wrap gap-1.5">
                        @for (pName of attSummary.presentNames; track pName) {
                          <span class="px-2 py-0.5 rounded-full bg-[#22C55E]/15 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold">
                            {{ pName }}
                          </span>
                        }
                      </div>
                    }
                  </div>
                }

                <!-- RSVP Status Filtered List (with timestamp & youth message + manual marking) -->
                <div class="space-y-2.5">
                  <app-ui-chip-bar surface="card">
                    <app-ui-chip [active]="panelRsvpFilter() === 'confirmado'" tone="emerald" (clicked)="panelRsvpFilter.set('confirmado')">
                      Confirmados ({{ stats.confirmedCount }})
                    </app-ui-chip>
                    <app-ui-chip [active]="panelRsvpFilter() === 'talvez'" tone="cyan" (clicked)="panelRsvpFilter.set('talvez')">
                      Talvez ({{ stats.maybeCount }})
                    </app-ui-chip>
                    <app-ui-chip [active]="panelRsvpFilter() === 'convidado'" tone="amber" (clicked)="panelRsvpFilter.set('convidado')">
                      Sem resposta ({{ stats.pendingResponseCount }})
                    </app-ui-chip>
                    <app-ui-chip [active]="panelRsvpFilter() === 'nao_vai'" tone="rose" (clicked)="panelRsvpFilter.set('nao_vai')">
                      Não vão ({{ stats.declinedCount }})
                    </app-ui-chip>
                    <app-ui-chip [active]="panelRsvpFilter() === 'todos'" tone="indigo" (clicked)="panelRsvpFilter.set('todos')">
                      Todos ({{ stats.totalInvited }})
                    </app-ui-chip>
                  </app-ui-chip-bar>

                  @if (panelFilteredInvites().length === 0) {
                    <div class="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/[0.06] text-center text-slate-400">
                      Nenhum convidado nesta lista ainda.
                    </div>
                  } @else {
                    <div class="space-y-2 max-h-80 overflow-y-auto pr-0.5">
                      @for (row of panelFilteredInvites(); track row.invite.id) {
                        @let inv = row.invite;
                        @let y = row.youth;
                        <div class="p-3 rounded-2xl bg-slate-50/90 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] space-y-2">
                          <div class="flex items-start justify-between gap-2">
                            <div class="flex items-center gap-2.5 min-w-0 flex-1">
                              <app-ui-avatar [name]="y ? y.name : 'Jovem'" size="sm" tone="indigo" />
                              <div class="min-w-0 flex-1">
                                <div class="font-bold text-slate-900 dark:text-white text-sm break-words line-clamp-2">
                                  {{ y ? y.name : 'Jovem removido' }}
                                </div>
                                <div class="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 flex-wrap tabular-nums mt-0.5">
                                  <span [class]="rsvpPillClass(inv.rsvp)">{{ rsvpLabel(inv.rsvp) }}</span>
                                  @if (inv.rsvp_at) {
                                    <span>· {{ inv.rsvp_at | date:'dd/MM HH:mm' }}</span>
                                  }
                                  @if (ev.has_shirt && inv.shirt_size) {
                                    <span class="px-1.5 py-0.5 rounded-md bg-indigo-500/12 text-[#6D5DFB] dark:text-indigo-300 font-bold text-[10px]">
                                      Camiseta {{ inv.shirt_size }} ({{ inv.shirt_qty || 1 }}x)
                                    </span>
                                  }
                                </div>
                              </div>
                            </div>

                            @if (inv.token) {
                              <button
                                type="button"
                                (click)="copyConfirmLink(inv)"
                                class="min-h-[40px] px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#131A2E] border border-slate-200/80 dark:border-white/[0.08] text-xs font-bold text-[#6D5DFB] dark:text-indigo-300 inline-flex items-center gap-1 cursor-pointer shrink-0"
                                title="Copiar link de confirmação"
                              >
                                <app-ui-icon name="link-2" [size]="13" />
                                <span>Copiar link</span>
                              </button>
                            }
                          </div>

                          @if (inv.rsvp_msg) {
                            <div class="px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#131A2E] border border-slate-200/60 dark:border-white/[0.06] text-xs text-slate-700 dark:text-slate-200 break-words">
                              <strong class="text-[#22C55E]">Recado do jovem:</strong> "{{ inv.rsvp_msg }}"
                            </div>
                          }

                          @if (canEdit()) {
                            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
                              @for (opt of rsvpOptions; track opt.key) {
                                <button
                                  type="button"
                                  [disabled]="!canWriteEvent || updatingInviteId() === inv.id"
                                  (click)="setRsvp(inv, opt.key)"
                                  class="min-h-[44px] py-2 px-2 rounded-xl text-xs font-bold transition cursor-pointer disabled:opacity-45 disabled:pointer-events-none text-center"
                                  [class]="inv.rsvp === opt.key ? opt.activeClass : 'bg-white dark:bg-[#131A2E] text-slate-600 dark:text-slate-300 border border-slate-200/70 dark:border-white/[0.06]'"
                                >
                                  {{ opt.label }}
                                </button>
                              }
                            </div>
                          }
                        </div>
                      }
                    </div>
                  }
                </div>

                <!-- Event Logistics Summary -->
                <div class="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] space-y-2.5">
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <span class="text-slate-400 block">Data e Horário</span>
                      <strong class="text-slate-900 dark:text-white">
                        {{ formatDateBr(ev.event_date) }}
                        @if (ev.start_time) { · {{ ev.start_time }} }
                        @if (ev.end_time) { às {{ ev.end_time }} }
                      </strong>
                    </div>
                    <div>
                      <span class="text-slate-400 block">Local</span>
                      <strong class="text-slate-900 dark:text-white">{{ ev.location || 'A definir' }}</strong>
                    </div>
                    <div>
                      <span class="text-slate-400 block">Ponto de encontro</span>
                      <strong class="text-slate-900 dark:text-white">{{ ev.meeting_point || 'A combinar' }}</strong>
                    </div>
                    <div>
                      <span class="text-slate-400 block">Valor & Prazo</span>
                      <strong class="text-slate-900 dark:text-white tabular-nums">
                        {{ ev.price_per_person > 0 ? (ev.price_per_person | currency:'BRL':'symbol':'1.2-2') : 'Gratuito' }}
                        @if (ev.payment_deadline) { · até {{ formatDateBr(ev.payment_deadline) }} }
                      </strong>
                    </div>
                    @if (ev.what_to_bring) {
                      <div class="sm:col-span-2">
                        <span class="text-slate-400 block">O que levar</span>
                        <strong class="text-slate-900 dark:text-white">{{ ev.what_to_bring }}</strong>
                      </div>
                    }
                    @if (ev.description) {
                      <div class="sm:col-span-2 pt-2 border-t border-slate-200/60 dark:border-white/[0.06]">
                        <span class="text-slate-400 block">Descrição</span>
                        <p class="text-slate-700 dark:text-slate-200 whitespace-pre-line mt-0.5 leading-relaxed">{{ ev.description }}</p>
                      </div>
                    }
                  </div>
                </div>

                <!-- Financial Link Action -->
                <div class="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-500/10 border border-[#22C55E]/30 flex flex-wrap items-center justify-between gap-3">
                  <div class="space-y-0.5">
                    <div class="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <app-ui-icon name="wallet" [size]="16" iconClass="text-[#22C55E]" />
                      <span>Caixa Financeiro do Evento</span>
                    </div>
                    <p class="text-[11px] text-slate-600 dark:text-slate-300">
                      @if (ev.fin_event_id) {
                        Vinculado ao módulo Financeiro ({{ stats.paidCount }} pagos · {{ stats.unpaidCount }} pendentes).
                      } @else {
                        Crie um caixa vinculado para gerar cobranças automáticas e controlar entradas e saídas.
                      }
                    </p>
                  </div>
                  @if (ev.fin_event_id) {
                    <app-ui-button variant="emerald" size="sm" icon="external-link" (clicked)="goToFinanceModule()">
                      Abrir no Caixa
                    </app-ui-button>
                  } @else if (canEdit()) {
                    <app-ui-button variant="emerald" size="sm" icon="wallet" [disabled]="evClosed" [loading]="creatingFinBox()" (clicked)="createFinancialBox(ev.id)">
                      Criar caixa financeiro
                    </app-ui-button>
                  }
                </div>

                <!-- Share / Print / Calendar Actions -->
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <app-ui-button variant="outline" size="md" icon="share-2" [fullWidth]="true" (clicked)="shareEventListWhatsApp(ev)">
                    Lista p/ WhatsApp
                  </app-ui-button>
                  <app-ui-button variant="outline" size="md" icon="printer" [fullWidth]="true" (clicked)="printEventList()">
                    Imprimir Lista
                  </app-ui-button>
                  <app-ui-button variant="outline" size="md" icon="download" [fullWidth]="true" (clicked)="exportEventIcs(ev)">
                    Calendário (.ics)
                  </app-ui-button>
                </div>

                @if (clipboardFallbackText()) {
                  <div class="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 space-y-2">
                    <div class="flex items-center justify-between">
                      <span class="font-bold text-slate-700 dark:text-slate-200">Texto para WhatsApp</span>
                      <button type="button" (click)="clipboardFallbackText.set(null)" class="text-slate-400 hover:text-slate-600 text-xs cursor-pointer">Fechar</button>
                    </div>
                    <textarea readonly rows="5" class="w-full p-3 rounded-xl bg-white dark:bg-[#0A0F1E] border border-slate-200 dark:border-white/10 text-base text-slate-800 dark:text-slate-200">{{ clipboardFallbackText() }}</textarea>
                  </div>
                }
              </div>
            }

            <!-- TAB 2: CONVIDADOS E CONFIRMAÇÃO -->
            @if (detailTab() === 'convidados') {
              @let rsvpCounts = guestRsvpCounts();
              <div class="space-y-4 text-xs">
                <!-- Add Guests & Refresh Toolbar -->
                <div class="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] space-y-2.5">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="font-bold text-slate-800 dark:text-slate-100">
                      Lista de convidados
                    </span>
                    <div class="flex flex-wrap items-center gap-2">
                      <app-ui-button
                        variant="outline"
                        size="sm"
                        icon="refresh-cw"
                        [loading]="invitesLoading()"
                        (clicked)="atualizarLista(ev.id)"
                      >
                        Atualizar
                      </app-ui-button>
                      @if (canEdit()) {
                        <app-ui-button variant="primary" size="sm" icon="users" [disabled]="evClosed" (clicked)="inviteAllActive(ev.id)">
                          Todos ativos
                        </app-ui-button>
                        <app-ui-button variant="outline" size="sm" icon="user-plus" [disabled]="evClosed" (clicked)="openInvitePickerModal(ev.id)">
                          Escolher
                        </app-ui-button>
                      }
                    </div>
                  </div>
                </div>

                <!-- Guest Filters (Computed from event_invites.rsvp) -->
                <app-ui-chip-bar surface="card">
                  <app-ui-chip [active]="guestFilter() === 'todos'" tone="indigo" (clicked)="guestFilter.set('todos')">
                    Todos ({{ rsvpCounts.todos }})
                  </app-ui-chip>
                  <app-ui-chip [active]="guestFilter() === 'confirmado'" tone="emerald" (clicked)="guestFilter.set('confirmado')">
                    Confirmados ({{ rsvpCounts.confirmado }})
                  </app-ui-chip>
                  <app-ui-chip [active]="guestFilter() === 'convidado'" tone="amber" (clicked)="guestFilter.set('convidado')">
                    Convidados ({{ rsvpCounts.convidado }})
                  </app-ui-chip>
                  <app-ui-chip [active]="guestFilter() === 'talvez'" tone="cyan" (clicked)="guestFilter.set('talvez')">
                    Talvez ({{ rsvpCounts.talvez }})
                  </app-ui-chip>
                  <app-ui-chip [active]="guestFilter() === 'nao_vai'" tone="rose" (clicked)="guestFilter.set('nao_vai')">
                    Não vão ({{ rsvpCounts.nao_vai }})
                  </app-ui-chip>
                  @if (ev.requires_authorization) {
                    <app-ui-chip [active]="guestFilter() === 'faltam_autorizacao'" tone="gold" icon="shield-alert" (clicked)="guestFilter.set('faltam_autorizacao')">
                      Faltam autorizações ({{ stats.missingAuthCount }})
                    </app-ui-chip>
                  }
                </app-ui-chip-bar>

                @if (invitesLoading() && invites.length === 0) {
                  <div class="space-y-2.5 animate-pulse">
                    <div class="h-24 rounded-2xl bg-slate-100 dark:bg-white/[0.04]"></div>
                    <div class="h-24 rounded-2xl bg-slate-100 dark:bg-white/[0.04]"></div>
                  </div>
                } @else if (filteredInvites().length === 0) {
                  <div class="text-center py-8 text-slate-400">
                    @if (invites.length === 0) {
                      Nenhum jovem convidado ainda. Use os botões acima para convidar.
                    } @else {
                      Nenhum convidado neste filtro.
                    }
                  </div>
                } @else {
                  <div class="space-y-2.5">
                    @for (row of filteredInvites(); track row.invite.id) {
                      @let y = row.youth;
                      @let inv = row.invite;
                      @let pay = row.payment;
                      <div class="p-3.5 rounded-2xl bg-slate-50/90 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] space-y-3">
                        <div class="flex flex-col min-[400px]:flex-row min-[400px]:items-start justify-between gap-2.5">
                          <div class="flex items-center gap-2.5 min-w-0 flex-1">
                            <app-ui-avatar [name]="y ? y.name : 'Jovem removido'" size="sm" tone="indigo" />
                            <div class="min-w-0 flex-1">
                              <div class="flex items-center gap-1.5 flex-wrap">
                                <span class="font-bold text-slate-900 dark:text-white text-sm break-words line-clamp-2">
                                  {{ y ? y.name : 'Jovem removido' }}
                                </span>
                                <span [class]="rsvpPillClass(inv.rsvp)">
                                  {{ rsvpLabel(inv.rsvp) }}
                                </span>
                                @if (inv.message_sent_at) {
                                  <span class="inline-flex items-center gap-0.5 text-[10px] font-bold text-[#22C55E]">
                                    <app-ui-icon name="check-check" [size]="12" />
                                    Enviado
                                  </span>
                                }
                              </div>
                              <div class="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 flex-wrap tabular-nums mt-0.5">
                                <span class="break-words">{{ y?.cellGroup || 'Sem grupo' }}</span>
                                @if (inv.rsvp_at) {
                                  <span>· Resposta em {{ inv.rsvp_at | date:'dd/MM/yyyy HH:mm' }}</span>
                                }
                                @if (ev.price_per_person > 0) {
                                  <span>·</span>
                                  <span
                                    class="font-bold tabular-nums"
                                    [class]="pay.status === 'pago'
                                      ? 'text-[#22C55E]'
                                      : pay.status === 'parcial'
                                        ? 'text-[#F59E0B]'
                                        : 'text-[#EF4444]'"
                                  >
                                    @if (pay.status === 'pago') {
                                      Pago ({{ pay.paidAmount | currency:'BRL':'symbol':'1.0-0' }})
                                    } @else if (pay.status === 'parcial') {
                                      Parcial (falta {{ pay.pendingAmount | currency:'BRL':'symbol':'1.2-2' }})
                                    } @else {
                                      Pendente ({{ pay.pendingAmount | currency:'BRL':'symbol':'1.2-2' }})
                                    }
                                  </span>
                                }
                              </div>
                            </div>
                          </div>

                          <div class="flex items-center gap-1.5 shrink-0 flex-wrap">
                            @if (ev.requires_authorization) {
                              <button
                                type="button"
                                [disabled]="!canWriteEvent"
                                (click)="toggleAuthOk(inv)"
                                class="min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1 transition cursor-pointer disabled:opacity-45 disabled:pointer-events-none"
                                [class]="inv.authorization_ok
                                  ? 'bg-[#22C55E]/15 text-[#22C55E] border border-[#22C55E]/30'
                                  : 'bg-[#F59E0B]/15 text-amber-800 dark:text-amber-300 border border-[#F59E0B]/30'"
                              >
                                <app-ui-icon [name]="inv.authorization_ok ? 'check-circle-2' : 'shield-alert'" [size]="14" />
                                <span>{{ inv.authorization_ok ? 'Autorização OK' : 'Sem autoriz.' }}</span>
                              </button>
                            }

                            @if (inv.token) {
                              <button
                                type="button"
                                (click)="copyConfirmLink(inv)"
                                class="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl hover:bg-slate-200/70 dark:hover:bg-white/10 text-slate-400 hover:text-[#6D5DFB] flex items-center justify-center cursor-pointer"
                                title="Copiar link de confirmação"
                              >
                                <app-ui-icon name="link-2" [size]="16" />
                              </button>
                            }

                            @if (canEdit()) {
                              <button
                                type="button"
                                [disabled]="evClosed"
                                (click)="openPersonalNoteModal(inv, y?.name || 'Jovem')"
                                class="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl hover:bg-slate-200/70 dark:hover:bg-white/10 text-slate-400 hover:text-[#6D5DFB] flex items-center justify-center cursor-pointer disabled:opacity-40 disabled:pointer-events-none"
                                title="Recado pessoal ({recado})"
                              >
                                <app-ui-icon name="file-text" [size]="16" />
                              </button>
                              <button
                                type="button"
                                [disabled]="evClosed"
                                (click)="removeInvite(inv.id)"
                                class="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl hover:bg-rose-500/10 text-slate-400 hover:text-[#EF4444] flex items-center justify-center cursor-pointer disabled:opacity-40 disabled:pointer-events-none"
                                title="Remover convidado"
                              >
                                <app-ui-icon name="x" [size]="16" />
                              </button>
                            }
                          </div>
                        </div>

                        @if (inv.rsvp_msg) {
                          <div class="px-3 py-2 rounded-xl bg-emerald-50/70 dark:bg-[#22C55E]/10 border border-[#22C55E]/25 text-xs text-slate-700 dark:text-slate-200 break-words">
                            <strong class="text-[#22C55E]">Recado:</strong> "{{ inv.rsvp_msg }}"
                          </div>
                        }

                        @if (inv.note) {
                          <div class="px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#131A2E] border border-slate-200/60 dark:border-white/[0.06] text-xs text-slate-600 dark:text-slate-300 break-words">
                            <strong class="text-[#6D5DFB] dark:text-indigo-300">Recado p/ envio:</strong> {{ inv.note }}
                          </div>
                        }

                        <!-- One-tap RSVP Status Switcher (Writes directly to event_invites.rsvp) + Quick Payment -->
                        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 flex-1 min-w-0">
                            @for (opt of rsvpOptions; track opt.key) {
                              <button
                                type="button"
                                [disabled]="!canWriteEvent || updatingInviteId() === inv.id"
                                (click)="setRsvp(inv, opt.key)"
                                class="min-h-[44px] py-2 px-2 rounded-xl text-xs font-bold transition cursor-pointer disabled:pointer-events-none disabled:opacity-45 text-center"
                                [class]="inv.rsvp === opt.key ? opt.activeClass : 'bg-white dark:bg-[#131A2E] text-slate-600 dark:text-slate-300 border border-slate-200/70 dark:border-white/[0.06]'"
                              >
                                {{ opt.label }}
                              </button>
                            }
                          </div>

                          @if (canEdit() && ev.price_per_person > 0 && ev.fin_event_id && pay.status !== 'pago' && y) {
                            <button
                              type="button"
                              [disabled]="evClosed"
                              (click)="markInvitePaid(ev, y)"
                              class="min-h-[44px] px-3 py-2 rounded-xl bg-[#22C55E] hover:bg-emerald-600 text-white text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer shrink-0 disabled:opacity-45 disabled:pointer-events-none"
                            >
                              <app-ui-icon name="check" [size]="14" />
                              <span>Marcar pago</span>
                            </button>
                          }
                        </div>
                      </div>
                    }
                  </div>
                }
              </div>
            }

            <!-- TAB 2.5: CAMISETAS DO EVENTO -->
            @if (detailTab() === 'camisetas' && ev.has_shirt) {
              @let sStats = shirtStats();
              <div class="space-y-4 text-xs">
                <!-- Totals & Financial Summary -->
                <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div class="p-3 rounded-2xl bg-[#6D5DFB]/10 border border-[#6D5DFB]/25">
                    <span class="text-[11px] font-semibold text-[#6D5DFB] dark:text-indigo-300 block">Total de peças</span>
                    <span class="font-display text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums mt-0.5 block">
                      {{ sStats.totalPieces }}
                    </span>
                  </div>
                  <div class="p-3 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06]">
                    <span class="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">Valor total</span>
                    <span class="font-display text-lg font-extrabold text-slate-900 dark:text-white tabular-nums mt-0.5 block">
                      {{ sStats.totalAmount | currency:'BRL':'symbol':'1.2-2' }}
                    </span>
                  </div>
                  <div class="p-3 rounded-2xl bg-[#22C55E]/10 border border-[#22C55E]/25">
                    <span class="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 block">Pago</span>
                    <span class="font-display text-lg font-extrabold text-emerald-700 dark:text-emerald-300 tabular-nums mt-0.5 block">
                      {{ sStats.paidAmount | currency:'BRL':'symbol':'1.2-2' }}
                    </span>
                  </div>
                  <div class="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/25">
                    <span class="text-[11px] font-semibold text-amber-800 dark:text-amber-300 block">Pendente · Retiradas</span>
                    <span class="font-display text-sm font-extrabold text-slate-900 dark:text-white tabular-nums mt-1 block">
                      {{ sStats.pendingAmount | currency:'BRL':'symbol':'1.2-2' }} · {{ sStats.pickedUpCount }}/{{ sStats.ordersCount }}
                    </span>
                  </div>
                </div>

                <!-- Breakdown by Size -->
                <div class="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] space-y-2.5">
                  <div class="flex items-center justify-between gap-2 flex-wrap">
                    <span class="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <app-ui-icon name="shirt" [size]="15" iconClass="text-[#6D5DFB]" />
                      <span>Quantidade por tamanho</span>
                    </span>
                    @if (ev.shirt_deadline) {
                      <span class="text-[11px] text-slate-500 dark:text-slate-400">
                        Prazo: {{ formatDateBr(ev.shirt_deadline) }}
                      </span>
                    }
                  </div>
                  @if (sStats.bySizeList.length === 0) {
                    <p class="text-[11px] text-slate-400">Nenhum pedido de camiseta selecionado ainda.</p>
                  } @else {
                    <div class="flex flex-wrap gap-2">
                      @for (entry of sStats.bySizeList; track entry.size) {
                        <span class="px-3 py-1.5 rounded-xl bg-white dark:bg-[#131A2E] border border-slate-200/80 dark:border-white/[0.08] font-extrabold text-slate-800 dark:text-white tabular-nums">
                          {{ entry.size }}: <span class="text-[#6D5DFB] dark:text-indigo-300">{{ entry.count }}</span>
                        </span>
                      }
                    </div>
                  }

                  <!-- Share & Charge Actions -->
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    <app-ui-button
                      variant="outline"
                      size="sm"
                      icon="share-2"
                      [fullWidth]="true"
                      (clicked)="shareShirtSummaryWhatsApp(ev)"
                    >
                      Compartilhar resumo por tamanho
                    </app-ui-button>
                    <app-ui-button
                      variant="gold"
                      size="sm"
                      icon="banknote"
                      [fullWidth]="true"
                      [disabled]="evClosed"
                      (clicked)="openChargeShirtsMessages(ev)"
                    >
                      Cobrar camiseta
                    </app-ui-button>
                  </div>

                  @if (clipboardFallbackText()) {
                    <div class="p-3 rounded-2xl bg-white dark:bg-[#0A0F1E] border border-slate-200 dark:border-white/10 space-y-1.5">
                      <div class="flex items-center justify-between">
                        <span class="font-bold text-slate-700 dark:text-slate-200">Texto para WhatsApp</span>
                        <button type="button" (click)="clipboardFallbackText.set(null)" class="text-slate-400 text-xs cursor-pointer">Fechar</button>
                      </div>
                      <textarea readonly rows="4" class="w-full p-3 rounded-xl bg-slate-50 dark:bg-[#131A2E] text-base">{{ clipboardFallbackText() }}</textarea>
                    </div>
                  }
                </div>

                <!-- Youth Shirt Orders List -->
                <div class="space-y-2">
                  @for (row of shirtOrdersRows(); track row.invite.id) {
                    @let inv = row.invite;
                    @let y = row.youth;
                    @let qty = inv.shirt_qty || 1;
                    @let rowTotal = (ev.shirt_price || 0) * qty;
                    <div class="p-3.5 rounded-2xl bg-slate-50/90 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] space-y-2.5">
                      <div class="flex items-start justify-between gap-2 flex-wrap">
                        <div class="flex items-center gap-2.5 min-w-0 flex-1">
                          <app-ui-avatar [name]="y ? y.name : 'Jovem'" size="sm" tone="indigo" />
                          <div class="min-w-0 flex-1">
                            <div class="font-bold text-slate-900 dark:text-white text-sm break-words line-clamp-2">
                              {{ y ? y.name : 'Jovem removido' }}
                            </div>
                            <div class="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 flex-wrap tabular-nums">
                              <span [class]="rsvpBadgeClass(inv.rsvp)">{{ rsvpLabel(inv.rsvp) }}</span>
                              @if (inv.shirt_size) {
                                <span>· Tam. <strong>{{ inv.shirt_size }}</strong> ({{ qty }}x)</span>
                              } @else {
                                <span class="text-amber-600 dark:text-amber-400">· Sem tamanho</span>
                              }
                              @if (rowTotal > 0) {
                                <span>· {{ rowTotal | currency:'BRL':'symbol':'1.2-2' }}</span>
                              }
                            </div>
                          </div>
                        </div>

                        @if (canEdit() && y && !inv.shirt_paid && !evClosed && inv.shirt_size) {
                          <a
                            [href]="buildChargeShirtUrl(ev, y, inv)"
                            target="_blank"
                            rel="noopener noreferrer"
                            class="min-h-[44px] px-3 py-2 rounded-xl bg-[#22C55E]/15 hover:bg-[#22C55E]/25 text-emerald-700 dark:text-emerald-300 font-bold text-xs inline-flex items-center gap-1.5 shrink-0"
                          >
                            <app-ui-icon name="message-circle" [size]="15" />
                            <span>Cobrar</span>
                          </a>
                        }
                      </div>

                      <!-- Size Selector + Payment & Pickup 1-Tap Toggles -->
                      <div class="flex flex-wrap items-center gap-2">
                        <select
                          [disabled]="!canWriteEvent || updatingInviteId() === inv.id"
                          [value]="inv.shirt_size || ''"
                          (change)="updateInviteShirtSize(inv, $any($event.target).value)"
                          aria-label="Tamanho da camiseta"
                          class="min-h-[48px] px-3 py-2 rounded-xl bg-white dark:bg-[#131A2E] border border-slate-200/80 dark:border-white/[0.08] text-base font-bold text-slate-800 dark:text-white disabled:opacity-45"
                        >
                          <option value="">Sem tamanho</option>
                          @for (sz of getAvailableShirtSizes(ev); track sz) {
                            <option [value]="sz">Tam. {{ sz }}</option>
                          }
                        </select>

                        <button
                          type="button"
                          [disabled]="!canWriteEvent || updatingInviteId() === inv.id"
                          (click)="toggleShirtPaid(inv)"
                          class="min-h-[48px] px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border transition cursor-pointer disabled:opacity-45 disabled:pointer-events-none"
                          [class]="inv.shirt_paid
                            ? 'bg-[#22C55E] border-[#22C55E] text-white'
                            : 'bg-white dark:bg-[#131A2E] border-slate-200/80 dark:border-white/[0.08] text-slate-600 dark:text-slate-300'"
                        >
                          <app-ui-icon [name]="inv.shirt_paid ? 'check-circle-2' : 'banknote'" [size]="15" />
                          <span>{{ inv.shirt_paid ? 'Pago' : 'Pagar' }}</span>
                        </button>

                        <button
                          type="button"
                          [disabled]="!canWriteEvent || updatingInviteId() === inv.id"
                          (click)="toggleShirtPickedUp(inv)"
                          class="min-h-[48px] px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border transition cursor-pointer disabled:opacity-45 disabled:pointer-events-none"
                          [class]="inv.shirt_picked_up
                            ? 'bg-[#6D5DFB] border-[#6D5DFB] text-white'
                            : 'bg-white dark:bg-[#131A2E] border-slate-200/80 dark:border-white/[0.08] text-slate-600 dark:text-slate-300'"
                        >
                          <app-ui-icon [name]="inv.shirt_picked_up ? 'check-square' : 'package'" [size]="15" />
                          <span>{{ inv.shirt_picked_up ? 'Retirou' : 'Marcar retirada' }}</span>
                        </button>
                      </div>
                    </div>
                  }
                </div>
              </div>
            }

            <!-- TAB 3: MENSAGENS PERSONALIZADAS & FILA WHATSAPP -->
            @if (detailTab() === 'mensagens') {
              <div class="space-y-4 text-xs">
                <!-- Template Chips -->
                <div class="space-y-2">
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-bold text-slate-700 dark:text-slate-200">Modelos de mensagem</span>
                    @if (canEdit()) {
                      <button
                        type="button"
                        (click)="createNewBlankTemplate(ev.id)"
                        class="text-xs font-bold text-[#6D5DFB] dark:text-indigo-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <app-ui-icon name="plus" [size]="13" />
                        <span>Novo modelo</span>
                      </button>
                    }
                  </div>

                  <app-ui-chip-bar surface="card">
                    @for (tpl of currentEventTemplates(); track tpl.id) {
                      <app-ui-chip
                        [active]="selectedTemplateId() === tpl.id"
                        tone="indigo"
                        (clicked)="selectTemplate(tpl)"
                      >
                        {{ tpl.title }}
                        @if (!tpl.event_id) {
                          <span class="opacity-75 text-[10px]">· Geral</span>
                        }
                      </app-ui-chip>
                    }
                  </app-ui-chip-bar>
                </div>

                <!-- Template Editor -->
                <form [formGroup]="templateForm" (submit)="$event.preventDefault(); saveTemplate(ev.id, false)" class="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] space-y-3">
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div class="lj-field">
                      <select id="tplType" formControlName="template_type" class="lj-field-input">
                        @for (tt of templateTypes; track tt.key) {
                          <option [value]="tt.key">{{ tt.label }}</option>
                        }
                      </select>
                      <label for="tplType" class="lj-field-label">Tipo de mensagem</label>
                    </div>
                    <div class="lj-field">
                      <input id="tplTitle" type="text" formControlName="title" placeholder=" " class="lj-field-input" />
                      <label for="tplTitle" class="lj-field-label">Título do modelo</label>
                    </div>
                  </div>

                  <!-- Clickable Placeholders -->
                  @if (canWriteEvent) {
                    <div class="space-y-1.5">
                      <span class="text-xs font-semibold text-slate-500 dark:text-slate-400 block">
                        Toque para inserir campo automático no texto:
                      </span>
                      <div class="flex flex-wrap gap-1.5">
                        @for (ph of placeholders; track ph.token) {
                          <button
                            type="button"
                            (click)="insertPlaceholder(ph.token)"
                            class="min-h-[40px] px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#131A2E] border border-slate-200/80 dark:border-white/[0.08] hover:border-[#6D5DFB] text-xs font-mono font-bold text-[#6D5DFB] dark:text-indigo-300 transition cursor-pointer"
                            [title]="ph.label"
                          >
                            {{ ph.token }}
                          </button>
                        }
                      </div>
                    </div>
                  }

                  <div>
                    <textarea
                      #templateTextarea
                      formControlName="content"
                      [readonly]="!canWriteEvent"
                      rows="5"
                      class="w-full p-3.5 rounded-2xl bg-white dark:bg-[#0A0F1E] border border-slate-200 dark:border-white/10 text-base text-slate-900 dark:text-white leading-relaxed focus:outline-none focus:border-[#6D5DFB]"
                      placeholder="Escreva a mensagem usando {nome}, {evento}, {data}, {hora}, {local}..."
                    ></textarea>
                  </div>

                  @if (canEdit()) {
                    <div class="grid grid-cols-1 sm:flex sm:flex-wrap gap-2">
                      <app-ui-button
                        variant="primary"
                        size="md"
                        icon="check"
                        [disabled]="evClosed"
                        [loading]="savingTemplate()"
                        (clicked)="saveTemplate(ev.id, false)"
                      >
                        Salvar neste evento
                      </app-ui-button>
                      <app-ui-button
                        variant="outline"
                        size="md"
                        icon="copy"
                        [disabled]="evClosed"
                        [loading]="savingTemplate()"
                        (clicked)="saveTemplate(ev.id, true)"
                      >
                        Salvar como modelo geral
                      </app-ui-button>
                    </div>
                  }
                </form>

                <!-- Live Preview Card -->
                <div class="p-4 rounded-2xl bg-emerald-50/70 dark:bg-[#0F241D] border border-[#22C55E]/30 space-y-2.5">
                  <div class="flex items-center justify-between gap-2 flex-wrap">
                    <span class="font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                      <app-ui-icon name="eye" [size]="15" />
                      <span>Pré-visualização ao vivo</span>
                    </span>
                    @if (invites.length > 0) {
                      <select
                        [value]="previewYouthId() || invites[0].youth_id"
                        (change)="previewYouthId.set($any($event.target).value)"
                        class="min-h-[48px] max-w-full px-3 py-2 rounded-xl bg-white dark:bg-[#131A2E] border border-emerald-300/60 dark:border-white/10 text-base text-slate-800 dark:text-white"
                      >
                        @for (inv of invites; track inv.id) {
                          <option [value]="inv.youth_id">{{ getYouthName(inv.youth_id) }}</option>
                        }
                      </select>
                    }
                  </div>
                  <p class="text-sm text-slate-800 dark:text-slate-100 whitespace-pre-line leading-relaxed bg-white/80 dark:bg-black/20 p-3 rounded-xl break-words">
                    {{ livePreviewText() }}
                  </p>
                </div>

                <!-- Interactive "Enviar para todos" Send Queue -->
                <div class="p-4 rounded-2xl bg-white dark:bg-[#131A2E] border border-slate-200/80 dark:border-white/[0.08] space-y-3">
                  <div class="flex items-center justify-between gap-2 flex-wrap">
                    <div>
                      <h3 class="font-display font-bold text-slate-900 dark:text-white text-sm flex items-center gap-1.5">
                        <app-ui-icon name="send" [size]="16" iconClass="text-[#22C55E]" />
                        <span>Enviar para todos (fila guiada)</span>
                      </h3>
                      <p class="text-xs text-slate-500 dark:text-slate-400">
                        Abre um jovem por vez no WhatsApp e marca como enviado ao retornar.
                      </p>
                    </div>
                    <span class="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-white/[0.06] font-bold text-xs tabular-nums">
                      {{ queueEntries().length }} na fila
                    </span>
                  </div>

                  <!-- Queue Filter Chips -->
                  <app-ui-chip-bar surface="card">
                    <app-ui-chip [active]="queueFilter() === 'todos'" tone="indigo" (clicked)="setQueueFilter('todos')">
                      Todos
                    </app-ui-chip>
                    <app-ui-chip [active]="queueFilter() === 'nao_respondeu'" tone="amber" (clicked)="setQueueFilter('nao_respondeu')">
                      Sem resposta
                    </app-ui-chip>
                    <app-ui-chip [active]="queueFilter() === 'nao_pagou'" tone="rose" (clicked)="setQueueFilter('nao_pagou')">
                      Só não pagou
                    </app-ui-chip>
                    <app-ui-chip [active]="queueFilter() === 'confirmados'" tone="emerald" (clicked)="setQueueFilter('confirmados')">
                      Só confirmados
                    </app-ui-chip>
                  </app-ui-chip-bar>

                  @if (queueEntries().length === 0) {
                    <p class="text-center py-4 text-slate-400">Nenhum convidado encontrado para este filtro de envio.</p>
                  } @else if (queueComplete()) {
                    <div class="p-4 rounded-2xl bg-[#22C55E]/10 border border-[#22C55E]/30 text-center space-y-2">
                      <div class="w-10 h-10 mx-auto rounded-full bg-[#22C55E] text-white flex items-center justify-center">
                        <app-ui-icon name="check-check" [size]="18" />
                      </div>
                      <div class="font-bold text-slate-900 dark:text-white text-sm">Fila concluída!</div>
                      <p class="text-slate-500 dark:text-slate-400">Você percorreu todos os jovens desta seleção.</p>
                      <app-ui-button variant="secondary" size="md" icon="rotate-ccw" (clicked)="restartQueue()">
                        Reiniciar fila
                      </app-ui-button>
                    </div>
                  } @else if (currentQueueItem(); as qItem) {
                    <div class="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] space-y-3">
                      <div class="flex items-start justify-between gap-2">
                        <div class="flex items-center gap-2.5 min-w-0 flex-1">
                          <app-ui-avatar [name]="qItem.youth.name" size="sm" tone="emerald" />
                          <div class="min-w-0 flex-1">
                            <div class="font-bold text-slate-900 dark:text-white text-sm break-words line-clamp-2">{{ qItem.youth.name }}</div>
                            <div class="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                              Jovem {{ clampedQueueIndex() + 1 }} de {{ queueEntries().length }}
                              @if (qItem.invite.message_sent_at) {
                                · <span class="text-[#22C55E] font-bold">Já enviado</span>
                              }
                            </div>
                          </div>
                        </div>
                        <span class="px-2 py-0.5 rounded-full bg-[#6D5DFB]/12 text-[#6D5DFB] dark:text-indigo-300 text-[10px] font-bold shrink-0">
                          {{ rsvpLabel(qItem.invite.rsvp) }}
                        </span>
                      </div>

                      <p class="text-xs text-slate-700 dark:text-slate-200 whitespace-pre-line bg-white dark:bg-[#0A0F1E] p-3 rounded-xl border border-slate-200/60 dark:border-white/[0.05] max-h-36 overflow-y-auto break-words">
                        {{ qItem.renderedMessage }}
                      </p>

                      <div class="grid grid-cols-1 sm:flex sm:flex-wrap gap-2">
                        @if (evClosed) {
                          <app-ui-button variant="emerald" size="md" icon="message-circle" [disabled]="true">
                            Envio bloqueado (evento encerrado)
                          </app-ui-button>
                        } @else {
                          <a
                            [href]="qItem.whatsappUrl"
                            target="_blank"
                            rel="noopener noreferrer"
                            (click)="onQueueWhatsAppClick(qItem.invite.id)"
                            class="w-full sm:flex-1 py-3 px-4 bg-[#22C55E] hover:bg-emerald-600 text-white rounded-2xl text-sm font-bold inline-flex items-center justify-center gap-2 shadow-xs transition min-h-[48px]"
                          >
                            <app-ui-icon name="message-circle" [size]="18" />
                            <span>Abrir WhatsApp</span>
                          </a>

                          @if (canEdit()) {
                            <app-ui-button variant="primary" size="md" icon="check" (clicked)="markQueueSentAndNext(qItem.invite.id)">
                              Enviado e próximo
                            </app-ui-button>
                          }
                          <app-ui-button variant="secondary" size="md" icon="skip-forward" (clicked)="skipQueueNext()">
                            Pular
                          </app-ui-button>
                        }
                      </div>
                    </div>
                  }
                </div>
              </div>
            }
          </div>
        </app-ui-bottom-sheet>
      }

      <!-- Bottom Sheet: Invite Picker (Group / Individual) -->
      @if (showInvitePicker()) {
        <app-ui-bottom-sheet
          title="Escolher Convidados"
          subtitle="Por grupo ou individual"
          size="md"
          [zIndex]="70"
          (closed)="showInvitePicker.set(false)"
        >
          <div class="space-y-4 text-xs">
            @if (availableGroups().length > 0) {
              <div class="space-y-1.5">
                <span class="font-bold text-slate-700 dark:text-slate-200 block">Selecionar por grupo / célula</span>
                <div class="flex flex-wrap gap-1.5">
                  @for (g of availableGroups(); track g) {
                    <app-ui-chip [active]="false" tone="indigo" icon="users" (clicked)="selectGroupInPicker(g)">
                      + {{ g }}
                    </app-ui-chip>
                  }
                </div>
              </div>
            }

            <div class="lj-field">
              <input id="invSearch" type="text" [formControl]="inviteSearchControl" placeholder=" " class="lj-field-input" />
              <label for="invSearch" class="lj-field-label">Buscar jovem</label>
            </div>

            <div class="max-h-64 overflow-y-auto space-y-1.5 pr-1">
              @for (y of pickerYouths(); track y.id) {
                @let alreadyInvited = alreadyInvitedSet().has(y.id);
                @let picked = pickerSelectedIds().has(y.id);
                <button
                  type="button"
                  [disabled]="alreadyInvited"
                  (click)="togglePickerYouth(y.id)"
                  class="w-full min-h-[48px] p-3 rounded-2xl border flex items-center justify-between gap-2 text-left transition cursor-pointer disabled:opacity-50 disabled:cursor-default"
                  [class]="picked || alreadyInvited
                    ? 'bg-[#6D5DFB]/10 border-[#6D5DFB]/40 text-slate-900 dark:text-white'
                    : 'bg-slate-50 dark:bg-white/[0.03] border-slate-200/70 dark:border-white/[0.06] text-slate-700 dark:text-slate-200'"
                >
                  <div class="flex items-center gap-2.5 min-w-0 flex-1">
                    <app-ui-avatar [name]="y.name" size="sm" tone="indigo" />
                    <div class="min-w-0 flex-1">
                      <div class="font-bold text-sm break-words line-clamp-2">{{ y.name }}</div>
                      <div class="text-xs text-slate-500 dark:text-slate-400 break-words">{{ y.cellGroup }}</div>
                    </div>
                  </div>
                  @if (alreadyInvited) {
                    <span class="text-xs font-bold text-[#22C55E] shrink-0">Já convidado</span>
                  } @else {
                    <app-ui-icon [name]="picked ? 'check-square' : 'square'" [size]="20" [iconClass]="picked ? 'text-[#6D5DFB]' : 'text-slate-400'" />
                  }
                </button>
              }
            </div>
          </div>

          <div sheet-footer class="flex gap-2.5">
            <app-ui-button variant="secondary" size="md" [fullWidth]="true" (clicked)="showInvitePicker.set(false)">
              Cancelar
            </app-ui-button>
            <app-ui-button
              variant="primary"
              size="md"
              [fullWidth]="true"
              [disabled]="pickerSelectedIds().size === 0"
              [loading]="savingInvites()"
              (clicked)="confirmPickerInvites()"
            >
              Convidar ({{ pickerSelectedIds().size }})
            </app-ui-button>
          </div>
        </app-ui-bottom-sheet>
      }

      <!-- Bottom Sheet: Personal Note ({recado}) -->
      @if (editingNoteTarget(); as noteTarget) {
        <app-ui-bottom-sheet
          [title]="noteTarget.youthName"
          subtitle="Recado Pessoal ({recado})"
          size="sm"
          [zIndex]="75"
          (closed)="editingNoteTarget.set(null)"
        >
          <div class="space-y-3">
            <p class="text-xs text-slate-500 dark:text-slate-400">
              Este recado entra automaticamente no lugar de <code class="font-mono text-[#6D5DFB]">&#123;recado&#125;</code> quando você enviar mensagens para este jovem.
            </p>
            <div class="lj-field">
              <textarea id="invNoteTxt" [formControl]="personalNoteControl" rows="3" placeholder=" " class="lj-field-input min-h-[96px]"></textarea>
              <label for="invNoteTxt" class="lj-field-label">Recado para {{ noteTarget.youthName }}</label>
            </div>
          </div>

          <div sheet-footer class="flex gap-2.5">
            <app-ui-button variant="secondary" size="md" [fullWidth]="true" (clicked)="editingNoteTarget.set(null)">
              Cancelar
            </app-ui-button>
            <app-ui-button variant="primary" size="md" [fullWidth]="true" (clicked)="savePersonalNote()">
              Salvar recado
            </app-ui-button>
          </div>
        </app-ui-bottom-sheet>
      }

      <!-- Bottom Sheet: Delete Event Confirmation -->
      @if (eventToDelete(); as target) {
        <app-ui-bottom-sheet
          title="Excluir evento?"
          subtitle="Ação irreversível"
          size="sm"
          [zIndex]="80"
          (closed)="eventToDelete.set(null)"
        >
          <p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Isso removerá <strong>{{ target.title }}</strong>, a lista de convidados e modelos exclusivos deste evento.
          </p>

          <div sheet-footer class="flex gap-2.5">
            <app-ui-button variant="secondary" size="md" [fullWidth]="true" (clicked)="eventToDelete.set(null)">
              Cancelar
            </app-ui-button>
            <app-ui-button variant="danger" size="md" [fullWidth]="true" (clicked)="confirmDeleteEvent()">
              Excluir definitivamente
            </app-ui-button>
          </div>
        </app-ui-bottom-sheet>
      }
    </div>

    <!-- Dedicated Print View for Guest List -->
    @if (selectedEvent(); as printEv) {
      <div class="hidden print:block p-6 text-black bg-white space-y-4">
        <div class="border-b pb-3">
          <h1 class="text-2xl font-bold">{{ printEv.title }}</h1>
          <p class="text-sm">
            {{ printEv.event_type }} · {{ formatDateBr(printEv.event_date) }}
            @if (printEv.start_time) { · {{ printEv.start_time }} }
            @if (printEv.location) { · Local: {{ printEv.location }} }
          </p>
        </div>
        <table class="w-full text-left text-xs border-collapse">
          <thead>
            <tr class="border-b font-bold">
              <th class="py-2 pr-3">#</th>
              <th class="py-2 pr-3">Nome</th>
              <th class="py-2 pr-3">Grupo</th>
              <th class="py-2 pr-3">Resposta</th>
              @if (printEv.requires_authorization) {
                <th class="py-2 pr-3">Autorização</th>
              }
              @if (printEv.price_per_person > 0) {
                <th class="py-2">Pagamento</th>
              }
            </tr>
          </thead>
          <tbody>
            @for (row of currentEventGuestRows(); track row.invite.id; let idx = $index) {
              <tr class="border-b">
                <td class="py-1.5 pr-3">{{ idx + 1 }}</td>
                <td class="py-1.5 pr-3 font-medium">{{ row.youth ? row.youth.name : 'Jovem removido' }}</td>
                <td class="py-1.5 pr-3">{{ row.youth?.cellGroup || '-' }}</td>
                <td class="py-1.5 pr-3">{{ rsvpLabel(row.invite.rsvp) }}</td>
                @if (printEv.requires_authorization) {
                  <td class="py-1.5 pr-3">{{ row.invite.authorization_ok ? 'OK' : 'Pendente' }}</td>
                }
                @if (printEv.price_per_person > 0) {
                  <td class="py-1.5">{{ row.payment.status === 'pago' ? 'Pago' : 'Pendente' }}</td>
                }
              </tr>
            }
          </tbody>
        </table>
      </div>
    }
  `
})
export class EventosComponent implements OnDestroy {
  private eventsService = inject(EventsService);
  private liderService = inject(LiderJovemService);
  private supabaseService = inject(SupabaseService);
  private toastService = inject(ToastService);
  private confetti = inject(ConfettiService);

  private invitesChannel: RealtimeChannel | null = null;
  private invitesPollTimer: ReturnType<typeof setInterval> | null = null;
  private realtimeTimeoutTimer: ReturnType<typeof setTimeout> | null = null;
  private subscribedEventId: string | null = null;

  templateTextareaRef = viewChild<ElementRef<HTMLTextAreaElement>>('templateTextarea');

  canEdit = this.eventsService.canEdit;
  isAdmin = this.eventsService.isAdmin;

  readonly eventTypes: AgendaEventType[] = AGENDA_EVENT_TYPES;
  readonly eventStatuses: AgendaEventStatus[] = AGENDA_EVENT_STATUSES;
  readonly templateTypes = MESSAGE_TEMPLATE_TYPES;
  readonly placeholders = MESSAGE_PLACEHOLDERS;
  readonly rsvpOptions: { key: InviteRsvpStatus; label: string; activeClass: string }[] = [
    { key: 'convidado', label: 'Convidado', activeClass: 'bg-amber-500 text-slate-950' },
    { key: 'confirmado', label: 'Confirmado', activeClass: 'bg-[#22C55E] text-white' },
    { key: 'talvez', label: 'Talvez', activeClass: 'bg-sky-500 text-white' },
    { key: 'nao_vai', label: 'Não vai', activeClass: 'bg-[#EF4444] text-white' }
  ];

  listFilter = signal<EventListFilter>('abertos');
  showEventFormModal = signal(false);
  editingEventId = signal<string | null>(null);
  editingEventHasFinBox = signal(false);
  saving = signal(false);
  creatingFinBox = signal(false);
  reopening = signal(false);

  selectedEventId = signal<string | null>(null);
  detailTab = signal<EventDetailTab>('convidados');
  guestFilter = signal<GuestFilter>('todos');
  panelRsvpFilter = signal<'todos' | InviteRsvpStatus>('confirmado');
  openingAttendance = signal(false);
  eventToDelete = signal<AgendaEvent | null>(null);

  // Shirt sizes editor state inside Event Form
  formShirtSizes = signal<string[]>([...DEFAULT_SHIRT_SIZES]);
  customShirtSizeControl = new FormControl('', { nonNullable: true });

  // Fresh Supabase event_invites state & Realtime status for the open event screen
  eventInvitesFromDb = signal<EventInvite[]>([]);
  invitesLoading = signal(false);
  invitesError = signal<string | null>(null);
  updatingInviteId = signal<string | null>(null);
  realtimeState = signal<'connecting' | 'subscribed' | 'error'>('connecting');

  // Invite picker modal
  showInvitePicker = signal(false);
  pickerEventId = signal<string | null>(null);
  inviteSearchControl = new FormControl('', { nonNullable: true });
  inviteSearchText = signal('');
  pickerSelectedIds = signal<Set<string>>(new Set());
  savingInvites = signal(false);

  // Personal note modal
  editingNoteTarget = signal<{ inviteId: string; youthName: string } | null>(null);
  personalNoteControl = new FormControl('', { nonNullable: true });

  // Messaging & Queue state
  selectedTemplateId = signal<string>('');
  previewYouthId = signal<string | null>(null);
  templateTextSignal = signal<string>('');
  savingTemplate = signal(false);
  queueFilter = signal<QueueFilter>('todos');
  queueIndex = signal<number>(0);
  pendingSentInviteId = signal<string | null>(null);
  clipboardFallbackText = signal<string | null>(null);

  eventForm = new FormGroup({
    title: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    event_type: new FormControl<AgendaEventType>('Passeio', { nonNullable: true }),
    event_date: new FormControl(new Date().toISOString().split('T')[0], { nonNullable: true, validators: [Validators.required] }),
    start_time: new FormControl('19:00', { nonNullable: true }),
    end_time: new FormControl('22:00', { nonNullable: true }),
    location: new FormControl('', { nonNullable: true }),
    meeting_point: new FormControl('', { nonNullable: true }),
    price_per_person: new FormControl(0, { nonNullable: true }),
    payment_deadline: new FormControl('', { nonNullable: true }),
    what_to_bring: new FormControl('', { nonNullable: true }),
    description: new FormControl('', { nonNullable: true }),
    requires_authorization: new FormControl(false, { nonNullable: true }),
    max_capacity: new FormControl<number | null>(null),
    status: new FormControl<AgendaEventStatus>('Planejado', { nonNullable: true }),
    registration_status: new FormControl<'aberto' | 'encerrado'>('aberto', { nonNullable: true }),
    has_shirt: new FormControl(false, { nonNullable: true }),
    shirt_price: new FormControl(0, { nonNullable: true }),
    shirt_deadline: new FormControl('', { nonNullable: true }),
    create_fin_box: new FormControl(false, { nonNullable: true })
  });

  templateForm = new FormGroup({
    template_type: new FormControl<MessageTemplateType>('convite', { nonNullable: true }),
    title: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    content: new FormControl('', { nonNullable: true, validators: [Validators.required] })
  });

  constructor() {
    this.inviteSearchControl.valueChanges.subscribe(v => this.inviteSearchText.set(v));
    this.templateForm.controls.content.valueChanges.subscribe(v => this.templateTextSignal.set(v));

    effect(() => {
      const req = this.eventsService.requestedEventAction();
      if (!req) return;
      const ev = this.eventsService.events().find(e => e.id === req.eventId);
      if (ev) {
        this.openEventDetail(ev, req.tab || 'mensagens', req.templateType, req.queueFilter);
        this.eventsService.clearRequestedAction();
      }
    });
  }

  ngOnDestroy() {
    this.teardownEventRealtime();
  }

  isClosed(ev: AgendaEvent): boolean {
    return this.eventsService.isEventClosed(ev);
  }

  allPresetShirtSizes = computed(() => {
    const merged = new Set([...DEFAULT_SHIRT_SIZES, ...this.formShirtSizes()]);
    return Array.from(merged);
  });

  counts = computed(() => {
    const all = this.eventsService.events();
    let abertos = 0;
    let encerrados = 0;
    let cancelados = 0;
    for (const e of all) {
      if (e.status === 'Cancelado') cancelados += 1;
      else if (this.eventsService.isEventClosed(e)) encerrados += 1;
      else abertos += 1;
    }
    return { abertos, encerrados, cancelados };
  });

  upcomingEventsCount = computed(() => this.eventsService.upcomingEvents().length);

  filteredEvents = computed(() => {
    const f = this.listFilter();
    const list = this.eventsService.events().filter(e => {
      if (f === 'cancelados') return e.status === 'Cancelado';
      if (f === 'encerrados') return e.status !== 'Cancelado' && this.eventsService.isEventClosed(e);
      return e.status !== 'Cancelado' && !this.eventsService.isEventClosed(e);
    });
    return [...list].sort((a, b) => (a.event_date || '9999').localeCompare(b.event_date || '9999'));
  });

  selectedEvent = computed(() => {
    const id = this.selectedEventId();
    if (!id) return null;
    return this.eventsService.events().find(e => e.id === id) || null;
  });

  currentEventInvites = computed(() => {
    const ev = this.selectedEvent();
    if (!ev) return [];
    const dbRows = this.eventInvitesFromDb().filter(i => i.event_id === ev.id);
    return dbRows.length > 0 || !this.invitesLoading()
      ? dbRows
      : this.eventsService.getInvitesForEvent(ev.id);
  });

  currentEventAttendanceSummary = computed(() => {
    const ev = this.selectedEvent();
    if (!ev) return { hasMeeting: false, meetingName: '', presentNames: [] as string[] };
    const meeting = this.liderService.meetings().find(m => m.agenda_event_id === ev.id);
    if (!meeting) return { hasMeeting: false, meetingName: '', presentNames: [] as string[] };
    const youthMap = new Map(this.liderService.youths().map(y => [y.id, y.name]));
    const presentNames = this.liderService.attendance()
      .filter(a => a.meetingId === meeting.id && a.present)
      .map(a => youthMap.get(a.youthId) || 'Jovem')
      .sort((a, b) => a.localeCompare(b));
    return { hasMeeting: true, meetingName: meeting.name, presentNames };
  });

  shirtOrdersRows = computed(() => {
    return this.currentEventGuestRows().filter(
      r => Boolean(r.invite.shirt_size) || r.invite.rsvp === 'confirmado'
    );
  });

  shirtStats = computed(() => {
    const ev = this.selectedEvent();
    const rows = this.currentEventGuestRows().filter(r => Boolean(r.invite.shirt_size) && r.invite.rsvp !== 'nao_vai');
    const unitPrice = Number(ev?.shirt_price || 0);
    const bySizeMap = new Map<string, number>();
    let totalPieces = 0;
    let totalAmount = 0;
    let paidAmount = 0;
    let pickedUpCount = 0;

    for (const r of rows) {
      const sz = r.invite.shirt_size!;
      const qty = Math.max(1, Number(r.invite.shirt_qty || 1));
      const rowVal = unitPrice * qty;
      totalPieces += qty;
      totalAmount += rowVal;
      if (r.invite.shirt_paid) paidAmount += rowVal;
      if (r.invite.shirt_picked_up) pickedUpCount += 1;
      bySizeMap.set(sz, (bySizeMap.get(sz) || 0) + qty);
    }

    const orderRef = ev?.shirt_sizes?.length ? ev.shirt_sizes : DEFAULT_SHIRT_SIZES;
    const bySizeList = Array.from(bySizeMap.entries())
      .map(([size, count]) => ({ size, count }))
      .sort((a, b) => {
        const ia = orderRef.indexOf(a.size);
        const ib = orderRef.indexOf(b.size);
        if (ia !== -1 && ib !== -1) return ia - ib;
        if (ia !== -1) return -1;
        if (ib !== -1) return 1;
        return a.size.localeCompare(b.size);
      });

    return {
      ordersCount: rows.length,
      totalPieces,
      totalAmount,
      paidAmount,
      pendingAmount: Math.max(0, totalAmount - paidAmount),
      pickedUpCount,
      bySizeList
    };
  });

  guestRsvpCounts = computed(() => {
    const list = this.currentEventInvites();
    return {
      todos: list.length,
      confirmado: list.filter(i => i.rsvp === 'confirmado').length,
      convidado: list.filter(i => i.rsvp === 'convidado').length,
      talvez: list.filter(i => i.rsvp === 'talvez').length,
      nao_vai: list.filter(i => i.rsvp === 'nao_vai').length
    };
  });

  currentEventGuestRows = computed(() => {
    const ev = this.selectedEvent();
    if (!ev) return [];
    const youthMap = new Map(this.liderService.youths().map(y => [y.id, y]));
    return this.currentEventInvites()
      .map(invite => ({
        invite,
        youth: youthMap.get(invite.youth_id) || null,
        payment: this.eventsService.getYouthPaymentInfo(ev, invite.youth_id)
      }))
      .sort((a, b) => (a.youth?.name || '').localeCompare(b.youth?.name || ''));
  });

  filteredInvites = computed(() => {
    const f = this.guestFilter();
    const ev = this.selectedEvent();
    return this.currentEventGuestRows().filter(row => {
      if (f === 'todos') return true;
      if (f === 'faltam_autorizacao') {
        return Boolean(ev?.requires_authorization) && !row.invite.authorization_ok && row.invite.rsvp !== 'nao_vai';
      }
      return row.invite.rsvp === f;
    });
  });

  panelFilteredInvites = computed(() => {
    const f = this.panelRsvpFilter();
    const rows = this.currentEventGuestRows().filter(row => f === 'todos' || row.invite.rsvp === f);
    return [...rows].sort((a, b) => {
      const ta = a.invite.rsvp_at ? new Date(a.invite.rsvp_at).getTime() : 0;
      const tb = b.invite.rsvp_at ? new Date(b.invite.rsvp_at).getTime() : 0;
      if (ta !== tb) return tb - ta;
      return (a.youth?.name || '').localeCompare(b.youth?.name || '');
    });
  });

  currentEventTemplates = computed(() => {
    const ev = this.selectedEvent();
    if (!ev) return [];
    return this.eventsService.getTemplatesForEvent(ev.id);
  });

  livePreviewText = computed(() => {
    const ev = this.selectedEvent();
    if (!ev) return '';
    const invites = this.currentEventInvites();
    const pId = this.previewYouthId() || invites[0]?.youth_id || null;
    const youth = pId ? this.liderService.youths().find(y => y.id === pId) || null : null;
    const invite = pId ? invites.find(i => i.youth_id === pId) || null : null;
    return this.eventsService.renderMessage(this.templateTextSignal(), ev, youth, invite);
  });

  queueEntries = computed(() => {
    const ev = this.selectedEvent();
    if (!ev) return [];
    const qFilter = this.queueFilter();
    const tplText = this.templateTextSignal();

    return this.currentEventGuestRows()
      .filter((row): row is { invite: EventInvite; youth: Youth; payment: ReturnType<EventsService['getYouthPaymentInfo']> } => Boolean(row.youth))
      .filter(row => {
        if (qFilter === 'nao_respondeu') return row.invite.rsvp === 'convidado';
        if (qFilter === 'nao_pagou') return row.payment.status !== 'pago' && row.payment.status !== 'gratuito' && row.invite.rsvp !== 'nao_vai';
        if (qFilter === 'confirmados') return row.invite.rsvp === 'confirmado';
        return true;
      })
      .map(row => {
        const renderedMessage = this.eventsService.renderMessage(tplText, ev, row.youth, row.invite);
        return {
          ...row,
          renderedMessage,
          whatsappUrl: this.eventsService.buildWhatsAppUrl(row.youth.whatsapp, renderedMessage)
        };
      });
  });

  queueComplete = computed(() => {
    const entries = this.queueEntries();
    return entries.length > 0 && this.queueIndex() >= entries.length;
  });

  clampedQueueIndex = computed(() => {
    const entries = this.queueEntries();
    if (entries.length === 0) return 0;
    return Math.min(this.queueIndex(), entries.length - 1);
  });

  currentQueueItem = computed(() => {
    const entries = this.queueEntries();
    if (entries.length === 0 || this.queueIndex() >= entries.length) return null;
    return entries[this.queueIndex()];
  });

  // Invite picker helpers
  availableGroups = computed(() => {
    const set = new Set(this.liderService.activeYouths().map(y => y.cellGroup).filter(Boolean));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  });

  alreadyInvitedSet = computed(() => {
    const evId = this.pickerEventId();
    if (!evId) return new Set<string>();
    return new Set(this.eventsService.getInvitesForEvent(evId).map(i => i.youth_id));
  });

  pickerYouths = computed(() => {
    const q = this.inviteSearchText().toLowerCase().trim();
    return this.liderService.activeYouths()
      .filter(y => !q || y.name.toLowerCase().includes(q) || y.cellGroup.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name));
  });

  getStats(ev: AgendaEvent) {
    return this.eventsService.getEventStats(ev);
  }

  formatDateBr(dateStr: string): string {
    return this.eventsService.formatDateBr(dateStr);
  }

  getDateBadgeParts(dateStr: string): { day: string; month: string } {
    if (!dateStr || !dateStr.includes('-')) return { day: '--', month: '---' };
    const [, m, d] = dateStr.split('-');
    const months = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
    const mIdx = Math.max(0, Math.min(11, Number(m) - 1));
    return { day: (d || '--').padStart(2, '0'), month: months[mIdx] || '---' };
  }

  formatCountdown(days: number): string {
    if (days === 0) return 'Hoje!';
    if (days === 1) return 'Amanhã';
    if (days > 1) return `Faltam ${days} dias`;
    const ago = Math.abs(days);
    return ago === 1 ? 'Há 1 dia' : `Há ${ago} dias`;
  }

  statusPillClass(status: AgendaEventStatus): string {
    const base = 'px-2 py-0.5 rounded-full text-[10px] font-bold';
    switch (status) {
      case 'Confirmado': return `${base} bg-[#22C55E]/15 text-[#22C55E]`;
      case 'Realizado': return `${base} bg-sky-500/15 text-sky-600 dark:text-sky-300`;
      case 'Cancelado': return `${base} bg-[#EF4444]/15 text-[#EF4444]`;
      default: return `${base} bg-amber-500/15 text-amber-700 dark:text-amber-300`;
    }
  }

  rsvpLabel(status: InviteRsvpStatus): string {
    switch (status) {
      case 'confirmado': return 'Confirmado';
      case 'talvez': return 'Talvez';
      case 'nao_vai': return 'Não vai';
      default: return 'Convidado';
    }
  }

  rsvpBadgeClass(status: InviteRsvpStatus): string {
    switch (status) {
      case 'confirmado': return 'font-bold text-[#22C55E]';
      case 'talvez': return 'font-bold text-sky-600 dark:text-sky-400';
      case 'nao_vai': return 'font-bold text-[#EF4444]';
      default: return 'font-bold text-amber-700 dark:text-amber-300';
    }
  }

  rsvpPillClass(status: InviteRsvpStatus): string {
    const base = 'inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0';
    switch (status) {
      case 'confirmado': return `${base} bg-[#22C55E]/15 text-emerald-700 dark:text-emerald-300`;
      case 'talvez': return `${base} bg-sky-500/15 text-sky-700 dark:text-sky-300`;
      case 'nao_vai': return `${base} bg-[#EF4444]/15 text-rose-700 dark:text-rose-300`;
      default: return `${base} bg-amber-500/15 text-amber-800 dark:text-amber-300`;
    }
  }

  async copyConfirmLink(inv: EventInvite) {
    const url = this.eventsService.buildConfirmUrl(inv);
    if (!url) return;
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(url);
        this.toastService.success('Link de confirmação copiado!');
        return;
      } catch {
        // Fallback below
      }
    }
    this.clipboardFallbackText.set(url);
  }

  remindNonResponders(ev: AgendaEvent) {
    this.openEventDetail(ev, 'mensagens', 'lembrete', 'nao_respondeu');
  }

  async openEventAttendance(ev: AgendaEvent) {
    const existing = this.liderService.meetings().find(m => m.agenda_event_id === ev.id);
    if (existing) {
      this.liderService.requestOpenMeeting(existing.id);
      this.closeDetailModal();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('navigate-tab', { detail: 'chamada' }));
      }
      return;
    }

    if (!this.canEdit()) {
      this.toastService.info('Nenhuma chamada criada para este evento ainda.');
      return;
    }

    this.openingAttendance.set(true);
    try {
      const todayStr = new Date().toISOString().split('T')[0];
      const meetingId = await this.liderService.addMeeting({
        name: ev.title,
        date: ev.event_date || todayStr,
        type: 'evento',
        agenda_event_id: ev.id
      });
      this.liderService.requestOpenMeeting(meetingId);
      this.closeDetailModal();
      this.toastService.success('Chamada do evento criada!');
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('navigate-tab', { detail: 'chamada' }));
      }
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.toastService.error(err.message || 'Erro ao abrir chamada do evento.');
    } finally {
      this.openingAttendance.set(false);
    }
  }

  getYouthName(youthId: string): string {
    return this.liderService.youths().find(y => y.id === youthId)?.name || 'Jovem';
  }

  emptyTitle(): string {
    const f = this.listFilter();
    if (f === 'encerrados') return 'Nenhum evento encerrado';
    if (f === 'cancelados') return 'Nenhum evento cancelado';
    return 'Nenhum evento aberto cadastrado';
  }

  emptyDescription(): string {
    const f = this.listFilter();
    if (f === 'abertos') {
      return 'Organize retiros, passeios, cinemas e cultos especiais com lista de presença, camisetas e disparo no WhatsApp.';
    }
    return 'Os eventos com este status aparecerão aqui automaticamente.';
  }

  getAvailableShirtSizes(ev: AgendaEvent): string[] {
    return ev.shirt_sizes && ev.shirt_sizes.length > 0 ? ev.shirt_sizes : DEFAULT_SHIRT_SIZES;
  }

  toggleFormRegistrationStatus() {
    const cur = this.eventForm.controls.registration_status.value;
    this.eventForm.controls.registration_status.setValue(cur === 'aberto' ? 'encerrado' : 'aberto');
  }

  toggleFormShirtSize(size: string) {
    const current = this.formShirtSizes();
    if (current.includes(size)) {
      if (current.length <= 1) return;
      this.formShirtSizes.set(current.filter(s => s !== size));
    } else {
      this.formShirtSizes.set([...current, size]);
    }
  }

  addCustomFormShirtSize() {
    const val = this.customShirtSizeControl.value.trim().toUpperCase();
    if (!val) return;
    if (!this.formShirtSizes().includes(val)) {
      this.formShirtSizes.update(list => [...list, val]);
    }
    this.customShirtSizeControl.setValue('');
  }

  // --- Create / Edit Event Modal ---
  openCreateEventModal() {
    if (!this.canEdit()) return;
    this.editingEventId.set(null);
    this.editingEventHasFinBox.set(false);
    this.formShirtSizes.set([...DEFAULT_SHIRT_SIZES]);
    this.customShirtSizeControl.setValue('');
    this.eventForm.reset({
      title: '',
      event_type: 'Passeio',
      event_date: new Date().toISOString().split('T')[0],
      start_time: '19:00',
      end_time: '22:00',
      location: '',
      meeting_point: '',
      price_per_person: 0,
      payment_deadline: '',
      what_to_bring: '',
      description: '',
      requires_authorization: false,
      max_capacity: null,
      status: 'Planejado',
      registration_status: 'aberto',
      has_shirt: false,
      shirt_price: 0,
      shirt_deadline: '',
      create_fin_box: false
    });
    this.showEventFormModal.set(true);
  }

  openEditEventModal(ev: AgendaEvent) {
    if (!this.canEdit() || this.isClosed(ev)) return;
    this.editingEventId.set(ev.id);
    this.editingEventHasFinBox.set(Boolean(ev.fin_event_id));
    this.formShirtSizes.set(ev.shirt_sizes?.length ? [...ev.shirt_sizes] : [...DEFAULT_SHIRT_SIZES]);
    this.customShirtSizeControl.setValue('');
    this.eventForm.reset({
      title: ev.title,
      event_type: ev.event_type,
      event_date: ev.event_date,
      start_time: ev.start_time,
      end_time: ev.end_time,
      location: ev.location,
      meeting_point: ev.meeting_point,
      price_per_person: ev.price_per_person,
      payment_deadline: ev.payment_deadline,
      what_to_bring: ev.what_to_bring,
      description: ev.description,
      requires_authorization: ev.requires_authorization,
      max_capacity: ev.max_capacity,
      status: ev.status,
      registration_status: ev.registration_status === 'encerrado' ? 'encerrado' : 'aberto',
      has_shirt: Boolean(ev.has_shirt),
      shirt_price: Number(ev.shirt_price) || 0,
      shirt_deadline: ev.shirt_deadline || '',
      create_fin_box: false
    });
    this.showEventFormModal.set(true);
  }

  closeEventFormModal() {
    this.showEventFormModal.set(false);
    this.editingEventId.set(null);
  }

  async saveEvent() {
    const v = this.eventForm.getRawValue();
    if (this.eventForm.invalid || !v.title.trim() || !v.event_date) {
      this.toastService.error('Informe pelo menos o título e a data do evento.');
      return;
    }
    this.saving.set(true);
    try {
      const editId = this.editingEventId();
      const rawCap = v.max_capacity !== null && String(v.max_capacity).trim() !== '' ? Number(v.max_capacity) : null;
      const capVal = rawCap && Number.isFinite(rawCap) && rawCap > 0 ? Math.floor(rawCap) : null;
      const shirtSizes = this.formShirtSizes();

      if (editId) {
        await this.eventsService.updateEvent(editId, {
          title: v.title,
          event_type: v.event_type,
          event_date: v.event_date,
          start_time: v.start_time,
          end_time: v.end_time,
          location: v.location,
          meeting_point: v.meeting_point,
          price_per_person: Math.max(0, Number(v.price_per_person) || 0),
          payment_deadline: v.payment_deadline,
          what_to_bring: v.what_to_bring,
          description: v.description,
          requires_authorization: v.requires_authorization,
          max_capacity: capVal,
          status: v.status,
          registration_status: v.registration_status,
          has_shirt: v.has_shirt,
          shirt_price: v.has_shirt ? Math.max(0, Number(v.shirt_price) || 0) : 0,
          shirt_deadline: v.has_shirt ? v.shirt_deadline : '',
          shirt_sizes: shirtSizes
        });
        if (v.create_fin_box && !this.editingEventHasFinBox()) {
          try {
            await this.eventsService.createFinancialBoxForEvent(editId);
          } catch (finErr: unknown) {
            const err = finErr as { message?: string };
            this.closeEventFormModal();
            this.toastService.info(`Evento atualizado, mas o caixa financeiro não foi vinculado: ${err.message || 'verifique o módulo Financeiro.'}`);
            return;
          }
        }
        this.closeEventFormModal();
        this.toastService.success('Evento atualizado!');
      } else {
        const created = await this.eventsService.createEvent({
          title: v.title,
          event_type: v.event_type,
          event_date: v.event_date,
          start_time: v.start_time,
          end_time: v.end_time,
          location: v.location,
          meeting_point: v.meeting_point,
          price_per_person: Math.max(0, Number(v.price_per_person) || 0),
          payment_deadline: v.payment_deadline,
          what_to_bring: v.what_to_bring,
          description: v.description,
          requires_authorization: v.requires_authorization,
          max_capacity: capVal,
          status: v.status,
          registration_status: v.registration_status,
          has_shirt: v.has_shirt,
          shirt_price: v.has_shirt ? Math.max(0, Number(v.shirt_price) || 0) : 0,
          shirt_deadline: v.has_shirt ? v.shirt_deadline : '',
          shirt_sizes: shirtSizes,
          fin_event_id: null
        });
        let finBoxWarning: string | null = null;
        if (v.create_fin_box) {
          try {
            await this.eventsService.createFinancialBoxForEvent(created.id);
          } catch (finErr: unknown) {
            const err = finErr as { message?: string };
            finBoxWarning = err.message || 'Erro ao vincular caixa financeiro.';
          }
        }
        this.closeEventFormModal();
        if (finBoxWarning) {
          this.toastService.info(`Evento criado, mas sem caixa financeiro: ${finBoxWarning}`);
        } else {
          this.toastService.success('Evento criado!');
        }
        this.openEventDetail(created, 'convidados');
      }
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.toastService.error(err.message || 'Erro ao salvar evento.');
    } finally {
      this.saving.set(false);
    }
  }

  async reopenEvent(ev: AgendaEvent) {
    if (!this.isAdmin() || this.reopening()) return;
    this.reopening.set(true);
    try {
      await this.eventsService.reopenEvent(ev.id);
      this.toastService.success('Evento reaberto por mais 1 dia!');
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.toastService.error(err.message || 'Não foi possível reabrir o evento.');
    } finally {
      this.reopening.set(false);
    }
  }

  // --- Event Detail & Live Supabase Sync ---
  openEventDetail(
    ev: AgendaEvent,
    tab: EventDetailTab = 'convidados',
    preferredTemplateType?: MessageTemplateType,
    preferredQueueFilter?: QueueFilter
  ) {
    this.selectedEventId.set(ev.id);
    this.detailTab.set(tab);
    this.guestFilter.set('todos');
    this.panelRsvpFilter.set('confirmado');
    this.queueFilter.set(preferredQueueFilter || 'todos');
    this.clipboardFallbackText.set(null);
    this.queueIndex.set(0);
    this.pendingSentInviteId.set(null);
    this.invitesError.set(null);
    this.eventInvitesFromDb.set([]);

    const templates = this.eventsService.getTemplatesForEvent(ev.id);
    const chosen = preferredTemplateType
      ? templates.find(t => t.template_type === preferredTemplateType) || templates[0]
      : templates[0];
    if (chosen) {
      this.selectTemplate(chosen);
    }

    this.eventsService.setActiveDetailEventId(ev.id);
    void this.atualizarLista(ev.id);
    this.subscribeEventInvitesRealtime(ev.id);
  }

  selectDetailTab(tab: EventDetailTab, eventId: string) {
    this.detailTab.set(tab);
    if (tab === 'convidados' || tab === 'painel') {
      void this.atualizarLista(eventId, { silent: true });
    }
  }

  closeDetailModal() {
    this.teardownEventRealtime();
    this.selectedEventId.set(null);
    this.eventInvitesFromDb.set([]);
    this.invitesError.set(null);
    this.pendingSentInviteId.set(null);
  }

  async atualizarLista(eventId: string, opts?: { silent?: boolean }) {
    if (!eventId) return;
    if (!opts?.silent) {
      this.invitesLoading.set(true);
    }
    this.invitesError.set(null);
    try {
      const fresh = await this.eventsService.fetchInvitesForEvent(eventId);
      if (this.selectedEventId() === eventId) {
        this.eventInvitesFromDb.set(fresh);
      }
    } catch (e: unknown) {
      const msg = translateSupabaseError(e, 'Erro ao carregar convidados no Supabase.');
      if (this.selectedEventId() === eventId) {
        this.invitesError.set(msg);
      }
      if (!opts?.silent) {
        this.toastService.error(msg);
      }
    } finally {
      if (!opts?.silent) {
        this.invitesLoading.set(false);
      }
    }
  }

  private subscribeEventInvitesRealtime(eventId: string) {
    this.teardownEventRealtime();
    this.subscribedEventId = eventId;
    this.realtimeState.set('connecting');

    const supabase = this.supabaseService.getClient();
    if (!supabase || typeof window === 'undefined' || eventId.startsWith('ag_')) {
      this.realtimeState.set('error');
      this.startFallbackPolling(eventId);
      return;
    }

    try {
      const channel = supabase
        .channel('invites-' + eventId)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'event_invites',
            filter: 'event_id=eq.' + eventId
          },
          payload => {
            void this.handleEventRealtimeChange(
              eventId,
              payload as { eventType?: string; new?: Record<string, unknown>; old?: Record<string, unknown> }
            );
          }
        )
        .subscribe(status => {
          if (this.subscribedEventId !== eventId) return;
          if (status === 'SUBSCRIBED') {
            this.realtimeState.set('subscribed');
            if (this.realtimeTimeoutTimer) {
              clearTimeout(this.realtimeTimeoutTimer);
              this.realtimeTimeoutTimer = null;
            }
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
            this.realtimeState.set('error');
          }
        });

      this.invitesChannel = channel;

      // If Realtime does not connect within 6s, activate Plan B polling every 20s
      this.realtimeTimeoutTimer = setTimeout(() => {
        if (this.subscribedEventId === eventId && this.realtimeState() === 'connecting') {
          this.realtimeState.set('error');
        }
      }, 6000);

      this.startFallbackPolling(eventId);
    } catch {
      this.realtimeState.set('error');
      this.startFallbackPolling(eventId);
    }
  }

  private startFallbackPolling(eventId: string) {
    if (this.invitesPollTimer) {
      clearInterval(this.invitesPollTimer);
    }
    this.invitesPollTimer = setInterval(() => {
      if (this.selectedEventId() === eventId && this.realtimeState() !== 'subscribed') {
        void this.atualizarLista(eventId, { silent: true });
      }
    }, 20000);
  }

  private teardownEventRealtime() {
    this.subscribedEventId = null;
    this.eventsService.setActiveDetailEventId(null);

    if (this.realtimeTimeoutTimer) {
      clearTimeout(this.realtimeTimeoutTimer);
      this.realtimeTimeoutTimer = null;
    }
    if (this.invitesPollTimer) {
      clearInterval(this.invitesPollTimer);
      this.invitesPollTimer = null;
    }
    if (this.invitesChannel) {
      const supabase = this.supabaseService.getClient();
      if (supabase) {
        void supabase.removeChannel(this.invitesChannel);
      }
      this.invitesChannel = null;
    }
  }

  private async handleEventRealtimeChange(
    eventId: string,
    payload: { eventType?: string; new?: Record<string, unknown>; old?: Record<string, unknown> }
  ) {
    if (this.selectedEventId() !== eventId) return;

    const newRow = payload.new;
    const oldRow = payload.old;
    const inviteId = newRow?.['id'] ? String(newRow['id']) : '';
    const prevRow = inviteId ? this.currentEventInvites().find(i => i.id === inviteId) : undefined;
    const prevRaw = oldRow?.['rsvp'] ?? prevRow?.rsvp;
    const newRaw = newRow?.['rsvp'] ?? newRow?.['rsvp_status'] ?? newRow?.['status'];
    const youthId = newRow?.['youth_id'] ? String(newRow['youth_id']) : (prevRow?.youth_id || '');

    await this.atualizarLista(eventId, { silent: true });

    if (
      String(newRaw || '').trim().toLowerCase() === 'confirmado' &&
      String(prevRaw || '').trim().toLowerCase() !== 'confirmado' &&
      (!inviteId || !this.eventsService.wasRecentlyMutatedLocally(inviteId))
    ) {
      const nome = youthId ? this.getYouthName(youthId) : 'Jovem';
      this.toastService.success(`${nome} confirmou presença`);
    }
  }

  askDeleteEvent(ev: AgendaEvent) {
    if (!this.isAdmin()) return;
    this.eventToDelete.set(ev);
  }

  async confirmDeleteEvent() {
    const ev = this.eventToDelete();
    if (!ev || !this.isAdmin()) return;
    try {
      await this.eventsService.deleteEvent(ev.id);
      if (this.selectedEventId() === ev.id) {
        this.selectedEventId.set(null);
      }
      this.eventToDelete.set(null);
      this.toastService.success('Evento excluído!');
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.toastService.error(err.message || 'Erro ao excluir evento.');
    }
  }

  // --- Financial Box Link ---
  async createFinancialBox(eventId: string) {
    const ev = this.eventsService.events().find(e => e.id === eventId);
    if (!this.canEdit() || (ev && this.isClosed(ev))) return;
    this.creatingFinBox.set(true);
    try {
      await this.eventsService.createFinancialBoxForEvent(eventId);
      this.toastService.success('Caixa financeiro criado e cobranças geradas!');
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.toastService.error(err.message || 'Erro ao criar caixa financeiro.');
    } finally {
      this.creatingFinBox.set(false);
    }
  }

  goToFinanceModule() {
    this.closeDetailModal();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('navigate-tab', { detail: 'financeiro' }));
    }
  }

  async markInvitePaid(ev: AgendaEvent, youth: Youth) {
    if (!this.canEdit() || this.isClosed(ev) || !ev.fin_event_id) return;
    try {
      await this.liderService.updateYouthPayment(ev.fin_event_id, youth.id, Number(ev.price_per_person) || 0);
      this.toastService.success(`Pagamento de ${youth.name.split(' ')[0]} registrado!`);
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.toastService.error(err.message || 'Erro ao registrar pagamento.');
    }
  }

  // --- Invites & RSVP ---
  async inviteAllActive(eventId: string) {
    const ev = this.eventsService.events().find(e => e.id === eventId);
    if (!this.canEdit() || (ev && this.isClosed(ev))) return;
    const ids = this.liderService.activeYouths().map(y => y.id);
    if (ids.length === 0) {
      this.toastService.info('Nenhum jovem ativo cadastrado.');
      return;
    }
    try {
      const added = await this.eventsService.inviteYouths(eventId, ids);
      await this.atualizarLista(eventId, { silent: true });
      if (added === 0) {
        this.toastService.info('Todos os jovens ativos já estão na lista.');
      } else {
        this.toastService.success(`${added} jovem(ns) convidado(s)!`);
      }
    } catch (e: unknown) {
      const msg = translateSupabaseError(e, 'Erro ao convidar jovens.');
      this.toastService.error(msg);
    }
  }

  openInvitePickerModal(eventId: string) {
    const ev = this.eventsService.events().find(e => e.id === eventId);
    if (!this.canEdit() || (ev && this.isClosed(ev))) return;
    this.pickerEventId.set(eventId);
    this.inviteSearchControl.setValue('');
    this.pickerSelectedIds.set(new Set());
    this.showInvitePicker.set(true);
  }

  selectGroupInPicker(group: string) {
    const already = this.alreadyInvitedSet();
    const next = new Set(this.pickerSelectedIds());
    for (const y of this.liderService.activeYouths()) {
      if (y.cellGroup === group && !already.has(y.id)) {
        next.add(y.id);
      }
    }
    this.pickerSelectedIds.set(next);
  }

  togglePickerYouth(youthId: string) {
    const next = new Set(this.pickerSelectedIds());
    if (next.has(youthId)) next.delete(youthId);
    else next.add(youthId);
    this.pickerSelectedIds.set(next);
  }

  async confirmPickerInvites() {
    const evId = this.pickerEventId();
    const ids = Array.from(this.pickerSelectedIds());
    if (!evId || ids.length === 0) return;
    this.savingInvites.set(true);
    try {
      const count = await this.eventsService.inviteYouths(evId, ids);
      await this.atualizarLista(evId, { silent: true });
      this.showInvitePicker.set(false);
      this.toastService.success(`${count} convidado(s) adicionado(s)!`);
    } catch (e: unknown) {
      const msg = translateSupabaseError(e, 'Erro ao adicionar convidados.');
      this.toastService.error(msg);
    } finally {
      this.savingInvites.set(false);
    }
  }

  async updateInviteShirtSize(inv: EventInvite, rawSize: string) {
    const ev = this.selectedEvent();
    if (!this.canEdit() || (ev && this.isClosed(ev))) return;
    this.updatingInviteId.set(inv.id);
    try {
      await this.eventsService.updateInvite(inv.id, { shirt_size: rawSize || null });
      await this.atualizarLista(inv.event_id, { silent: true });
      this.toastService.success('Tamanho atualizado!');
    } catch (e: unknown) {
      const msg = translateSupabaseError(e, 'Erro ao atualizar tamanho da camiseta.');
      this.toastService.error(msg);
    } finally {
      this.updatingInviteId.set(null);
    }
  }

  async toggleShirtPaid(inv: EventInvite) {
    const ev = this.selectedEvent();
    if (!this.canEdit() || (ev && this.isClosed(ev))) return;
    this.updatingInviteId.set(inv.id);
    try {
      await this.eventsService.updateInvite(inv.id, { shirt_paid: !inv.shirt_paid });
      await this.atualizarLista(inv.event_id, { silent: true });
    } catch (e: unknown) {
      const msg = translateSupabaseError(e, 'Erro ao atualizar pagamento da camiseta.');
      this.toastService.error(msg);
    } finally {
      this.updatingInviteId.set(null);
    }
  }

  async toggleShirtPickedUp(inv: EventInvite) {
    const ev = this.selectedEvent();
    if (!this.canEdit() || (ev && this.isClosed(ev))) return;
    this.updatingInviteId.set(inv.id);
    try {
      await this.eventsService.updateInvite(inv.id, { shirt_picked_up: !inv.shirt_picked_up });
      await this.atualizarLista(inv.event_id, { silent: true });
    } catch (e: unknown) {
      const msg = translateSupabaseError(e, 'Erro ao atualizar retirada da camiseta.');
      this.toastService.error(msg);
    } finally {
      this.updatingInviteId.set(null);
    }
  }

  async shareShirtSummaryWhatsApp(ev: AgendaEvent) {
    const s = this.shirtStats();
    const rows = this.currentEventGuestRows().filter(r => Boolean(r.invite.shirt_size) && r.invite.rsvp !== 'nao_vai');
    const lines: string[] = [
      `👕 *Camisetas - ${ev.title}*`,
      `📦 Total de peças: *${s.totalPieces}*`,
      ''
    ];
    for (const item of s.bySizeList) {
      lines.push(`• ${item.size}: ${item.count}`);
    }
    if (ev.shirt_price && ev.shirt_price > 0) {
      lines.push(
        '',
        `💰 Total: ${this.eventsService.formatCurrency(s.totalAmount)}`,
        `✅ Pago: ${this.eventsService.formatCurrency(s.paidAmount)}`,
        `⏳ Pendente: ${this.eventsService.formatCurrency(s.pendingAmount)}`
      );
    }
    if (rows.length > 0) {
      lines.push('', '*Pedidos:*');
      for (const r of rows) {
        const paidTag = r.invite.shirt_paid ? 'Pago' : 'Pendente';
        const pickupTag = r.invite.shirt_picked_up ? ' · Retirou' : '';
        lines.push(`• ${r.youth?.name || 'Jovem'} — ${r.invite.shirt_size} (${r.invite.shirt_qty || 1}x) [${paidTag}${pickupTag}]`);
      }
    }
    const text = lines.join('\n');
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(text);
        this.toastService.success('Resumo por tamanho copiado!');
        return;
      } catch {
        // Fallback below
      }
    }
    this.clipboardFallbackText.set(text);
  }

  buildChargeShirtMessage(ev: AgendaEvent, youth: Youth, inv: EventInvite): string {
    const firstName = youth.name.split(' ')[0];
    const pix = this.liderService.pixSettings().pixKey || 'Solicite com a liderança';
    const qty = Math.max(1, inv.shirt_qty || 1);
    const amount = this.eventsService.formatCurrency((Number(ev.shirt_price) || 0) * qty);
    const size = inv.shirt_size || 'a definir';
    return `Oi, ${firstName}! Tudo bem? Passando sobre a camiseta do *${ev.title}*.\n👕 Tamanho: *${size}* (${qty}x)\n💰 Valor: *${amount}*\n📲 Chave Pix: ${pix}\nAssim que fizer o Pix, manda o comprovante aqui! 🙏`;
  }

  buildChargeShirtUrl(ev: AgendaEvent, youth: Youth, inv: EventInvite): string {
    return this.eventsService.buildWhatsAppUrl(youth.whatsapp, this.buildChargeShirtMessage(ev, youth, inv));
  }

  openChargeShirtsMessages(ev: AgendaEvent) {
    if (this.isClosed(ev)) return;
    this.detailTab.set('mensagens');
    this.selectedTemplateId.set('');
    this.templateForm.reset({
      template_type: 'cobranca',
      title: 'Cobrança de camiseta',
      content:
        'Oi, {nome}! Tudo bem? Passando sobre a camiseta do *{evento}*.\n👕 Tamanho: *{tamanho}*\n💰 Valor: {valor}\n📲 Chave Pix: {pix}\nAssim que pagar, manda o comprovante aqui! 🙏'
    });
    this.templateTextSignal.set(this.templateForm.controls.content.value);
    this.queueFilter.set('todos');
    this.queueIndex.set(0);
  }

  async setRsvp(inv: EventInvite, status: InviteRsvpStatus) {
    const ev = this.selectedEvent();
    if (!this.canEdit() || (ev && this.isClosed(ev))) return;
    this.updatingInviteId.set(inv.id);
    this.invitesError.set(null);
    try {
      await this.eventsService.updateInvite(inv.id, { rsvp: status });
      await this.atualizarLista(inv.event_id, { silent: true });
      if (status === 'confirmado') {
        this.confetti.burst(0.5, 0.35);
      }
    } catch (e: unknown) {
      const msg = translateSupabaseError(e, 'Erro ao atualizar confirmação no Supabase.');
      this.invitesError.set(msg);
      this.toastService.error(msg);
    } finally {
      this.updatingInviteId.set(null);
    }
  }

  async toggleAuthOk(inv: EventInvite) {
    const ev = this.selectedEvent();
    if (!this.canEdit() || (ev && this.isClosed(ev))) return;
    try {
      await this.eventsService.updateInvite(inv.id, { authorization_ok: !inv.authorization_ok });
      await this.atualizarLista(inv.event_id, { silent: true });
    } catch (e: unknown) {
      const msg = translateSupabaseError(e, 'Erro ao atualizar autorização.');
      this.toastService.error(msg);
    }
  }

  openPersonalNoteModal(inv: EventInvite, youthName: string) {
    const ev = this.selectedEvent();
    if (!this.canEdit() || (ev && this.isClosed(ev))) return;
    this.editingNoteTarget.set({ inviteId: inv.id, youthName });
    this.personalNoteControl.setValue(inv.note || '');
  }

  async savePersonalNote() {
    const target = this.editingNoteTarget();
    const ev = this.selectedEvent();
    if (!target || !this.canEdit() || (ev && this.isClosed(ev))) return;
    const evId = this.selectedEventId();
    try {
      await this.eventsService.updateInvite(target.inviteId, {
        note: this.personalNoteControl.value.trim()
      });
      if (evId) {
        await this.atualizarLista(evId, { silent: true });
      }
      this.editingNoteTarget.set(null);
      this.toastService.success('Recado pessoal salvo!');
    } catch (e: unknown) {
      const msg = translateSupabaseError(e, 'Erro ao salvar recado.');
      this.toastService.error(msg);
    }
  }

  async removeInvite(inviteId: string) {
    const ev = this.selectedEvent();
    if (!this.canEdit() || (ev && this.isClosed(ev))) return;
    const evId = this.selectedEventId();
    try {
      await this.eventsService.removeInvite(inviteId);
      if (evId) {
        await this.atualizarLista(evId, { silent: true });
      }
      this.toastService.success('Convidado removido.');
    } catch (e: unknown) {
      const msg = translateSupabaseError(e, 'Erro ao remover convidado.');
      this.toastService.error(msg);
    }
  }

  // --- Messaging & Queue ---
  selectTemplate(tpl: MessageTemplate) {
    this.selectedTemplateId.set(tpl.id);
    this.templateForm.reset({
      template_type: tpl.template_type,
      title: tpl.title,
      content: tpl.content
    });
    this.templateTextSignal.set(tpl.content);
  }

  createNewBlankTemplate(eventId: string) {
    this.selectedTemplateId.set('');
    this.templateForm.reset({
      template_type: 'personalizada',
      title: 'Nova mensagem personalizada',
      content: 'Oi, {nome}! Sobre o *{evento}* ({data}, às {hora} em {local}): '
    });
    this.templateTextSignal.set(this.templateForm.controls.content.value);
    if (!eventId) return;
  }

  insertPlaceholder(token: string) {
    const ta = this.templateTextareaRef()?.nativeElement;
    const cur = this.templateForm.controls.content.value;
    if (ta) {
      const start = ta.selectionStart ?? cur.length;
      const end = ta.selectionEnd ?? cur.length;
      const next = cur.slice(0, start) + token + cur.slice(end);
      this.templateForm.controls.content.setValue(next);
      this.templateTextSignal.set(next);
      setTimeout(() => {
        ta.focus();
        const pos = start + token.length;
        ta.setSelectionRange(pos, pos);
      }, 0);
    } else {
      const next = cur + (cur.endsWith(' ') || cur === '' ? '' : ' ') + token;
      this.templateForm.controls.content.setValue(next);
      this.templateTextSignal.set(next);
    }
  }

  async saveTemplate(eventId: string, asGeneral: boolean) {
    const ev = this.eventsService.events().find(e => e.id === eventId);
    if (!this.canEdit() || (ev && this.isClosed(ev))) return;
    if (this.templateForm.invalid) {
      this.toastService.error('Informe o título e o texto do modelo.');
      return;
    }
    const v = this.templateForm.getRawValue();
    this.savingTemplate.set(true);
    try {
      const saved = await this.eventsService.saveTemplate({
        id: asGeneral ? undefined : this.selectedTemplateId() || undefined,
        event_id: asGeneral ? null : eventId,
        template_type: v.template_type,
        title: v.title,
        content: v.content
      });
      this.selectedTemplateId.set(saved.id);
      this.toastService.success(asGeneral ? 'Modelo salvo para usar em outros eventos!' : 'Modelo salvo neste evento!');
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.toastService.error(err.message || 'Erro ao salvar modelo.');
    } finally {
      this.savingTemplate.set(false);
    }
  }

  setQueueFilter(filter: QueueFilter) {
    this.queueFilter.set(filter);
    this.queueIndex.set(0);
    this.pendingSentInviteId.set(null);
  }

  restartQueue() {
    this.queueIndex.set(0);
    this.pendingSentInviteId.set(null);
  }

  onQueueWhatsAppClick(inviteId: string) {
    const ev = this.selectedEvent();
    if (!this.canEdit() || (ev && this.isClosed(ev))) return;
    this.pendingSentInviteId.set(inviteId);
  }

  handleWindowReturn() {
    void this.finalizePendingQueueSend();
  }

  handleVisibilityReturn() {
    if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
      void this.finalizePendingQueueSend();
    }
  }

  private async finalizePendingQueueSend() {
    const invId = this.pendingSentInviteId();
    if (!invId) return;
    this.pendingSentInviteId.set(null);
    try {
      await this.eventsService.updateInvite(invId, {
        message_sent_at: new Date().toISOString()
      });
      this.queueIndex.update(idx => idx + 1);
      this.toastService.success('Envio registrado! Avançando para o próximo.');
    } catch {
      // ignore non-fatal tracking error
    }
  }

  async markQueueSentAndNext(inviteId: string) {
    const ev = this.selectedEvent();
    if (!this.canEdit() || (ev && this.isClosed(ev))) return;
    this.pendingSentInviteId.set(null);
    await this.eventsService.updateInvite(inviteId, {
      message_sent_at: new Date().toISOString()
    });
    this.queueIndex.update(idx => idx + 1);
  }

  skipQueueNext() {
    this.pendingSentInviteId.set(null);
    this.queueIndex.update(idx => idx + 1);
  }

  // --- Export & Share ---
  async shareEventListWhatsApp(ev: AgendaEvent) {
    const rows = this.currentEventGuestRows();
    const confirmed = rows.filter(r => r.invite.rsvp === 'confirmado');
    const maybe = rows.filter(r => r.invite.rsvp === 'talvez');
    const pending = rows.filter(r => r.invite.rsvp === 'convidado');

    const lines: string[] = [
      `📅 *${ev.title}* (${ev.event_type})`,
      `🗓️ ${this.formatDateBr(ev.event_date)}${ev.start_time ? ' às ' + ev.start_time : ''}`,
      ev.location ? `📍 Local: ${ev.location}` : '',
      ev.meeting_point ? `🚩 Ponto de encontro: ${ev.meeting_point}` : '',
      '',
      `✅ *Confirmados (${confirmed.length}):*`
    ].filter((l): l is string => l !== null);

    if (confirmed.length === 0) {
      lines.push('- Nenhum ainda');
    } else {
      for (const r of confirmed) {
        const authTag = ev.requires_authorization ? (r.invite.authorization_ok ? ' [Aut. OK]' : ' [Falta Aut.]') : '';
        const payTag = ev.price_per_person > 0 ? (r.payment.status === 'pago' ? ' [Pago]' : ' [Pendente]') : '';
        lines.push(`• ${r.youth?.name || 'Jovem'}${authTag}${payTag}`);
      }
    }

    if (maybe.length > 0) {
      lines.push('', `🤔 *Talvez (${maybe.length}):*`);
      for (const r of maybe) lines.push(`• ${r.youth?.name || 'Jovem'}`);
    }
    if (pending.length > 0) {
      lines.push('', `⏳ *Aguardando resposta (${pending.length}):*`);
      for (const r of pending) lines.push(`• ${r.youth?.name || 'Jovem'}`);
    }

    const msg = lines.join('\n');
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(msg);
        this.toastService.success('Lista copiada para o WhatsApp!');
        return;
      } catch {
        // Fallback below
      }
    }
    this.clipboardFallbackText.set(msg);
  }

  printEventList() {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  }

  exportEventIcs(ev: AgendaEvent) {
    const content = this.eventsService.generateIcsForEvents([ev]);
    const slug = (ev.title || 'evento').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    this.downloadIcsFile(content, `${slug}.ics`);
    this.toastService.success('Arquivo .ics baixado para o calendário!');
  }

  exportAllUpcomingIcs() {
    const list = this.eventsService.upcomingEvents();
    if (list.length === 0) return;
    const content = this.eventsService.generateIcsForEvents(list);
    this.downloadIcsFile(content, 'eventos-cuidajovem.ics');
    this.toastService.success('Calendário de eventos exportado (.ics)!');
  }

  private downloadIcsFile(content: string, filename: string) {
    if (typeof document === 'undefined') return;
    const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }
}
