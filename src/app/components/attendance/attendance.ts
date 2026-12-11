import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { LiderJovemService, Meeting, MeetingType, Youth } from '../../services/lider-jovem.service';
import { VoiceService } from '../../services/voice.service';
import { DynamicItem, TeamDynamicsService } from '../../services/team-dynamics.service';
import { BirthdaysService } from '../../services/birthdays.service';
import { AgendaEvent, EventInvite, EventsService, InviteRsvpStatus } from '../../services/events.service';
import { SupabaseService } from '../../services/supabase.service';
import { ToastService } from '../../services/toast.service';
import { ConfettiService } from '../../services/confetti.service';
import { UiIcon } from '../../ui/ui-icon';
import { UiAvatar } from '../../ui/ui-avatar';
import { UiButton } from '../../ui/ui-button';
import { UiBottomSheet } from '../../ui/ui-bottom-sheet';
import { UiEmptyState } from '../../ui/ui-empty-state';
import { UiChip } from '../../ui/ui-chip';
import { UiChipBar } from '../../ui/ui-chip-bar';
import { normalizeWhatsAppDigits } from '../../utils/validation';

type CallRsvpFilter = 'todos' | InviteRsvpStatus;

interface AttendanceCallRow {
  youth: Youth;
  invite: EventInvite | null;
  rsvpStatus: InviteRsvpStatus | 'extra';
  isPresent: boolean;
}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-attendance',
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
  template: `
    <div class="max-w-5xl mx-auto px-3.5 sm:px-6 pt-4 pb-8 space-y-5 min-w-0">
      <!-- Header -->
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span class="text-xs uppercase tracking-wider text-sky-600 dark:text-sky-400 font-bold">
            Registro de Frequência
          </span>
          <h1 class="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Chamada
          </h1>
        </div>
        <div class="flex items-center gap-2">
          <app-ui-button variant="gold" size="sm" icon="dices" (clicked)="openDailyDynamicModal()">
            Dinâmica do dia
          </app-ui-button>
          @if (canEdit()) {
            <app-ui-button variant="primary" size="md" icon="plus" (clicked)="openNewMeetingModal()">
              Novo
            </app-ui-button>
          }
        </div>
      </div>

      <!-- Active Meeting / Taking Attendance View or Meeting List -->
      @if (activeMeeting()) {
        @let curMeeting = activeMeeting()!;
        <div class="lj-card overflow-hidden">
          <!-- Active Meeting Hero Banner -->
          <div class="bg-gradient-to-br from-sky-600 via-[#3B82F6] to-[#6D5DFB] text-white p-5 sm:p-6">
            <div class="flex items-center justify-between gap-2 mb-3 flex-wrap">
              <span class="text-xs uppercase tracking-wider bg-white/20 backdrop-blur-md px-3 py-1 rounded-full font-bold">
                {{ getMeetingTypeName(curMeeting.type) }}
              </span>
              <div class="flex items-center gap-2 flex-wrap">
                @if (canEdit()) {
                  <button
                    type="button"
                    (click)="openEditMeetingModal(curMeeting)"
                    class="text-white/95 hover:text-white text-xs font-bold inline-flex items-center gap-1.5 bg-white/15 hover:bg-white/25 px-3 py-2 rounded-xl min-h-[44px] transition cursor-pointer"
                  >
                    <app-ui-icon name="pencil" [size]="14" />
                    <span>Editar</span>
                  </button>
                }
                <button
                  type="button"
                  (click)="openDailyDynamicModal()"
                  class="text-amber-100 hover:text-white text-xs font-bold inline-flex items-center gap-1.5 bg-white/15 hover:bg-white/25 px-3 py-2 rounded-xl min-h-[44px] transition cursor-pointer"
                >
                  <app-ui-icon name="dices" [size]="14" />
                  <span>Dinâmica</span>
                </button>
                <button
                  type="button"
                  (click)="activeMeeting.set(null)"
                  class="text-white/95 hover:text-white text-xs font-bold inline-flex items-center gap-1.5 bg-white/15 hover:bg-white/25 px-3 py-2 rounded-xl min-h-[44px] transition cursor-pointer"
                >
                  <app-ui-icon name="arrow-left" [size]="14" />
                  <span>Voltar</span>
                </button>
              </div>
            </div>

            <h2 class="font-display text-xl sm:text-2xl font-extrabold tracking-tight break-words">{{ curMeeting.name }}</h2>
            <p class="text-white/85 text-xs mt-1 flex items-center gap-1.5 tabular-nums flex-wrap">
              <app-ui-icon name="calendar" [size]="14" />
              <span>{{ curMeeting.date | date:'dd/MM/yyyy' }}</span>
              @if (linkedEvent(); as linkedEv) {
                <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/25 backdrop-blur-md text-white text-[11px] font-bold break-words">
                  📍 Evento vinculado: {{ linkedEv.title }}
                </span>
              } @else {
                @for (ev of getEventsForDate(curMeeting.date); track ev.id) {
                  <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur-md text-white text-[11px] font-bold break-words">
                    📍 {{ ev.title }}@if (ev.start_time) { · {{ ev.start_time }} }
                  </span>
                }
              }
            </p>

            <!-- Live Tabular Counters -->
            <div class="grid grid-cols-2 gap-3 mt-5 pt-4 border-t border-white/15">
              <div class="bg-white/12 backdrop-blur-md p-3.5 rounded-2xl text-center">
                <div class="font-display text-3xl font-extrabold text-emerald-200 tabular-nums">{{ presentCount() }}</div>
                <div class="text-xs text-white/85 font-medium mt-0.5">Presentes</div>
              </div>
              <div class="bg-white/12 backdrop-blur-md p-3.5 rounded-2xl text-center">
                <div class="font-display text-3xl font-extrabold text-rose-200 tabular-nums">{{ absentCount() }}</div>
                <div class="text-xs text-white/85 font-medium mt-0.5">Ausentes</div>
              </div>
            </div>
          </div>

          <!-- Youth List for Attendance Check -->
          <div class="p-4 sm:p-5 space-y-4">
            @if (linkedEvent(); as ev) {
              @let evSummary = eventCallSummary();

              <!-- Top Summary for Event Attendance -->
              <div class="p-4 rounded-2xl bg-indigo-50/70 dark:bg-[#6D5DFB]/12 border border-[#6D5DFB]/25 space-y-3">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div class="space-y-0.5">
                    <span class="text-[11px] font-bold uppercase tracking-wider text-[#6D5DFB] dark:text-indigo-300 block">
                      Resumo do Evento
                    </span>
                    <p class="font-display font-extrabold text-sm sm:text-base text-slate-900 dark:text-white tabular-nums">
                      Confirmaram {{ evSummary.confirmedTotal }}, vieram {{ evSummary.confirmedPresent }}, {{ evSummary.confirmedAbsent }} {{ evSummary.confirmedAbsent === 1 ? 'faltou' : 'faltaram' }}
                    </p>
                  </div>

                  @if (canEdit()) {
                    <app-ui-button variant="outline" size="sm" icon="user-plus" (clicked)="openAddExtraYouthModal()">
                      Adicionar jovem que não estava na lista
                    </app-ui-button>
                  }
                </div>

                <!-- Highlight Confirmed Youths Who Have Not Arrived / Were Absent -->
                @if (evSummary.confirmedAbsentList.length > 0) {
                  <div class="p-3 rounded-2xl bg-[#F59E0B]/12 border border-[#F59E0B]/30 space-y-2.5">
                    <div class="flex items-center gap-1.5 text-xs font-bold text-amber-900 dark:text-amber-200">
                      <app-ui-icon name="alert-triangle" [size]="15" iconClass="text-[#F59E0B] shrink-0" />
                      <span>Confirmaram presença e faltaram ({{ evSummary.confirmedAbsentList.length }})</span>
                    </div>
                    <div class="space-y-1.5">
                      @for (missing of evSummary.confirmedAbsentList; track missing.youth.id) {
                        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 rounded-xl bg-white/90 dark:bg-[#131A2E] border border-amber-500/20 text-xs">
                          <div class="flex items-center gap-2.5 min-w-0">
                            <app-ui-avatar [name]="missing.youth.name" size="sm" tone="amber" />
                            <div class="min-w-0 flex-1">
                              <div class="font-bold text-slate-900 dark:text-white break-words">{{ missing.youth.name }}</div>
                              <div class="text-[11px] text-slate-500 dark:text-slate-400 break-words">{{ missing.youth.cellGroup || 'Sem grupo' }}</div>
                            </div>
                          </div>

                          <div class="flex flex-wrap items-center gap-2 shrink-0">
                            <a
                              [href]="getCareWhatsAppUrl(missing.youth, ev)"
                              target="_blank"
                              rel="noopener noreferrer"
                              class="flex-1 sm:flex-initial min-h-[48px] px-3 py-2 rounded-xl bg-[#22C55E] hover:bg-emerald-600 text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition"
                            >
                              <app-ui-icon name="message-circle" [size]="15" />
                              <span>WhatsApp de cuidado</span>
                            </a>
                            @if (canEdit()) {
                              <button
                                type="button"
                                (click)="toggleAttendance(curMeeting.id, missing.youth.id, true)"
                                class="flex-1 sm:flex-initial min-h-[48px] px-3 py-2 rounded-xl bg-slate-100 dark:bg-white/[0.08] text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-[#22C55E]/15 hover:text-[#22C55E] transition cursor-pointer"
                              >
                                Chegou ✓
                              </button>
                            }
                          </div>
                        </div>
                      }
                    </div>
                  </div>
                }
              </div>

              <!-- Event RSVP Filter Chips -->
              <app-ui-chip-bar surface="card">
                <app-ui-chip [active]="callRsvpFilter() === 'todos'" tone="indigo" icon="users" (clicked)="callRsvpFilter.set('todos')">
                  Todos ({{ eventCallCounts().todos }})
                </app-ui-chip>
                <app-ui-chip [active]="callRsvpFilter() === 'confirmado'" tone="emerald" icon="check-circle-2" (clicked)="callRsvpFilter.set('confirmado')">
                  Confirmados ({{ eventCallCounts().confirmado }})
                </app-ui-chip>
                <app-ui-chip [active]="callRsvpFilter() === 'talvez'" tone="cyan" icon="help-circle" (clicked)="callRsvpFilter.set('talvez')">
                  Talvez ({{ eventCallCounts().talvez }})
                </app-ui-chip>
                <app-ui-chip [active]="callRsvpFilter() === 'convidado'" tone="amber" icon="clock" (clicked)="callRsvpFilter.set('convidado')">
                  Sem resposta ({{ eventCallCounts().convidado }})
                </app-ui-chip>
                <app-ui-chip [active]="callRsvpFilter() === 'nao_vai'" tone="rose" icon="x-circle" (clicked)="callRsvpFilter.set('nao_vai')">
                  Não vão ({{ eventCallCounts().nao_vai }})
                </app-ui-chip>
              </app-ui-chip-bar>
            }

            @if (displayedCallRows().length === 0) {
              <div class="text-center py-8 space-y-3">
                <p class="text-slate-400 text-sm">
                  @if (linkedEvent() && callYouthCount() > 0) {
                    Nenhum jovem neste filtro de confirmação.
                  } @else {
                    Nenhum jovem na chamada ainda.
                  }
                </p>
                @if (canEdit() && linkedEvent()) {
                  <app-ui-button variant="outline" size="sm" icon="user-plus" (clicked)="openAddExtraYouthModal()">
                    Adicionar jovem que não estava na lista
                  </app-ui-button>
                }
              </div>
            } @else {
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  {{ canEdit() ? 'Toque no cartão para marcar ou corrigir presença' : 'Lista de presença registrada' }}
                </div>
                @if (canEdit() && !linkedEvent()) {
                  <button
                    type="button"
                    (click)="openAddExtraYouthModal()"
                    class="text-xs font-bold text-[#6D5DFB] dark:text-indigo-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <app-ui-icon name="user-plus" [size]="14" />
                    <span>Adicionar jovem</span>
                  </button>
                }
              </div>

              <div class="grid grid-cols-1 md:grid-cols-2 gap-3 min-w-0">
                @for (row of displayedCallRows(); track row.youth.id) {
                  @let youth = row.youth;
                  @let isPresent = row.isPresent;
                  <div
                    class="p-3.5 rounded-2xl border transition flex flex-col min-[360px]:flex-row min-[360px]:items-center justify-between gap-3 min-w-0"
                    [class.bg-[#22C55E]/10]="isPresent"
                    [class.border-[#22C55E]/35]="isPresent"
                    [class.bg-slate-50/80]="!isPresent"
                    [class.dark:bg-white/[0.03]]="!isPresent"
                    [class.border-slate-200/80]="!isPresent"
                    [class.dark:border-white/[0.06]]="!isPresent"
                  >
                    <button
                      type="button"
                      [disabled]="!canEdit()"
                      (click)="toggleAttendance(curMeeting.id, youth.id, !isPresent)"
                      class="flex items-center gap-3 flex-1 min-w-0 text-left disabled:cursor-default cursor-pointer"
                    >
                      @if (isPresent) {
                        <div class="w-11 h-11 rounded-full bg-[#22C55E] text-white flex items-center justify-center shadow-xs shrink-0 transition">
                          <app-ui-icon name="check" [size]="20" />
                        </div>
                      } @else {
                        <app-ui-avatar [name]="youth.name" size="md" tone="cyan" [ring]="false" />
                      }

                      <div class="min-w-0 flex-1 space-y-1">
                        <div class="font-bold text-slate-900 dark:text-white text-sm leading-snug line-clamp-2 break-words">
                          {{ youth.name }}
                        </div>
                        <div class="flex items-center gap-1.5 flex-wrap">
                          <span class="text-xs text-slate-500 dark:text-slate-400 break-words">{{ youth.cellGroup || 'Sem grupo' }}</span>
                          @if (linkedEvent()) {
                            @if (row.rsvpStatus === 'confirmado') {
                              <span class="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#22C55E]/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-extrabold shrink-0">
                                Confirmou ✓
                              </span>
                            } @else if (row.rsvpStatus === 'talvez') {
                              <span class="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-700 dark:text-sky-300 text-[10px] font-bold shrink-0">
                                Talvez
                              </span>
                            } @else if (row.rsvpStatus === 'nao_vai') {
                              <span class="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#EF4444]/15 text-rose-700 dark:text-rose-300 text-[10px] font-bold shrink-0">
                                Não vai
                              </span>
                            } @else if (row.rsvpStatus === 'extra') {
                              <span class="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#6D5DFB]/15 text-[#6D5DFB] dark:text-indigo-300 text-[10px] font-bold shrink-0">
                                Extra
                              </span>
                            } @else {
                              <span class="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-300 text-[10px] font-bold shrink-0">
                                Sem resposta
                              </span>
                            }
                          }
                          @if (isBirthdayToday(youth.birthDate)) {
                            <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E8B84A]/20 text-amber-800 dark:text-[#E8B84A] text-[10px] font-bold shrink-0">
                              <app-ui-icon name="cake" [size]="11" />
                              Hoje
                            </span>
                          }
                        </div>
                      </div>
                    </button>

                    <div class="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        [disabled]="!canEdit()"
                        (click)="toggleAttendance(curMeeting.id, youth.id, !isPresent)"
                        class="flex-1 min-[360px]:flex-initial px-3.5 py-2.5 rounded-xl text-xs font-bold transition min-h-[48px] inline-flex items-center justify-center gap-1.5 disabled:cursor-default cursor-pointer active:scale-[0.97]"
                        [class.bg-[#22C55E]]="isPresent"
                        [class.text-white]="isPresent"
                        [class.bg-slate-200]="!isPresent"
                        [class.text-slate-700]="!isPresent"
                        [class.dark:bg-white/[0.08]]="!isPresent"
                        [class.dark:text-slate-200]="!isPresent"
                      >
                        <app-ui-icon [name]="isPresent ? 'check' : 'clock'" [size]="15" />
                        <span>{{ isPresent ? 'Presente' : 'Ausente' }}</span>
                      </button>

                      @if (canEdit()) {
                        <button
                          type="button"
                          (click)="openVoiceModalForYouth(youth)"
                          class="w-12 h-12 min-w-[48px] min-h-[48px] bg-[#6D5DFB]/12 text-[#6D5DFB] dark:text-indigo-400 rounded-xl flex items-center justify-center hover:bg-[#6D5DFB]/20 transition cursor-pointer"
                          title="Anotar por voz rápida"
                          aria-label="Anotar por voz rápida"
                        >
                          <app-ui-icon name="mic" [size]="18" />
                        </button>
                      }
                    </div>
                  </div>
                }
              </div>

              @if (canEdit() && callYouthCount() > 0) {
                <div class="pt-2">
                  <app-ui-button variant="emerald" size="lg" icon="check-circle-2" [fullWidth]="true" (clicked)="finishAttendance()">
                    Concluir chamada ({{ presentCount() }} presentes)
                  </app-ui-button>
                </div>
              }
            }
          </div>
        </div>
      } @else {
        <!-- Meeting History List -->
        <div class="space-y-3 min-w-0">
          <div class="text-xs font-bold text-slate-400 uppercase tracking-wider">Histórico de Encontros</div>

          @if (meetings().length === 0) {
            <app-ui-empty-state
              variant="attendance"
              title="Nenhum encontro criado ainda"
              description="Crie o primeiro encontro para fazer a chamada e acompanhar quem precisa de cuidado."
              [ctaLabel]="canEdit() ? 'Criar primeiro encontro' : null"
              ctaIcon="plus"
              (ctaClick)="openNewMeetingModal()"
            />
          } @else {
            <div class="grid grid-cols-1 md:grid-cols-2 gap-3 min-w-0">
              @for (meeting of meetings(); track meeting.id) {
                <div class="lj-card lj-card-hover p-4 flex flex-col gap-3 min-w-0">
                  <div class="flex items-start gap-3.5 min-w-0">
                    <div class="w-11 h-11 rounded-2xl bg-sky-500/12 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                      <app-ui-icon name="calendar" [size]="20" />
                    </div>
                    <div class="min-w-0 flex-1 space-y-1">
                      <div class="font-bold text-slate-900 dark:text-white text-base leading-snug break-words">{{ meeting.name }}</div>
                      <div class="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 tabular-nums flex-wrap">
                        <span class="font-semibold text-sky-600 dark:text-sky-400">{{ getMeetingTypeName(meeting.type) }}</span>
                        <span aria-hidden="true">·</span>
                        <span>{{ meeting.date | date:'dd/MM/yyyy' }}</span>
                        @if (getEventById(meeting.agenda_event_id); as linkedEv) {
                          <span class="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#6D5DFB]/12 text-[#6D5DFB] dark:text-indigo-300 text-[10px] font-bold break-words">
                            📍 {{ linkedEv.title }}
                          </span>
                        } @else {
                          @for (ev of getEventsForDate(meeting.date); track ev.id) {
                            <span class="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#6D5DFB]/12 text-[#6D5DFB] dark:text-indigo-300 text-[10px] font-bold break-words">
                              📍 {{ ev.title }}
                            </span>
                          }
                        }
                      </div>
                    </div>
                  </div>

                  <div class="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-white/[0.06]">
                    <div class="flex-1 min-w-0">
                      <app-ui-button variant="primary" size="md" icon="clipboard-check" [fullWidth]="true" (clicked)="selectMeetingForCall(meeting)">
                        Fazer chamada
                      </app-ui-button>
                    </div>
                    @if (canEdit()) {
                      <button
                        type="button"
                        (click)="openEditMeetingModal(meeting)"
                        class="w-12 h-12 min-w-[48px] min-h-[48px] rounded-2xl bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200 dark:hover:bg-white/10 text-slate-600 dark:text-slate-200 hover:text-[#6D5DFB] flex items-center justify-center transition cursor-pointer shrink-0"
                        title="Editar encontro"
                        aria-label="Editar encontro"
                      >
                        <app-ui-icon name="pencil" [size]="18" />
                      </button>
                    }
                    @if (isAdmin()) {
                      <button
                        type="button"
                        (click)="askDeleteMeeting(meeting)"
                        class="w-12 h-12 min-w-[48px] min-h-[48px] rounded-2xl bg-rose-500/10 hover:bg-rose-500/20 text-[#EF4444] flex items-center justify-center transition cursor-pointer shrink-0"
                        title="Excluir encontro"
                        aria-label="Excluir encontro"
                      >
                        <app-ui-icon name="trash-2" [size]="18" />
                      </button>
                    }
                  </div>
                </div>
              }
            </div>

            @if (canEdit()) {
              <div class="pt-2">
                <app-ui-button variant="primary" size="lg" icon="plus" [fullWidth]="true" (clicked)="openNewMeetingModal()">
                  Novo encontro
                </app-ui-button>
              </div>
            }
          }
        </div>
      }

      <!-- Create / Edit Meeting Bottom Sheet -->
      @if (showMeetingModal()) {
        <app-ui-bottom-sheet
          [title]="editingMeetingId() ? 'Editar Encontro' : 'Novo Encontro'"
          subtitle="Chamada & Frequência"
          size="md"
          (closed)="closeMeetingModal()"
        >
          <form [formGroup]="meetingForm" (submit)="$event.preventDefault(); saveMeeting()" class="space-y-4">
            <div class="lj-field">
              <input id="meetName" type="text" formControlName="name" placeholder=" " class="lj-field-input" />
              <label for="meetName" class="lj-field-label">Nome do Encontro / Evento *</label>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div class="lj-field">
                <input id="meetDate" type="date" formControlName="date" class="lj-field-input" />
                <label for="meetDate" class="lj-field-label">Data *</label>
              </div>
              <div class="lj-field">
                <select id="meetType" formControlName="type" class="lj-field-input">
                  <option value="culto">Culto</option>
                  <option value="celula">Célula</option>
                  <option value="ensaio">Ensaio</option>
                  <option value="evento">Evento Especial</option>
                </select>
                <label for="meetType" class="lj-field-label">Tipo de Encontro *</label>
              </div>
            </div>
            <div class="lj-field">
              <select
                id="meetAgendaEv"
                formControlName="agenda_event_id"
                (change)="onMeetingAgendaEventChange($any($event.target).value)"
                class="lj-field-input"
              >
                <option value="">Nenhum (encontro regular)</option>
                @for (ev of agendaEvents(); track ev.id) {
                  <option [value]="ev.id">{{ ev.title }} ({{ ev.event_date | date:'dd/MM' }})</option>
                }
              </select>
              <label for="meetAgendaEv" class="lj-field-label">Vincular a evento da agenda (opcional)</label>
            </div>
          </form>

          <div sheet-footer class="flex gap-3">
            <app-ui-button variant="secondary" size="md" [fullWidth]="true" (clicked)="closeMeetingModal()">
              Cancelar
            </app-ui-button>
            <app-ui-button variant="primary" size="md" [fullWidth]="true" [loading]="savingMeeting()" (clicked)="saveMeeting()">
              {{ savingMeeting() ? 'Salvando...' : (editingMeetingId() ? 'Salvar Alterações' : 'Criar e Iniciar Chamada') }}
            </app-ui-button>
          </div>
        </app-ui-bottom-sheet>
      }

      <!-- Add Surprise / Unlisted Youth Bottom Sheet -->
      @if (showAddExtraModal()) {
        <app-ui-bottom-sheet
          title="Adicionar jovem na chamada"
          subtitle="Quem apareceu de surpresa ou não estava listado"
          size="md"
          [zIndex]="65"
          (closed)="showAddExtraModal.set(false)"
        >
          <div class="space-y-4 text-xs">
            @if (unlistedYouths().length > 0) {
              <div class="space-y-2">
                <div class="lj-field">
                  <input id="extraSearch" type="text" [formControl]="extraSearchControl" placeholder=" " class="lj-field-input" />
                  <label for="extraSearch" class="lj-field-label">Buscar jovem já cadastrado</label>
                </div>

                <div class="max-h-52 overflow-y-auto space-y-1.5 pr-0.5">
                  @for (y of filteredUnlistedYouths(); track y.id) {
                    <button
                      type="button"
                      (click)="addExistingYouthToCall(y)"
                      class="w-full min-h-[48px] p-3 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] hover:border-[#6D5DFB]/40 flex items-center justify-between gap-2 text-left transition cursor-pointer"
                    >
                      <div class="flex items-center gap-2.5 min-w-0">
                        <app-ui-avatar [name]="y.name" size="sm" tone="indigo" />
                        <div class="min-w-0">
                          <div class="font-bold text-slate-900 dark:text-white break-words">{{ y.name }}</div>
                          <div class="text-[11px] text-slate-500 dark:text-slate-400 break-words">{{ y.cellGroup || 'Sem grupo' }}</div>
                        </div>
                      </div>
                      <span class="px-2.5 py-1.5 rounded-xl bg-[#6D5DFB]/12 text-[#6D5DFB] dark:text-indigo-300 font-bold shrink-0">
                        + Adicionar
                      </span>
                    </button>
                  }
                </div>
              </div>
            }

            <!-- Quick New Surprise Visitor Registration -->
            <form [formGroup]="newSurpriseForm" (submit)="$event.preventDefault(); createSurpriseYouth()" class="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] space-y-3">
              <span class="font-bold text-slate-800 dark:text-slate-100 block">
                Ou cadastrar jovem novo agora
              </span>
              <div class="lj-field">
                <input id="surpriseName" type="text" formControlName="name" placeholder=" " class="lj-field-input" />
                <label for="surpriseName" class="lj-field-label">Nome completo *</label>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div class="lj-field">
                  <input id="surpriseWa" type="tel" formControlName="whatsapp" placeholder=" " class="lj-field-input" />
                  <label for="surpriseWa" class="lj-field-label">WhatsApp (opcional)</label>
                </div>
                <div class="lj-field">
                  <input id="surpriseCell" type="text" formControlName="cellGroup" placeholder=" " class="lj-field-input" />
                  <label for="surpriseCell" class="lj-field-label">Célula / Grupo</label>
                </div>
              </div>
              <app-ui-button variant="primary" size="sm" icon="user-plus" [fullWidth]="true" [loading]="savingExtraYouth()" (clicked)="createSurpriseYouth()">
                Cadastrar e incluir na chamada
              </app-ui-button>
            </form>
          </div>

          <div sheet-footer>
            <app-ui-button variant="secondary" size="md" [fullWidth]="true" (clicked)="showAddExtraModal.set(false)">
              Fechar
            </app-ui-button>
          </div>
        </app-ui-bottom-sheet>
      }

      <!-- Delete Meeting Confirmation Bottom Sheet -->
      @if (meetingToDelete()) {
        <app-ui-bottom-sheet
          title="Excluir encontro?"
          subtitle="Ação irreversível"
          size="sm"
          [zIndex]="60"
          (closed)="meetingToDelete.set(null)"
        >
          <div class="flex items-start gap-3 text-xs text-slate-600 dark:text-slate-300">
            <div class="w-10 h-10 rounded-2xl bg-[#EF4444]/12 text-[#EF4444] flex items-center justify-center shrink-0">
              <app-ui-icon name="trash-2" [size]="18" />
            </div>
            <p class="leading-relaxed">
              Os registros de presença de <strong>{{ meetingToDelete()!.name }}</strong> também serão removidos.
            </p>
          </div>

          <div sheet-footer class="flex gap-2.5">
            <app-ui-button variant="secondary" size="md" [fullWidth]="true" (clicked)="meetingToDelete.set(null)">
              Cancelar
            </app-ui-button>
            <app-ui-button variant="danger" size="md" [fullWidth]="true" (clicked)="confirmDeleteMeeting()">
              Excluir definitivamente
            </app-ui-button>
          </div>
        </app-ui-bottom-sheet>
      }

      <!-- Quick Voice Note Bottom Sheet -->
      @if (voiceModalYouth()) {
        <app-ui-bottom-sheet
          [title]="voiceModalYouth()!.name"
          subtitle="Anotação Rápida por Voz"
          size="sm"
          (closed)="closeVoiceModal()"
        >
          <div class="space-y-3.5 text-xs">
            <div class="p-4 bg-[#EF4444]/10 border border-[#EF4444]/25 rounded-2xl text-center space-y-2">
              <div class="w-12 h-12 mx-auto rounded-full bg-[#EF4444] text-white flex items-center justify-center animate-pulse shadow-sm">
                <app-ui-icon name="mic" [size]="22" />
              </div>
              <div class="font-bold text-[#EF4444]">Gravando áudio (Fale claramente)...</div>
              <p class="text-slate-800 dark:text-slate-200 italic">{{ voiceService.transcript() || 'Aguardando fala...' }}</p>
            </div>

            <div class="lj-field">
              <textarea id="attVoiceTxt" [formControl]="voiceTextControl" rows="3" placeholder=" " class="lj-field-input min-h-[96px]"></textarea>
              <label for="attVoiceTxt" class="lj-field-label">Texto transcrito (editável)</label>
            </div>
          </div>

          <div sheet-footer class="flex gap-2.5">
            <app-ui-button variant="secondary" size="md" [fullWidth]="true" (clicked)="closeVoiceModal()">
              Descartar
            </app-ui-button>
            <app-ui-button variant="primary" size="md" [fullWidth]="true" icon="check" (clicked)="saveAttendanceVoiceNote()">
              Salvar Nota
            </app-ui-button>
          </div>
        </app-ui-bottom-sheet>
      }

      <!-- Dinâmica do Dia Bottom Sheet -->
      @if (showDailyDynamicModal()) {
        <app-ui-bottom-sheet
          title="Dinâmica do dia"
          subtitle="Atalho de Encontro"
          size="md"
          (closed)="showDailyDynamicModal.set(false)"
        >
          @if (dailyError()) {
            <div class="p-3 bg-[#EF4444]/10 border border-[#EF4444]/25 text-[#EF4444] rounded-2xl text-xs font-medium text-center">
              {{ dailyError() }}
            </div>
          }

          @if (dailyDynamicSaved()) {
            <div class="p-3 bg-[#22C55E]/12 border border-[#22C55E]/30 text-[#22C55E] rounded-2xl text-xs font-bold text-center">
              Uso registrado neste encontro!
            </div>
          }

          @if (!drawnDynamic()) {
            <div class="text-center py-6 space-y-4 text-xs">
              <p class="text-slate-500 dark:text-slate-400">Nenhuma dinâmica na biblioteca ainda.</p>
              @if (canEdit()) {
                <app-ui-button
                  variant="gold"
                  size="md"
                  icon="download"
                  [loading]="dailyLoading()"
                  (clicked)="loadInitialAndDraw()"
                >
                  {{ dailyLoading() ? 'Carregando dinâmicas...' : 'Carregar 15 dinâmicas iniciais e sortear' }}
                </app-ui-button>
              }
            </div>
          } @else {
            @let dyn = drawnDynamic()!;
            <div class="space-y-4 text-xs">
              <div class="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.06] space-y-2.5">
                <div class="flex items-center justify-between gap-2 text-[11px]">
                  <span class="font-bold uppercase tracking-wider text-pink-600 dark:text-pink-400">
                    {{ dyn.category }}
                  </span>
                  <span class="text-slate-500 dark:text-slate-400 inline-flex items-center gap-1 tabular-nums">
                    <app-ui-icon name="clock" [size]="13" />
                    {{ dyn.duration_minutes }} min
                  </span>
                </div>
                <h3 class="font-display text-base font-extrabold text-slate-900 dark:text-white">{{ dyn.title }}</h3>
                <p class="text-slate-600 dark:text-slate-300"><strong>Objetivo:</strong> {{ dyn.objective }}</p>
                <p class="text-slate-600 dark:text-slate-300"><strong>Materiais:</strong> {{ dyn.materials || 'Nenhum' }}</p>
                <ol class="space-y-1.5 pt-1">
                  @for (step of dyn.steps; track $index) {
                    <li class="text-slate-700 dark:text-slate-200 leading-relaxed">{{ $index + 1 }}. {{ step }}</li>
                  }
                </ol>
              </div>

              @if (canEdit()) {
                <div class="space-y-3 pt-1">
                  <span class="block font-bold text-slate-700 dark:text-slate-300">Avaliar e registrar uso neste encontro:</span>
                  <div class="flex gap-1.5">
                    @for (star of [1, 2, 3, 4, 5]; track star) {
                      <button
                        type="button"
                        (click)="dailyRating.set(star)"
                        class="flex-1 py-2.5 rounded-2xl border transition flex items-center justify-center cursor-pointer"
                        [class.bg-[#E8B84A]/20]="dailyRating() >= star"
                        [class.border-[#E8B84A]]="dailyRating() >= star"
                        [class.text-[#E8B84A]]="dailyRating() >= star"
                        [class.bg-slate-50]="dailyRating() < star"
                        [class.dark:bg-white/[0.03]]="dailyRating() < star"
                        [class.border-slate-200]="dailyRating() < star"
                        [class.dark:border-white/10]="dailyRating() < star"
                        [class.text-slate-400]="dailyRating() < star"
                      >
                        <app-ui-icon name="star" [size]="18" [filled]="dailyRating() >= star" />
                      </button>
                    }
                  </div>
                  <div class="lj-field">
                    <input id="dailyComment" type="text" [formControl]="dailyCommentControl" placeholder=" " class="lj-field-input" />
                    <label for="dailyComment" class="lj-field-label">Comentário rápido (opcional)</label>
                  </div>
                </div>
              }
            </div>
          }

          @if (drawnDynamic()) {
            <div sheet-footer class="flex gap-2.5">
              <app-ui-button variant="outline" size="md" [fullWidth]="true" icon="dices" (clicked)="drawAnotherDynamic()">
                Sortear outra
              </app-ui-button>
              @if (canEdit()) {
                <app-ui-button variant="primary" size="md" [fullWidth]="true" icon="check-circle-2" [loading]="dailyLoading()" (clicked)="registerDailyDynamicUse()">
                  Registrar uso
                </app-ui-button>
              }
            </div>
          }
        </app-ui-bottom-sheet>
      }
    </div>
  `,
})
export class AttendanceComponent {
  private liderService = inject(LiderJovemService);
  private teamDynamicsService = inject(TeamDynamicsService);
  private birthdaysService = inject(BirthdaysService);
  private eventsService = inject(EventsService);
  private supabaseService = inject(SupabaseService);
  private toastService = inject(ToastService);
  private confetti = inject(ConfettiService);
  public voiceService = inject(VoiceService);

  canEdit = this.teamDynamicsService.canEdit;
  isAdmin = computed(() => this.supabaseService.userRole() === 'admin');
  meetings = this.liderService.meetings;
  youths = this.liderService.activeYouths;
  allYouths = this.liderService.youths;
  attendance = this.liderService.attendance;
  agendaEvents = this.eventsService.events;

  activeMeeting = signal<Meeting | null>(null);
  callRsvpFilter = signal<CallRsvpFilter>('todos');
  extraYouthIdsByMeeting = signal<Record<string, string[]>>({});
  showAddExtraModal = signal(false);
  extraSearchControl = new FormControl('', { nonNullable: true });
  extraSearchText = signal('');
  savingExtraYouth = signal(false);

  newSurpriseForm = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    whatsapp: new FormControl('', { nonNullable: true }),
    cellGroup: new FormControl('Visitante', { nonNullable: true })
  });

  showMeetingModal = signal(false);
  editingMeetingId = signal<string | null>(null);
  savingMeeting = signal(false);
  meetingToDelete = signal<Meeting | null>(null);

  voiceModalYouth = signal<Youth | null>(null);
  voiceTextControl = new FormControl('', { nonNullable: true });

  showDailyDynamicModal = signal(false);
  drawnDynamic = signal<DynamicItem | null>(null);
  dailyRating = signal(5);
  dailyCommentControl = new FormControl('', { nonNullable: true });
  dailyDynamicSaved = signal(false);
  dailyLoading = signal(false);
  dailyError = signal<string | null>(null);

  meetingForm = new FormGroup({
    name: new FormControl('Culto de Jovens', { nonNullable: true, validators: [Validators.required] }),
    date: new FormControl(new Date().toISOString().split('T')[0], { nonNullable: true, validators: [Validators.required] }),
    type: new FormControl<MeetingType>('culto', { nonNullable: true }),
    agenda_event_id: new FormControl<string>('', { nonNullable: true })
  });

  constructor() {
    this.extraSearchControl.valueChanges.subscribe(v => this.extraSearchText.set(v));

    effect(() => {
      const req = this.liderService.requestedMeetingAction();
      if (!req) return;
      const m = this.meetings().find(item => item.id === req.meetingId);
      if (m) {
        this.selectMeetingForCall(m);
        this.liderService.clearRequestedMeeting();
      }
    });
  }

  linkedEvent = computed<AgendaEvent | null>(() => {
    const m = this.activeMeeting();
    if (!m?.agenda_event_id) return null;
    return this.agendaEvents().find(e => e.id === m.agenda_event_id) || null;
  });

  callRows = computed<AttendanceCallRow[]>(() => {
    const m = this.activeMeeting();
    if (!m) return [];
    const ev = this.linkedEvent();
    const attMap = new Map<string, boolean>();
    for (const a of this.attendance()) {
      if (a.meetingId === m.id) {
        attMap.set(a.youthId, a.present);
      }
    }

    const extraIds = new Set(this.extraYouthIdsByMeeting()[m.id] || []);
    const allYouthMap = new Map(this.allYouths().map(y => [y.id, y]));

    if (!ev) {
      const baseIds = new Set(this.youths().map(y => y.id));
      for (const id of extraIds) baseIds.add(id);
      for (const id of attMap.keys()) baseIds.add(id);

      return Array.from(baseIds)
        .map(id => allYouthMap.get(id))
        .filter((y): y is Youth => Boolean(y))
        .sort((a, b) => a.name.localeCompare(b.name))
        .map(youth => ({
          youth,
          invite: null,
          rsvpStatus: 'extra',
          isPresent: attMap.get(youth.id) ?? false
        }));
    }

    const invites = this.eventsService.getInvitesForEvent(ev.id);
    const inviteByYouth = new Map(invites.map(i => [i.youth_id, i]));
    const includeIds = new Set<string>();

    if (invites.length > 0) {
      for (const inv of invites) includeIds.add(inv.youth_id);
      for (const id of extraIds) includeIds.add(id);
      for (const id of attMap.keys()) includeIds.add(id);
    } else {
      for (const y of this.youths()) includeIds.add(y.id);
      for (const id of extraIds) includeIds.add(id);
      for (const id of attMap.keys()) includeIds.add(id);
    }

    const rankOrder: Record<InviteRsvpStatus | 'extra', number> = {
      confirmado: 0,
      talvez: 1,
      convidado: 2,
      extra: 3,
      nao_vai: 4
    };

    const rows: AttendanceCallRow[] = [];
    for (const youthId of includeIds) {
      const youth = allYouthMap.get(youthId);
      if (!youth) continue;
      const invite = inviteByYouth.get(youthId) || null;
      const rsvpStatus: InviteRsvpStatus | 'extra' = invite ? invite.rsvp : 'extra';
      rows.push({
        youth,
        invite,
        rsvpStatus,
        isPresent: attMap.get(youthId) ?? false
      });
    }

    return rows.sort((a, b) => {
      const ra = rankOrder[a.rsvpStatus] ?? 9;
      const rb = rankOrder[b.rsvpStatus] ?? 9;
      if (ra !== rb) return ra - rb;
      return a.youth.name.localeCompare(b.youth.name);
    });
  });

  eventCallCounts = computed(() => {
    const rows = this.callRows();
    return {
      todos: rows.length,
      confirmado: rows.filter(r => r.rsvpStatus === 'confirmado').length,
      talvez: rows.filter(r => r.rsvpStatus === 'talvez').length,
      convidado: rows.filter(r => r.rsvpStatus === 'convidado').length,
      nao_vai: rows.filter(r => r.rsvpStatus === 'nao_vai').length
    };
  });

  displayedCallRows = computed(() => {
    const rows = this.callRows();
    if (!this.linkedEvent()) return rows;
    const filter = this.callRsvpFilter();
    if (filter === 'todos') return rows;
    return rows.filter(r => r.rsvpStatus === filter);
  });

  eventCallSummary = computed(() => {
    const rows = this.callRows();
    const confirmed = rows.filter(r => r.rsvpStatus === 'confirmado');
    const confirmedPresent = confirmed.filter(r => r.isPresent).length;
    const confirmedAbsentList = confirmed.filter(r => !r.isPresent);
    return {
      confirmedTotal: confirmed.length,
      confirmedPresent,
      confirmedAbsent: confirmedAbsentList.length,
      confirmedAbsentList
    };
  });

  callYouthCount = computed(() => this.callRows().length);

  presentCount = computed(() => this.callRows().filter(r => r.isPresent).length);

  absentCount = computed(() => Math.max(0, this.callYouthCount() - this.presentCount()));

  unlistedYouths = computed(() => {
    const inCallIds = new Set(this.callRows().map(r => r.youth.id));
    return this.allYouths()
      .filter(y => !inCallIds.has(y.id))
      .sort((a, b) => a.name.localeCompare(b.name));
  });

  filteredUnlistedYouths = computed(() => {
    const q = this.extraSearchText().toLowerCase().trim();
    return this.unlistedYouths().filter(
      y => !q || y.name.toLowerCase().includes(q) || (y.cellGroup || '').toLowerCase().includes(q)
    );
  });

  selectMeetingForCall(meeting: Meeting) {
    this.callRsvpFilter.set('todos');
    this.activeMeeting.set(meeting);
  }

  getEventById(eventId?: string | null): AgendaEvent | null {
    if (!eventId) return null;
    return this.agendaEvents().find(e => e.id === eventId) || null;
  }

  getMeetingTypeName(type: MeetingType): string {
    switch (type) {
      case 'culto': return 'Culto';
      case 'celula': return 'Célula';
      case 'ensaio': return 'Ensaio';
      case 'evento': return 'Evento';
    }
  }

  isBirthdayToday(birthDate: string): boolean {
    return this.birthdaysService.isBirthdayToday(birthDate);
  }

  getEventsForDate(dateStr: string) {
    return this.eventsService.getEventsOnDate(dateStr);
  }

  getCareWhatsAppUrl(youth: Youth, ev: AgendaEvent): string {
    const firstName = youth.name.trim().split(/\s+/)[0] || 'Jovem';
    const msg = `Oi, ${firstName}! Sentimos sua falta hoje no *${ev.title}* 🙏 Está tudo bem com você? Qualquer coisa conta com a gente!`;
    const digits = normalizeWhatsAppDigits(youth.whatsapp);
    return digits
      ? `https://wa.me/55${digits}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
  }

  openAddExtraYouthModal() {
    if (!this.canEdit()) return;
    this.extraSearchControl.setValue('');
    this.newSurpriseForm.reset({ name: '', whatsapp: '', cellGroup: 'Visitante' });
    this.showAddExtraModal.set(true);
  }

  async addExistingYouthToCall(youth: Youth) {
    const m = this.activeMeeting();
    if (!m || !this.canEdit()) return;
    this.extraYouthIdsByMeeting.update(prev => {
      const cur = prev[m.id] || [];
      if (cur.includes(youth.id)) return prev;
      return { ...prev, [m.id]: [...cur, youth.id] };
    });
    const ev = this.linkedEvent();
    if (ev) {
      try {
        await this.eventsService.inviteYouths(ev.id, [youth.id]);
      } catch {
        // Already shown in extraYouthIdsByMeeting even if offline
      }
    }
    this.showAddExtraModal.set(false);
    this.toastService.success(`${youth.name.split(' ')[0]} adicionado à chamada!`);
  }

  async createSurpriseYouth() {
    const m = this.activeMeeting();
    if (!m || !this.canEdit()) return;
    const v = this.newSurpriseForm.getRawValue();
    if (!v.name.trim()) {
      this.toastService.error('Informe o nome do jovem.');
      return;
    }
    this.savingExtraYouth.set(true);
    try {
      const created = await this.liderService.addYouth({
        name: v.name.trim(),
        whatsapp: v.whatsapp,
        birthDate: '',
        cellGroup: v.cellGroup.trim() || 'Visitante'
      });
      this.extraYouthIdsByMeeting.update(prev => {
        const cur = prev[m.id] || [];
        return { ...prev, [m.id]: [...cur, created.id] };
      });
      this.showAddExtraModal.set(false);
      this.toastService.success(`${created.name.split(' ')[0]} cadastrado e incluído na chamada!`);
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.toastService.error(err.message || 'Erro ao cadastrar jovem.');
    } finally {
      this.savingExtraYouth.set(false);
    }
  }

  getYouthAttendance(meetingId: string, youthId: string): boolean {
    const record = this.attendance().find(a => a.meetingId === meetingId && a.youthId === youthId);
    return record ? record.present : false;
  }

  async toggleAttendance(meetingId: string, youthId: string, present: boolean) {
    if (!this.canEdit()) return;
    if (present && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(12);
    }
    try {
      await this.liderService.setAttendance(meetingId, youthId, present);
      const youth = this.allYouths().find(y => y.id === youthId);
      const firstName = youth ? youth.name.split(' ')[0] : 'Jovem';
      this.toastService.showWithUndo(
        present ? `${firstName} marcado como presente` : `${firstName} marcado como ausente`,
        async () => {
          await this.liderService.setAttendance(meetingId, youthId, !present);
          this.toastService.info('Presença desfeita.');
        },
        present ? 'success' : 'info',
        5000
      );
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.toastService.error(err.message || 'Erro ao atualizar presença.');
    }
  }

  finishAttendance() {
    this.confetti.burst(0.5, 0.3);
    this.toastService.success(`Chamada salva com ${this.presentCount()} presentes!`);
    this.activeMeeting.set(null);
  }

  openDailyDynamicModal() {
    this.dailyDynamicSaved.set(false);
    this.dailyError.set(null);
    this.dailyRating.set(5);
    this.dailyCommentControl.setValue('');
    const picked = this.teamDynamicsService.drawRandomDynamic(this.teamDynamicsService.dynamics());
    this.drawnDynamic.set(picked);
    this.showDailyDynamicModal.set(true);
  }

  drawAnotherDynamic() {
    this.dailyDynamicSaved.set(false);
    this.dailyError.set(null);
    const list = this.teamDynamicsService.dynamics();
    const curId = this.drawnDynamic()?.id;
    const pool = list.length > 1 && curId ? list.filter(d => d.id !== curId) : list;
    const picked = this.teamDynamicsService.drawRandomDynamic(pool);
    this.drawnDynamic.set(picked);
  }

  async loadInitialAndDraw() {
    this.dailyError.set(null);
    this.dailyLoading.set(true);
    try {
      await this.teamDynamicsService.loadInitialDynamics();
      const picked = this.teamDynamicsService.drawRandomDynamic(this.teamDynamicsService.dynamics());
      this.drawnDynamic.set(picked);
      this.toastService.success('15 dinâmicas iniciais carregadas!');
    } catch (e: unknown) {
      const err = e as { message?: string };
      const msg = err.message || 'Erro ao carregar dinâmicas iniciais.';
      this.dailyError.set(msg);
      this.toastService.error(msg);
    } finally {
      this.dailyLoading.set(false);
    }
  }

  async registerDailyDynamicUse() {
    const dyn = this.drawnDynamic();
    if (!dyn || !this.canEdit()) return;
    this.dailyError.set(null);
    this.dailyLoading.set(true);
    try {
      const meeting = this.activeMeeting();
      await this.teamDynamicsService.registerDynamicUse({
        dynamic_id: dyn.id,
        meeting_id: meeting?.id || null,
        used_at: meeting?.date || new Date().toISOString().split('T')[0],
        rating: this.dailyRating(),
        comment: this.dailyCommentControl.value
      });
      this.dailyDynamicSaved.set(true);
      this.confetti.burst(0.5, 0.35);
      this.toastService.success('Uso da dinâmica registrado!');
    } catch (e: unknown) {
      const err = e as { message?: string };
      const msg = err.message || 'Erro ao registrar uso da dinâmica.';
      this.dailyError.set(msg);
      this.toastService.error(msg);
    } finally {
      this.dailyLoading.set(false);
    }
  }

  onMeetingAgendaEventChange(eventId: string) {
    if (!eventId) return;
    const ev = this.agendaEvents().find(e => e.id === eventId);
    if (!ev) return;
    this.meetingForm.patchValue({
      name: ev.title,
      date: ev.event_date || new Date().toISOString().split('T')[0],
      type: 'evento'
    });
  }

  openNewMeetingModal() {
    if (!this.canEdit()) return;
    this.editingMeetingId.set(null);
    this.meetingForm.reset({
      name: 'Culto de Jovens',
      date: new Date().toISOString().split('T')[0],
      type: 'culto',
      agenda_event_id: ''
    });
    this.showMeetingModal.set(true);
  }

  openEditMeetingModal(meeting: Meeting) {
    if (!this.canEdit()) return;
    this.editingMeetingId.set(meeting.id);
    this.meetingForm.reset({
      name: meeting.name,
      date: meeting.date,
      type: meeting.type,
      agenda_event_id: meeting.agenda_event_id || ''
    });
    this.showMeetingModal.set(true);
  }

  closeMeetingModal() {
    this.showMeetingModal.set(false);
    this.editingMeetingId.set(null);
  }

  async saveMeeting() {
    if (this.meetingForm.invalid) {
      this.toastService.error('Preencha o nome e a data do encontro.');
      return;
    }
    const v = this.meetingForm.getRawValue();
    this.savingMeeting.set(true);
    try {
      const editId = this.editingMeetingId();
      const linkedEventId = v.agenda_event_id ? v.agenda_event_id : null;
      if (editId) {
        await this.liderService.updateMeeting(editId, {
          name: v.name,
          date: v.date,
          type: v.type,
          agenda_event_id: linkedEventId
        });
        const refreshed = this.meetings().find(m => m.id === editId);
        if (refreshed && this.activeMeeting()?.id === editId) {
          this.activeMeeting.set(refreshed);
        }
        this.closeMeetingModal();
        this.toastService.success('Cadastro atualizado');
      } else {
        const newId = await this.liderService.addMeeting({
          name: v.name,
          date: v.date,
          type: v.type,
          agenda_event_id: linkedEventId
        });
        this.closeMeetingModal();
        const created = this.meetings().find(m => m.id === newId);
        if (created) this.selectMeetingForCall(created);
        this.toastService.success('Encontro criado!');
      }
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.toastService.error(err.message || 'Erro ao salvar encontro.');
    } finally {
      this.savingMeeting.set(false);
    }
  }

  askDeleteMeeting(meeting: Meeting) {
    if (!this.isAdmin()) return;
    this.meetingToDelete.set(meeting);
  }

  async confirmDeleteMeeting() {
    const meeting = this.meetingToDelete();
    if (!meeting || !this.isAdmin()) return;
    try {
      await this.liderService.deleteMeeting(meeting.id);
      if (this.activeMeeting()?.id === meeting.id) {
        this.activeMeeting.set(null);
      }
      this.meetingToDelete.set(null);
      this.toastService.success('Encontro excluído!');
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.toastService.error(err.message || 'Erro ao excluir encontro.');
    }
  }

  openVoiceModalForYouth(youth: Youth) {
    if (!this.canEdit()) return;
    this.voiceModalYouth.set(youth);
    this.voiceTextControl.setValue('');
    this.voiceService.startListening();
  }

  closeVoiceModal() {
    this.voiceService.stopListening();
    this.voiceModalYouth.set(null);
  }

  async saveAttendanceVoiceNote() {
    const youth = this.voiceModalYouth();
    const text = this.voiceTextControl.value.trim() || this.voiceService.transcript().trim();
    if (youth && text) {
      try {
        await this.liderService.addNoteToYouth(youth.id, text, 'voice');
        this.toastService.success('Anotação salva!');
      } catch (e: unknown) {
        const err = e as { message?: string };
        this.toastService.error(err.message || 'Erro ao salvar anotação.');
      }
    }
    this.closeVoiceModal();
  }
}
