import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  BirthdayPersonEntry,
  BirthdaysService,
  GreetingTemplateKey,
  MissingBirthDateEntry,
  MONTH_NAMES_FULL,
  MONTH_NAMES_SHORT
} from '../../services/birthdays.service';
import { LiderJovemService } from '../../services/lider-jovem.service';
import { TeamDynamicsService } from '../../services/team-dynamics.service';
import { SupabaseService } from '../../services/supabase.service';
import { ToastService } from '../../services/toast.service';
import { normalizeWhatsAppDigits, validateWhatsApp } from '../../utils/validation';
import { UiIcon } from '../../ui/ui-icon';
import { UiAvatar } from '../../ui/ui-avatar';
import { UiButton } from '../../ui/ui-button';
import { UiChip } from '../../ui/ui-chip';
import { UiChipBar } from '../../ui/ui-chip-bar';
import { UiBottomSheet } from '../../ui/ui-bottom-sheet';
import { UiEmptyState } from '../../ui/ui-empty-state';
import { UiSwipeCard } from '../../ui/ui-swipe-card';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-birthdays',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    UiIcon,
    UiAvatar,
    UiButton,
    UiChip,
    UiChipBar,
    UiBottomSheet,
    UiEmptyState,
    UiSwipeCard
  ],
  template: `
    <div class="space-y-5 min-w-0">
      <!-- Top Header: Aniversariantes do Mês + Ações -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span class="text-xs uppercase tracking-wider font-bold text-[#E8B84A]">
            Celebração & Cuidado
          </span>
          <h2 class="font-display text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Aniversariantes do mês
          </h2>
          <p class="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            {{ filteredMonthBirthdays().length }} {{ filteredMonthBirthdays().length === 1 ? 'aniversariante' : 'aniversariantes' }} em {{ getSelectedMonthName() }}
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <app-ui-button variant="emerald" size="sm" icon="copy" (clicked)="copyMonthListWhatsApp()">
            Copiar lista
          </app-ui-button>

          <app-ui-button variant="gold" size="sm" icon="sparkles" (clicked)="openShareModal()">
            Arte
          </app-ui-button>

          <app-ui-button
            variant="outline"
            size="sm"
            icon="calendar"
            [disabled]="allBirthdays().length === 0"
            (clicked)="exportCalendar()"
          >
            .ics
          </app-ui-button>
        </div>
      </div>

      @if (feedbackSuccess()) {
        <div class="p-3.5 bg-emerald-500/10 border border-emerald-500/25 text-[#22C55E] rounded-2xl text-xs font-semibold">
          {{ feedbackSuccess() }}
        </div>
      }

      @if (feedbackError()) {
        <div class="p-3.5 bg-rose-500/10 border border-rose-500/25 text-[#EF4444] rounded-2xl text-xs font-semibold">
          {{ feedbackError() }}
        </div>
      }

      <!-- Month Navigation Header with Arrows + Type Filter Chips -->
      <section class="lj-card p-4 sm:p-5 space-y-3.5">
        <div class="flex items-center justify-between gap-3">
          <button
            type="button"
            (click)="prevMonth()"
            aria-label="Mês anterior"
            class="w-12 h-12 min-w-[48px] min-h-[48px] rounded-2xl bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 flex items-center justify-center transition active:scale-95 cursor-pointer shrink-0"
          >
            <app-ui-icon name="chevron-left" [size]="20" />
          </button>

          <div class="text-center min-w-0">
            <h3 class="font-display text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">{{ getSelectedMonthName() }}</h3>
            <span class="text-xs font-semibold text-[#E8B84A] tabular-nums">
              {{ filteredMonthBirthdays().length }} {{ filteredMonthBirthdays().length === 1 ? 'aniversariante' : 'aniversariantes' }} em {{ getSelectedMonthName() }}
            </span>
          </div>

          <button
            type="button"
            (click)="nextMonth()"
            aria-label="Próximo mês"
            class="w-12 h-12 min-w-[48px] min-h-[48px] rounded-2xl bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 flex items-center justify-center transition active:scale-95 cursor-pointer shrink-0"
          >
            <app-ui-icon name="chevron-right" [size]="20" />
          </button>
        </div>

        <!-- Quick Month Jump Chips (Jan - Dez) -->
        <app-ui-chip-bar surface="card">
          @for (monthName of shortMonths; track $index) {
            @let mNum = $index + 1;
            <app-ui-chip [active]="selectedMonth() === mNum" tone="gold" (clicked)="selectedMonth.set(mNum)">
              {{ monthName }}
            </app-ui-chip>
          }
        </app-ui-chip-bar>

        <!-- Type & Pending Filter Chips -->
        <app-ui-chip-bar surface="card">
          <app-ui-chip [active]="typeFilter() === 'todos'" tone="indigo" icon="users" (clicked)="typeFilter.set('todos')">
            Todos
          </app-ui-chip>
          <app-ui-chip [active]="typeFilter() === 'youth'" tone="indigo" icon="users-round" (clicked)="typeFilter.set('youth')">
            Jovens
          </app-ui-chip>
          <app-ui-chip [active]="typeFilter() === 'team'" tone="indigo" icon="briefcase" (clicked)="typeFilter.set('team')">
            Equipe
          </app-ui-chip>

          @if (greetingsTableAvailable()) {
            <app-ui-chip
              [active]="onlyPendingGreeting()"
              tone="amber"
              [icon]="onlyPendingGreeting() ? 'check-square' : 'square'"
              (clicked)="onlyPendingGreeting.set(!onlyPendingGreeting())"
            >
              Faltam parabenizar
            </app-ui-chip>
          }
        </app-ui-chip-bar>
      </section>

      <!-- TOP SPOTLIGHT: HOJE -->
      @if (todayBirthdays().length > 0) {
        <section class="bg-gradient-to-br from-[#0A0F1E] via-[#1B1936] to-[#261E14] rounded-3xl p-5 sm:p-6 text-white shadow-[var(--lj-shadow-md)] border border-[#E8B84A]/50 space-y-3.5 relative overflow-hidden">
          <div class="absolute right-0 top-0 translate-x-6 -translate-y-6 w-32 h-32 bg-[#E8B84A]/20 rounded-full blur-2xl pointer-events-none"></div>

          <div class="flex items-center justify-between relative">
            <h3 class="font-display font-extrabold text-base flex items-center gap-2 text-[#E8B84A]">
              <app-ui-icon name="cake" [size]="18" />
              <span>Aniversariantes de Hoje</span>
            </h3>
            <span class="text-xs font-semibold text-amber-200 tabular-nums">
              {{ todayBirthdays().length }} {{ todayBirthdays().length === 1 ? 'pessoa' : 'pessoas' }}
            </span>
          </div>

          <div class="space-y-2.5 relative">
            @for (person of todayBirthdays(); track person.key) {
              @let greeted = isGreeted(person);
              <div class="bg-white/10 backdrop-blur-md rounded-2xl p-3.5 border border-[#E8B84A]/40 flex flex-col min-[380px]:flex-row min-[380px]:items-center justify-between gap-3">
                <div class="flex items-center gap-3 min-w-0 flex-1">
                  <app-ui-avatar [name]="person.name" size="md" tone="gold" />
                  <div class="min-w-0 flex-1">
                    <div class="flex items-center gap-2 flex-wrap">
                      <span class="font-bold text-sm break-words line-clamp-2">{{ person.name }}</span>
                      @if (greeted) {
                        <span class="px-2 py-0.5 rounded-full bg-[#22C55E]/25 text-emerald-200 text-[10px] font-bold whitespace-nowrap">
                          Parabenizado ✓
                        </span>
                      }
                    </div>
                    <div class="text-xs text-slate-200 flex items-center gap-1.5 flex-wrap mt-0.5 tabular-nums">
                      <span class="font-bold text-[#E8B84A]">Hoje!</span>
                      @if (person.turningAge !== null) {
                        <span aria-hidden="true">·</span>
                        <span>Vai completar {{ person.turningAge }} anos</span>
                      }
                      <span aria-hidden="true">·</span>
                      <span class="break-words">{{ person.group }}</span>
                    </div>
                  </div>
                </div>

                <app-ui-button variant="emerald" size="md" icon="message-circle" (clicked)="openGreetingModal(person)">
                  Parabenizar
                </app-ui-button>
              </div>
            }
          </div>
        </section>
      }

      <!-- LISTA DO MÊS (ORDENADA POR DIA DO MÊS) -->
      <section class="space-y-3">
        @if (filteredMonthBirthdays().length === 0) {
          <app-ui-empty-state
            variant="birthdays"
            [title]="'Nenhum aniversariante em ' + getSelectedMonthName()"
            description="Use as setas ou altere os filtros acima para visualizar outras datas."
          />
        } @else {
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
            @for (person of filteredMonthBirthdays(); track person.key) {
              @let greeted = isGreeted(person);
              <app-ui-swipe-card
                [canSwipeRight]="true"
                [canSwipeLeft]="false"
                rightLabel="Parabenizar"
                rightIcon="message-circle"
                (swipeRight)="openGreetingModal(person)"
              >
                <div
                  class="rounded-3xl p-4 border shadow-[var(--lj-shadow-sm)] flex flex-col min-[380px]:flex-row min-[380px]:items-center justify-between gap-3 transition"
                  [class.bg-amber-50/90]="person.isToday"
                  [class.dark:bg-[#1E1A16]]="person.isToday"
                  [class.border-[#E8B84A]/70]="person.isToday"
                  [class.bg-white]="!person.isToday"
                  [class.dark:bg-[#131A2E]]="!person.isToday"
                  [class.border-slate-200/70]="!person.isToday"
                  [class.dark:border-white/[0.06]]="!person.isToday"
                >
                  <div class="flex items-center gap-3.5 min-w-0 flex-1">
                    <app-ui-avatar
                      [name]="person.name"
                      size="lg"
                      [tone]="person.isToday ? 'gold' : (person.personType === 'team' ? 'teal' : 'indigo')"
                    />

                    <div class="min-w-0 flex-1">
                      <div class="flex items-center gap-2 flex-wrap">
                        <span class="font-bold text-slate-900 dark:text-white text-sm break-words line-clamp-2">{{ person.name }}</span>
                        @if (person.isToday) {
                          <span class="px-2 py-0.5 rounded-full bg-[#E8B84A] text-[#0A0F1E] text-[10px] font-extrabold whitespace-nowrap">
                            Hoje!
                          </span>
                        }
                        @if (greeted) {
                          <span class="px-2 py-0.5 rounded-full bg-emerald-500/15 text-[#22C55E] text-[10px] font-bold whitespace-nowrap">
                            Parabenizado ✓
                          </span>
                        }
                      </div>

                      <div class="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-1.5 flex-wrap mt-0.5 tabular-nums">
                        <span class="font-extrabold text-[#E8B84A]">Dia {{ formatDayMonth(person) }}</span>
                        @if (person.turningAge !== null) {
                          <span aria-hidden="true">·</span>
                          <span>Faz {{ person.turningAge }} anos</span>
                        }
                        @if (!person.isToday) {
                          <span aria-hidden="true">·</span>
                          <span class="text-slate-400">{{ getDaysUntilLabel(person) }}</span>
                        }
                      </div>

                      <div class="text-xs text-slate-400 break-words mt-0.5">
                        {{ person.personType === 'team' ? 'Equipe' : 'Jovem' }} · {{ person.group }}
                      </div>
                    </div>
                  </div>

                  <app-ui-button variant="emerald" size="md" icon="message-circle" (clicked)="openGreetingModal(person)">
                    WhatsApp
                  </app-ui-button>
                </div>
              </app-ui-swipe-card>
            }
          </div>
        }
      </section>

      <!-- ESTA SEMANA (RESUMO RÁPIDO) -->
      @if (weekBirthdays().length > 0) {
        <section class="space-y-2.5 pt-1">
          <div class="flex items-center justify-between px-1">
            <h3 class="font-display text-sm font-bold text-slate-900 dark:text-white">Esta semana</h3>
            <span class="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">{{ weekBirthdays().length }}</span>
          </div>
          <div class="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-1 no-scrollbar">
            @for (person of weekBirthdays(); track person.key) {
              <div class="lj-card w-64 shrink-0 snap-start p-3.5 flex items-center justify-between gap-2.5">
                <div class="min-w-0 flex-1">
                  <div class="font-bold text-slate-900 dark:text-white text-sm break-words line-clamp-2">{{ person.name }}</div>
                  <div class="text-xs font-semibold text-[#E8B84A] tabular-nums mt-0.5">
                    {{ formatDayMonth(person) }} · {{ getDaysUntilLabel(person) }}
                  </div>
                </div>
                <button
                  type="button"
                  (click)="openGreetingModal(person)"
                  aria-label="Enviar parabéns"
                  class="w-12 h-12 min-w-[48px] min-h-[48px] bg-[#22C55E]/12 text-[#22C55E] hover:bg-[#22C55E]/20 rounded-xl flex items-center justify-center shrink-0 transition active:scale-95 cursor-pointer"
                  title="Enviar parabéns"
                >
                  <app-ui-icon name="message-circle" [size]="18" />
                </button>
              </div>
            }
          </div>
        </section>
      }

      <!-- COMPLETAR CADASTRO (PESSOAS SEM DATA DE NASCIMENTO) -->
      @if (missingBirthDates().length > 0) {
        <section class="lj-card p-5 space-y-3">
          <div class="flex items-center justify-between gap-2">
            <div>
              <h3 class="font-display font-bold text-slate-900 dark:text-white text-sm">Completar cadastro</h3>
              <p class="text-xs text-slate-500 dark:text-slate-400">Pessoas ativas ainda sem data de nascimento informada</p>
            </div>
            <span class="text-xs font-bold text-[#E8B84A] tabular-nums">{{ missingBirthDates().length }}</span>
          </div>

          <div class="divide-y divide-slate-100 dark:divide-white/[0.06]">
            @for (item of missingBirthDates(); track item.key) {
              <div class="py-3 first:pt-1 last:pb-1 flex flex-col min-[380px]:flex-row min-[380px]:items-center justify-between gap-3">
                <div class="flex items-center gap-3 min-w-0 flex-1">
                  <app-ui-avatar [name]="item.name" size="sm" [tone]="item.personType === 'team' ? 'teal' : 'indigo'" />
                  <div class="min-w-0 flex-1">
                    <div class="font-bold text-slate-900 dark:text-white text-sm break-words line-clamp-2">{{ item.name }}</div>
                    <div class="text-xs text-slate-400 break-words">
                      {{ item.personType === 'team' ? 'Equipe' : 'Jovem' }} · {{ item.group }}
                    </div>
                  </div>
                </div>

                @if (canEdit()) {
                  <app-ui-button variant="secondary" size="md" icon="pencil" (clicked)="openDirectEditModal(item)">
                    Editar
                  </app-ui-button>
                }
              </div>
            }
          </div>
        </section>
      }

      <!-- Bottom Sheet: Parabenizar no WhatsApp -->
      @if (greetingTarget()) {
        @let target = greetingTarget()!;
        <app-ui-bottom-sheet
          [title]="target.name"
          subtitle="Parabenizar no WhatsApp"
          size="md"
          (closed)="closeGreetingModal()"
        >
          <div class="space-y-4">
            <!-- Modelos prontos -->
            <div class="space-y-2">
              <span class="block text-xs font-semibold text-slate-600 dark:text-slate-300">Escolha um modelo</span>
              <div class="grid grid-cols-1 min-[340px]:grid-cols-2 gap-2">
                @for (tpl of templatesList; track tpl.key) {
                  <button
                    type="button"
                    (click)="selectTemplate(tpl.key)"
                    [class.lj-gradient-primary]="selectedTemplate() === tpl.key"
                    [class.text-white]="selectedTemplate() === tpl.key"
                    [class.border-transparent]="selectedTemplate() === tpl.key"
                    [class.bg-slate-50]="selectedTemplate() !== tpl.key"
                    [class.dark:bg-white/[0.04]]="selectedTemplate() !== tpl.key"
                    [class.text-slate-700]="selectedTemplate() !== tpl.key"
                    [class.dark:text-slate-200]="selectedTemplate() !== tpl.key"
                    class="px-3 py-2.5 rounded-2xl text-xs font-bold border border-slate-200/80 dark:border-white/[0.06] min-h-[48px] transition cursor-pointer"
                  >
                    {{ tpl.label }}
                  </button>
                }
              </div>
            </div>

            <!-- Mensagem Editável -->
            <div class="lj-field">
              <textarea
                id="greetingMessage"
                rows="4"
                [formControl]="messageControl"
                placeholder=" "
                class="lj-field-input"
              ></textarea>
              <label for="greetingMessage" class="lj-field-label">Mensagem (editável)</label>
            </div>

            @if (askedIfSent()) {
              <div class="p-4 rounded-2xl bg-[#E8B84A]/10 border border-[#E8B84A]/30 space-y-3">
                <p class="text-sm font-bold text-slate-900 dark:text-white text-center">
                  Já enviou a mensagem para {{ target.firstName }}?
                </p>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <app-ui-button
                    variant="secondary"
                    size="sm"
                    [fullWidth]="true"
                    [disabled]="savingGreeting()"
                    (clicked)="closeGreetingModal()"
                  >
                    Ainda não
                  </app-ui-button>
                  @if (canEdit()) {
                    <app-ui-button
                      variant="emerald"
                      size="sm"
                      icon="check"
                      [fullWidth]="true"
                      [loading]="savingGreeting()"
                      (clicked)="confirmGreetingSent()"
                    >
                      Sim, já enviei
                    </app-ui-button>
                  } @else {
                    <app-ui-button variant="primary" size="sm" [fullWidth]="true" (clicked)="closeGreetingModal()">
                      Fechar
                    </app-ui-button>
                  }
                </div>
              </div>
            }
          </div>

          @if (!askedIfSent()) {
            <div sheet-footer class="flex flex-col-reverse sm:flex-row gap-2.5 sm:gap-3">
              <app-ui-button variant="secondary" size="md" [fullWidth]="true" (clicked)="closeGreetingModal()">
                Cancelar
              </app-ui-button>
              <a
                [href]="getWhatsAppHref()"
                target="_blank"
                rel="noopener noreferrer"
                (click)="onOpenedWhatsApp()"
                class="w-full sm:flex-1 py-3 px-4 bg-[#22C55E] hover:bg-emerald-600 text-white rounded-2xl font-semibold text-sm shadow-[0_6px_16px_rgba(34,197,94,0.28)] flex items-center justify-center gap-2 min-h-[48px] transition active:scale-[0.97]"
              >
                <app-ui-icon name="message-circle" [size]="18" />
                <span>Abrir WhatsApp</span>
              </a>
            </div>
          }
        </app-ui-bottom-sheet>
      }

      <!-- Bottom Sheet: Editar Cadastro Direto (Completar Cadastro) -->
      @if (editingTarget(); as target) {
        <app-ui-bottom-sheet
          [title]="target.name"
          [subtitle]="'Editar ' + (target.personType === 'team' ? 'Membro da Equipe' : 'Cadastro do Jovem')"
          size="lg"
          (closed)="editingTarget.set(null)"
        >
          <div class="space-y-4">
            @if (editFormError()) {
              <div class="p-3.5 bg-rose-500/10 border border-rose-500/25 text-[#EF4444] rounded-2xl text-xs font-semibold">
                {{ editFormError() }}
              </div>
            }

            @if (target.personType === 'youth') {
              <form [formGroup]="youthEditForm" (submit)="$event.preventDefault(); saveDirectEdit()" class="space-y-4">
                <div class="lj-field">
                  <input id="bdYouthName" type="text" formControlName="name" placeholder=" " class="lj-field-input" />
                  <label for="bdYouthName" class="lj-field-label">Nome completo *</label>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div class="lj-field">
                    <input id="bdYouthBirth" type="date" formControlName="birthDate" class="lj-field-input border-[#E8B84A]/70!" />
                    <label for="bdYouthBirth" class="lj-field-label text-[#E8B84A]!">Data de Nascimento *</label>
                  </div>
                  <div class="lj-field">
                    <input id="bdYouthWa" type="tel" formControlName="whatsapp" placeholder=" " class="lj-field-input" />
                    <label for="bdYouthWa" class="lj-field-label">WhatsApp (com DDD) *</label>
                  </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div class="lj-field">
                    <input id="bdYouthGroup" type="text" formControlName="cellGroup" placeholder=" " class="lj-field-input" />
                    <label for="bdYouthGroup" class="lj-field-label">Grupo / Célula *</label>
                  </div>
                  <div class="lj-field">
                    <input id="bdYouthGuardian" type="text" formControlName="guardianName" placeholder=" " class="lj-field-input" />
                    <label for="bdYouthGuardian" class="lj-field-label">Responsável</label>
                  </div>
                </div>

                <div class="lj-field">
                  <textarea id="bdYouthObs" rows="2" formControlName="observations" placeholder=" " class="lj-field-input"></textarea>
                  <label for="bdYouthObs" class="lj-field-label">Observações</label>
                </div>
              </form>
            } @else {
              <form [formGroup]="teamEditForm" (submit)="$event.preventDefault(); saveDirectEdit()" class="space-y-4">
                <div class="lj-field">
                  <input id="bdTeamName" type="text" formControlName="name" placeholder=" " class="lj-field-input" />
                  <label for="bdTeamName" class="lj-field-label">Nome completo *</label>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div class="lj-field">
                    <input id="bdTeamBirth" type="date" formControlName="birth_date" class="lj-field-input border-[#E8B84A]/70!" />
                    <label for="bdTeamBirth" class="lj-field-label text-[#E8B84A]!">Data de Nascimento *</label>
                  </div>
                  <div class="lj-field">
                    <input id="bdTeamWa" type="tel" formControlName="whatsapp" placeholder=" " class="lj-field-input" />
                    <label for="bdTeamWa" class="lj-field-label">WhatsApp (com DDD)</label>
                  </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div class="lj-field">
                    <input id="bdTeamRole" type="text" formControlName="role" placeholder=" " class="lj-field-input" />
                    <label for="bdTeamRole" class="lj-field-label">Cargo *</label>
                  </div>
                  <div class="lj-field">
                    <input id="bdTeamArea" type="text" formControlName="area" placeholder=" " class="lj-field-input" />
                    <label for="bdTeamArea" class="lj-field-label">Área *</label>
                  </div>
                </div>

                <div class="lj-field">
                  <textarea id="bdTeamObs" rows="2" formControlName="observations" placeholder=" " class="lj-field-input"></textarea>
                  <label for="bdTeamObs" class="lj-field-label">Observações</label>
                </div>
              </form>
            }
          </div>

          <div sheet-footer class="flex gap-3">
            <app-ui-button variant="secondary" size="md" [fullWidth]="true" (clicked)="editingTarget.set(null)">
              Cancelar
            </app-ui-button>
            <app-ui-button variant="primary" size="md" [fullWidth]="true" [loading]="savingEdit()" (clicked)="saveDirectEdit()">
              Salvar Cadastro
            </app-ui-button>
          </div>
        </app-ui-bottom-sheet>
      }

      <!-- Bottom Sheet: Compartilhar Aniversariantes do Mês (Canvas + Texto) -->
      @if (showShareModal()) {
        <app-ui-bottom-sheet
          [title]="'Aniversariantes de ' + getSelectedMonthName()"
          subtitle="Arte pronta para compartilhar"
          size="md"
          (closed)="showShareModal.set(false)"
        >
          @if (shareImageUrl()) {
            <div class="rounded-2xl overflow-hidden border border-slate-200/80 dark:border-white/[0.06] bg-[#0A0F1E]">
              <img
                [src]="shareImageUrl()!"
                [alt]="'Aniversariantes de ' + getSelectedMonthName()"
                referrerpolicy="no-referrer"
                class="w-full h-auto max-h-[420px] object-contain mx-auto"
              />
            </div>
          }

          <div sheet-footer class="flex flex-col sm:flex-row gap-2.5">
            @if (shareImageUrl()) {
              <a
                [href]="shareImageUrl()!"
                [download]="'aniversariantes-' + getSelectedMonthSlug() + '.png'"
                class="flex-1 py-3 px-4 lj-gradient-primary text-white rounded-2xl font-semibold text-sm flex items-center justify-center gap-2 min-h-[48px] shadow-[0_6px_18px_rgba(109,93,251,0.32)] transition active:scale-[0.97]"
              >
                <app-ui-icon name="download" [size]="18" />
                <span>Baixar imagem</span>
              </a>
            }
            <app-ui-button variant="emerald" size="md" icon="copy" [fullWidth]="true" (clicked)="copyMonthListWhatsApp()">
              Copiar lista p/ WhatsApp
            </app-ui-button>
          </div>
        </app-ui-bottom-sheet>
      }
    </div>
  `,
})
export class BirthdaysComponent {
  private birthdaysService = inject(BirthdaysService);
  private liderService = inject(LiderJovemService);
  private teamDynamicsService = inject(TeamDynamicsService);
  private supabaseService = inject(SupabaseService);
  private toastService = inject(ToastService);

  readonly shortMonths = MONTH_NAMES_SHORT;
  readonly templatesList: { key: GreetingTemplateKey; label: string }[] = [
    { key: 'curta', label: 'Curta' },
    { key: 'versiculo', label: 'Com versículo' },
    { key: 'adolescente', label: 'Para adolescente' },
    { key: 'equipe', label: 'Para a equipe' }
  ];

  canEdit = this.birthdaysService.canEdit;
  greetingsTableAvailable = this.birthdaysService.greetingsTableAvailable;
  allBirthdays = this.birthdaysService.allBirthdays;
  missingBirthDates = this.birthdaysService.missingBirthDates;

  selectedMonth = signal<number>(new Date().getMonth() + 1);
  typeFilter = signal<'todos' | 'youth' | 'team'>('todos');
  onlyPendingGreeting = signal<boolean>(false);

  greetingTarget = signal<BirthdayPersonEntry | null>(null);
  selectedTemplate = signal<GreetingTemplateKey>('curta');
  messageControl = new FormControl('', { nonNullable: true });
  askedIfSent = signal<boolean>(false);
  savingGreeting = signal<boolean>(false);

  editingTarget = signal<MissingBirthDateEntry | null>(null);
  savingEdit = signal<boolean>(false);
  editFormError = signal<string | null>(null);

  youthEditForm = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    whatsapp: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    birthDate: new FormControl('', { nonNullable: true }),
    cellGroup: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    guardianName: new FormControl('', { nonNullable: true }),
    observations: new FormControl('', { nonNullable: true }),
    active: new FormControl(true, { nonNullable: true })
  });

  teamEditForm = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    role: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    area: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    whatsapp: new FormControl('', { nonNullable: true }),
    birth_date: new FormControl('', { nonNullable: true }),
    photo_url: new FormControl('', { nonNullable: true }),
    observations: new FormControl('', { nonNullable: true }),
    active: new FormControl(true, { nonNullable: true })
  });

  showShareModal = signal<boolean>(false);
  shareImageUrl = signal<string | null>(null);

  feedbackSuccess = signal<string | null>(null);
  feedbackError = signal<string | null>(null);

  todayBirthdays = computed(() =>
    this.allBirthdays().filter(p => p.isToday)
  );

  weekBirthdays = computed(() =>
    this.allBirthdays().filter(p => p.daysUntil >= 1 && p.daysUntil <= 7)
  );

  next30DaysBirthdays = computed(() =>
    this.allBirthdays().filter(p => p.daysUntil >= 8 && p.daysUntil <= 30)
  );

  monthBirthdaysAll = computed(() => {
    const m = this.selectedMonth();
    return this.allBirthdays()
      .filter(p => p.birthMonth === m)
      .sort((a, b) => a.birthDay - b.birthDay || a.name.localeCompare(b.name));
  });

  filteredMonthBirthdays = computed(() => {
    const tf = this.typeFilter();
    const pendingOnly = this.onlyPendingGreeting() && this.greetingsTableAvailable();
    return this.monthBirthdaysAll().filter(p => {
      if (tf !== 'todos' && p.personType !== tf) return false;
      if (pendingOnly && this.isGreeted(p)) return false;
      return true;
    });
  });

  prevMonth() {
    this.selectedMonth.update(m => (m <= 1 ? 12 : m - 1));
  }

  nextMonth() {
    this.selectedMonth.update(m => (m >= 12 ? 1 : m + 1));
  }

  isGreeted(person: BirthdayPersonEntry): boolean {
    return this.birthdaysService.isGreeted(person.personType, person.personId, person.targetYear);
  }

  getSelectedMonthName(): string {
    return MONTH_NAMES_FULL[this.selectedMonth() - 1] || 'Mês';
  }

  getSelectedMonthSlug(): string {
    return this.getSelectedMonthName()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  formatDayMonth(person: BirthdayPersonEntry): string {
    const d = String(person.birthDay).padStart(2, '0');
    const m = String(person.birthMonth).padStart(2, '0');
    return `${d}/${m}`;
  }

  getDaysUntilLabel(person: BirthdayPersonEntry): string {
    if (person.daysUntil === 0) return 'Hoje!';
    if (person.daysUntil === 1) return 'Falta 1 dia';
    return `Faltam ${person.daysUntil} dias`;
  }

  openGreetingModal(person: BirthdayPersonEntry) {
    this.feedbackError.set(null);
    this.feedbackSuccess.set(null);
    const defaultTpl: GreetingTemplateKey = person.personType === 'team' ? 'equipe' : 'curta';
    this.selectedTemplate.set(defaultTpl);
    this.messageControl.setValue(this.birthdaysService.getTemplateMessage(defaultTpl, person.firstName));
    this.askedIfSent.set(false);
    this.greetingTarget.set(person);
  }

  closeGreetingModal() {
    this.greetingTarget.set(null);
    this.askedIfSent.set(false);
  }

  selectTemplate(tpl: GreetingTemplateKey) {
    const target = this.greetingTarget();
    if (!target) return;
    this.selectedTemplate.set(tpl);
    this.messageControl.setValue(this.birthdaysService.getTemplateMessage(tpl, target.firstName));
  }

  getWhatsAppHref(): string {
    const target = this.greetingTarget();
    if (!target) return 'https://wa.me/';
    return this.birthdaysService.buildWhatsAppUrl(target.whatsapp, this.messageControl.value);
  }

  onOpenedWhatsApp() {
    if (this.greetingsTableAvailable()) {
      this.askedIfSent.set(true);
    } else {
      this.closeGreetingModal();
    }
  }

  async confirmGreetingSent() {
    const target = this.greetingTarget();
    if (!target) return;
    this.savingGreeting.set(true);
    this.feedbackError.set(null);
    try {
      await this.birthdaysService.recordGreeting(target.personType, target.personId, target.targetYear);
      this.toastService.success(`Parabéns registrado para ${target.name}!`);
      this.closeGreetingModal();
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.toastService.error(err.message || 'Não foi possível registrar o envio.');
      this.closeGreetingModal();
    } finally {
      this.savingGreeting.set(false);
    }
  }

  openDirectEditModal(item: MissingBirthDateEntry) {
    this.editFormError.set(null);
    if (item.personType === 'youth') {
      const y = this.liderService.youths().find(el => el.id === item.personId);
      if (!y) return;
      this.youthEditForm.reset({
        name: y.name,
        whatsapp: y.whatsapp,
        birthDate: y.birthDate || '',
        cellGroup: y.cellGroup || 'Célula Alfa',
        guardianName: y.guardianName || '',
        observations: y.observations || '',
        active: y.active !== false
      });
    } else {
      const m = this.teamDynamicsService.boardMembers().find(el => el.id === item.personId);
      if (!m) return;
      this.teamEditForm.reset({
        name: m.name,
        role: m.role,
        area: m.area,
        whatsapp: m.whatsapp,
        birth_date: m.birth_date || '',
        photo_url: m.photo_url || '',
        observations: m.observations || '',
        active: m.active
      });
    }
    this.editingTarget.set(item);
  }

  async saveDirectEdit() {
    const target = this.editingTarget();
    if (!target) return;
    this.editFormError.set(null);

    if (target.personType === 'youth') {
      const v = this.youthEditForm.getRawValue();
      if (!v.name.trim() || !v.cellGroup.trim()) {
        this.editFormError.set('Preencha Nome e Grupo/Célula.');
        return;
      }
      const waCheck = validateWhatsApp(v.whatsapp, true);
      if (!waCheck.valid) {
        this.editFormError.set(waCheck.error || 'WhatsApp inválido.');
        return;
      }
      if (!v.birthDate.trim()) {
        this.editFormError.set('Informe a data de nascimento.');
        return;
      }

      this.savingEdit.set(true);
      try {
        await this.liderService.updateYouth(target.personId, {
          name: v.name.trim(),
          whatsapp: normalizeWhatsAppDigits(v.whatsapp),
          birthDate: v.birthDate.trim(),
          cellGroup: v.cellGroup.trim(),
          guardianName: v.guardianName.trim() || undefined,
          observations: v.observations.trim() || undefined,
          active: v.active
        });
        this.toastService.success('Cadastro atualizado');
        this.editingTarget.set(null);
      } catch (e: unknown) {
        const err = e as { message?: string };
        this.editFormError.set(err.message || 'Erro ao atualizar cadastro.');
      } finally {
        this.savingEdit.set(false);
      }
    } else {
      const v = this.teamEditForm.getRawValue();
      if (!v.name.trim() || !v.role.trim() || !v.area.trim()) {
        this.editFormError.set('Preencha Nome, Cargo e Área.');
        return;
      }
      const waCheck = validateWhatsApp(v.whatsapp, false);
      if (!waCheck.valid) {
        this.editFormError.set(waCheck.error || 'WhatsApp inválido.');
        return;
      }
      if (!v.birth_date.trim()) {
        this.editFormError.set('Informe a data de nascimento.');
        return;
      }

      this.savingEdit.set(true);
      try {
        await this.teamDynamicsService.updateBoardMember(target.personId, {
          name: v.name.trim(),
          role: v.role.trim(),
          area: v.area.trim(),
          whatsapp: normalizeWhatsAppDigits(v.whatsapp),
          birth_date: v.birth_date.trim(),
          photo_url: v.photo_url.trim() || undefined,
          observations: v.observations.trim() || undefined,
          active: v.active
        });
        this.toastService.success('Cadastro atualizado');
        this.editingTarget.set(null);
      } catch (e: unknown) {
        const err = e as { message?: string };
        this.editFormError.set(err.message || 'Erro ao atualizar cadastro.');
      } finally {
        this.savingEdit.set(false);
      }
    }
  }

  exportCalendar() {
    if (typeof document === 'undefined' || typeof URL === 'undefined') return;
    const entries = this.allBirthdays();
    if (entries.length === 0) return;

    const ics = this.birthdaysService.generateIcsContent(entries);
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'aniversariantes-cuidajovem.ics';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    this.toastService.success('Arquivo .ics exportado com eventos anuais recorrentes!');
  }

  openShareModal() {
    this.shareImageUrl.set(this.generateMonthlyCanvasImage());
    this.showShareModal.set(true);
  }

  private generateMonthlyCanvasImage(): string | null {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const bgGrad = ctx.createLinearGradient(0, 0, 1080, 1350);
    bgGrad.addColorStop(0, '#0A0F1E');
    bgGrad.addColorStop(0.55, '#131A2E');
    bgGrad.addColorStop(1, '#1E1B4B');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 1080, 1350);

    const glow1 = ctx.createRadialGradient(920, 140, 20, 920, 140, 320);
    glow1.addColorStop(0, 'rgba(232, 184, 74, 0.24)');
    glow1.addColorStop(1, 'rgba(232, 184, 74, 0)');
    ctx.fillStyle = glow1;
    ctx.fillRect(0, 0, 1080, 1350);

    const glow2 = ctx.createRadialGradient(140, 1200, 20, 140, 1200, 340);
    glow2.addColorStop(0, 'rgba(109, 93, 251, 0.2)');
    glow2.addColorStop(1, 'rgba(109, 93, 251, 0)');
    ctx.fillStyle = glow2;
    ctx.fillRect(0, 0, 1080, 1350);

    ctx.strokeStyle = 'rgba(232, 184, 74, 0.4)';
    ctx.lineWidth = 3;
    this.roundRectPath(ctx, 48, 48, 984, 1254, 40);
    ctx.stroke();

    const orgName = this.supabaseService.currentOrg()?.name || 'CuidaJovem';
    ctx.fillStyle = '#E8B84A';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(orgName.toUpperCase(), 540, 135);

    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 62px sans-serif';
    ctx.fillText(`Aniversariantes de ${this.getSelectedMonthName()}`, 540, 215);

    ctx.strokeStyle = '#E8B84A';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(410, 255);
    ctx.lineTo(670, 255);
    ctx.stroke();

    const list = [...this.filteredMonthBirthdays()].sort(
      (a, b) => a.birthDay - b.birthDay || a.name.localeCompare(b.name)
    );

    if (list.length === 0) {
      ctx.fillStyle = '#94A3B8';
      ctx.font = '32px sans-serif';
      ctx.fillText('Nenhum aniversariante cadastrado neste mês.', 540, 660);
    } else {
      const maxVisible = 14;
      const items = list.slice(0, maxVisible);
      const startY = 330;
      const rowHeight = Math.min(72, Math.floor(840 / Math.max(items.length, 1)));

      items.forEach((p, idx) => {
        const y = startY + idx * rowHeight;

        ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
        this.roundRectPath(ctx, 110, y - 38, 860, rowHeight - 12, 18);
        ctx.fill();

        ctx.fillStyle = '#E8B84A';
        ctx.font = 'bold 30px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(this.formatDayMonth(p), 145, y + 6);

        ctx.fillStyle = '#F1F5F9';
        ctx.font = 'bold 30px sans-serif';
        const displayName = p.name.length > 30 ? p.name.slice(0, 29) + '…' : p.name;
        ctx.fillText(displayName, 275, y + 6);

        ctx.fillStyle = '#94A3B8';
        ctx.font = '24px sans-serif';
        ctx.textAlign = 'right';
        const tag = p.personType === 'team' ? 'Equipe' : 'Jovem';
        ctx.fillText(tag, 935, y + 5);
      });

      if (list.length > maxVisible) {
        ctx.fillStyle = '#E8B84A';
        ctx.font = 'bold 26px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`+ ${list.length - maxVisible} outros aniversariantes no mês`, 540, 1205);
      }
    }

    ctx.fillStyle = '#64748B';
    ctx.font = '24px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Celebrando a vida juntos · CuidaJovem', 540, 1265);

    return canvas.toDataURL('image/png');
  }

  private roundRectPath(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  async copyMonthListWhatsApp() {
    const monthName = this.getSelectedMonthName();
    const list = [...this.filteredMonthBirthdays()].sort(
      (a, b) => a.birthDay - b.birthDay || a.name.localeCompare(b.name)
    );

    const text = list.length === 0
      ? `🎂 Aniversariantes de ${monthName}: Nenhum aniversariante cadastrado.`
      : `🎂 Aniversariantes de ${monthName}: ${list.map(p => `${String(p.birthDay).padStart(2, '0')} - ${p.name}`).join(', ')}`;

    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(text);
        this.toastService.success('Lista copiada para o WhatsApp!');
      } catch {
        this.toastService.error('Não foi possível copiar a lista.');
      }
    }
  }
}
