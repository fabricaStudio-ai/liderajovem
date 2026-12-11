import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { CareStatus, LiderJovemService, Note, StatusMode, Youth } from '../../services/lider-jovem.service';
import { VoiceService } from '../../services/voice.service';
import { BirthdaysService } from '../../services/birthdays.service';
import { EventsService, InviteRsvpStatus } from '../../services/events.service';
import { SupabaseService } from '../../services/supabase.service';
import { ToastService } from '../../services/toast.service';
import { normalizeWhatsAppDigits, validateWhatsApp } from '../../utils/validation';
import { UiIcon } from '../../ui/ui-icon';
import { UiAvatar, AvatarTone } from '../../ui/ui-avatar';
import { UiButton } from '../../ui/ui-button';
import { UiChip } from '../../ui/ui-chip';
import { UiChipBar } from '../../ui/ui-chip-bar';
import { UiBottomSheet } from '../../ui/ui-bottom-sheet';
import { UiEmptyState } from '../../ui/ui-empty-state';
import { UiSwipeCard } from '../../ui/ui-swipe-card';
import { CareStatusBadge } from '../../ui/care-status-badge';
import { CareStatusLegendSheet } from '../../ui/care-status-legend-sheet';
import { CareStatusSheet } from '../care/care-status-sheet';
import { RegisterContactSheet } from '../care/register-contact-sheet';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-youth',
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
    UiSwipeCard,
    CareStatusBadge,
    CareStatusLegendSheet,
    CareStatusSheet,
    RegisterContactSheet
  ],
  template: `
    <div class="max-w-5xl mx-auto px-3.5 sm:px-6 pt-4 pb-8 space-y-5 min-w-0">
      <!-- Module Header -->
      <div class="flex items-center justify-between gap-3">
        <div>
          <span class="text-xs uppercase tracking-wider text-[#6D5DFB] dark:text-indigo-400 font-bold">
            Diretório de Membros
          </span>
          <h1 class="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Jovens
          </h1>
        </div>
        @if (canEdit()) {
          <app-ui-button variant="primary" size="md" icon="user-plus" (clicked)="openAddModal()">
            Novo Jovem
          </app-ui-button>
        }
      </div>

      <!-- Rounded Search & Horizontal Scroll Chips -->
      <div class="space-y-3 min-w-0">
        <div class="relative">
          <app-ui-icon name="search" [size]="18" iconClass="text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            [formControl]="searchControl"
            placeholder="Buscar por nome, célula ou responsável..."
            class="w-full min-h-[48px] pl-11 pr-4 py-3 bg-white dark:bg-[#131A2E] border border-slate-200/80 dark:border-white/[0.06] rounded-full text-base text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#6D5DFB] shadow-[var(--lj-shadow-sm)] transition"
          />
        </div>

        <!-- Status de Cuidado Legend Bar & Filter Chips with Counters -->
        @if (!showArchived()) {
          <div class="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-white dark:bg-[#131A2E] border border-slate-200/80 dark:border-white/[0.06] text-xs flex-wrap">
            <div class="flex items-center gap-3 flex-wrap">
              <span class="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                <span class="w-2.5 h-2.5 rounded-full bg-[#22C55E]"></span>
                <span>Bem</span>
              </span>
              <span class="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                <span class="w-2.5 h-2.5 rounded-full bg-[#F59E0B]"></span>
                <span>Atenção</span>
              </span>
              <span class="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                <span class="w-2.5 h-2.5 rounded-full bg-[#EF4444]"></span>
                <span>Preocupante</span>
              </span>
              @if (careCounts().semStatus > 0) {
                <span class="inline-flex items-center gap-1.5 font-semibold text-slate-500 dark:text-slate-400">
                  <span class="w-2.5 h-2.5 rounded-full bg-slate-400"></span>
                  <span>Sem status</span>
                </span>
              }
            </div>
            <button
              type="button"
              (click)="showLegendSheet.set(true)"
              aria-label="Ver legenda completa dos status"
              class="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-full bg-slate-100 dark:bg-white/[0.06] text-[#6D5DFB] dark:text-indigo-300 font-bold hover:bg-slate-200 dark:hover:bg-white/10 transition cursor-pointer"
            >
              <app-ui-icon name="info" [size]="14" />
              <span>Legenda</span>
            </button>
          </div>

          <app-ui-chip-bar>
            <app-ui-chip
              [active]="selectedCareFilter() === 'todos'"
              tone="indigo"
              icon="users"
              (clicked)="selectedCareFilter.set('todos')"
            >
              Todos ({{ activeYouths().length }})
            </app-ui-chip>

            <app-ui-chip
              [active]="selectedCareFilter() === 'verde'"
              tone="emerald"
              icon="check-circle-2"
              (clicked)="selectedCareFilter.set('verde')"
            >
              Bem ({{ careCounts().verde }})
            </app-ui-chip>

            <app-ui-chip
              [active]="selectedCareFilter() === 'amarelo'"
              tone="amber"
              icon="clock"
              (clicked)="selectedCareFilter.set('amarelo')"
            >
              Atenção ({{ careCounts().amarelo }})
            </app-ui-chip>

            <app-ui-chip
              [active]="selectedCareFilter() === 'vermelho'"
              tone="rose"
              icon="alert-triangle"
              (clicked)="selectedCareFilter.set('vermelho')"
            >
              Preocupante ({{ careCounts().vermelho }})
            </app-ui-chip>

            @if (careCounts().semStatus > 0) {
              <app-ui-chip
                [active]="selectedCareFilter() === 'sem_status'"
                tone="slate"
                icon="help-circle"
                (clicked)="selectedCareFilter.set('sem_status')"
              >
                Sem status ({{ careCounts().semStatus }})
              </app-ui-chip>
            }
          </app-ui-chip-bar>
        }

        <app-ui-chip-bar>
          <app-ui-chip
            [active]="selectedGroup() === 'todos'"
            tone="indigo"
            icon="users-round"
            (clicked)="selectedGroup.set('todos')"
          >
            Todos grupos ({{ baseCount() }})
          </app-ui-chip>

          @for (group of availableGroups(); track group) {
            <app-ui-chip
              [active]="selectedGroup() === group"
              tone="indigo"
              (clicked)="selectedGroup.set(group)"
            >
              {{ group }} ({{ getGroupCount(group) }})
            </app-ui-chip>
          }

          <app-ui-chip
            [active]="showArchived()"
            tone="gold"
            icon="archive"
            (clicked)="showArchived.set(!showArchived())"
          >
            Arquivados ({{ archivedCount() }})
          </app-ui-chip>
        </app-ui-chip-bar>
      </div>

      <!-- List of Youths -->
      @if (filteredYouths().length === 0) {
        <app-ui-empty-state
          variant="youth"
          title="Nenhum jovem encontrado"
          description="Cadastre os jovens do grupo para acompanhar presença, aniversários e anotações de cuidado."
          [ctaLabel]="canEdit() ? 'Cadastrar primeiro jovem' : null"
          ctaIcon="user-plus"
          (ctaClick)="openAddModal()"
        />
      } @else {
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5 min-w-0">
          @for (youth of filteredYouths(); track youth.id) {
            @let isArchived = youth.active === false;
            @let careSummary = getCareSummary(youth.id);
            @let careStatus = careSummary ? careSummary.effectiveStatus : (youth.careStatus ?? null);
            <app-ui-swipe-card
              [canSwipeRight]="!!youth.whatsapp"
              [canSwipeLeft]="canEdit()"
              rightLabel="WhatsApp"
              rightIcon="message-circle"
              leftLabel="Editar"
              leftIcon="pencil"
              (swipeRight)="openYouthWhatsApp(youth)"
              (swipeLeft)="openEditModal(youth)"
            >
              <div
                class="lj-card lj-card-hover p-4 space-y-3 min-w-0"
                [class.opacity-75]="isArchived"
              >
                <!-- Linha 1: Avatar + Nome (até 2 linhas) + Botão de Menu "⋯" -->
                <div class="flex items-start justify-between gap-2.5 min-w-0">
                  <button
                    type="button"
                    (click)="openDetailModal(youth)"
                    class="flex items-start gap-3 min-w-0 flex-1 text-left cursor-pointer group"
                  >
                    <div class="relative shrink-0 pt-0.5">
                      <app-ui-avatar
                        [name]="youth.name"
                        size="lg"
                        [tone]="isArchived ? 'slate' : careAvatarTone(careStatus)"
                      />
                      @if (!isArchived) {
                        <span
                          class="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full border-2 border-white dark:border-[#131A2E]"
                          [class.bg-[#22C55E]]="careStatus === 'verde'"
                          [class.bg-[#F59E0B]]="careStatus === 'amarelo'"
                          [class.bg-[#EF4444]]="careStatus === 'vermelho'"
                          [class.bg-slate-400]="!careStatus"
                          [title]="getStatusTooltip(careStatus)"
                        ></span>
                      }
                    </div>

                    <div class="min-w-0 flex-1 space-y-1.5">
                      <h2 class="font-bold text-slate-900 dark:text-white text-base leading-snug group-hover:text-[#6D5DFB] transition line-clamp-2 break-words">
                        {{ youth.name }}
                      </h2>

                      <!-- Linha 2: Chips de status, grupo e selo Manual quebrando abaixo do nome -->
                      <div class="flex items-center gap-1.5 flex-wrap">
                        @if (isArchived) {
                          <span class="px-2.5 py-0.5 rounded-full bg-slate-200/80 dark:bg-white/10 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                            Arquivado
                          </span>
                        } @else {
                          <app-care-status-badge [status]="careStatus" [compact]="true" />
                        }

                        @if (youth.cellGroup) {
                          <span class="px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-white/[0.06] text-[11px] font-semibold text-slate-700 dark:text-slate-200 break-words">
                            {{ youth.cellGroup }}
                          </span>
                        }

                        @if (canEdit() && !isArchived && careSummary?.statusMode === 'manual') {
                          <span class="px-2 py-0.5 rounded-full bg-[#6D5DFB]/12 text-[#6D5DFB] dark:text-indigo-300 text-[10px] font-bold">
                            Manual
                          </span>
                        }
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    (click)="menuYouth.set(youth)"
                    class="w-12 h-12 min-w-[48px] min-h-[48px] rounded-2xl bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200/80 dark:hover:bg-white/10 text-slate-600 dark:text-slate-200 flex items-center justify-center shrink-0 transition active:scale-[0.97] cursor-pointer"
                    title="Mais opções do jovem"
                    aria-label="Mais opções do jovem"
                  >
                    <app-ui-icon name="more-horizontal" [size]="20" />
                  </button>
                </div>

                <!-- Linha 3: Motivo e tempo sem contato -->
                <div class="text-xs text-slate-600 dark:text-slate-300 space-y-1 min-w-0">
                  @if (canEdit() && !isArchived && careSummary?.careReason) {
                    <p class="font-medium text-slate-700 dark:text-slate-200 leading-relaxed break-words">
                      <span class="text-[#6D5DFB] dark:text-indigo-300 font-bold">Motivo:</span> {{ careSummary!.careReason }}
                    </p>
                  }
                  <div class="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 flex-wrap">
                    <app-ui-icon name="clock" [size]="13" iconClass="shrink-0" />
                    <span class="break-words">{{ formatContactDays(careSummary?.daysSinceLastContact ?? null) }}</span>
                  </div>
                </div>

                @if (!isArchived && canEdit() && careSummary?.suggestedStatus) {
                  <div class="p-3 rounded-xl bg-[#F59E0B]/12 border border-[#F59E0B]/30 flex items-center justify-between gap-2 flex-wrap">
                    <span class="text-xs font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1.5 min-w-0 flex-1">
                      <app-ui-icon name="alert-triangle" [size]="14" iconClass="text-[#F59E0B] shrink-0" />
                      <span class="break-words">Sugerimos mudar para {{ statusWord(careSummary!.suggestedStatus!) }}</span>
                    </span>
                    <button
                      type="button"
                      (click)="acceptSuggestedStatus(youth.id)"
                      class="px-3 py-2 min-h-[40px] rounded-xl bg-[#F59E0B] text-slate-950 text-xs font-extrabold shrink-0 cursor-pointer active:scale-[0.97]"
                    >
                      Aceitar
                    </button>
                  </div>
                }

                <!-- Ações principais em linha com ícone + rótulo, largura toda e min-h-[48px] -->
                @if (isArchived) {
                  @if (canEdit()) {
                    <div class="flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-white/[0.06]">
                      <app-ui-button variant="emerald" size="md" icon="archive-restore" [fullWidth]="true" (clicked)="reactivateYouth(youth)">
                        Reativar cadastro
                      </app-ui-button>
                    </div>
                  }
                } @else {
                  <div class="flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-white/[0.06]">
                    @if (youth.whatsapp) {
                      <a
                        [href]="getWhatsAppLink(youth)"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="flex-1 min-w-[100px] min-h-[48px] px-3 py-2 rounded-2xl bg-[#22C55E]/14 hover:bg-[#22C55E]/22 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center justify-center gap-2 transition active:scale-[0.97]"
                      >
                        <app-ui-icon name="message-circle" [size]="16" />
                        <span>WhatsApp</span>
                      </a>
                    }

                    @if (canEdit()) {
                      <button
                        type="button"
                        (click)="openContactSheet(youth)"
                        class="flex-1 min-w-[110px] min-h-[48px] px-3 py-2 rounded-2xl bg-[#6D5DFB]/12 hover:bg-[#6D5DFB]/20 text-[#6D5DFB] dark:text-indigo-300 text-xs font-bold flex items-center justify-center gap-2 transition active:scale-[0.97] cursor-pointer"
                      >
                        <app-ui-icon name="phone-call" [size]="16" />
                        <span>Registrar contato</span>
                      </button>

                      <button
                        type="button"
                        (click)="openStatusSheet(youth, careStatus)"
                        class="flex-1 min-w-[110px] min-h-[48px] px-3 py-2 rounded-2xl bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200 dark:hover:bg-white/10 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center justify-center gap-2 transition active:scale-[0.97] cursor-pointer"
                      >
                        <app-ui-icon name="heart" [size]="16" />
                        <span>Mudar status</span>
                      </button>
                    }
                  </div>
                }
              </div>
            </app-ui-swipe-card>
          }
        </div>

        @if (canEdit()) {
          <div class="pt-2">
            <app-ui-button variant="primary" size="lg" icon="user-plus" [fullWidth]="true" (clicked)="openAddModal()">
              Cadastrar novo jovem
            </app-ui-button>
          </div>
        }
      }

      <!-- Add / Edit Bottom Sheet -->
      @if (showFormModal()) {
        <app-ui-bottom-sheet
          [title]="editingYouthId() ? 'Editar Jovem' : 'Cadastrar Novo Jovem'"
          subtitle="Cadastro de Jovem"
          size="md"
          [zIndex]="60"
          (closed)="closeFormModal()"
        >
          @if (editingYouthId() && isAdmin()) {
            <div sheet-header-actions class="relative">
              <button
                type="button"
                (click)="showFormOverflow.set(!showFormOverflow())"
                class="w-10 h-10 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-center text-slate-500 cursor-pointer"
                title="Mais opções"
              >
                <app-ui-icon name="more-vertical" [size]="18" />
              </button>
              @if (showFormOverflow()) {
                <div class="absolute right-0 top-11 w-52 bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-white/10 rounded-2xl shadow-[var(--lj-shadow-float)] p-1.5 z-20">
                  <button
                    type="button"
                    (click)="requestPermanentDeleteFromId(editingYouthId()!)"
                    class="w-full px-3 py-2.5 rounded-xl text-left text-xs font-bold text-[#EF4444] hover:bg-rose-500/10 flex items-center gap-2 cursor-pointer"
                  >
                    <app-ui-icon name="trash-2" [size]="15" />
                    <span>Excluir definitivamente</span>
                  </button>
                </div>
              }
            </div>
          }

          @if (saveError()) {
            <div class="p-3.5 bg-[#EF4444]/10 border border-[#EF4444]/25 text-[#EF4444] rounded-2xl text-xs font-semibold">
              {{ saveError() }}
            </div>
          }

          <form [formGroup]="youthForm" (submit)="$event.preventDefault(); saveYouth()" class="space-y-3.5">
            <div class="lj-field">
              <input id="yName" type="text" formControlName="name" placeholder=" " class="lj-field-input" />
              <label for="yName" class="lj-field-label">Nome completo *</label>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div class="lj-field">
                <input id="yWa" type="tel" formControlName="whatsapp" placeholder=" " class="lj-field-input tabular-nums" />
                <label for="yWa" class="lj-field-label">WhatsApp (DDD + número) *</label>
              </div>
              <div class="lj-field">
                <input id="yBirth" type="date" formControlName="birthDate" class="lj-field-input" />
                <label for="yBirth" class="lj-field-label">Data de nascimento</label>
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div class="lj-field">
                <input id="yGroup" type="text" formControlName="cellGroup" placeholder=" " class="lj-field-input" />
                <label for="yGroup" class="lj-field-label">Grupo / Célula *</label>
              </div>
              <div class="lj-field">
                <input id="yGuardian" type="text" formControlName="guardianName" placeholder=" " class="lj-field-input" />
                <label for="yGuardian" class="lj-field-label">Nome do responsável</label>
              </div>
            </div>

            <div
              class="p-3.5 rounded-2xl border space-y-3 transition"
              [class]="careStatusError()
                ? 'bg-[#EF4444]/8 border-[#EF4444]'
                : 'bg-slate-50 dark:bg-white/[0.03] border-slate-200/80 dark:border-white/[0.06]'"
            >
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <span class="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                  <app-ui-icon name="heart" [size]="14" iconClass="text-[#6D5DFB]" />
                  Status de cuidado *
                </span>
                <div class="flex items-center gap-1.5">
                  <app-care-status-badge [status]="formCareStatus()" [compact]="true" />
                  <button
                    type="button"
                    (click)="showLegendSheet.set(true)"
                    aria-label="Ver legenda dos status"
                    class="w-7 h-7 rounded-full bg-white dark:bg-[#131A2E] border border-slate-200/80 dark:border-white/[0.08] text-[#6D5DFB] dark:text-indigo-300 flex items-center justify-center hover:border-[#6D5DFB] transition cursor-pointer"
                  >
                    <app-ui-icon name="info" [size]="14" />
                  </button>
                </div>
              </div>

              <div class="grid grid-cols-1 min-[340px]:grid-cols-3 gap-2">
                <button
                  type="button"
                  (click)="selectFormCareStatus('verde')"
                  class="py-3 px-2.5 rounded-2xl border text-center flex flex-col items-center gap-1.5 transition active:scale-[0.97] cursor-pointer min-h-[92px] justify-center"
                  [class]="formCareStatus() === 'verde'
                    ? 'bg-[#22C55E] border-[#22C55E] text-white shadow-xs'
                    : 'bg-white dark:bg-[#131A2E] border-slate-200/80 dark:border-white/[0.06] text-slate-700 dark:text-slate-200 hover:border-[#22C55E]/60'"
                >
                  <app-ui-icon name="check-circle-2" [size]="18" [iconClass]="formCareStatus() === 'verde' ? 'text-white' : 'text-[#22C55E]'" />
                  <span class="text-xs font-extrabold leading-tight break-words">Verde · Bem</span>
                  <span class="text-[11px] leading-snug opacity-85 break-words">frequente e sem preocupações.</span>
                </button>

                <button
                  type="button"
                  (click)="selectFormCareStatus('amarelo')"
                  class="py-3 px-2.5 rounded-2xl border text-center flex flex-col items-center gap-1.5 transition active:scale-[0.97] cursor-pointer min-h-[92px] justify-center"
                  [class]="formCareStatus() === 'amarelo'
                    ? 'bg-[#F59E0B] border-[#F59E0B] text-slate-950 shadow-xs'
                    : 'bg-white dark:bg-[#131A2E] border-slate-200/80 dark:border-white/[0.06] text-slate-700 dark:text-slate-200 hover:border-[#F59E0B]/60'"
                >
                  <app-ui-icon name="clock" [size]="18" [iconClass]="formCareStatus() === 'amarelo' ? 'text-slate-950' : 'text-[#F59E0B]'" />
                  <span class="text-xs font-extrabold leading-tight break-words">Amarelo · Atenção</span>
                  <span class="text-[11px] leading-snug opacity-85 break-words">faltou ou deu sinais de afastamento.</span>
                </button>

                <button
                  type="button"
                  (click)="selectFormCareStatus('vermelho')"
                  class="py-3 px-2.5 rounded-2xl border text-center flex flex-col items-center gap-1.5 transition active:scale-[0.97] cursor-pointer min-h-[92px] justify-center"
                  [class]="formCareStatus() === 'vermelho'
                    ? 'bg-[#EF4444] border-[#EF4444] text-white shadow-xs'
                    : 'bg-white dark:bg-[#131A2E] border-slate-200/80 dark:border-white/[0.06] text-slate-700 dark:text-slate-200 hover:border-[#EF4444]/60'"
                >
                  <app-ui-icon name="alert-triangle" [size]="18" [iconClass]="formCareStatus() === 'vermelho' ? 'text-white' : 'text-[#EF4444]'" />
                  <span class="text-xs font-extrabold leading-tight break-words">Vermelho · Preocupante</span>
                  <span class="text-[11px] leading-snug opacity-85 break-words">ausente há 2+ encontros ou situação delicada.</span>
                </button>
              </div>

              @if (careStatusError()) {
                <div class="text-xs font-bold text-[#EF4444] flex items-center gap-1.5">
                  <app-ui-icon name="alert-triangle" [size]="14" />
                  <span>Escolha o status do jovem</span>
                </div>
              }

              <div class="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-200/60 dark:bg-white/[0.04]">
                <button
                  type="button"
                  (click)="setFormStatusMode('automatico')"
                  class="py-1.5 px-2 rounded-lg text-[11px] font-bold transition flex items-center justify-center gap-1 cursor-pointer"
                  [class]="formStatusMode() === 'automatico'
                    ? 'bg-white dark:bg-[#131A2E] text-[#6D5DFB] dark:text-indigo-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'"
                >
                  <app-ui-icon name="refresh-cw" [size]="12" />
                  <span>Automático</span>
                </button>
                <button
                  type="button"
                  (click)="setFormStatusMode('manual')"
                  class="py-1.5 px-2 rounded-lg text-[11px] font-bold transition flex items-center justify-center gap-1 cursor-pointer"
                  [class]="formStatusMode() === 'manual'
                    ? 'bg-white dark:bg-[#131A2E] text-[#6D5DFB] dark:text-indigo-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'"
                >
                  <app-ui-icon name="sliders-horizontal" [size]="12" />
                  <span>Manual</span>
                </button>
              </div>

              @if (formCareStatus() !== 'verde' || formStatusMode() === 'manual') {
                <div class="lj-field">
                  <input id="yCareReason" type="text" formControlName="careReason" placeholder=" " class="lj-field-input" />
                  <label for="yCareReason" class="lj-field-label">Motivo do status (opcional)</label>
                </div>
              }
            </div>

            <div class="lj-field">
              <textarea id="yObs" rows="3" formControlName="observations" placeholder=" " class="lj-field-input min-h-[96px]"></textarea>
              <label for="yObs" class="lj-field-label">Observações</label>
            </div>

            @if (editingYouthId()) {
              <label class="flex items-center gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.06] cursor-pointer text-xs">
                <input type="checkbox" formControlName="active" class="w-4 h-4 accent-[#6D5DFB]" />
                <span class="font-semibold text-slate-700 dark:text-slate-200">Jovem ativo (desmarque para arquivar)</span>
              </label>
            }
          </form>

          <div sheet-footer class="flex gap-3">
            <app-ui-button variant="secondary" size="md" [fullWidth]="true" [disabled]="saving()" (clicked)="closeFormModal()">
              Cancelar
            </app-ui-button>
            <app-ui-button variant="primary" size="md" [fullWidth]="true" [loading]="saving()" (clicked)="saveYouth()">
              {{ saving() ? 'Salvando...' : (editingYouthId() ? 'Salvar Alterações' : 'Salvar Jovem') }}
            </app-ui-button>
          </div>
        </app-ui-bottom-sheet>
      }

      <!-- Detail Profile Bottom Sheet with Voice Notes Timeline -->
      @if (selectedYouth(); as youth) {
        @let isArchived = youth.active === false;
        @let bdayInfo = getYouthBirthdayInfo(youth);
        <app-ui-bottom-sheet
          [title]="youth.name"
          [subtitle]="youth.cellGroup + (isArchived ? ' · Arquivado' : '')"
          size="lg"
          (closed)="closeDetailModal()"
        >
          <div sheet-header-actions class="flex items-center gap-1 relative">
            @if (canEdit()) {
              <app-ui-button variant="secondary" size="sm" icon="pencil" (clicked)="openEditModal(youth)">
                Editar
              </app-ui-button>
            }
            @if (isAdmin()) {
              <button
                type="button"
                (click)="showProfileOverflow.set(!showProfileOverflow())"
                class="w-10 h-10 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-center text-slate-500 cursor-pointer"
                title="Mais opções"
              >
                <app-ui-icon name="more-vertical" [size]="18" />
              </button>
              @if (showProfileOverflow()) {
                <div class="absolute right-0 top-11 w-52 bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-white/10 rounded-2xl shadow-[var(--lj-shadow-float)] p-1.5 z-20">
                  <button
                    type="button"
                    (click)="requestPermanentDelete(youth)"
                    class="w-full px-3 py-2.5 rounded-xl text-left text-xs font-bold text-[#EF4444] hover:bg-rose-500/10 flex items-center gap-2 cursor-pointer"
                  >
                    <app-ui-icon name="trash-2" [size]="15" />
                    <span>Excluir definitivamente</span>
                  </button>
                </div>
              }
            }
          </div>

          <!-- Profile Info Card -->
          @let detailSummary = getCareSummary(youth.id);
          @let detailStatus = detailSummary ? detailSummary.effectiveStatus : (youth.careStatus ?? null);
          <div class="flex items-center gap-3.5 p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06]">
            <div class="relative shrink-0">
              <app-ui-avatar
                [name]="youth.name"
                size="xl"
                [tone]="isArchived ? 'slate' : careAvatarTone(detailStatus)"
              />
              @if (!isArchived) {
                <span
                  class="absolute bottom-0 right-0 w-4 h-4 rounded-full border-2 border-white dark:border-[#131A2E]"
                  [class.bg-[#22C55E]]="detailStatus === 'verde'"
                  [class.bg-[#F59E0B]]="detailStatus === 'amarelo'"
                  [class.bg-[#EF4444]]="detailStatus === 'vermelho'"
                  [class.bg-slate-400]="!detailStatus"
                ></span>
              }
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs flex-1 min-w-0">
              <div>
                <span class="text-slate-400 block">WhatsApp</span>
                <span class="font-bold text-slate-900 dark:text-white tabular-nums">{{ youth.whatsapp }}</span>
              </div>
              <div>
                <span class="text-slate-400 block">Nascimento</span>
                <span class="font-bold text-slate-900 dark:text-white tabular-nums">{{ formatBirthDate(youth.birthDate) }}</span>
              </div>
              @if (youth.guardianName) {
                <div class="sm:col-span-2">
                  <span class="text-slate-400 block">Responsável</span>
                  <span class="font-bold text-slate-900 dark:text-white">{{ youth.guardianName }}</span>
                </div>
              }
              @if (youth.observations) {
                <div class="sm:col-span-2 pt-1.5 border-t border-slate-200/70 dark:border-white/[0.06]">
                  <span class="text-slate-400 block">Observações</span>
                  <p class="text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line mt-0.5">{{ youth.observations }}</p>
                </div>
              }
            </div>
          </div>

          <!-- Care Status Selector & Timeline (Role-restricted reasons & history) -->
          @if (!isArchived) {
            <div class="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] space-y-3.5 text-xs">
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <div class="flex items-center gap-2">
                  <h3 class="font-bold text-slate-900 dark:text-white text-sm flex items-center gap-2">
                    <app-ui-icon name="heart" [size]="17" iconClass="text-[#6D5DFB]" />
                    Status de Cuidado
                  </h3>
                  <app-care-status-badge [status]="detailStatus" />
                </div>

                <div class="flex items-center gap-1.5">
                  @if (canEdit() && detailSummary) {
                    <span class="px-2.5 py-0.5 rounded-full bg-white dark:bg-[#131A2E] border border-slate-200/80 dark:border-white/[0.08] text-[10px] font-bold text-slate-600 dark:text-slate-300">
                      {{ detailSummary.statusMode === 'manual' ? 'Modo Manual' : 'Modo Automático' }}
                    </span>
                  }
                  <button
                    type="button"
                    (click)="showLegendSheet.set(true)"
                    aria-label="Ver legenda dos status"
                    class="w-7 h-7 rounded-full bg-white dark:bg-[#131A2E] border border-slate-200/80 dark:border-white/[0.08] text-[#6D5DFB] dark:text-indigo-300 flex items-center justify-center hover:border-[#6D5DFB] transition cursor-pointer"
                  >
                    <app-ui-icon name="info" [size]="14" />
                  </button>
                </div>
              </div>

              @if (canEdit()) {
                <div class="grid grid-cols-1 min-[340px]:grid-cols-3 gap-2">
                  <button
                    type="button"
                    (click)="openStatusSheet(youth, 'verde')"
                    class="p-3 rounded-2xl border text-center flex flex-col items-center gap-1.5 transition active:scale-[0.97] cursor-pointer min-h-[92px] justify-center"
                    [class]="detailStatus === 'verde'
                      ? 'bg-[#22C55E] border-[#22C55E] text-white shadow-xs'
                      : 'bg-white dark:bg-[#131A2E] border-slate-200/80 dark:border-white/[0.06] text-slate-700 dark:text-slate-200 hover:border-[#22C55E]/60'"
                  >
                    <app-ui-icon name="check-circle-2" [size]="19" [iconClass]="detailStatus === 'verde' ? 'text-white' : 'text-[#22C55E]'" />
                    <span class="font-extrabold text-xs leading-tight break-words">Verde · Bem</span>
                    <span class="text-[11px] leading-snug opacity-85 break-words">frequente e sem preocupações.</span>
                  </button>

                  <button
                    type="button"
                    (click)="openStatusSheet(youth, 'amarelo')"
                    class="p-3 rounded-2xl border text-center flex flex-col items-center gap-1.5 transition active:scale-[0.97] cursor-pointer min-h-[92px] justify-center"
                    [class]="detailStatus === 'amarelo'
                      ? 'bg-[#F59E0B] border-[#F59E0B] text-slate-950 shadow-xs'
                      : 'bg-white dark:bg-[#131A2E] border-slate-200/80 dark:border-white/[0.06] text-slate-700 dark:text-slate-200 hover:border-[#F59E0B]/60'"
                  >
                    <app-ui-icon name="clock" [size]="19" [iconClass]="detailStatus === 'amarelo' ? 'text-slate-950' : 'text-[#F59E0B]'" />
                    <span class="font-extrabold text-xs leading-tight break-words">Amarelo · Atenção</span>
                    <span class="text-[11px] leading-snug opacity-85 break-words">faltou ou deu sinais de afastamento.</span>
                  </button>

                  <button
                    type="button"
                    (click)="openStatusSheet(youth, 'vermelho')"
                    class="p-3 rounded-2xl border text-center flex flex-col items-center gap-1.5 transition active:scale-[0.97] cursor-pointer min-h-[92px] justify-center"
                    [class]="detailStatus === 'vermelho'
                      ? 'bg-[#EF4444] border-[#EF4444] text-white shadow-xs'
                      : 'bg-white dark:bg-[#131A2E] border-slate-200/80 dark:border-white/[0.06] text-slate-700 dark:text-slate-200 hover:border-[#EF4444]/60'"
                  >
                    <app-ui-icon name="alert-triangle" [size]="19" [iconClass]="detailStatus === 'vermelho' ? 'text-white' : 'text-[#EF4444]'" />
                    <span class="font-extrabold text-xs leading-tight break-words">Vermelho · Preocupante</span>
                    <span class="text-[11px] leading-snug opacity-85 break-words">ausente há 2+ encontros ou situação delicada.</span>
                  </button>
                </div>

                @if (detailSummary?.suggestedStatus) {
                  <div class="p-3 rounded-xl bg-[#F59E0B]/12 border border-[#F59E0B]/30 flex items-center justify-between gap-2">
                    <span class="text-xs font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                      <app-ui-icon name="alert-triangle" [size]="15" iconClass="text-[#F59E0B] shrink-0" />
                      Sugerimos mudar para {{ statusWord(detailSummary!.suggestedStatus!) }} pela frequência
                    </span>
                    <button
                      type="button"
                      (click)="acceptSuggestedStatus(youth.id)"
                      class="px-3 py-1.5 rounded-xl bg-[#F59E0B] text-slate-950 text-[11px] font-extrabold shrink-0 cursor-pointer"
                    >
                      Aceitar
                    </button>
                  </div>
                }

                <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div class="text-xs text-slate-500 dark:text-slate-400">
                    @if (youth.careReason) {
                      <span class="text-slate-700 dark:text-slate-200">
                        <strong class="text-[#6D5DFB] dark:text-indigo-300">Motivo atual:</strong> {{ youth.careReason }}
                      </span>
                    } @else {
                      <span>{{ formatContactDays(detailSummary?.daysSinceLastContact ?? null) }}</span>
                    }
                  </div>
                  <app-ui-button variant="emerald" size="sm" icon="phone-call" (clicked)="openContactSheet(youth)">
                    Registrar contato
                  </app-ui-button>
                </div>

                <!-- Histórico de status (Somente Leader e Admin) -->
                <div class="pt-3 border-t border-slate-200/70 dark:border-white/[0.06] space-y-2.5">
                  <div class="flex items-center justify-between">
                    <span class="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                      <app-ui-icon name="history" [size]="15" iconClass="text-[#6D5DFB]" />
                      Histórico de status
                    </span>
                    <span class="text-[11px] text-slate-400 tabular-nums">{{ youthStatusHistory().length }} registros</span>
                  </div>

                  @if (youthStatusHistory().length === 0) {
                    <p class="text-xs text-slate-400 italic">Nenhuma alteração de status registrada ainda.</p>
                  } @else {
                    <div class="space-y-2 max-h-44 overflow-y-auto pr-1">
                      @for (entry of youthStatusHistory(); track entry.id) {
                        <div class="p-2.5 rounded-xl bg-white dark:bg-[#131A2E] border border-slate-200/60 dark:border-white/[0.06] space-y-1">
                          <div class="flex items-center justify-between gap-2 text-[11px]">
                            <span class="font-bold text-slate-800 dark:text-slate-100">
                              @if (entry.previous_status) {
                                {{ statusWord(entry.previous_status) }} → {{ statusWord(entry.new_status) }}
                              } @else {
                                Definido como {{ statusWord(entry.new_status) }}
                              }
                            </span>
                            <span class="text-slate-400 tabular-nums">{{ entry.created_at | date:'dd/MM/yyyy HH:mm' }}</span>
                          </div>
                          @if (entry.reason) {
                            <p class="text-xs text-slate-600 dark:text-slate-300">{{ entry.reason }}</p>
                          }
                          <div class="text-[10px] text-slate-400">
                            Por {{ entry.author }}@if (entry.mode) { · {{ entry.mode === 'manual' ? 'Manual' : 'Automático' }} }
                          </div>
                        </div>
                      }
                    </div>
                  }
                </div>
              }
            </div>
          }

          <!-- Aniversário & Histórico de Parabéns -->
          <div class="p-4 bg-amber-50/70 dark:bg-[#1E1B16] border border-[#E8B84A]/40 rounded-2xl space-y-3 text-xs">
            <div class="flex items-center justify-between gap-2">
              <h3 class="font-bold text-slate-900 dark:text-white text-sm flex items-center gap-2">
                <app-ui-icon name="cake" [size]="17" iconClass="text-[#E8B84A]" />
                Aniversário
              </h3>
              @if (bdayInfo.daysUntil === 0) {
                <span class="px-2.5 py-0.5 rounded-full bg-[#E8B84A] text-[#0A0F1E] text-[10px] font-extrabold">Hoje</span>
              } @else if (bdayInfo.daysUntil !== null && bdayInfo.daysUntil <= 7) {
                <span class="px-2.5 py-0.5 rounded-full bg-[#E8B84A]/20 text-amber-800 dark:text-[#E8B84A] text-[10px] font-bold tabular-nums">
                  Faltam {{ bdayInfo.daysUntil }} dias
                </span>
              }
            </div>

            <div class="grid grid-cols-2 gap-3">
              <div>
                <span class="text-slate-500 dark:text-slate-400 block mb-0.5">Data</span>
                <span class="font-semibold text-slate-900 dark:text-white tabular-nums">{{ bdayInfo.formattedDate }}</span>
              </div>
              <div>
                <span class="text-slate-500 dark:text-slate-400 block mb-0.5">Idade</span>
                <span class="font-semibold text-slate-900 dark:text-white tabular-nums">{{ bdayInfo.ageLabel }}</span>
              </div>
            </div>

            @if (greetingsTableAvailable() || bdayInfo.greetedYears.length > 0) {
              <div class="pt-2 border-t border-[#E8B84A]/25 flex items-center justify-between gap-2 flex-wrap">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="text-slate-500 dark:text-slate-400 font-medium">Anos parabenizados:</span>
                  @if (bdayInfo.greetedYears.length === 0) {
                    <span class="text-slate-400 italic">Nenhum registro</span>
                  } @else {
                    @for (yr of bdayInfo.greetedYears; track yr) {
                      <span class="px-2 py-0.5 rounded-lg bg-[#22C55E]/15 text-[#22C55E] font-bold text-[11px] tabular-nums">
                        {{ yr }} ✓
                      </span>
                    }
                  }
                </div>
                @if (canEdit() && greetingsTableAvailable() && !bdayInfo.greetedCurrentYear) {
                  <app-ui-button variant="emerald" size="sm" icon="check" (clicked)="markYouthGreeted(youth.id)">
                    Marcar {{ currentYear }}
                  </app-ui-button>
                }
              </div>
            }
          </div>

          <!-- Eventos Section for Youth -->
          <div class="space-y-2.5">
            <h3 class="font-bold text-slate-900 dark:text-white text-sm flex items-center gap-2">
              <app-ui-icon name="map-pin" [size]="17" iconClass="text-[#6D5DFB]" />
              Eventos & Saídas
            </h3>
            @let youthEvs = getYouthEvents(youth.id);
            <div class="space-y-2 max-h-40 overflow-y-auto">
              @if (youthEvs.length === 0) {
                <p class="text-xs text-slate-400 italic text-center py-2">Nenhuma participação em eventos registrada.</p>
              } @else {
                @for (item of youthEvs; track item.event.id) {
                  <div class="p-3 bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] rounded-2xl text-xs flex items-center justify-between gap-2 flex-wrap">
                    <div class="min-w-0 flex-1">
                      <div class="font-semibold text-slate-900 dark:text-white break-words">{{ item.event.title }}</div>
                      <div class="text-[11px] text-slate-400 tabular-nums">
                        {{ formatEventDate(item.event.event_date) }} · {{ item.event.event_type }}
                        @if (item.event.requires_authorization) {
                          · <span [class]="item.invite.authorization_ok ? 'text-[#22C55E] font-bold' : 'text-[#F59E0B] font-bold'">
                            {{ item.invite.authorization_ok ? 'Autorização OK' : 'Sem autoriz.' }}
                          </span>
                        }
                      </div>
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0">
                      @if (item.event.price_per_person > 0) {
                        <span
                          class="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase"
                          [class]="item.paymentStatus === 'pago'
                            ? 'bg-[#22C55E]/15 text-[#22C55E]'
                            : item.paymentStatus === 'parcial'
                              ? 'bg-[#F59E0B]/15 text-[#F59E0B]'
                              : 'bg-[#EF4444]/15 text-[#EF4444]'"
                        >
                          {{ item.paymentStatus }}
                        </span>
                      }
                      <span [class]="rsvpBadgeClass(item.invite.rsvp)">
                        {{ rsvpLabel(item.invite.rsvp) }}
                      </span>
                    </div>
                  </div>
                }
              }
            </div>
          </div>

          <!-- Financial Section for Youth -->
          <div class="space-y-2.5">
            <h3 class="font-bold text-slate-900 dark:text-white text-sm flex items-center gap-2">
              <app-ui-icon name="wallet" [size]="17" iconClass="text-[#22C55E]" />
              Histórico Financeiro & Contribuições
            </h3>
            <div class="space-y-2 max-h-36 overflow-y-auto">
              @let youthFin = getYouthFinancials(youth.id);
              @if (youthFin.length === 0) {
                <p class="text-xs text-slate-400 italic text-center py-2">Nenhum evento financeiro vinculado.</p>
              } @else {
                @for (item of youthFin; track item.eventId) {
                  <div class="p-3 bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] rounded-2xl text-xs flex items-center justify-between gap-2">
                    <div>
                      <div class="font-semibold text-slate-900 dark:text-white">{{ item.eventName }}</div>
                      <div class="text-[11px] text-slate-400 tabular-nums">
                        Meta: R$ {{ item.targetAmount.toFixed(2) }} · Pago: <strong class="text-[#22C55E]">R$ {{ item.paidAmount.toFixed(2) }}</strong>
                      </div>
                    </div>
                    <span
                      class="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase"
                      [class.bg-[#22C55E]/15]="item.status === 'pago'"
                      [class.text-[#22C55E]]="item.status === 'pago'"
                      [class.bg-[#F59E0B]/15]="item.status === 'parcial'"
                      [class.text-[#F59E0B]]="item.status === 'parcial'"
                      [class.bg-[#EF4444]/15]="item.status === 'pendente'"
                      [class.text-[#EF4444]]="item.status === 'pendente'"
                    >
                      {{ item.status }}
                    </span>
                  </div>
                }
              }
            </div>
          </div>

          <!-- Notes Timeline Section (Text & Voice) -->
          <div class="space-y-3 pt-2 border-t border-slate-100 dark:border-white/[0.06]">
            <div class="flex items-center justify-between gap-2">
              <h3 class="font-bold text-slate-900 dark:text-white text-sm flex items-center gap-2">
                <app-ui-icon name="file-text" [size]="17" iconClass="text-[#6D5DFB]" />
                Anotações Pastorais
              </h3>
              @if (canEdit()) {
                <app-ui-button
                  [variant]="voiceService.isListening() ? 'danger' : 'outline'"
                  size="sm"
                  [icon]="voiceService.isListening() ? 'mic-off' : 'mic'"
                  (clicked)="toggleVoiceRecording()"
                >
                  {{ voiceService.isListening() ? 'Gravando...' : 'Anotar por Voz' }}
                </app-ui-button>
              }
            </div>

            @if (voiceService.isListening()) {
              <div class="p-3.5 bg-[#EF4444]/10 border border-[#EF4444]/30 rounded-2xl text-xs space-y-2.5">
                <div class="flex items-center gap-2 text-[#EF4444] font-bold">
                  <span class="w-2.5 h-2.5 rounded-full bg-[#EF4444] animate-ping"></span>
                  Ouvindo voz (Português)...
                </div>
                <p class="text-slate-800 dark:text-slate-200 italic">{{ voiceService.transcript() || 'Fale agora...' }}</p>
                <app-ui-button variant="danger" size="sm" icon="check" (clicked)="saveVoiceNote(youth.id)">
                  Salvar Anotação de Voz
                </app-ui-button>
              </div>
            }

            @if (canEdit()) {
              <div class="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                <input
                  type="text"
                  [formControl]="newNoteControl"
                  placeholder="Adicionar nota por texto..."
                  class="flex-1 min-w-0 min-h-[48px] px-4 py-3 bg-slate-50 dark:bg-[#0A0F1E] border border-slate-200 dark:border-white/10 rounded-2xl text-base focus:outline-none focus:border-[#6D5DFB] text-slate-900 dark:text-white"
                />
                <app-ui-button variant="primary" size="md" icon="plus" (clicked)="addTextNote(youth.id)">
                  Adicionar
                </app-ui-button>
              </div>
            }

            <div class="space-y-2.5 max-h-52 overflow-y-auto">
              @if (youth.notes.length === 0) {
                <p class="text-xs text-slate-400 italic text-center py-2">Nenhuma anotação registrada ainda.</p>
              } @else {
                @for (note of youth.notes; track note.id) {
                  <div
                    class="p-3.5 bg-slate-50 dark:bg-white/[0.03] rounded-2xl text-xs space-y-1.5 border-l-4"
                    [class.border-[#6D5DFB]]="note.source === 'text'"
                    [class.border-[#EF4444]]="note.source === 'voice'"
                  >
                    <div class="flex items-center justify-between text-[11px] text-slate-400 gap-2 flex-wrap">
                      <span class="flex items-center gap-1.5 font-semibold text-slate-600 dark:text-slate-300">
                        <app-ui-icon [name]="note.source === 'voice' ? 'mic' : 'file-text'" [size]="13" />
                        {{ note.source === 'voice' ? 'Nota por Voz' : 'Nota por Texto' }} · {{ note.date | date:'dd/MM/yyyy' }}
                      </span>
                      <div class="flex items-center gap-3">
                        @if (canEdit()) {
                          <button type="button" (click)="startEditNote(note)" class="min-h-[36px] px-2 text-[#6D5DFB] dark:text-indigo-400 hover:underline font-semibold cursor-pointer">Editar</button>
                        }
                        @if (isAdmin()) {
                          <button type="button" (click)="requestDeleteNote(youth.id, note)" class="min-h-[36px] px-2 text-[#EF4444] hover:underline font-semibold cursor-pointer">Excluir</button>
                        }
                      </div>
                    </div>

                    @if (editingNoteId() === note.id) {
                      <div class="space-y-2 pt-1">
                        <textarea [formControl]="editNoteControl" rows="2" class="w-full p-3 bg-white dark:bg-[#0A0F1E] border border-[#6D5DFB] rounded-xl text-base text-slate-900 dark:text-white focus:outline-none"></textarea>
                        <div class="flex justify-end gap-2">
                          <app-ui-button variant="secondary" size="sm" (clicked)="editingNoteId.set(null)">Cancelar</app-ui-button>
                          <app-ui-button variant="primary" size="sm" (clicked)="saveEditNote(youth.id, note.id)">Salvar</app-ui-button>
                        </div>
                      </div>
                    } @else {
                      <p class="text-slate-800 dark:text-slate-200 leading-relaxed break-words">{{ note.text }}</p>
                    }
                  </div>
                }
              }
            </div>
          </div>

          @if (saveError()) {
            <div class="p-3 bg-[#EF4444]/10 border border-[#EF4444]/25 text-[#EF4444] rounded-2xl text-xs font-medium">
              {{ saveError() }}
            </div>
          }

          <div sheet-footer class="flex gap-2.5">
            <a
              [href]="getWhatsAppLink(youth)"
              target="_blank"
              rel="noopener noreferrer"
              class="flex-1 py-3.5 bg-[#22C55E] hover:bg-emerald-600 text-white rounded-2xl text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition min-h-[48px]"
            >
              <app-ui-icon name="message-circle" [size]="18" />
              <span>WhatsApp</span>
            </a>
            @if (canEdit()) {
              <app-ui-button
                variant="gold"
                size="md"
                [icon]="isArchived ? 'archive-restore' : 'archive'"
                (clicked)="requestArchiveYouth(youth)"
              >
                {{ isArchived ? 'Reativar' : 'Arquivar' }}
              </app-ui-button>
            }
          </div>
        </app-ui-bottom-sheet>
      }

      <!-- Bottom Sheet: Confirmar Arquivamento / Reativação -->
      @if (confirmArchiveTarget(); as target) {
        @let willArchive = target.active !== false;
        <app-ui-bottom-sheet
          [title]="willArchive ? 'Arquivar jovem?' : 'Reativar jovem?'"
          subtitle="Status de Cadastro"
          size="sm"
          [zIndex]="70"
          (closed)="confirmArchiveTarget.set(null)"
        >
          <p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            @if (willArchive) {
              <strong>{{ target.name }}</strong> deixará de aparecer na Chamada e nos cálculos do termômetro. Você poderá reativar quando quiser em "Mostrar arquivados".
            } @else {
              <strong>{{ target.name }}</strong> voltará para a lista ativa, Chamada e termômetro de cuidado.
            }
          </p>

          <div sheet-footer class="flex gap-2.5">
            <app-ui-button variant="secondary" size="md" [fullWidth]="true" (clicked)="confirmArchiveTarget.set(null)">
              Cancelar
            </app-ui-button>
            <app-ui-button variant="gold" size="md" [fullWidth]="true" [loading]="saving()" (clicked)="confirmArchive()">
              {{ willArchive ? 'Arquivar' : 'Reativar' }}
            </app-ui-button>
          </div>
        </app-ui-bottom-sheet>
      }

      <!-- Bottom Sheet: Excluir Definitivamente (Admin) -->
      @if (confirmDeleteTarget(); as target) {
        <app-ui-bottom-sheet
          title="Excluir definitivamente"
          subtitle="Ação irreversível"
          size="sm"
          [zIndex]="80"
          (closed)="confirmDeleteTarget.set(null)"
        >
          <div class="p-3.5 rounded-2xl bg-[#EF4444]/10 border border-[#EF4444]/25 flex items-start gap-2.5 text-xs text-[#EF4444]">
            <app-ui-icon name="alert-triangle" [size]="18" iconClass="shrink-0 mt-0.5" />
            <p class="leading-relaxed">
              Esta ação apaga permanentemente <strong>{{ target.name }}</strong> e seus registros vinculados. Para confirmar, digite exatamente o nome abaixo:
            </p>
          </div>

          <div class="p-3 rounded-2xl bg-slate-100 dark:bg-white/[0.04] text-xs font-mono font-bold text-slate-800 dark:text-slate-200 select-all">
            {{ target.name }}
          </div>

          <div class="lj-field">
            <input id="delYouthName" type="text" [formControl]="deleteNameConfirmControl" placeholder=" " class="lj-field-input" />
            <label for="delYouthName" class="lj-field-label">Digite o nome exato</label>
          </div>

          <div sheet-footer class="flex gap-2.5">
            <app-ui-button variant="secondary" size="md" [fullWidth]="true" (clicked)="confirmDeleteTarget.set(null)">
              Cancelar
            </app-ui-button>
            <app-ui-button
              variant="danger"
              size="md"
              [fullWidth]="true"
              [loading]="saving()"
              [disabled]="!isDeleteNameMatch()"
              (clicked)="executePermanentDelete()"
            >
              {{ saving() ? 'Excluindo...' : 'Excluir agora' }}
            </app-ui-button>
          </div>
        </app-ui-bottom-sheet>
      }

      <!-- Bottom Sheet: Confirmar Exclusão de Anotação -->
      @if (confirmDeleteNote(); as noteTarget) {
        <app-ui-bottom-sheet
          title="Excluir anotação?"
          subtitle="Anotação Pastoral"
          size="sm"
          [zIndex]="80"
          (closed)="confirmDeleteNote.set(null)"
        >
          <p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">
            "{{ noteTarget.note.text }}"
          </p>

          <div sheet-footer class="flex gap-2.5">
            <app-ui-button variant="secondary" size="md" [fullWidth]="true" (clicked)="confirmDeleteNote.set(null)">
              Cancelar
            </app-ui-button>
            <app-ui-button variant="danger" size="md" [fullWidth]="true" (clicked)="executeDeleteNote()">
              Excluir
            </app-ui-button>
          </div>
        </app-ui-bottom-sheet>
      }

      @if (careSheetTarget(); as sheetTarget) {
        <app-care-status-sheet
          [youth]="sheetTarget.youth"
          [initialStatus]="sheetTarget.initialStatus"
          (saved)="refreshSelectedYouth(sheetTarget.youth.id)"
          (closed)="careSheetTarget.set(null)"
        />
      }

      @if (contactSheetTarget(); as contactYouth) {
        <app-register-contact-sheet
          [youth]="contactYouth"
          (saved)="refreshSelectedYouth(contactYouth.id)"
          (closed)="contactSheetTarget.set(null)"
        />
      }

      @if (showLegendSheet()) {
        <app-care-status-legend-sheet (closed)="showLegendSheet.set(false)" />
      }

      <!-- Menu rápido do card do jovem (⋯) -->
      @if (menuYouth(); as mYouth) {
        @let mArchived = mYouth.active === false;
        <app-ui-bottom-sheet
          [title]="mYouth.name"
          [subtitle]="mYouth.cellGroup || 'Opções do jovem'"
          size="sm"
          [zIndex]="65"
          (closed)="menuYouth.set(null)"
        >
          <div class="space-y-2">
            <app-ui-button
              variant="secondary"
              size="md"
              icon="eye"
              [fullWidth]="true"
              (clicked)="menuYouth.set(null); openDetailModal(mYouth)"
            >
              Ver ficha completa
            </app-ui-button>

            @if (canEdit()) {
              <app-ui-button
                variant="secondary"
                size="md"
                icon="pencil"
                [fullWidth]="true"
                (clicked)="menuYouth.set(null); openEditModal(mYouth)"
              >
                Editar cadastro
              </app-ui-button>

              <app-ui-button
                variant="gold"
                size="md"
                [icon]="mArchived ? 'archive-restore' : 'archive'"
                [fullWidth]="true"
                (clicked)="menuYouth.set(null); requestArchiveYouth(mYouth)"
              >
                {{ mArchived ? 'Reativar cadastro' : 'Arquivar cadastro' }}
              </app-ui-button>
            }

            @if (isAdmin()) {
              <app-ui-button
                variant="danger"
                size="md"
                icon="trash-2"
                [fullWidth]="true"
                (clicked)="menuYouth.set(null); requestPermanentDelete(mYouth)"
              >
                Excluir definitivamente
              </app-ui-button>
            }
          </div>
        </app-ui-bottom-sheet>
      }
    </div>
  `,
})
export class YouthComponent {
  private liderService = inject(LiderJovemService);
  private supabaseService = inject(SupabaseService);
  private birthdaysService = inject(BirthdaysService);
  private eventsService = inject(EventsService);
  private toastService = inject(ToastService);
  public voiceService = inject(VoiceService);

  readonly currentYear = new Date().getFullYear();
  canEdit = computed(() => this.supabaseService.userRole() !== 'viewer');
  isAdmin = computed(() => this.supabaseService.userRole() === 'admin');
  greetingsTableAvailable = this.birthdaysService.greetingsTableAvailable;

  youths = this.liderService.youths;
  activeYouths = this.liderService.activeYouths;
  financialEvents = this.liderService.financialEvents;
  youthPayments = this.liderService.youthPayments;

  searchControl = new FormControl('', { nonNullable: true });
  searchQuery = signal('');
  selectedGroup = signal('todos');
  selectedCareFilter = signal<'todos' | CareStatus | 'sem_status'>('todos');
  showArchived = signal(false);

  showFormModal = signal(false);
  editingYouthId = signal<string | null>(null);
  showFormOverflow = signal(false);
  showProfileOverflow = signal(false);
  showLegendSheet = signal(false);
  careStatusError = signal(false);
  saving = signal(false);
  saveError = signal<string | null>(null);

  selectedYouth = signal<Youth | null>(null);
  careSheetTarget = signal<{ youth: Youth; initialStatus: CareStatus | null } | null>(null);
  contactSheetTarget = signal<Youth | null>(null);
  newNoteControl = new FormControl('', { nonNullable: true });
  editingNoteId = signal<string | null>(null);
  editNoteControl = new FormControl('', { nonNullable: true });

  confirmArchiveTarget = signal<Youth | null>(null);
  confirmDeleteTarget = signal<Youth | null>(null);
  deleteNameConfirmControl = new FormControl('', { nonNullable: true });
  deleteConfirmValue = signal('');
  confirmDeleteNote = signal<{ youthId: string; note: Note } | null>(null);
  menuYouth = signal<Youth | null>(null);

  youthForm = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    whatsapp: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    birthDate: new FormControl('', { nonNullable: true }),
    cellGroup: new FormControl('Célula Alfa', { nonNullable: true, validators: [Validators.required] }),
    guardianName: new FormControl('', { nonNullable: true }),
    careStatus: new FormControl<CareStatus | null>(null),
    statusMode: new FormControl<StatusMode>('automatico', { nonNullable: true }),
    careReason: new FormControl('', { nonNullable: true }),
    observations: new FormControl('', { nonNullable: true }),
    active: new FormControl(true, { nonNullable: true })
  });

  formCareStatus = signal<CareStatus | null>(null);
  formStatusMode = signal<StatusMode>('automatico');

  careCounts = this.liderService.careStatusCounts;

  youthStatusHistory = computed(() => {
    const y = this.selectedYouth();
    if (!y || !this.canEdit()) return [];
    return this.liderService.getYouthStatusHistory(y.id);
  });

  constructor() {
    this.searchControl.valueChanges.subscribe(val => this.searchQuery.set(val));
    this.deleteNameConfirmControl.valueChanges.subscribe(val => this.deleteConfirmValue.set(val));
  }

  baseCount = computed(() =>
    this.showArchived() ? this.youths().length : this.activeYouths().length
  );

  archivedCount = computed(() =>
    this.youths().filter(y => y.active === false).length
  );

  availableGroups = computed(() => {
    const source = this.showArchived() ? this.youths() : this.activeYouths();
    const set = new Set(source.map(y => y.cellGroup).filter(Boolean));
    return Array.from(set);
  });

  getGroupCount(group: string): number {
    const source = this.showArchived() ? this.youths() : this.activeYouths();
    return source.filter(y => y.cellGroup === group).length;
  }

  filteredYouths = computed(() => {
    const q = this.searchQuery().toLowerCase().trim();
    const group = this.selectedGroup();
    const careFilter = this.selectedCareFilter();
    const includeArchived = this.showArchived();
    const summaries = this.liderService.youthCareSummaries();

    return this.youths().filter(y => {
      if (!includeArchived && y.active === false) return false;
      const matchGroup = group === 'todos' || y.cellGroup === group;
      const effStatus = summaries[y.id]?.effectiveStatus ?? null;
      const matchCare =
        includeArchived ||
        careFilter === 'todos' ||
        (careFilter === 'sem_status' ? effStatus === null : effStatus === careFilter);
      const matchQuery =
        !q ||
        y.name.toLowerCase().includes(q) ||
        y.cellGroup.toLowerCase().includes(q) ||
        (y.guardianName && y.guardianName.toLowerCase().includes(q));
      return matchGroup && matchCare && matchQuery;
    });
  });

  isDeleteNameMatch = computed(() => {
    const target = this.confirmDeleteTarget();
    if (!target) return false;
    return this.deleteConfirmValue().trim().toLowerCase() === target.name.trim().toLowerCase();
  });

  getCareSummary(youthId: string) {
    return this.liderService.youthCareSummaries()[youthId];
  }

  getStatus(youthId: string): CareStatus | null {
    return this.getCareSummary(youthId)?.effectiveStatus ?? null;
  }

  careAvatarTone(status: CareStatus | null | undefined): AvatarTone {
    if (status === 'verde') return 'emerald';
    if (status === 'amarelo') return 'amber';
    if (status === 'vermelho') return 'rose';
    return 'slate';
  }

  statusWord(status: CareStatus | null | undefined): string {
    if (status === 'verde') return 'Bem';
    if (status === 'amarelo') return 'Atenção';
    if (status === 'vermelho') return 'Preocupante';
    return 'Sem status';
  }

  formatContactDays(days: number | null): string {
    if (days === null) return 'Sem contato registrado';
    if (days === 0) return 'Último contato hoje';
    if (days === 1) return 'Sem contato há 1 dia';
    return `Sem contato há ${days} dias`;
  }

  openStatusSheet(youth: Youth, initialStatus: CareStatus | null = null) {
    if (!this.canEdit()) return;
    this.careSheetTarget.set({ youth, initialStatus });
  }

  openContactSheet(youth: Youth) {
    if (!this.canEdit()) return;
    this.contactSheetTarget.set(youth);
  }

  refreshSelectedYouth(youthId: string) {
    const updated = this.liderService.youths().find(y => y.id === youthId);
    if (updated && this.selectedYouth()?.id === youthId) {
      this.selectedYouth.set(updated);
    }
  }

  async acceptSuggestedStatus(youthId: string) {
    try {
      await this.liderService.acceptAutoCareStatus(youthId);
      this.refreshSelectedYouth(youthId);
      this.toastService.success('Status atualizado pela frequência!');
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.toastService.error(err.message || 'Erro ao atualizar status.');
    }
  }

  getStatusTooltip(status: CareStatus | null | undefined): string {
    if (status === 'verde') return 'Bem (Verde)';
    if (status === 'amarelo') return 'Atenção (Amarelo)';
    if (status === 'vermelho') return 'Preocupante (Vermelho)';
    return 'Sem status';
  }

  getYouthEvents(youthId: string) {
    return this.eventsService.getYouthEventsSummary(youthId);
  }

  formatEventDate(dateStr: string): string {
    return this.eventsService.formatDateBr(dateStr);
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
    const base = 'px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase';
    switch (status) {
      case 'confirmado': return `${base} bg-[#22C55E]/15 text-[#22C55E]`;
      case 'talvez': return `${base} bg-sky-500/15 text-sky-600 dark:text-sky-300`;
      case 'nao_vai': return `${base} bg-[#EF4444]/15 text-[#EF4444]`;
      default: return `${base} bg-amber-500/15 text-amber-700 dark:text-amber-300`;
    }
  }

  getWhatsAppLink(youth: Youth): string {
    const name = youth.name.split(' ')[0];
    const msg = `Olá, ${name}! Tudo bem com você? Passando para saber como estão as coisas. Deus abençoe! 🙏`;
    const cleanNum = normalizeWhatsAppDigits(youth.whatsapp);
    const withCountry = cleanNum.startsWith('55') ? cleanNum : `55${cleanNum}`;
    return `https://wa.me/${withCountry}?text=${encodeURIComponent(msg)}`;
  }

  openYouthWhatsApp(youth: Youth) {
    if (typeof document === 'undefined' || !youth.whatsapp) return;
    const link = document.createElement('a');
    link.href = this.getWhatsAppLink(youth);
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  getYouthFinancials(youthId: string): { eventId: string; eventName: string; targetAmount: number; paidAmount: number; status: 'pago' | 'parcial' | 'pendente' }[] {
    const events = this.financialEvents();
    const payments = this.youthPayments();
    const result: { eventId: string; eventName: string; targetAmount: number; paidAmount: number; status: 'pago' | 'parcial' | 'pendente' }[] = [];

    for (const ev of events) {
      if (ev.participantIds.includes(youthId)) {
        const pay = payments.find(p => p.eventId === ev.id && p.youthId === youthId);
        result.push({
          eventId: ev.id,
          eventName: ev.name,
          targetAmount: ev.perPersonAmount,
          paidAmount: pay ? pay.paidAmount : 0,
          status: pay ? pay.status : 'pendente'
        });
      }
    }
    return result;
  }

  selectFormCareStatus(status: CareStatus) {
    this.careStatusError.set(false);
    this.formCareStatus.set(status);
    this.youthForm.controls.careStatus.setValue(status);
    if (status !== 'verde') {
      this.formStatusMode.set('manual');
      this.youthForm.controls.statusMode.setValue('manual');
    }
  }

  setFormStatusMode(mode: StatusMode) {
    this.formStatusMode.set(mode);
    this.youthForm.controls.statusMode.setValue(mode);
  }

  openAddModal() {
    this.saveError.set(null);
    this.careStatusError.set(false);
    this.showFormOverflow.set(false);
    this.editingYouthId.set(null);
    this.formCareStatus.set(null);
    this.formStatusMode.set('automatico');
    this.youthForm.reset({
      name: '',
      whatsapp: '',
      birthDate: '',
      cellGroup: 'Célula Alfa',
      guardianName: '',
      careStatus: null,
      statusMode: 'automatico',
      careReason: '',
      observations: '',
      active: true
    });
    this.showFormModal.set(true);
  }

  openEditModal(youth: Youth) {
    this.saveError.set(null);
    this.careStatusError.set(false);
    this.showFormOverflow.set(false);
    this.showProfileOverflow.set(false);
    this.editingYouthId.set(youth.id);
    const currentMode: StatusMode = youth.statusMode === 'manual' ? 'manual' : 'automatico';
    this.formCareStatus.set(null);
    this.formStatusMode.set(currentMode);
    this.youthForm.reset({
      name: youth.name,
      whatsapp: youth.whatsapp,
      birthDate: youth.birthDate || '',
      cellGroup: youth.cellGroup || 'Célula Alfa',
      guardianName: youth.guardianName || '',
      careStatus: null,
      statusMode: currentMode,
      careReason: youth.careReason || '',
      observations: youth.observations || '',
      active: youth.active !== false
    });
    this.showFormModal.set(true);
  }

  closeFormModal() {
    this.showFormOverflow.set(false);
    this.careStatusError.set(false);
    this.showFormModal.set(false);
  }

  async saveYouth() {
    this.saveError.set(null);
    this.careStatusError.set(false);
    const v = this.youthForm.getRawValue();
    if (!v.name.trim() || !v.cellGroup.trim()) {
      this.saveError.set('Por favor, preencha Nome Completo e Grupo/Célula.');
      return;
    }

    const chosenCareStatus = v.careStatus;
    if (chosenCareStatus !== 'verde' && chosenCareStatus !== 'amarelo' && chosenCareStatus !== 'vermelho') {
      this.careStatusError.set(true);
      this.saveError.set('Escolha o status do jovem');
      return;
    }

    const waCheck = validateWhatsApp(v.whatsapp, true);
    if (!waCheck.valid) {
      this.saveError.set(waCheck.error || 'WhatsApp inválido.');
      return;
    }

    const cleanWhatsapp = normalizeWhatsAppDigits(v.whatsapp);
    const cleanReason = v.careReason.trim() || undefined;
    this.saving.set(true);
    try {
      const editId = this.editingYouthId();
      if (editId) {
        const previousYouth = this.liderService.youths().find(y => y.id === editId);
        const prevStatus = this.getStatus(editId);
        const prevMode: StatusMode = previousYouth?.statusMode === 'manual' ? 'manual' : 'automatico';
        const prevReason = (previousYouth?.careReason || '').trim() || undefined;

        await this.liderService.updateYouth(editId, {
          name: v.name.trim(),
          whatsapp: cleanWhatsapp,
          birthDate: v.birthDate.trim(),
          cellGroup: v.cellGroup.trim(),
          guardianName: v.guardianName.trim() || undefined,
          observations: v.observations.trim() || undefined,
          active: v.active
        });

        const careChanged =
          chosenCareStatus !== prevStatus ||
          v.statusMode !== prevMode ||
          cleanReason !== prevReason;

        if (careChanged) {
          await this.liderService.updateYouthCareStatus(editId, {
            status: chosenCareStatus,
            mode: v.statusMode,
            reason: cleanReason
          });
        }

        const refreshed = this.liderService.youths().find(y => y.id === editId);
        if (refreshed && this.selectedYouth()?.id === editId) {
          this.selectedYouth.set(refreshed);
        }
        this.toastService.success('Cadastro atualizado');
      } else {
        await this.liderService.addYouth({
          name: v.name.trim(),
          whatsapp: cleanWhatsapp,
          birthDate: v.birthDate.trim(),
          cellGroup: v.cellGroup.trim(),
          guardianName: v.guardianName.trim() || undefined,
          observations: v.observations.trim() || undefined,
          active: true,
          careStatus: chosenCareStatus,
          statusMode: v.statusMode,
          careReason: cleanReason,
          statusUpdatedAt: new Date().toISOString()
        });
        this.toastService.success('Jovem cadastrado com sucesso!');
      }
      this.showFormModal.set(false);
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.saveError.set(err.message || 'Erro ao gravar jovem na tabela.');
    } finally {
      this.saving.set(false);
    }
  }

  openDetailModal(youth: Youth) {
    this.saveError.set(null);
    this.showProfileOverflow.set(false);
    this.editingNoteId.set(null);
    this.selectedYouth.set(youth);
    this.newNoteControl.setValue('');
  }

  closeDetailModal() {
    this.showProfileOverflow.set(false);
    this.editingNoteId.set(null);
    this.selectedYouth.set(null);
  }

  async addTextNote(youthId: string) {
    const text = this.newNoteControl.value.trim();
    if (!text) return;
    try {
      await this.liderService.addNoteToYouth(youthId, text, 'text');
      this.newNoteControl.setValue('');
      const updated = this.liderService.youths().find(y => y.id === youthId);
      if (updated) this.selectedYouth.set(updated);
      this.toastService.success('Anotação adicionada!');
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.saveError.set(err.message || 'Erro ao salvar anotação.');
    }
  }

  toggleVoiceRecording() {
    if (this.voiceService.isListening()) {
      this.voiceService.stopListening();
    } else {
      this.voiceService.startListening();
    }
  }

  async saveVoiceNote(youthId: string) {
    const text = this.voiceService.transcript().trim();
    if (!text) return;
    try {
      await this.liderService.addNoteToYouth(youthId, text, 'voice');
      this.voiceService.stopListening();
      this.voiceService.transcript.set('');
      const updated = this.liderService.youths().find(y => y.id === youthId);
      if (updated) this.selectedYouth.set(updated);
      this.toastService.success('Anotação por voz salva!');
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.saveError.set(err.message || 'Erro ao salvar anotação por voz.');
    }
  }

  startEditNote(note: Note) {
    this.editingNoteId.set(note.id);
    this.editNoteControl.setValue(note.text);
  }

  async saveEditNote(youthId: string, noteId: string) {
    const text = this.editNoteControl.value.trim();
    if (!text) return;
    try {
      await this.liderService.updateNoteToYouth(youthId, noteId, text);
      this.editingNoteId.set(null);
      const updated = this.liderService.youths().find(y => y.id === youthId);
      if (updated) this.selectedYouth.set(updated);
      this.toastService.success('Anotação atualizada');
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.saveError.set(err.message || 'Erro ao atualizar anotação.');
    }
  }

  requestDeleteNote(youthId: string, note: Note) {
    if (!this.isAdmin()) return;
    this.confirmDeleteNote.set({ youthId, note });
  }

  async executeDeleteNote() {
    const target = this.confirmDeleteNote();
    if (!target) return;
    try {
      await this.liderService.deleteNote(target.youthId, target.note.id);
      this.confirmDeleteNote.set(null);
      const updated = this.liderService.youths().find(y => y.id === target.youthId);
      if (updated) this.selectedYouth.set(updated);
      this.toastService.success('Anotação excluída.');
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.saveError.set(err.message || 'Erro ao excluir anotação.');
      this.confirmDeleteNote.set(null);
    }
  }

  requestArchiveYouth(youth: Youth) {
    this.confirmArchiveTarget.set(youth);
  }

  async reactivateYouth(youth: Youth) {
    try {
      await this.liderService.archiveYouth(youth.id, true);
      this.toastService.showWithUndo(
        `${youth.name.split(' ')[0]} reativado!`,
        async () => {
          await this.liderService.archiveYouth(youth.id, false);
          this.toastService.info('Reativação desfeita.');
        },
        'success',
        5000
      );
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.toastService.error(err.message || 'Erro ao reativar cadastro.');
    }
  }

  async confirmArchive() {
    const target = this.confirmArchiveTarget();
    if (!target) return;
    const nextActive = target.active === false;
    this.saving.set(true);
    try {
      await this.liderService.archiveYouth(target.id, nextActive);
      const updated = this.liderService.youths().find(y => y.id === target.id);
      if (updated && this.selectedYouth()?.id === target.id) {
        this.selectedYouth.set(updated);
      }
      this.confirmArchiveTarget.set(null);
      const firstName = target.name.split(' ')[0];
      this.toastService.showWithUndo(
        nextActive ? `${firstName} reativado!` : `${firstName} arquivado!`,
        async () => {
          await this.liderService.archiveYouth(target.id, !nextActive);
          const reverted = this.liderService.youths().find(y => y.id === target.id);
          if (reverted && this.selectedYouth()?.id === target.id) {
            this.selectedYouth.set(reverted);
          }
          this.toastService.info('Ação desfeita.');
        },
        'info',
        5000
      );
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.saveError.set(err.message || 'Erro ao atualizar status.');
      this.confirmArchiveTarget.set(null);
    } finally {
      this.saving.set(false);
    }
  }

  requestPermanentDelete(youth: Youth) {
    if (!this.isAdmin()) return;
    this.showProfileOverflow.set(false);
    this.showFormOverflow.set(false);
    this.deleteNameConfirmControl.setValue('');
    this.deleteConfirmValue.set('');
    this.confirmDeleteTarget.set(youth);
  }

  requestPermanentDeleteFromId(youthId: string) {
    const found = this.youths().find(y => y.id === youthId);
    if (found) this.requestPermanentDelete(found);
  }

  async executePermanentDelete() {
    const target = this.confirmDeleteTarget();
    if (!target || !this.isDeleteNameMatch()) return;
    this.saving.set(true);
    try {
      await this.liderService.deleteYouth(target.id);
      this.confirmDeleteTarget.set(null);
      this.showFormModal.set(false);
      this.selectedYouth.set(null);
      this.toastService.success('Jovem excluído definitivamente.');
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.toastService.error(err.message || 'Erro ao excluir jovem.');
    } finally {
      this.saving.set(false);
    }
  }

  formatBirthDate(birthDate: string): string {
    const parts = this.birthdaysService.parseBirthDateParts(birthDate);
    if (!parts) return 'Não informado';
    const d = String(parts.day).padStart(2, '0');
    const m = String(parts.month).padStart(2, '0');
    return parts.year ? `${d}/${m}/${parts.year}` : `${d}/${m}`;
  }

  getYouthBirthdayInfo(youth: Youth): {
    formattedDate: string;
    ageLabel: string;
    daysUntil: number | null;
    greetedYears: number[];
    greetedCurrentYear: boolean;
  } {
    const formattedDate = this.formatBirthDate(youth.birthDate);
    const { currentAge, turningAge, daysUntil } = this.birthdaysService.calculateAgeSummary(youth.birthDate);
    const greetedYears = this.birthdaysService.getGreetingYears('youth', youth.id);
    let ageLabel = 'Não informado';
    if (currentAge !== null) {
      if (daysUntil === 0 && turningAge !== null) {
        ageLabel = `Faz ${turningAge} anos hoje`;
      } else if (turningAge !== null && turningAge !== currentAge) {
        ageLabel = `${currentAge} anos (faz ${turningAge})`;
      } else {
        ageLabel = `${currentAge} anos`;
      }
    }
    return {
      formattedDate,
      ageLabel,
      daysUntil,
      greetedYears,
      greetedCurrentYear: greetedYears.includes(this.currentYear)
    };
  }

  async markYouthGreeted(youthId: string) {
    this.saveError.set(null);
    try {
      await this.birthdaysService.recordGreeting('youth', youthId, this.currentYear);
      this.toastService.success('Parabéns registrado!');
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.saveError.set(err.message || 'Erro ao registrar parabéns.');
    }
  }
}
