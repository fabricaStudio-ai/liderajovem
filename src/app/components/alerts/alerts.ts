import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { startWith } from 'rxjs';
import {
  CareAlertItem,
  CareStatus,
  LiderJovemService,
  Youth
} from '../../services/lider-jovem.service';
import { SupabaseService } from '../../services/supabase.service';
import { BirthdaysService } from '../../services/birthdays.service';
import { ToastService } from '../../services/toast.service';
import { UiIcon } from '../../ui/ui-icon';
import { UiAvatar, AvatarTone } from '../../ui/ui-avatar';
import { UiChip } from '../../ui/ui-chip';
import { UiChipBar } from '../../ui/ui-chip-bar';
import { UiCard } from '../../ui/ui-card';
import { CareStatusBadge } from '../../ui/care-status-badge';
import { CareStatusSheet } from '../care/care-status-sheet';
import { RegisterContactSheet } from '../care/register-contact-sheet';

type AlertFilterKey = 'all' | 'vermelho' | 'amarelo' | 'no_contact_14' | 'red_no_note' | 'snoozed';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-alerts',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    UiIcon,
    UiAvatar,
    UiChip,
    UiChipBar,
    UiCard,
    CareStatusBadge,
    CareStatusSheet,
    RegisterContactSheet
  ],
  template: `
    <div class="max-w-5xl mx-auto px-3.5 sm:px-6 pt-3 pb-8 space-y-5 min-w-0">
      <!-- Header -->
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="min-w-0">
          <h1 class="font-display text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2 flex-wrap">
            <span>Alertas de Cuidado</span>
            @if (activeAlerts().length > 0) {
              <span class="px-2.5 py-0.5 rounded-full bg-[#EF4444]/15 text-rose-700 dark:text-rose-300 text-xs font-extrabold tabular-nums">
                {{ activeAlerts().length }}
              </span>
            }
          </h1>
          <p class="text-sm text-slate-600 dark:text-slate-400 mt-0.5 break-words">
            Acompanhamento por frequência, contato e atenção especial
          </p>
        </div>

        <button
          type="button"
          (click)="navigateToYouths()"
          class="px-4 py-2.5 rounded-2xl bg-white dark:bg-[#131A2E] border border-slate-200/80 dark:border-white/[0.08] text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-2 shadow-xs hover:border-[#6D5DFB]/40 transition cursor-pointer min-h-[48px]"
        >
          <app-ui-icon name="users" [size]="16" />
          <span>Ver todos os jovens</span>
        </button>
      </div>

      <!-- Mini Status Summary Bar -->
      <app-ui-card padding="sm">
        <div class="space-y-3">
          <div class="flex items-center justify-between gap-2 text-xs">
            <span class="font-bold text-slate-800 dark:text-slate-100">Panorama da juventude</span>
            <span class="text-slate-600 dark:text-slate-400 tabular-nums">{{ totalActiveYouths() }} ativos</span>
          </div>

          <div class="h-2.5 w-full rounded-full overflow-hidden bg-slate-100 dark:bg-white/[0.06] flex">
            @if (totalActiveYouths() > 0) {
              <div
                class="bg-[#22C55E] transition-all duration-300"
                [style.width.%]="statusPercent('verde')"
              ></div>
              <div
                class="bg-[#F59E0B] transition-all duration-300"
                [style.width.%]="statusPercent('amarelo')"
              ></div>
              <div
                class="bg-[#EF4444] transition-all duration-300"
                [style.width.%]="statusPercent('vermelho')"
              ></div>
            }
          </div>

          <div class="grid grid-cols-1 min-[340px]:grid-cols-3 gap-2">
            <button
              type="button"
              (click)="navigateToYouths()"
              class="p-3 rounded-2xl bg-[#22C55E]/12 text-center flex flex-col items-center justify-center gap-1 min-h-[92px] transition hover:brightness-95 active:scale-[0.98] cursor-pointer"
            >
              <app-ui-icon name="check-circle-2" [size]="20" iconClass="text-[#22C55E]" />
              <div class="font-display text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums leading-none">
                {{ statusCounts().verde }}
              </div>
              <div class="text-xs font-bold text-emerald-800 dark:text-emerald-300 leading-tight break-words">
                Bem
              </div>
            </button>

            <button
              type="button"
              (click)="setFilter('amarelo')"
              class="p-3 rounded-2xl bg-[#F59E0B]/14 text-center flex flex-col items-center justify-center gap-1 min-h-[92px] transition hover:brightness-95 active:scale-[0.98] cursor-pointer"
            >
              <app-ui-icon name="clock" [size]="20" iconClass="text-[#F59E0B]" />
              <div class="font-display text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums leading-none">
                {{ statusCounts().amarelo }}
              </div>
              <div class="text-xs font-bold text-amber-800 dark:text-amber-300 leading-tight break-words">
                Atenção
              </div>
            </button>

            <button
              type="button"
              (click)="setFilter('vermelho')"
              class="p-3 rounded-2xl bg-[#EF4444]/14 text-center flex flex-col items-center justify-center gap-1 min-h-[92px] transition hover:brightness-95 active:scale-[0.98] cursor-pointer"
            >
              <app-ui-icon name="alert-triangle" [size]="20" iconClass="text-[#EF4444]" />
              <div class="font-display text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums leading-none">
                {{ statusCounts().vermelho }}
              </div>
              <div class="text-xs font-bold text-rose-800 dark:text-rose-300 leading-tight break-words">
                Preocupante
              </div>
            </button>
          </div>
        </div>
      </app-ui-card>

      <!-- Rounded Search & Filter Chips -->
      <div class="space-y-3">
        <div class="relative">
          <app-ui-icon
            name="search"
            [size]="18"
            iconClass="text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
          />
          <input
            type="search"
            [formControl]="searchControl"
            placeholder="Buscar jovem, célula ou grupo..."
            aria-label="Buscar alertas"
            class="w-full min-h-[48px] pl-11 pr-4 py-3 rounded-full bg-white dark:bg-[#131A2E] border border-slate-200/80 dark:border-white/[0.08] text-base text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#6D5DFB] shadow-xs"
          />
        </div>

        <app-ui-chip-bar>
          <app-ui-chip
            [active]="selectedFilter() === 'all'"
            tone="indigo"
            icon="users"
            (clicked)="setFilter('all')"
          >
            Todos ({{ activeAlerts().length }})
          </app-ui-chip>

          <app-ui-chip
            [active]="selectedFilter() === 'vermelho'"
            tone="rose"
            icon="alert-triangle"
            (clicked)="setFilter('vermelho')"
          >
            Preocupante ({{ redAlertsCount() }})
          </app-ui-chip>

          <app-ui-chip
            [active]="selectedFilter() === 'amarelo'"
            tone="amber"
            icon="clock"
            (clicked)="setFilter('amarelo')"
          >
            Atenção ({{ yellowAlertsCount() }})
          </app-ui-chip>

          <app-ui-chip
            [active]="selectedFilter() === 'no_contact_14'"
            tone="orange"
            icon="phone-call"
            (clicked)="setFilter('no_contact_14')"
          >
            +14d sem contato ({{ noContact14Count() }})
          </app-ui-chip>

          <app-ui-chip
            [active]="selectedFilter() === 'red_no_note'"
            tone="pink"
            icon="file-text"
            (clicked)="setFilter('red_no_note')"
          >
            Sem anotação ({{ redNoNoteCount() }})
          </app-ui-chip>

          @if (canEdit()) {
            <app-ui-chip
              [active]="selectedFilter() === 'snoozed'"
              tone="teal"
              icon="bell-off"
              (clicked)="setFilter('snoozed')"
            >
              Silenciados ({{ snoozedAlerts().length }})
            </app-ui-chip>
          }
        </app-ui-chip-bar>
      </div>

      <!-- Alert List -->
      @if (filteredAlerts().length === 0) {
        <app-ui-card padding="lg">
          <div class="text-center py-8 space-y-2.5">
            <div class="w-14 h-14 mx-auto rounded-2xl bg-[#22C55E]/12 text-[#22C55E] flex items-center justify-center">
              <app-ui-icon [name]="selectedFilter() === 'snoozed' ? 'bell-off' : 'check-circle-2'" [size]="26" />
            </div>
            <h2 class="font-display font-bold text-base text-slate-900 dark:text-white">
              @if (selectedFilter() === 'snoozed') {
                Nenhum alerta silenciado
              } @else if (searchQuery()) {
                Nenhum jovem encontrado para esta busca
              } @else {
                Tudo em paz por aqui
              }
            </h2>
            <p class="text-sm text-slate-600 dark:text-slate-400 max-w-sm mx-auto break-words">
              @if (selectedFilter() === 'snoozed') {
                Quando você silenciar um alerta por 7 dias, ele aparecerá aqui caso precise reativar antes.
              } @else {
                Nenhum jovem se encaixa neste filtro de alerta no momento.
              }
            </p>
          </div>
        </app-ui-card>
      } @else {
        <div class="space-y-3">
          @for (item of filteredAlerts(); track item.youth.id) {
            <app-ui-card padding="md">
              <div class="space-y-3.5">
                <!-- Top Row: Avatar + Name (2 lines) + Badges below -->
                <div class="flex items-start gap-3 min-w-0">
                  <div class="relative shrink-0">
                    <app-ui-avatar
                      [name]="item.youth.name"
                      size="md"
                      [tone]="avatarTone(item.summary.effectiveStatus)"
                    />
                    <span
                      class="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full ring-2 ring-white dark:ring-[#131A2E]"
                      [class]="statusDotClass(item.summary.effectiveStatus)"
                    ></span>
                  </div>

                  <div class="min-w-0 flex-1 space-y-1.5">
                    <h3 class="font-display font-bold text-slate-900 dark:text-white text-base leading-snug line-clamp-2 break-words">
                      {{ item.youth.name }}
                    </h3>
                    <div class="flex items-center gap-1.5 flex-wrap">
                      <app-care-status-badge [status]="item.summary.effectiveStatus" [compact]="true" />
                      <span class="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-white/[0.06] text-xs font-medium text-slate-700 dark:text-slate-300 break-words">
                        {{ item.youth.cellGroup || 'Sem grupo' }}
                      </span>
                      @if (canEdit() && item.summary.statusMode === 'manual') {
                        <span class="px-2 py-0.5 rounded-full bg-[#6D5DFB]/12 text-[#6D5DFB] dark:text-indigo-300 text-[10px] font-bold">
                          Manual
                        </span>
                      }
                    </div>
                    <div class="text-xs text-slate-600 dark:text-slate-400 tabular-nums break-words">
                      {{ formatContactDays(item.summary.daysSinceLastContact) }}
                    </div>
                  </div>
                </div>

                <!-- Alert Indicators Row -->
                @if (item.summary.consecutiveAbsences > 0 || item.summary.noContactOver14Days || item.summary.redWithoutRecentNote || isBirthdayThisWeek(item.youth)) {
                  <div class="flex flex-wrap items-center gap-1.5">
                    @if (item.summary.consecutiveAbsences > 0) {
                      <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-white/[0.06] text-slate-800 dark:text-slate-200 text-xs font-bold tabular-nums">
                        <app-ui-icon name="calendar" [size]="12" />
                        <span>
                          {{ item.summary.consecutiveAbsences === 1 ? '1 falta seguida' : item.summary.consecutiveAbsences + ' faltas seguidas' }}
                        </span>
                      </span>
                    }

                    @if (item.summary.noContactOver14Days) {
                      <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-orange-500/15 text-orange-800 dark:text-orange-300 text-xs font-bold">
                        <app-ui-icon name="phone-call" [size]="12" />
                        <span>Sem contato +14 dias</span>
                      </span>
                    }

                    @if (item.summary.redWithoutRecentNote) {
                      <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-rose-500/15 text-rose-800 dark:text-rose-300 text-xs font-bold">
                        <app-ui-icon name="file-text" [size]="12" />
                        <span>Sem anotação recente</span>
                      </span>
                    }

                    @if (isBirthdayThisWeek(item.youth)) {
                      <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#E8B84A]/20 text-amber-900 dark:text-[#E8B84A] text-xs font-bold">
                        <app-ui-icon name="cake" [size]="12" />
                        <span>{{ isBirthdayToday(item.youth) ? 'Aniversário hoje!' : 'Aniv. na semana' }}</span>
                      </span>
                    }
                  </div>
                }

                <!-- Role-Restricted Reason (Leader/Admin only) -->
                @if (canEdit() && item.summary.careReason) {
                  <div class="p-3 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] text-xs text-slate-700 dark:text-slate-200 flex items-start gap-2">
                    <app-ui-icon name="info" [size]="15" iconClass="text-[#6D5DFB] shrink-0 mt-0.5" />
                    <div class="min-w-0 break-words leading-relaxed">
                      <span class="font-bold">Motivo:</span> {{ item.summary.careReason }}
                    </div>
                  </div>
                }

                <!-- Auto Suggestion Banner (if manual mode and auto worsens) -->
                @if (canEdit() && item.summary.suggestedStatus) {
                  <div class="p-3 rounded-2xl bg-[#F59E0B]/12 border border-[#F59E0B]/30 flex flex-wrap items-center justify-between gap-2.5">
                    <div class="flex items-center gap-2 min-w-0 flex-1 text-xs text-amber-900 dark:text-amber-200 font-semibold break-words">
                      <app-ui-icon name="alert-triangle" [size]="16" iconClass="text-[#F59E0B] shrink-0" />
                      <span>
                        Sugerimos mudar para {{ statusWord(item.summary.suggestedStatus) }} pela frequência
                      </span>
                    </div>
                    <button
                      type="button"
                      (click)="acceptSuggestion(item.youth.id)"
                      class="px-3.5 py-2 min-h-[44px] rounded-xl bg-[#F59E0B] text-slate-950 text-xs font-extrabold shrink-0 transition active:scale-[0.97] cursor-pointer"
                    >
                      Aceitar
                    </button>
                  </div>
                }

                <!-- Action Buttons (>=48px, gap-2) -->
                <div class="grid grid-cols-1 min-[360px]:grid-cols-2 sm:flex sm:flex-wrap gap-2 pt-1">
                  @if (item.youth.whatsapp) {
                    <a
                      [href]="getCareWhatsAppLink(item)"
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
                      class="min-h-[48px] px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200/80 dark:hover:bg-white/[0.1] text-slate-800 dark:text-slate-100 text-xs font-bold inline-flex items-center justify-center gap-2 transition cursor-pointer"
                    >
                      <app-ui-icon name="phone-call" [size]="16" />
                      <span>Registrar contato</span>
                    </button>

                    <button
                      type="button"
                      (click)="openChangeStatus(item.youth)"
                      class="min-h-[48px] px-3.5 py-2.5 rounded-xl bg-indigo-50 dark:bg-[#6D5DFB]/20 hover:brightness-95 text-[#6D5DFB] dark:text-indigo-300 text-xs font-bold inline-flex items-center justify-center gap-2 transition cursor-pointer"
                    >
                      <app-ui-icon name="sliders-horizontal" [size]="16" />
                      <span>Mudar status</span>
                    </button>

                    @if (!item.isSnoozed) {
                      <button
                        type="button"
                        (click)="snoozeFor7Days(item.youth)"
                        class="min-h-[48px] px-3.5 py-2.5 rounded-xl bg-transparent hover:bg-slate-100 dark:hover:bg-white/[0.06] text-slate-600 dark:text-slate-300 text-xs font-semibold inline-flex items-center justify-center gap-2 transition cursor-pointer sm:ml-auto"
                        title="Silenciar alerta por 7 dias"
                      >
                        <app-ui-icon name="bell-off" [size]="16" />
                        <span>Silenciar 7d</span>
                      </button>
                    } @else {
                      <button
                        type="button"
                        (click)="reactivateAlert(item.youth)"
                        class="min-h-[48px] px-3.5 py-2.5 rounded-xl bg-teal-500/15 hover:bg-teal-500/25 text-teal-800 dark:text-teal-300 text-xs font-bold inline-flex items-center justify-center gap-2 transition cursor-pointer sm:ml-auto"
                      >
                        <app-ui-icon name="bell" [size]="16" />
                        <span>Reativar alerta</span>
                      </button>
                    }
                  }
                </div>
              </div>
            </app-ui-card>
          }
        </div>
      }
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
  `
})
export class AlertsComponent {
  private liderService = inject(LiderJovemService);
  private supabaseService = inject(SupabaseService);
  private birthdaysService = inject(BirthdaysService);
  private toastService = inject(ToastService);

  canEdit = computed(() => this.supabaseService.userRole() !== 'viewer');

  searchControl = new FormControl('', { nonNullable: true });
  private searchValue = toSignal(
    this.searchControl.valueChanges.pipe(startWith('')),
    { initialValue: '' }
  );
  searchQuery = computed(() => this.searchValue().trim().toLowerCase());

  selectedFilter = signal<AlertFilterKey>('all');
  statusSheetYouth = signal<Youth | null>(null);
  contactSheetYouth = signal<Youth | null>(null);

  statusCounts = this.liderService.careStatusCounts;
  totalActiveYouths = computed(() => this.liderService.activeYouths().length);

  activeAlerts = this.liderService.activeCareAlerts;
  snoozedAlerts = this.liderService.snoozedCareAlerts;

  redAlertsCount = computed(() =>
    this.activeAlerts().filter(a => a.summary.effectiveStatus === 'vermelho').length
  );
  yellowAlertsCount = computed(() =>
    this.activeAlerts().filter(a => a.summary.effectiveStatus === 'amarelo').length
  );
  noContact14Count = computed(() =>
    this.activeAlerts().filter(a => a.summary.noContactOver14Days).length
  );
  redNoNoteCount = computed(() =>
    this.activeAlerts().filter(a => a.summary.redWithoutRecentNote).length
  );

  filteredAlerts = computed(() => {
    const filter = this.selectedFilter();
    const base = filter === 'snoozed' ? this.snoozedAlerts() : this.activeAlerts();
    const q = this.searchQuery();

    return base.filter(item => {
      if (filter === 'vermelho' && item.summary.effectiveStatus !== 'vermelho') return false;
      if (filter === 'amarelo' && item.summary.effectiveStatus !== 'amarelo') return false;
      if (filter === 'no_contact_14' && !item.summary.noContactOver14Days) return false;
      if (filter === 'red_no_note' && !item.summary.redWithoutRecentNote) return false;

      if (!q) return true;
      const inName = item.youth.name.toLowerCase().includes(q);
      const inGroup = (item.youth.cellGroup || '').toLowerCase().includes(q);
      const inReason = this.canEdit() && (item.summary.careReason || '').toLowerCase().includes(q);
      return inName || inGroup || inReason;
    });
  });

  setFilter(filter: AlertFilterKey) {
    this.selectedFilter.set(filter);
  }

  statusPercent(status: CareStatus): number {
    const total = this.totalActiveYouths();
    if (total === 0) return 0;
    const counts = this.statusCounts();
    return Math.round((counts[status] / total) * 100);
  }

  avatarTone(status: CareStatus | null | undefined): AvatarTone {
    if (status === 'verde') return 'emerald';
    if (status === 'amarelo') return 'amber';
    if (status === 'vermelho') return 'rose';
    return 'slate';
  }

  statusDotClass(status: CareStatus | null | undefined): string {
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

  isBirthdayThisWeek(youth: Youth): boolean {
    return this.birthdaysService.isBirthdayThisWeek(youth.birthDate);
  }

  isBirthdayToday(youth: Youth): boolean {
    return this.birthdaysService.isBirthdayToday(youth.birthDate);
  }

  getCareWhatsAppLink(item: CareAlertItem): string {
    const firstName = item.youth.name.split(' ')[0];
    const msg = this.isBirthdayThisWeek(item.youth)
      ? `Olá, ${firstName}! 🎂 Feliz aniversário! Que Deus abençoe muito sua vida! Sentimos sua falta nos últimos encontros e queremos cuidar de você de perto. Como você está? 🙏`
      : `Olá, ${firstName}! Tudo bem com você? Sentimos sua falta e lembramos de você hoje em oração. Como tem sido sua semana? Queremos te ver em breve! 🙏`;
    return this.birthdaysService.buildWhatsAppUrl(item.youth.whatsapp, msg);
  }

  openChangeStatus(youth: Youth) {
    this.statusSheetYouth.set(youth);
  }

  openRegisterContact(youth: Youth) {
    this.contactSheetYouth.set(youth);
  }

  async acceptSuggestion(youthId: string) {
    try {
      await this.liderService.acceptAutoCareStatus(youthId);
      this.toastService.success('Status atualizado pela frequência!');
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.toastService.error(err.message || 'Não foi possível atualizar o status.');
    }
  }

  snoozeFor7Days(youth: Youth) {
    try {
      this.liderService.snoozeAlert(youth.id, 7);
      this.toastService.info(`Alerta de ${youth.name.split(' ')[0]} silenciado por 7 dias.`);
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.toastService.error(err.message || 'Erro ao silenciar alerta.');
    }
  }

  reactivateAlert(youth: Youth) {
    this.liderService.unsnoozeAlert(youth.id);
    this.toastService.success(`Alerta de ${youth.name.split(' ')[0]} reativado.`);
  }

  navigateToYouths() {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('navigate-tab', { detail: 'jovens' }));
    }
  }
}
