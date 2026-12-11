import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CareAlertItem, CareStatus, LiderJovemService, Youth } from '../../services/lider-jovem.service';
import { SupabaseService } from '../../services/supabase.service';
import { BirthdayPersonEntry, BirthdaysService } from '../../services/birthdays.service';
import { AgendaEvent, EventsService } from '../../services/events.service';
import { ToastService } from '../../services/toast.service';
import { UiIcon } from '../../ui/ui-icon';
import { UiAvatar, AvatarTone } from '../../ui/ui-avatar';
import { UiCard } from '../../ui/ui-card';
import { UiLogo } from '../../ui/ui-logo';
import { CareStatusBadge } from '../../ui/care-status-badge';
import { CareStatusSheet } from '../care/care-status-sheet';
import { RegisterContactSheet } from '../care/register-contact-sheet';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-home',
  imports: [
    CommonModule,
    UiIcon,
    UiAvatar,
    UiCard,
    UiLogo,
    CareStatusBadge,
    CareStatusSheet,
    RegisterContactSheet
  ],
  template: `
    <div class="max-w-5xl mx-auto px-3.5 sm:px-6 pt-3 pb-8 space-y-5 min-w-0">
      <!-- Aurora Hero Header -->
      <section class="lj-aurora rounded-3xl p-4 sm:p-7 text-white shadow-[var(--lj-shadow-lg)] relative overflow-hidden">
        <!-- Ambient blurred glows -->
        <div class="absolute -right-10 -top-12 w-52 h-52 rounded-full bg-white/15 blur-3xl pointer-events-none"></div>
        <div class="absolute -left-10 -bottom-16 w-56 h-56 rounded-full bg-pink-400/20 blur-3xl pointer-events-none"></div>

        <div class="relative z-10 flex items-start justify-between gap-2.5 min-w-0">
          <div class="flex items-start gap-3 min-w-0 flex-1">
            <app-ui-logo variant="icon" [size]="34" badge="aurora" />
            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-white/90">
                <span class="font-display"><span class="font-normal">Cuida</span><span class="font-extrabold">Jovem</span></span>
                <span class="opacity-60">·</span>
                <span class="break-words">{{ orgName() }}</span>
                @if (todayBirthdays().length > 0) {
                  <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E8B84A] text-[#0A0F1E] text-[11px] font-bold shrink-0">
                    <app-ui-icon name="cake" [size]="12" />
                    Hoje
                  </span>
                }
              </div>
              <h1 class="font-display text-2xl sm:text-3xl font-extrabold tracking-tight mt-1 break-words leading-tight">
                {{ getGreeting() }}, {{ leaderName() }}
              </h1>
            </div>
          </div>

          <div class="flex items-center gap-2 shrink-0">
            <button
              type="button"
              (click)="toggleThemeQuick()"
              class="w-12 h-12 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/20 backdrop-blur-md flex items-center justify-center transition active:scale-[0.97] cursor-pointer"
              [attr.aria-label]="isDarkActive() ? 'Mudar para modo claro' : 'Mudar para modo escuro'"
              title="Alternar tema"
            >
              <app-ui-icon [name]="isDarkActive() ? 'sun' : 'moon'" [size]="20" />
            </button>
            <button
              type="button"
              (click)="navigateToMore('ajustes')"
              class="w-12 h-12 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/20 backdrop-blur-md flex items-center justify-center transition active:scale-[0.97] cursor-pointer"
              aria-label="Abrir configurações"
              title="Configurações"
            >
              <app-ui-icon name="settings" [size]="20" />
            </button>
          </div>
        </div>

        <!-- Quick Status Strip inside Hero -->
        <div class="relative z-10 mt-5 pt-4 border-t border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-white/95">
          <div class="flex items-center gap-x-4 gap-y-1.5 flex-wrap text-xs sm:text-sm">
            <span class="inline-flex items-center gap-1.5 font-medium">
              <app-ui-icon name="calendar" [size]="15" />
              {{ stats().meetingsCount }} {{ stats().meetingsCount === 1 ? 'encontro' : 'encontros' }}
            </span>
            <span class="inline-flex items-center gap-1.5 font-medium">
              <app-ui-icon name="heart" [size]="15" />
              {{ youthsInCare().length }} {{ youthsInCare().length === 1 ? 'jovem para cuidar' : 'jovens para cuidar' }}
            </span>
          </div>
          <button
            type="button"
            (click)="navigateToTab('chamada')"
            class="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-white text-[#0A0F1E] font-extrabold text-sm shadow-sm hover:bg-white/95 transition active:scale-[0.97] cursor-pointer min-h-[48px]"
          >
            <app-ui-icon name="clipboard-check" [size]="18" />
            <span>Fazer chamada</span>
          </button>
        </div>
      </section>

      <!-- Mini Barra de Resumo de Cuidado -->
      <app-ui-card padding="sm">
        <div class="space-y-3">
          <div class="flex items-center justify-between gap-2">
            <span class="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
              <app-ui-icon name="heart" [size]="16" iconClass="text-[#6D5DFB]" />
              <span>Cuidado pastoral</span>
            </span>
            <button
              type="button"
              (click)="navigateToTab('alertas')"
              class="min-h-[48px] px-2 text-xs font-bold text-[#6D5DFB] dark:text-indigo-400 inline-flex items-center gap-1 hover:underline cursor-pointer shrink-0"
            >
              <span>Ver alertas</span>
              <app-ui-icon name="chevron-right" [size]="15" />
            </button>
          </div>

          <div class="h-2.5 w-full rounded-full overflow-hidden bg-slate-100 dark:bg-white/[0.06] flex">
            @if (stats().youthsCount > 0) {
              <div
                class="bg-[#22C55E] transition-all duration-300"
                [style.width.%]="carePercent('verde')"
              ></div>
              <div
                class="bg-[#F59E0B] transition-all duration-300"
                [style.width.%]="carePercent('amarelo')"
              ></div>
              <div
                class="bg-[#EF4444] transition-all duration-300"
                [style.width.%]="carePercent('vermelho')"
              ></div>
            }
          </div>

          <div class="grid grid-cols-1 min-[340px]:grid-cols-3 gap-2">
            <button
              type="button"
              (click)="navigateToTab('jovens')"
              class="p-3 rounded-2xl bg-[#22C55E]/12 text-center flex flex-col items-center justify-center gap-1 min-h-[92px] transition hover:brightness-95 active:scale-[0.98] cursor-pointer"
            >
              <app-ui-icon name="check-circle-2" [size]="20" iconClass="text-[#22C55E]" />
              <div class="font-display text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums leading-none">
                {{ careCounts().verde }}
              </div>
              <div class="text-xs font-bold text-emerald-800 dark:text-emerald-300 leading-tight break-words">
                Bem
              </div>
            </button>

            <button
              type="button"
              (click)="navigateToTab('alertas')"
              class="p-3 rounded-2xl bg-[#F59E0B]/14 text-center flex flex-col items-center justify-center gap-1 min-h-[92px] transition hover:brightness-95 active:scale-[0.98] cursor-pointer"
            >
              <app-ui-icon name="clock" [size]="20" iconClass="text-[#F59E0B]" />
              <div class="font-display text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums leading-none">
                {{ careCounts().amarelo }}
              </div>
              <div class="text-xs font-bold text-amber-800 dark:text-amber-300 leading-tight break-words">
                Atenção
              </div>
            </button>

            <button
              type="button"
              (click)="navigateToTab('alertas')"
              class="p-3 rounded-2xl bg-[#EF4444]/14 text-center flex flex-col items-center justify-center gap-1 min-h-[92px] transition hover:brightness-95 active:scale-[0.98] cursor-pointer"
            >
              <app-ui-icon name="alert-triangle" [size]="20" iconClass="text-[#EF4444]" />
              <div class="font-display text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums leading-none">
                {{ careCounts().vermelho }}
              </div>
              <div class="text-xs font-bold text-rose-800 dark:text-rose-300 leading-tight break-words">
                Preocupante
              </div>
            </button>
          </div>
        </div>
      </app-ui-card>

      <!-- Card Destacado: Precisam de atenção -->
      <app-ui-card padding="md">
        <div class="space-y-4">
          <div class="flex flex-wrap items-start justify-between gap-2.5">
            <div class="flex items-start gap-2.5 min-w-0 flex-1">
              <div
                class="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
                [class]="stats().inRiskCount > 0 ? 'bg-[#EF4444]/12 text-[#EF4444]' : featuredAlerts().length > 0 ? 'bg-[#F59E0B]/15 text-[#F59E0B]' : 'bg-[#22C55E]/12 text-[#22C55E]'"
              >
                <app-ui-icon [name]="featuredAlerts().length > 0 ? 'bell' : 'check-circle-2'" [size]="19" />
              </div>
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-2 flex-wrap">
                  <h2 class="font-display font-bold text-slate-900 dark:text-white text-lg leading-snug">
                    Precisam de atenção
                  </h2>
                  @if (activeAlerts().length > 0) {
                    <span
                      class="px-2 py-0.5 rounded-full text-xs font-extrabold tabular-nums"
                      [class]="stats().inRiskCount > 0 ? 'bg-[#EF4444]/15 text-rose-700 dark:text-rose-300' : 'bg-[#F59E0B]/15 text-amber-800 dark:text-amber-300'"
                    >
                      {{ activeAlerts().length }}
                    </span>
                  }
                </div>
                <p class="text-xs text-slate-600 dark:text-slate-400 break-words mt-0.5">
                  Prioridade por status, faltas seguidas e tempo sem contato
                </p>
              </div>
            </div>

            <button
              type="button"
              (click)="navigateToTab('alertas')"
              class="px-3.5 py-2.5 rounded-2xl bg-slate-100 dark:bg-white/[0.06] hover:bg-[#6D5DFB]/15 text-slate-800 dark:text-indigo-300 text-xs font-bold inline-flex items-center gap-1.5 min-h-[48px] transition cursor-pointer shrink-0"
            >
              <span>Ver todos</span>
              <app-ui-icon name="chevron-right" [size]="15" />
            </button>
          </div>

          @if (featuredAlerts().length === 0) {
            <div class="p-4 rounded-2xl bg-[#22C55E]/8 border border-[#22C55E]/20 flex items-start gap-3">
              <div class="w-10 h-10 rounded-xl bg-[#22C55E]/15 text-[#22C55E] flex items-center justify-center shrink-0">
                <app-ui-icon name="check-circle-2" [size]="20" />
              </div>
              <div class="min-w-0">
                <div class="text-sm font-bold text-slate-900 dark:text-white break-words">Todos os jovens estão bem acompanhados</div>
                <div class="text-xs text-slate-600 dark:text-slate-400 break-words mt-0.5">Nenhum alerta pendente de contato ou faltas no momento.</div>
              </div>
            </div>
          } @else {
            <div class="space-y-3">
              @for (item of featuredAlerts(); track item.youth.id) {
                <div class="p-3.5 rounded-2xl bg-slate-50/90 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] space-y-3">
                  <div class="flex items-start gap-3 min-w-0">
                    <div class="relative shrink-0">
                      <app-ui-avatar
                        [name]="item.youth.name"
                        size="md"
                        [tone]="careAvatarTone(item.summary.effectiveStatus)"
                      />
                      <span
                        class="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full ring-2 ring-white dark:ring-[#131A2E]"
                        [class]="careDotClass(item.summary.effectiveStatus)"
                      ></span>
                    </div>

                    <div class="min-w-0 flex-1 space-y-1">
                      <span class="block font-bold text-slate-900 dark:text-white text-base leading-snug line-clamp-2 break-words">
                        {{ item.youth.name }}
                      </span>
                      <div class="flex items-center gap-1.5 flex-wrap">
                        <app-care-status-badge [status]="item.summary.effectiveStatus" [compact]="true" />
                        @if (item.summary.consecutiveAbsences > 0) {
                          <span class="px-2 py-0.5 rounded-full bg-slate-200/80 dark:bg-white/[0.08] text-xs font-semibold text-slate-700 dark:text-slate-200">
                            {{ item.summary.consecutiveAbsences === 1 ? '1 falta seguida' : item.summary.consecutiveAbsences + ' faltas seguidas' }}
                          </span>
                        }
                      </div>
                      <div class="text-xs text-slate-600 dark:text-slate-400 tabular-nums break-words">
                        {{ formatContactDays(item.summary.daysSinceLastContact) }}
                      </div>
                    </div>
                  </div>

                  <!-- Extra alert tags -->
                  @if (item.summary.noContactOver14Days || item.summary.redWithoutRecentNote || isYouthBirthdayWeek(item.youth)) {
                    <div class="flex flex-wrap gap-1.5">
                      @if (item.summary.noContactOver14Days) {
                        <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-orange-500/15 text-orange-800 dark:text-orange-300 text-xs font-bold">
                          <app-ui-icon name="phone-call" [size]="12" />
                          <span>Sem contato +14d</span>
                        </span>
                      }
                      @if (item.summary.redWithoutRecentNote) {
                        <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-800 dark:text-rose-300 text-xs font-bold">
                          <app-ui-icon name="file-text" [size]="12" />
                          <span>Sem anotação recente</span>
                        </span>
                      }
                      @if (isYouthBirthdayWeek(item.youth)) {
                        <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#E8B84A]/20 text-amber-900 dark:text-[#E8B84A] text-xs font-bold">
                          <app-ui-icon name="cake" [size]="12" />
                          <span>Aniv. na semana</span>
                        </span>
                      }
                    </div>
                  }

                  <!-- Reason restricted to admin & leader -->
                  @if (canEdit() && item.summary.careReason) {
                    <p class="text-xs text-slate-700 dark:text-slate-200 bg-white dark:bg-[#131A2E] rounded-xl px-3 py-2 border border-slate-200/60 dark:border-white/[0.06] break-words leading-relaxed">
                      <strong class="text-[#6D5DFB] dark:text-indigo-300">Motivo:</strong> {{ item.summary.careReason }}
                    </p>
                  }

                  <!-- Suggestion banner when manual status worsens automatically -->
                  @if (canEdit() && item.summary.suggestedStatus) {
                    <div class="p-3 rounded-xl bg-[#F59E0B]/12 border border-[#F59E0B]/30 flex flex-wrap items-center justify-between gap-2">
                      <span class="text-xs font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1.5 min-w-0 flex-1 break-words">
                        <app-ui-icon name="alert-triangle" [size]="15" iconClass="text-[#F59E0B] shrink-0" />
                        <span>Sugerimos mudar para {{ statusWord(item.summary.suggestedStatus) }}</span>
                      </span>
                      <button
                        type="button"
                        (click)="acceptSuggestedCareStatus(item.youth.id)"
                        class="px-3.5 py-2 min-h-[44px] rounded-xl bg-[#F59E0B] text-slate-950 text-xs font-extrabold shrink-0 cursor-pointer"
                      >
                        Aceitar
                      </button>
                    </div>
                  }

                  <!-- Actions -->
                  <div class="grid grid-cols-1 min-[360px]:grid-cols-2 sm:flex sm:flex-wrap gap-2">
                    @if (item.youth.whatsapp) {
                      <a
                        [href]="getAlertWhatsAppLink(item)"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="min-h-[48px] px-3.5 py-2.5 bg-[#22C55E] hover:bg-emerald-600 text-white rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 shadow-xs transition"
                      >
                        <app-ui-icon name="message-circle" [size]="16" />
                        <span>WhatsApp</span>
                      </a>
                    }

                    @if (canEdit()) {
                      <button
                        type="button"
                        (click)="openRegisterContact(item.youth)"
                        class="min-h-[48px] px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#131A2E] border border-slate-200/80 dark:border-white/[0.08] text-slate-800 dark:text-slate-100 text-xs font-bold inline-flex items-center justify-center gap-2 hover:border-emerald-400/50 transition cursor-pointer"
                      >
                        <app-ui-icon name="phone-call" [size]="16" />
                        <span>Registrar contato</span>
                      </button>

                      <button
                        type="button"
                        (click)="openChangeStatus(item.youth)"
                        class="min-h-[48px] min-[360px]:col-span-2 sm:col-span-1 px-3.5 py-2.5 rounded-xl bg-indigo-50 dark:bg-[#6D5DFB]/20 text-[#6D5DFB] dark:text-indigo-300 text-xs font-bold inline-flex items-center justify-center gap-2 hover:brightness-95 transition cursor-pointer"
                      >
                        <app-ui-icon name="sliders-horizontal" [size]="16" />
                        <span>Mudar status</span>
                      </button>
                    }
                  </div>
                </div>
              }
            </div>
          }
        </div>
      </app-ui-card>

      <!-- Card Próximo Evento -->
      <app-ui-card padding="md">
        @if (nextEvent(); as ev) {
          @let evStats = getNextEventStats(ev);
          <div class="space-y-3.5">
            <div class="flex flex-wrap items-start justify-between gap-2.5">
              <div class="flex items-start gap-3 min-w-0 flex-1">
                <div class="w-11 h-11 rounded-2xl lj-gradient-primary text-white flex items-center justify-center shrink-0 shadow-[0_6px_16px_rgba(109,93,251,0.28)]">
                  <app-ui-icon name="map-pin" [size]="20" />
                </div>
                <div class="min-w-0 flex-1">
                  <div class="flex items-center gap-2 flex-wrap">
                    <span class="text-xs font-bold uppercase tracking-wider text-[#6D5DFB] dark:text-indigo-400">
                      Próximo evento · {{ ev.event_type }}
                    </span>
                    @if (evStats.daysUntil !== null) {
                      <span
                        class="px-2 py-0.5 rounded-full text-xs font-extrabold tabular-nums"
                        [class]="evStats.daysUntil === 0
                          ? 'bg-[#E8B84A] text-[#0A0F1E]'
                          : 'bg-[#6D5DFB]/12 text-[#6D5DFB] dark:text-indigo-300'"
                      >
                        {{ formatEventDays(evStats.daysUntil) }}
                      </span>
                    }
                  </div>
                  <h2 class="font-display font-extrabold text-slate-900 dark:text-white text-lg break-words leading-snug mt-0.5">
                    {{ ev.title }}
                  </h2>
                  <div class="text-xs text-slate-600 dark:text-slate-400 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 mt-1 tabular-nums break-words">
                    <span>{{ formatEventDate(ev.event_date) }}@if (ev.start_time) { · {{ ev.start_time }} }</span>
                    @if (ev.location) {
                      <span>· {{ ev.location }}</span>
                    }
                    <span class="font-semibold text-emerald-700 dark:text-emerald-400">· {{ evStats.confirmedCount }}/{{ evStats.totalInvited }} confirmados</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                (click)="navigateToEvents()"
                class="px-3.5 py-2.5 rounded-2xl bg-slate-100 dark:bg-white/[0.06] hover:bg-[#6D5DFB]/15 text-slate-800 dark:text-indigo-300 text-xs font-bold inline-flex items-center gap-1.5 min-h-[48px] transition cursor-pointer shrink-0"
              >
                <span>Ver agenda</span>
                <app-ui-icon name="chevron-right" [size]="15" />
              </button>
            </div>

            @if (nextEventAlertText(ev); as alertMsg) {
              <div class="p-3 rounded-2xl bg-[#F59E0B]/12 border border-[#F59E0B]/30 flex items-start gap-2 text-xs font-bold text-amber-900 dark:text-amber-200">
                <app-ui-icon name="alert-triangle" [size]="16" iconClass="text-[#F59E0B] shrink-0 mt-0.5" />
                <span class="break-words">{{ alertMsg }}</span>
              </div>
            }

            <div class="flex flex-col min-[360px]:flex-row flex-wrap items-stretch min-[360px]:items-center gap-2">
              <button
                type="button"
                (click)="sendEventReminder(ev.id)"
                class="min-h-[48px] px-4 py-2.5 rounded-xl bg-[#22C55E] hover:bg-emerald-600 text-white text-xs font-bold inline-flex items-center justify-center gap-2 shadow-xs transition cursor-pointer flex-1"
              >
                <app-ui-icon name="send" [size]="15" />
                <span>Enviar lembrete</span>
              </button>
              <button
                type="button"
                (click)="openEventGuests(ev.id)"
                class="min-h-[48px] px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200/70 dark:hover:bg-white/[0.1] text-slate-800 dark:text-slate-100 text-xs font-bold inline-flex items-center justify-center gap-2 transition cursor-pointer flex-1"
              >
                <app-ui-icon name="users" [size]="15" />
                <span>Confirmados ({{ evStats.confirmedCount }}/{{ evStats.totalInvited }})</span>
              </button>
            </div>
          </div>
        } @else {
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="flex items-center gap-3 min-w-0 flex-1">
              <div class="w-10 h-10 rounded-2xl bg-[#6D5DFB]/12 text-[#6D5DFB] flex items-center justify-center shrink-0">
                <app-ui-icon name="map-pin" [size]="19" />
              </div>
              <div class="min-w-0">
                <h2 class="font-display font-bold text-slate-900 dark:text-white text-base">Próximo evento</h2>
                <p class="text-xs text-slate-600 dark:text-slate-400 break-words">Nenhum evento próximo agendado ainda.</p>
              </div>
            </div>
            <button
              type="button"
              (click)="navigateToEvents()"
              class="min-h-[48px] px-4 py-2.5 rounded-2xl lj-gradient-primary text-white text-xs font-bold inline-flex items-center gap-2 shadow-xs transition cursor-pointer shrink-0"
            >
              <app-ui-icon name="plus" [size]="16" />
              <span>Agendar</span>
            </button>
          </div>
        }
      </app-ui-card>

      <!-- Bento Grid Overview -->
      <section class="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <!-- Bento 1: Jovens Ativos (Large 2-col card, Indigo #6D5DFB) -->
        <button
          type="button"
          (click)="navigateToTab('jovens')"
          class="col-span-2 lj-card lj-card-hover p-4 sm:p-5 text-left flex flex-col justify-between gap-3 cursor-pointer group"
        >
          <div class="flex items-start justify-between gap-3">
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-11 h-11 rounded-2xl bg-[#6D5DFB]/12 text-[#6D5DFB] flex items-center justify-center shrink-0">
                <app-ui-icon name="users" [size]="21" />
              </div>
              <div class="min-w-0">
                <span class="text-xs font-semibold text-slate-600 dark:text-slate-400">Jovens ativos</span>
                <div class="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tabular-nums tracking-tight mt-0.5">
                  {{ stats().youthsCount }}
                </div>
              </div>
            </div>

            <span class="inline-flex items-center gap-1 text-xs font-semibold text-[#6D5DFB] dark:text-indigo-400 group-hover:translate-x-0.5 transition shrink-0">
              <span>Ver lista</span>
              <app-ui-icon name="chevron-right" [size]="16" />
            </span>
          </div>

          <div class="flex items-end justify-between gap-3">
            <div class="text-xs text-slate-600 dark:text-slate-400 break-words">
              <span>{{ activeGroupsCount() }} {{ activeGroupsCount() === 1 ? 'célula/grupo' : 'células/grupos' }}</span>
              <span class="mx-1.5" aria-hidden="true">·</span>
              <span class="text-emerald-700 dark:text-[#22C55E] font-semibold">{{ greenCount() }} assíduos</span>
            </div>

            <!-- Sparkline SVG -->
            <svg viewBox="0 0 120 34" class="w-24 sm:w-28 h-9 shrink-0 overflow-visible" aria-hidden="true">
              <defs>
                <linearGradient id="sparkIndigoGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="#6D5DFB" stop-opacity="0.28" />
                  <stop offset="100%" stop-color="#6D5DFB" stop-opacity="0" />
                </linearGradient>
              </defs>
              <path [attr.d]="youthSparkline().area" fill="url(#sparkIndigoGrad)" />
              <path [attr.d]="youthSparkline().line" fill="none" stroke="#6D5DFB" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </div>
        </button>

        <!-- Bento 2: Presença Média (Cyan #0EA5E9) -->
        <button
          type="button"
          (click)="navigateToTab('chamada')"
          class="col-span-1 lj-card lj-card-hover p-4 sm:p-5 text-left flex flex-col justify-between gap-3 cursor-pointer min-w-0"
        >
          <div class="flex items-center justify-between gap-2">
            <div class="w-10 h-10 rounded-2xl bg-sky-500/12 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
              <app-ui-icon name="clipboard-check" [size]="19" />
            </div>
            <svg viewBox="0 0 80 28" class="w-14 sm:w-16 h-7 shrink-0 overflow-visible" aria-hidden="true">
              <path [attr.d]="attendanceSparkline().line" fill="none" stroke="#0EA5E9" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </div>
          <div>
            <span class="text-xs font-semibold text-slate-600 dark:text-slate-400 break-words">Presença média</span>
            <div class="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tabular-nums tracking-tight mt-0.5">
              {{ stats().attendanceRate }}<span class="text-xl text-sky-500">%</span>
            </div>
          </div>
        </button>

        <!-- Bento 3: Em Risco (Vermelho / Preocupante) -->
        <button
          type="button"
          (click)="navigateToTab('alertas')"
          class="col-span-1 lj-card lj-card-hover p-4 sm:p-5 text-left flex flex-col justify-between gap-3 cursor-pointer min-w-0"
        >
          <div class="flex items-center justify-between gap-2">
            <div
              class="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
              [class]="stats().inRiskCount > 0 ? 'bg-[#EF4444]/12 text-[#EF4444]' : careCounts().amarelo > 0 ? 'bg-[#F59E0B]/15 text-[#F59E0B]' : 'bg-[#22C55E]/12 text-[#22C55E]'"
            >
              <app-ui-icon [name]="stats().inRiskCount > 0 ? 'alert-triangle' : careCounts().amarelo > 0 ? 'clock' : 'check-circle-2'" [size]="19" />
            </div>
            <span
              class="w-2.5 h-2.5 rounded-full shrink-0"
              [class]="stats().inRiskCount > 0 ? 'bg-[#EF4444]' : careCounts().amarelo > 0 ? 'bg-[#F59E0B]' : 'bg-[#22C55E]'"
            ></span>
          </div>
          <div>
            <span class="text-xs font-semibold text-slate-600 dark:text-slate-400 break-words">Em risco</span>
            <div class="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tabular-nums tracking-tight mt-0.5">
              {{ stats().inRiskCount }}
            </div>
            @if (careCounts().amarelo > 0) {
              <div class="text-xs font-semibold text-amber-700 dark:text-amber-300 mt-0.5 tabular-nums break-words">
                {{ careCounts().amarelo }} em atenção
              </div>
            } @else if (stats().inRiskCount === 0) {
              <div class="text-xs font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5">
                Todos bem
              </div>
            }
          </div>
        </button>

        <!-- Bento 4: Saldo em Caixa (Large 2-col card, Emerald #22C55E) -->
        <button
          type="button"
          (click)="navigateToTab('financeiro')"
          class="col-span-2 lj-card lj-card-hover p-4 sm:p-5 text-left flex flex-col justify-between gap-3 cursor-pointer group"
        >
          <div class="flex items-start justify-between gap-3">
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-11 h-11 rounded-2xl bg-[#22C55E]/12 text-[#22C55E] flex items-center justify-center shrink-0">
                <app-ui-icon name="wallet" [size]="21" />
              </div>
              <div class="min-w-0">
                <span class="text-xs font-semibold text-slate-600 dark:text-slate-400">Saldo em caixa</span>
                <div class="font-display text-2xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tabular-nums tracking-tight mt-0.5 break-words">
                  {{ stats().saldoGeral | currency:'BRL':'symbol':'1.0-0' }}
                </div>
              </div>
            </div>

            <span class="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-[#22C55E] group-hover:translate-x-0.5 transition shrink-0">
              <span>Caixa</span>
              <app-ui-icon name="chevron-right" [size]="16" />
            </span>
          </div>

          <div class="flex items-end justify-between gap-3">
            <div class="text-xs text-slate-600 dark:text-slate-400 break-words">
              <span>A receber:</span>
              <strong class="text-amber-700 dark:text-[#F59E0B] tabular-nums ml-1">
                {{ stats().pendenteReceber | currency:'BRL':'symbol':'1.2-2' }}
              </strong>
            </div>

            <svg viewBox="0 0 120 34" class="w-24 sm:w-28 h-9 shrink-0 overflow-visible" aria-hidden="true">
              <defs>
                <linearGradient id="sparkEmeraldGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="#22C55E" stop-opacity="0.28" />
                  <stop offset="100%" stop-color="#22C55E" stop-opacity="0" />
                </linearGradient>
              </defs>
              <path [attr.d]="financeSparkline().area" fill="url(#sparkEmeraldGrad)" />
              <path [attr.d]="financeSparkline().line" fill="none" stroke="#22C55E" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </div>
        </button>

        <!-- Bento 5: Aniversariantes (Gold #E8B84A) -->
        <button
          type="button"
          (click)="navigateToBirthdays()"
          class="col-span-1 lj-card lj-card-hover p-4 sm:p-5 text-left flex flex-col justify-between gap-3 cursor-pointer min-w-0"
        >
          <div class="flex items-center justify-between gap-2">
            <div class="w-10 h-10 rounded-2xl bg-[#E8B84A]/18 text-amber-700 dark:text-[#E8B84A] flex items-center justify-center shrink-0">
              <app-ui-icon name="cake" [size]="19" />
            </div>
            @if (todayBirthdays().length > 0) {
              <span class="px-2 py-0.5 rounded-full bg-[#E8B84A] text-[#0A0F1E] text-[11px] font-extrabold">Hoje</span>
            }
          </div>
          <div>
            <span class="text-xs font-semibold text-slate-600 dark:text-slate-400 break-words">Aniversariantes</span>
            <div class="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tabular-nums tracking-tight mt-0.5">
              {{ currentMonthBirthdaysCount() }}
            </div>
            <div class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">neste mês</div>
          </div>
        </button>

        <!-- Bento 6: Pedidos Abertos (Orange #F97316) -->
        <button
          type="button"
          (click)="navigateToTab('pedidos')"
          class="col-span-1 lj-card lj-card-hover p-4 sm:p-5 text-left flex flex-col justify-between gap-3 cursor-pointer min-w-0"
        >
          <div class="flex items-center justify-between gap-2">
            <div class="w-10 h-10 rounded-2xl bg-orange-500/12 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0">
              <app-ui-icon name="shopping-bag" [size]="19" />
            </div>
            <app-ui-icon name="chevron-right" [size]="16" iconClass="text-slate-400" />
          </div>
          <div>
            <span class="text-xs font-semibold text-slate-600 dark:text-slate-400 break-words">Pedidos abertos</span>
            <div class="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tabular-nums tracking-tight mt-0.5">
              {{ stats().ordersSummary.totalOpenOrders }}
            </div>
            <div class="text-xs text-slate-600 dark:text-slate-400 mt-0.5 break-words tabular-nums">
              {{ stats().ordersSummary.faltamPagar }} pagto · {{ stats().ordersSummary.faltamRetirar }} retirada
            </div>
          </div>
        </button>
      </section>

      <!-- Two-Column Desktop Split for Birthdays & Pastoral Care -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        <!-- Aniversariantes (Hoje + Próximos 3) -->
        <app-ui-card padding="md">
          <div class="space-y-4">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2.5 min-w-0">
                <div class="w-10 h-10 rounded-2xl bg-[#E8B84A]/18 text-amber-700 dark:text-[#E8B84A] flex items-center justify-center shrink-0">
                  <app-ui-icon name="cake" [size]="19" />
                </div>
                <div class="min-w-0">
                  <h2 class="font-display font-bold text-slate-900 dark:text-white text-lg leading-tight">Aniversariantes</h2>
                  <p class="text-xs text-slate-600 dark:text-slate-400">Hoje e próximos dias</p>
                </div>
              </div>
              <button
                type="button"
                (click)="navigateToBirthdays()"
                class="px-3.5 py-2.5 rounded-2xl bg-slate-100 dark:bg-white/[0.06] hover:bg-[#E8B84A]/20 text-slate-800 dark:text-[#E8B84A] text-xs font-bold inline-flex items-center gap-1 min-h-[48px] transition cursor-pointer shrink-0"
              >
                <span>Ver mês</span>
                <app-ui-icon name="chevron-right" [size]="15" />
              </button>
            </div>

            @if (todayBirthdays().length > 0) {
              <div class="p-4 rounded-2xl bg-amber-50/90 dark:bg-[#1E1B16] border border-[#E8B84A]/45 flex flex-wrap items-center justify-between gap-3">
                <div class="flex items-center gap-3 min-w-0 flex-1">
                  <div class="w-10 h-10 rounded-xl bg-[#E8B84A] text-[#0A0F1E] flex items-center justify-center shrink-0">
                    <app-ui-icon name="sparkles" [size]="19" />
                  </div>
                  <div class="min-w-0 flex-1">
                    <div class="text-xs font-extrabold text-amber-900 dark:text-[#E8B84A]">
                      Hoje tem {{ todayBirthdays().length === 1 ? 'aniversário!' : todayBirthdays().length + ' aniversariantes!' }}
                    </div>
                    <div class="text-xs text-amber-900/80 dark:text-slate-200 break-words">
                      {{ getTodayNamesText() }}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  (click)="navigateToBirthdays()"
                  class="min-h-[48px] px-4 py-2.5 rounded-xl bg-[#E8B84A] text-[#0A0F1E] text-xs font-extrabold shrink-0 transition active:scale-[0.97] cursor-pointer"
                >
                  Parabenizar
                </button>
              </div>
            }

            @if (homeBirthdayList().length === 0) {
              <div class="text-center py-6 text-slate-600 dark:text-slate-400 text-sm">
                Nenhum aniversário cadastrado ainda. Informe as datas de nascimento para acompanhar aqui.
              </div>
            } @else {
              <div class="space-y-2.5">
                @for (person of homeBirthdayList(); track person.key) {
                  @let greeted = isGreeted(person);
                  <div
                    class="flex flex-col min-[380px]:flex-row min-[380px]:items-center justify-between p-3 rounded-2xl gap-2.5 border transition"
                    [class.bg-amber-50/60]="person.isToday"
                    [class.dark:bg-amber-950/20]="person.isToday"
                    [class.border-[#E8B84A]/40]="person.isToday"
                    [class.bg-slate-50/80]="!person.isToday"
                    [class.dark:bg-white/[0.03]]="!person.isToday"
                    [class.border-slate-200/70]="!person.isToday"
                    [class.dark:border-white/[0.06]]="!person.isToday"
                  >
                    <div class="flex items-start gap-3 min-w-0 flex-1">
                      <app-ui-avatar
                        [name]="person.name"
                        size="sm"
                        [tone]="person.isToday || person.personType === 'team' ? 'gold' : 'indigo'"
                      />
                      <div class="min-w-0 flex-1">
                        <div class="flex items-center gap-1.5 flex-wrap">
                          <span class="font-bold text-slate-900 dark:text-white text-sm leading-snug line-clamp-2 break-words">{{ person.name }}</span>
                          @if (greeted) {
                            <span class="inline-flex items-center gap-0.5 text-xs font-bold text-emerald-700 dark:text-[#22C55E]">
                              <app-ui-icon name="check" [size]="12" />
                              Parabenizado
                            </span>
                          }
                        </div>
                        <div class="text-xs text-slate-600 dark:text-slate-400 break-words tabular-nums mt-0.5">
                          <span [class.text-amber-800]="person.isToday" [class.dark:text-[#E8B84A]]="person.isToday" [class.font-bold]="person.isToday">
                            {{ formatDayMonth(person) }} · {{ getDaysLabel(person) }}
                          </span>
                          @if (person.turningAge !== null) {
                            <span> · Faz {{ person.turningAge }} anos</span>
                          }
                          @if (person.personType === 'team') {
                            <span> · Equipe</span>
                          }
                        </div>
                      </div>
                    </div>

                    @if (person.whatsapp) {
                      <a
                        [href]="getBirthdayWhatsAppLink(person)"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="min-h-[48px] px-4 py-2.5 bg-[#22C55E] hover:bg-emerald-600 text-white rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 shadow-xs transition shrink-0"
                      >
                        <app-ui-icon name="message-circle" [size]="16" />
                        <span>Parabéns</span>
                      </a>
                    }
                  </div>
                }
              </div>
            }
          </div>
        </app-ui-card>

        <!-- Quem Cuidar Hoje -->
        <app-ui-card padding="md">
          <div class="space-y-4">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2.5 min-w-0">
                <div
                  class="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
                  [class]="stats().inRiskCount > 0 ? 'bg-[#EF4444]/12 text-[#EF4444]' : youthsInCare().length > 0 ? 'bg-[#F59E0B]/15 text-[#F59E0B]' : 'bg-[#22C55E]/12 text-[#22C55E]'"
                >
                  <app-ui-icon name="heart" [size]="19" />
                </div>
                <div class="min-w-0">
                  <h2 class="font-display font-bold text-slate-900 dark:text-white text-lg leading-tight">Quem cuidar hoje</h2>
                  <p class="text-xs text-slate-600 dark:text-slate-400">Acompanhamento de ausentes</p>
                </div>
              </div>
              @if (youthsInCare().length > 0) {
                <span
                  class="px-2.5 py-1 rounded-xl text-xs font-bold tabular-nums shrink-0"
                  [class]="stats().inRiskCount > 0 ? 'bg-rose-500/12 text-[#EF4444]' : 'bg-[#F59E0B]/15 text-amber-800 dark:text-amber-300'"
                >
                  {{ youthsInCare().length }}
                </span>
              }
            </div>

            @if (youthsInCare().length === 0) {
              <div class="text-center py-8 space-y-2">
                <div class="w-12 h-12 mx-auto rounded-2xl bg-[#22C55E]/12 text-[#22C55E] flex items-center justify-center">
                  <app-ui-icon name="check-circle-2" [size]="24" />
                </div>
                <p class="text-sm font-bold text-slate-900 dark:text-white">Todos ativos e acompanhados</p>
                <p class="text-xs text-slate-600 dark:text-slate-400">Nenhum jovem em alerta ou risco no momento.</p>
              </div>
            } @else {
              <div class="flex gap-3 overflow-x-auto pb-1 no-scrollbar snap-x snap-mandatory">
                @for (item of youthsInCare(); track item.youth.id) {
                  <div
                    class="w-[260px] shrink-0 snap-start rounded-2xl p-4 border flex flex-col justify-between gap-3"
                    [class.bg-amber-50/70]="item.isBirthdayWeek"
                    [class.dark:bg-[#1E1B16]]="item.isBirthdayWeek"
                    [class.border-[#E8B84A]/50]="item.isBirthdayWeek"
                    [class.bg-slate-50/80]="!item.isBirthdayWeek"
                    [class.dark:bg-white/[0.03]]="!item.isBirthdayWeek"
                    [class.border-slate-200/70]="!item.isBirthdayWeek"
                    [class.dark:border-white/[0.06]]="!item.isBirthdayWeek"
                  >
                    <div class="space-y-2.5">
                      <div class="flex items-start gap-2.5 min-w-0">
                        <app-ui-avatar [name]="item.youth.name" size="sm" [tone]="item.isBirthdayWeek ? 'gold' : 'indigo'" />
                        <div class="min-w-0 flex-1">
                          <div class="font-bold text-slate-900 dark:text-white text-sm leading-snug line-clamp-2 break-words">{{ item.youth.name }}</div>
                          <div class="text-xs text-slate-600 dark:text-slate-400 break-words mt-0.5">{{ item.youth.cellGroup }}</div>
                        </div>
                      </div>

                      <div class="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
                        <app-care-status-badge [status]="item.status" [compact]="true" />
                        @if (item.consecutiveAbsences > 0) {
                          <span class="text-slate-600 dark:text-slate-300 tabular-nums">
                            · {{ item.consecutiveAbsences === 1 ? '1 falta' : item.consecutiveAbsences + ' faltas' }}
                          </span>
                        }
                        @if (item.isBirthdayWeek) {
                          <span class="text-amber-800 dark:text-[#E8B84A] inline-flex items-center gap-1">
                            <app-ui-icon name="cake" [size]="12" />
                            {{ item.isBirthdayToday ? 'Aniv. hoje' : 'Aniv. na semana' }}
                          </span>
                        }
                      </div>

                      @if (item.isBirthdayWeek) {
                        <p class="text-xs text-amber-900 dark:text-amber-200 leading-snug break-words">
                          Dê os parabéns e convide com carinho para o próximo encontro.
                        </p>
                      }
                    </div>

                    <a
                      [href]="getCareWhatsAppLink(item)"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="w-full py-2.5 px-3 bg-[#22C55E] hover:bg-emerald-600 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-xs transition min-h-[48px]"
                    >
                      <app-ui-icon name="message-circle" [size]="16" />
                      <span>{{ item.isBirthdayWeek ? 'Parabenizar e Cuidar' : 'Enviar Mensagem' }}</span>
                    </a>
                  </div>
                }
              </div>
            }
          </div>
        </app-ui-card>
      </div>
    </div>

    @if (statusSheetYouth()) {
      <app-care-status-sheet
        [youth]="statusSheetYouth()!"
        (closed)="statusSheetYouth.set(null)"
      />
    }

    @if (contactSheetYouth()) {
      <app-register-contact-sheet
        [youth]="contactSheetYouth()!"
        (closed)="contactSheetYouth.set(null)"
      />
    }
  `,
})
export class Home {
  private liderService = inject(LiderJovemService);
  private supabaseService = inject(SupabaseService);
  private birthdaysService = inject(BirthdaysService);
  private eventsService = inject(EventsService);
  private toastService = inject(ToastService);

  canEdit = computed(() => this.supabaseService.userRole() !== 'viewer');
  statusSheetYouth = signal<Youth | null>(null);
  contactSheetYouth = signal<Youth | null>(null);

  stats = this.liderService.getStats;
  careCounts = this.liderService.careStatusCounts;
  activeAlerts = this.liderService.activeCareAlerts;
  featuredAlerts = computed(() => this.activeAlerts().slice(0, 6));
  nextEvent = this.eventsService.nextUpcomingEvent;

  leaderName = computed(() => this.supabaseService.getLeaderDisplayName().split(' ')[0]);
  orgName = computed(() => this.supabaseService.currentOrg()?.name || 'CuidaJovem');

  activeGroupsCount = computed(() => {
    const groups = new Set(this.liderService.activeYouths().map(y => y.cellGroup).filter(Boolean));
    return groups.size;
  });

  greenCount = computed(() => this.careCounts().verde);

  currentMonthBirthdaysCount = computed(() => {
    const currentMonth = new Date().getMonth() + 1;
    return this.birthdaysService.allBirthdays().filter(b => b.birthMonth === currentMonth).length;
  });

  todayBirthdays = computed(() =>
    this.birthdaysService.allBirthdays().filter(b => b.isToday)
  );

  homeBirthdayList = computed(() => {
    const all = this.birthdaysService.allBirthdays();
    const today = all.filter(b => b.isToday);
    const next3 = all.filter(b => !b.isToday).slice(0, 3);
    return [...today, ...next3];
  });

  youthSparkline = computed(() => {
    const activeIds = new Set(this.liderService.activeYouths().map(y => y.id));
    const meetings = [...this.liderService.meetings()]
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
      .slice(-6);
    const att = this.liderService.attendance();

    const series = meetings.map(m =>
      att.filter(a => a.meetingId === m.id && a.present && activeIds.has(a.youthId)).length
    );
    const fallback = this.stats().youthsCount;
    return this.buildSparkline(series.length >= 2 ? series : [Math.max(0, fallback - 1), fallback], 120, 34);
  });

  attendanceSparkline = computed(() => {
    const activeCount = Math.max(1, this.liderService.activeYouths().length);
    const activeIds = new Set(this.liderService.activeYouths().map(y => y.id));
    const meetings = [...this.liderService.meetings()]
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
      .slice(-6);
    const att = this.liderService.attendance();

    const series = meetings.map(m => {
      const present = att.filter(a => a.meetingId === m.id && a.present && activeIds.has(a.youthId)).length;
      return Math.round((present / activeCount) * 100);
    });
    const rate = this.stats().attendanceRate;
    return this.buildSparkline(series.length >= 2 ? series : [rate, rate], 80, 28);
  });

  financeSparkline = computed(() => {
    const txs = [...this.liderService.financialTransactions()]
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
      .slice(-8);

    if (txs.length < 2) {
      const bal = this.stats().saldoGeral;
      return this.buildSparkline([Math.max(0, bal * 0.7), Math.max(0, bal)], 120, 34);
    }

    let running = 0;
    const series = txs.map(t => {
      running += t.type === 'entrada' ? t.amount : -t.amount;
      return running;
    });
    return this.buildSparkline(series, 120, 34);
  });

  isDarkActive = computed(() => {
    const mode = this.liderService.themeMode();
    if (mode === 'escuro') return true;
    if (mode === 'claro') return false;
    return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  youthsInCare = computed(() => {
    const summaries = this.liderService.youthCareSummaries();
    const allYouths = this.liderService.activeYouths();
    const result: {
      youth: Youth;
      status: 'amarelo' | 'vermelho';
      consecutiveAbsences: number;
      isBirthdayWeek: boolean;
      isBirthdayToday: boolean;
    }[] = [];

    for (const youth of allYouths) {
      const summary = summaries[youth.id];
      const st = summary?.effectiveStatus;
      if (st === 'amarelo' || st === 'vermelho') {
        result.push({
          youth,
          status: st,
          consecutiveAbsences: summary?.consecutiveAbsences ?? 0,
          isBirthdayWeek: this.birthdaysService.isBirthdayThisWeek(youth.birthDate),
          isBirthdayToday: this.birthdaysService.isBirthdayToday(youth.birthDate)
        });
      }
    }

    return result.sort((a, b) => {
      if (a.isBirthdayToday !== b.isBirthdayToday) {
        return Number(b.isBirthdayToday) - Number(a.isBirthdayToday);
      }
      if (a.isBirthdayWeek !== b.isBirthdayWeek) {
        return Number(b.isBirthdayWeek) - Number(a.isBirthdayWeek);
      }
      if (a.status !== b.status) {
        return a.status === 'vermelho' ? -1 : 1;
      }
      return a.youth.name.localeCompare(b.youth.name);
    });
  });

  private buildSparkline(values: number[], width: number, height: number): { line: string; area: string } {
    const pad = 3;
    const pts = values.length > 0 ? values : [0, 0];
    const min = Math.min(...pts);
    const max = Math.max(...pts);
    const span = max - min;

    const coords = pts.map((v, idx) => {
      const x = pts.length === 1 ? width / 2 : (idx / (pts.length - 1)) * width;
      const ratio = span === 0 ? 0.5 : (v - min) / span;
      const y = height - pad - ratio * (height - pad * 2);
      return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
    });

    const line = coords
      .map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x},${c.y}`)
      .join(' ');
    const last = coords[coords.length - 1];
    const first = coords[0];
    const area = `${line} L${last.x},${height} L${first.x},${height} Z`;

    return { line, area };
  }

  getGreeting(): string {
    const hour = new Date().getHours();
    if (hour < 12) return 'Bom dia';
    if (hour < 18) return 'Boa tarde';
    return 'Boa noite';
  }

  navigateToTab(tabName: string) {
    if (typeof window === 'undefined') return;
    window.dispatchEvent(new CustomEvent('navigate-tab', { detail: tabName }));
  }

  navigateToMore(subTab: string) {
    if (typeof window === 'undefined') return;
    window.dispatchEvent(new CustomEvent('navigate-more-subtab', { detail: subTab }));
  }

  navigateToBirthdays() {
    this.navigateToMore('aniversariantes');
  }

  navigateToEvents() {
    this.navigateToMore('eventos');
  }

  sendEventReminder(eventId: string) {
    this.eventsService.requestOpenEvent(eventId, 'mensagens', 'lembrete');
    this.navigateToMore('eventos');
  }

  openEventGuests(eventId: string) {
    this.eventsService.requestOpenEvent(eventId, 'convidados');
    this.navigateToMore('eventos');
  }

  getNextEventStats(ev: AgendaEvent) {
    return this.eventsService.getEventStats(ev);
  }

  formatEventDate(dateStr: string): string {
    return this.eventsService.formatDateBr(dateStr);
  }

  formatEventDays(days: number): string {
    if (days === 0) return 'Hoje!';
    if (days === 1) return 'Amanhã';
    return `Faltam ${days} dias`;
  }

  nextEventAlertText(ev: AgendaEvent): string | null {
    const stats = this.eventsService.getEventStats(ev);
    if (
      ev.price_per_person > 0 &&
      stats.unpaidCount > 0 &&
      stats.paymentDeadlineDaysLeft !== null &&
      stats.paymentDeadlineDaysLeft >= 0 &&
      stats.paymentDeadlineDaysLeft < 3
    ) {
      const prazoText = stats.paymentDeadlineDaysLeft === 0 ? 'vence hoje' : `vence em ${stats.paymentDeadlineDaysLeft}d`;
      return `Prazo de pagamento ${prazoText} · ${stats.unpaidCount} jovem(ns) pendente(s)`;
    }
    if (ev.requires_authorization && stats.missingAuthCount > 0) {
      return `Faltam ${stats.missingAuthCount} autorização(ões) dos responsáveis`;
    }
    return null;
  }

  toggleThemeQuick() {
    const next = this.isDarkActive() ? 'claro' : 'escuro';
    this.liderService.setThemeMode(next);
  }

  getTodayNamesText(): string {
    return this.todayBirthdays()
      .map(p => p.firstName)
      .join(', ');
  }

  formatDayMonth(person: BirthdayPersonEntry): string {
    return `${String(person.birthDay).padStart(2, '0')}/${String(person.birthMonth).padStart(2, '0')}`;
  }

  getDaysLabel(person: BirthdayPersonEntry): string {
    if (person.daysUntil === 0) return 'Hoje!';
    if (person.daysUntil === 1) return 'Falta 1 dia';
    return `Faltam ${person.daysUntil} dias`;
  }

  isGreeted(person: BirthdayPersonEntry): boolean {
    return this.birthdaysService.isGreeted(person.personType, person.personId, person.targetYear);
  }

  getBirthdayWhatsAppLink(person: BirthdayPersonEntry): string {
    const msg =
      person.personType === 'team'
        ? this.birthdaysService.getTemplateMessage('equipe', person.firstName)
        : this.birthdaysService.getTemplateMessage('curta', person.firstName);
    return this.birthdaysService.buildWhatsAppUrl(person.whatsapp, msg);
  }

  carePercent(status: CareStatus): number {
    const total = this.stats().youthsCount;
    if (total === 0) return 0;
    return Math.round((this.careCounts()[status] / total) * 100);
  }

  careAvatarTone(status: CareStatus | null | undefined): AvatarTone {
    if (status === 'verde') return 'emerald';
    if (status === 'amarelo') return 'amber';
    if (status === 'vermelho') return 'rose';
    return 'slate';
  }

  careDotClass(status: CareStatus | null | undefined): string {
    if (status === 'verde') return 'bg-[#22C55E]';
    if (status === 'amarelo') return 'bg-[#F59E0B]';
    if (status === 'vermelho') return 'bg-[#EF4444]';
    return 'bg-slate-400';
  }

  statusWord(status: CareStatus | null | undefined): string {
    if (status === 'verde') return 'Bem';
    if (status === 'amarelo') return 'Atenção';
    if (status === 'vermelho') return 'Preocupante';
    return 'Sem status';
  }

  formatContactDays(days: number | null): string {
    if (days === null) return 'Sem contato registrado';
    if (days === 0) return 'Contato hoje';
    if (days === 1) return 'Sem contato há 1 dia';
    return `Sem contato há ${days} dias`;
  }

  isYouthBirthdayWeek(youth: Youth): boolean {
    return this.birthdaysService.isBirthdayThisWeek(youth.birthDate);
  }

  openChangeStatus(youth: Youth) {
    this.statusSheetYouth.set(youth);
  }

  openRegisterContact(youth: Youth) {
    this.contactSheetYouth.set(youth);
  }

  async acceptSuggestedCareStatus(youthId: string) {
    try {
      await this.liderService.acceptAutoCareStatus(youthId);
      this.toastService.success('Status atualizado pela frequência!');
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.toastService.error(err.message || 'Não foi possível atualizar o status.');
    }
  }

  getAlertWhatsAppLink(item: CareAlertItem): string {
    const firstName = item.youth.name.split(' ')[0];
    const msg = this.isYouthBirthdayWeek(item.youth)
      ? `Olá, ${firstName}! 🎂 Feliz aniversário! Que Deus abençoe muito sua vida! Sentimos sua falta nos últimos encontros e queremos cuidar de você de perto. Como você está? 🙏`
      : `Olá, ${firstName}! Tudo bem com você? Sentimos sua falta nos nossos últimos encontros e oramos por você hoje. Queremos muito te ver em breve! 🙏`;
    return this.birthdaysService.buildWhatsAppUrl(item.youth.whatsapp, msg);
  }

  getCareWhatsAppLink(item: {
    youth: Youth;
    status: 'amarelo' | 'vermelho';
    isBirthdayWeek: boolean;
    isBirthdayToday: boolean;
  }): string {
    const name = item.youth.name.split(' ')[0];
    const msg = item.isBirthdayWeek
      ? `Olá, ${name}! 🎂 Feliz aniversário! Que Deus abençoe muito sua vida e seus caminhos! Sentimos sua falta nos últimos encontros e queremos muito celebrar com você em breve na nossa célula/culto. Um abraço! 🙏`
      : `Olá, ${name}! Sentimos sua falta nos nossos últimos encontros! Está tudo bem com você? Queremos muito te ver em breve na nossa célula/culto. Um abraço! 🙏`;
    return this.birthdaysService.buildWhatsAppUrl(item.youth.whatsapp, msg);
  }
}
