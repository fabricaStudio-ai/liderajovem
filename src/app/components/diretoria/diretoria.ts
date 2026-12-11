import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { BoardMember, TaskStatus, TeamDynamicsService, TeamTask } from '../../services/team-dynamics.service';
import { BirthdaysService } from '../../services/birthdays.service';
import { ToastService } from '../../services/toast.service';
import { normalizeWhatsAppDigits, validateWhatsApp } from '../../utils/validation';
import { UiIcon } from '../../ui/ui-icon';
import { AvatarTone, UiAvatar } from '../../ui/ui-avatar';
import { UiButton } from '../../ui/ui-button';
import { UiChip } from '../../ui/ui-chip';
import { UiChipBar } from '../../ui/ui-chip-bar';
import { UiBottomSheet } from '../../ui/ui-bottom-sheet';
import { UiEmptyState } from '../../ui/ui-empty-state';
import { UiSwipeCard } from '../../ui/ui-swipe-card';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-diretoria',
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
      <!-- Header & Primary Action -->
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="min-w-0">
          <span class="text-xs uppercase tracking-wider text-teal-500 font-bold">
            Liderança & Ministérios
          </span>
          <h2 class="font-display text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Diretoria e Equipe
          </h2>
        </div>

        @if (canEdit()) {
          <div class="flex items-center gap-2">
            @if (subView() === 'tarefas') {
              <app-ui-button variant="primary" size="md" icon="list-checks" (clicked)="openTaskModal()">
                Nova Tarefa
              </app-ui-button>
            } @else {
              <app-ui-button variant="primary" size="md" icon="user-plus" (clicked)="openMemberModal()">
                Novo Membro
              </app-ui-button>
            }
          </div>
        }
      </div>

      @if (feedbackError()) {
        <div class="p-3.5 bg-rose-500/10 border border-rose-500/25 text-[#EF4444] rounded-2xl text-xs font-semibold">
          {{ feedbackError() }}
        </div>
      }

      <!-- Segmented Sub-navigation: Lista / Organograma / Tarefas -->
      <div class="grid grid-cols-3 gap-1 p-1 bg-slate-200/75 dark:bg-white/[0.04] rounded-2xl border border-slate-200/80 dark:border-white/[0.06]">
        <button
          type="button"
          (click)="subView.set('lista')"
          [class.bg-white]="subView() === 'lista'"
          [class.dark:bg-[#1A2440]]="subView() === 'lista'"
          [class.shadow-sm]="subView() === 'lista'"
          [class.text-slate-900]="subView() === 'lista'"
          [class.dark:text-white]="subView() === 'lista'"
          class="min-h-[50px] py-2 px-1 rounded-xl text-[11px] min-[460px]:text-xs font-bold text-slate-600 dark:text-slate-400 transition flex flex-col min-[460px]:flex-row items-center justify-center gap-1 min-[460px]:gap-1.5 cursor-pointer"
        >
          <app-ui-icon name="users-round" [size]="15" />
          <span class="leading-tight text-center">Equipe</span>
        </button>

        <button
          type="button"
          (click)="subView.set('organograma')"
          [class.bg-white]="subView() === 'organograma'"
          [class.dark:bg-[#1A2440]]="subView() === 'organograma'"
          [class.shadow-sm]="subView() === 'organograma'"
          [class.text-slate-900]="subView() === 'organograma'"
          [class.dark:text-white]="subView() === 'organograma'"
          class="min-h-[50px] py-2 px-1 rounded-xl text-[11px] min-[460px]:text-xs font-bold text-slate-600 dark:text-slate-400 transition flex flex-col min-[460px]:flex-row items-center justify-center gap-1 min-[460px]:gap-1.5 cursor-pointer"
        >
          <app-ui-icon name="git-branch" [size]="15" />
          <span class="leading-tight text-center">Organograma</span>
        </button>

        <button
          type="button"
          (click)="subView.set('tarefas')"
          [class.bg-white]="subView() === 'tarefas'"
          [class.dark:bg-[#1A2440]]="subView() === 'tarefas'"
          [class.shadow-sm]="subView() === 'tarefas'"
          [class.text-slate-900]="subView() === 'tarefas'"
          [class.dark:text-white]="subView() === 'tarefas'"
          class="min-h-[50px] py-2 px-1 rounded-xl text-[11px] min-[460px]:text-xs font-bold text-slate-600 dark:text-slate-400 transition flex flex-col min-[460px]:flex-row items-center justify-center gap-1 min-[460px]:gap-1.5 cursor-pointer tabular-nums"
        >
          <app-ui-icon name="check-square" [size]="15" />
          <span class="leading-tight text-center">Tarefas ({{ pendingTasksCount() }})</span>
        </button>
      </div>

      <!-- SUB-VIEW 1: LISTA DE MEMBROS -->
      @if (subView() === 'lista') {
        <div class="space-y-3">
          <!-- Rounded Search Input -->
          <div class="relative">
            <app-ui-icon name="search" [size]="18" iconClass="text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              [formControl]="searchControl"
              placeholder="Buscar por nome, cargo ou área..."
              class="w-full min-h-[48px] pl-11 pr-4 py-3 bg-white dark:bg-[#131A2E] border border-slate-200/80 dark:border-white/[0.06] rounded-full text-base text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-teal-500 shadow-[var(--lj-shadow-sm)] transition"
            />
          </div>

          <!-- Area Filter Chips + Mostrar arquivados -->
          <app-ui-chip-bar>
            <app-ui-chip [active]="selectedArea() === 'todas'" tone="teal" icon="users" (clicked)="selectedArea.set('todas')">
              Todas ({{ baseCount() }})
            </app-ui-chip>

            @for (area of availableAreas(); track area) {
              <app-ui-chip [active]="selectedArea() === area" tone="teal" (clicked)="selectedArea.set(area)">
                {{ area }}
              </app-ui-chip>
            }

            <app-ui-chip
              [active]="showArchived()"
              tone="gold"
              icon="archive"
              (clicked)="showArchived.set(!showArchived())"
            >
              Mostrar arquivados ({{ archivedCount() }})
            </app-ui-chip>
          </app-ui-chip-bar>
        </div>

        <!-- Members Cards -->
        @if (filteredMembers().length === 0) {
          <app-ui-empty-state
            variant="team"
            title="Nenhum membro encontrado"
            description="Cadastre a diretoria e os líderes de cada área para organizar sua equipe."
            [ctaLabel]="canEdit() ? 'Cadastrar primeiro membro' : null"
            ctaIcon="user-plus"
            (ctaClick)="openMemberModal()"
          />
        } @else {
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
            @for (member of filteredMembers(); track member.id) {
              <app-ui-swipe-card
                [canSwipeRight]="member.active && !!member.whatsapp"
                [canSwipeLeft]="canEdit()"
                rightLabel="WhatsApp"
                rightIcon="message-circle"
                leftLabel="Editar"
                leftIcon="pencil"
                (swipeRight)="openMemberWhatsApp(member)"
                (swipeLeft)="openMemberModal(member)"
              >
                <div
                  class="lj-card lj-card-hover p-4 flex flex-col min-[380px]:flex-row min-[380px]:items-center justify-between gap-3 min-w-0"
                  [class.opacity-70]="!member.active"
                >
                  <button
                    type="button"
                    (click)="openMemberProfile(member)"
                    class="flex items-center gap-3.5 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <app-ui-avatar
                      [name]="member.name"
                      [src]="member.photo_url"
                      size="lg"
                      [tone]="getMemberAvatarTone(member.area)"
                    />

                    <div class="min-w-0 flex-1">
                      <div class="flex items-center gap-2 flex-wrap">
                        <span class="font-bold text-slate-900 dark:text-white text-sm break-words line-clamp-2">{{ member.name }}</span>
                        @if (!member.active) {
                          <span class="px-2 py-0.5 rounded-full bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300 text-[10px] font-bold">
                            Arquivado
                          </span>
                        }
                      </div>
                      <div class="text-xs font-semibold text-teal-600 dark:text-teal-400 break-words mt-0.5">{{ member.role }}</div>
                      <div class="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 mt-0.5 flex-wrap">
                        <span class="break-words">{{ member.area }}</span>
                        @if (member.birth_date) {
                          <span>·</span>
                          <span class="inline-flex items-center gap-1 tabular-nums text-[#E8B84A] font-medium">
                            <app-ui-icon name="cake" [size]="12" />
                            {{ formatDayMonthOnly(member.birth_date) }}
                          </span>
                        }
                      </div>
                    </div>
                  </button>

                  <div class="flex items-center justify-end gap-2 shrink-0 flex-wrap">
                    @if (!member.active && canEdit()) {
                      <app-ui-button variant="emerald" size="md" icon="archive-restore" (clicked)="reactivateMember(member)">
                        Reativar
                      </app-ui-button>
                    } @else if (member.whatsapp) {
                      <a
                        [href]="getWhatsAppUrl(member.whatsapp, 'Olá, ' + getFirstName(member.name) + '! Paz do Senhor!')"
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="Chamar no WhatsApp"
                        class="w-12 h-12 min-w-[48px] min-h-[48px] rounded-2xl bg-[#22C55E]/12 hover:bg-[#22C55E]/20 text-[#22C55E] flex items-center justify-center transition active:scale-95"
                        title="Chamar no WhatsApp"
                      >
                        <app-ui-icon name="message-circle" [size]="19" />
                      </a>
                    }

                    @if (canEdit()) {
                      <button
                        type="button"
                        (click)="openMemberModal(member)"
                        aria-label="Editar membro"
                        class="w-12 h-12 min-w-[48px] min-h-[48px] rounded-2xl bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200 dark:hover:bg-white/10 text-slate-500 dark:text-slate-300 flex items-center justify-center transition active:scale-95 cursor-pointer"
                        title="Editar membro"
                      >
                        <app-ui-icon name="pencil" [size]="17" />
                      </button>
                    }
                  </div>
                </div>
              </app-ui-swipe-card>
            }
          </div>

          @if (canEdit()) {
            <div class="pt-2">
              <app-ui-button variant="primary" size="lg" icon="user-plus" [fullWidth]="true" (clicked)="openMemberModal()">
                Novo Membro da Equipe
              </app-ui-button>
            </div>
          }
        }
      }

      <!-- SUB-VIEW 2: ORGANOGRAMA SIMPLES -->
      @if (subView() === 'organograma') {
        <div class="space-y-5">
          <div class="bg-gradient-to-br from-[#0A0F1E] via-[#17213B] to-[#0F2B2E] rounded-3xl p-5 sm:p-6 text-white shadow-[var(--lj-shadow-md)] border border-[#E8B84A]/35 space-y-4">
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-3">
                <div class="w-10 h-10 rounded-2xl bg-[#E8B84A]/20 text-[#E8B84A] flex items-center justify-center">
                  <app-ui-icon name="award" [size]="20" />
                </div>
                <div>
                  <span class="text-[10px] uppercase tracking-widest text-[#E8B84A] font-bold">Núcleo Executivo</span>
                  <h3 class="font-display font-extrabold text-base">Diretoria</h3>
                </div>
              </div>
              <span class="text-xs bg-white/10 px-3 py-1 rounded-full font-semibold tabular-nums">
                {{ boardLeadership().length }} membros
              </span>
            </div>

            @if (boardLeadership().length === 0) {
              <p class="text-xs text-slate-300 bg-white/[0.06] rounded-2xl p-4 text-center">
                Nenhum membro na área "Diretoria" ainda. Cadastre membros com área Diretoria ou cargo de Presidente, Vice, Secretário ou Tesoureiro.
              </p>
            } @else {
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                @for (leader of boardLeadership(); track leader.id) {
                  <button
                    type="button"
                    (click)="openMemberProfile(leader)"
                    class="bg-white/[0.08] backdrop-blur-md rounded-2xl p-3 flex items-center gap-3 border border-white/10 text-left hover:bg-white/[0.14] transition cursor-pointer"
                  >
                    <app-ui-avatar [name]="leader.name" [src]="leader.photo_url" size="sm" tone="gold" />
                    <div class="min-w-0 flex-1">
                      <div class="font-bold text-sm break-words line-clamp-2">{{ leader.name }}</div>
                      <div class="text-xs text-[#E8B84A] font-semibold break-words">{{ leader.role }}</div>
                    </div>
                  </button>
                }
              </div>
            }
          </div>

          <div class="flex justify-center -my-3">
            <div class="w-0.5 h-6 bg-slate-200 dark:bg-white/10"></div>
          </div>

          @if (otherAreasGrouped().length === 0) {
            <div class="lj-card p-6 text-center text-xs text-slate-500 dark:text-slate-400">
              Nenhuma outra área cadastrada ainda (ex.: Louvor, Mídia, Recepção, Cozinha, Intercessão).
            </div>
          } @else {
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              @for (group of otherAreasGrouped(); track group.area) {
                <div class="lj-card p-4 sm:p-5 space-y-3">
                  <div class="flex items-center justify-between pb-2.5 border-b border-slate-100 dark:border-white/[0.06]">
                    <span class="font-display font-bold text-sm text-slate-900 dark:text-white break-words min-w-0">{{ group.area }}</span>
                    <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-teal-500/12 text-teal-600 dark:text-teal-400 tabular-nums shrink-0">
                      {{ group.members.length }}
                    </span>
                  </div>
                  <div class="space-y-2">
                    @for (m of group.members; track m.id) {
                      <button
                        type="button"
                        (click)="openMemberProfile(m)"
                        class="w-full min-h-[48px] flex items-center gap-2.5 p-2.5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] hover:bg-slate-100 dark:hover:bg-white/[0.07] text-left transition cursor-pointer"
                      >
                        <app-ui-avatar [name]="m.name" [src]="m.photo_url" size="sm" [tone]="getMemberAvatarTone(m.area)" />
                        <div class="min-w-0 flex-1">
                          <div class="font-bold text-xs text-slate-900 dark:text-white break-words line-clamp-2">{{ m.name }}</div>
                          <div class="text-[11px] text-slate-500 dark:text-slate-400 break-words">{{ m.role }}</div>
                        </div>
                      </button>
                    }
                  </div>
                </div>
              }
            </div>
          }
        </div>
      }

      <!-- SUB-VIEW 3: TAREFAS DA EQUIPE -->
      @if (subView() === 'tarefas') {
        <app-ui-chip-bar>
          <app-ui-chip [active]="taskStatusFilter() === 'todas'" tone="teal" icon="list-checks" (clicked)="taskStatusFilter.set('todas')">
            Todas ({{ teamTasks().length }})
          </app-ui-chip>
          <app-ui-chip [active]="taskStatusFilter() === 'pendente'" tone="amber" icon="clock" (clicked)="taskStatusFilter.set('pendente')">
            Pendente
          </app-ui-chip>
          <app-ui-chip [active]="taskStatusFilter() === 'andamento'" tone="indigo" icon="refresh-cw" (clicked)="taskStatusFilter.set('andamento')">
            Em Andamento
          </app-ui-chip>
          <app-ui-chip [active]="taskStatusFilter() === 'feito'" tone="emerald" icon="check-circle-2" (clicked)="taskStatusFilter.set('feito')">
            Feito
          </app-ui-chip>
        </app-ui-chip-bar>

        @if (filteredTasks().length === 0) {
          <div class="lj-card p-8 text-center space-y-3">
            <div class="w-14 h-14 mx-auto rounded-2xl bg-teal-500/12 text-teal-500 flex items-center justify-center">
              <app-ui-icon name="list-checks" [size]="26" />
            </div>
            <div>
              <p class="font-display font-bold text-slate-900 dark:text-white text-sm">Nenhuma tarefa nesta lista</p>
              <p class="text-xs text-slate-500 dark:text-slate-400 mt-1">Delegue ações para os líderes e acompanhe os prazos por aqui.</p>
            </div>
            @if (canEdit()) {
              <div class="flex justify-center pt-1">
                <app-ui-button variant="primary" size="md" icon="list-checks" (clicked)="openTaskModal()">
                  Criar Tarefa
                </app-ui-button>
              </div>
            }
          </div>
        } @else {
          <div class="space-y-3">
            @for (task of filteredTasks(); track task.id) {
              <div class="lj-card p-4 sm:p-5 space-y-3">
                <div class="flex items-start justify-between gap-3">
                  <div class="min-w-0 flex-1">
                    <div class="flex items-center gap-2 flex-wrap">
                      <span
                        class="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider"
                        [class.bg-amber-500/15]="task.status === 'pendente'"
                        [class.text-[#F59E0B]]="task.status === 'pendente'"
                        [class.bg-indigo-500/15]="task.status === 'andamento'"
                        [class.text-[#6D5DFB]]="task.status === 'andamento'"
                        [class.dark:text-indigo-300]="task.status === 'andamento'"
                        [class.bg-emerald-500/15]="task.status === 'feito'"
                        [class.text-[#22C55E]]="task.status === 'feito'"
                      >
                        {{ getTaskStatusLabel(task.status) }}
                      </span>
                      @if (task.due_date) {
                        <span class="text-[11px] text-slate-500 dark:text-slate-400 inline-flex items-center gap-1 tabular-nums">
                          <app-ui-icon name="calendar" [size]="12" />
                          {{ task.due_date | date:'dd/MM/yyyy' }}
                        </span>
                      }
                    </div>

                    <h4 class="font-display font-bold text-slate-900 dark:text-white text-base mt-1.5 break-words" [class.line-through]="task.status === 'feito'" [class.opacity-55]="task.status === 'feito'">
                      {{ task.title }}
                    </h4>
                    <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5 break-words">
                      Responsável: <strong class="text-slate-800 dark:text-slate-200">{{ task.assignee_name || 'Não definido' }}</strong>
                    </p>
                  </div>

                  <div class="flex items-center gap-1.5 shrink-0">
                    @if (canEdit()) {
                      <button
                        type="button"
                        (click)="openTaskModal(task)"
                        aria-label="Editar tarefa"
                        class="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl text-slate-400 hover:text-[#6D5DFB] hover:bg-indigo-500/10 flex items-center justify-center transition cursor-pointer"
                        title="Editar tarefa"
                      >
                        <app-ui-icon name="pencil" [size]="16" />
                      </button>
                    }
                    @if (isAdmin()) {
                      <button
                        type="button"
                        (click)="requestDeleteTask(task)"
                        aria-label="Excluir tarefa"
                        class="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl text-slate-400 hover:text-[#EF4444] hover:bg-rose-500/10 flex items-center justify-center transition cursor-pointer"
                        title="Excluir tarefa"
                      >
                        <app-ui-icon name="trash-2" [size]="16" />
                      </button>
                    }
                  </div>
                </div>

                <!-- Status Switch Chips + Cobrar no WhatsApp -->
                <div class="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-100 dark:border-white/[0.06]">
                  @if (canEdit()) {
                    <div class="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        (click)="changeTaskStatus(task.id, 'pendente')"
                        [class.bg-[#F59E0B]]="task.status === 'pendente'"
                        [class.text-slate-950]="task.status === 'pendente'"
                        [class.bg-slate-100]="task.status !== 'pendente'"
                        [class.dark:bg-white/[0.05]]="task.status !== 'pendente'"
                        [class.text-slate-500]="task.status !== 'pendente'"
                        class="min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer"
                      >
                        Pendente
                      </button>
                      <button
                        type="button"
                        (click)="changeTaskStatus(task.id, 'andamento')"
                        [class.lj-gradient-primary]="task.status === 'andamento'"
                        [class.text-white]="task.status === 'andamento'"
                        [class.bg-slate-100]="task.status !== 'andamento'"
                        [class.dark:bg-white/[0.05]]="task.status !== 'andamento'"
                        [class.text-slate-500]="task.status !== 'andamento'"
                        class="min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer"
                      >
                        Andamento
                      </button>
                      <button
                        type="button"
                        (click)="changeTaskStatus(task.id, 'feito')"
                        [class.bg-[#22C55E]]="task.status === 'feito'"
                        [class.text-white]="task.status === 'feito'"
                        [class.bg-slate-100]="task.status !== 'feito'"
                        [class.dark:bg-white/[0.05]]="task.status !== 'feito'"
                        [class.text-slate-500]="task.status !== 'feito'"
                        class="min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer"
                      >
                        Feito
                      </button>
                    </div>
                  }

                  @if (task.status !== 'feito') {
                    <a
                      [href]="getTaskWhatsAppUrl(task)"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="w-full sm:w-auto min-h-[48px] px-4 py-2.5 bg-[#22C55E] hover:bg-emerald-600 text-white rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-xs transition sm:ml-auto"
                    >
                      <app-ui-icon name="message-circle" [size]="16" />
                      <span>Cobrar no WhatsApp</span>
                    </a>
                  }
                </div>
              </div>
            }
          </div>

          @if (canEdit()) {
            <div class="pt-2">
              <app-ui-button variant="primary" size="lg" icon="list-checks" [fullWidth]="true" (clicked)="openTaskModal()">
                Nova Tarefa da Equipe
              </app-ui-button>
            </div>
          }
        }
      }

      <!-- Bottom Sheet: Cadastrar / Editar Membro -->
      @if (showMemberModal()) {
        <app-ui-bottom-sheet
          [title]="editingMemberId() ? 'Editar Membro da Equipe' : 'Novo Membro da Equipe'"
          subtitle="Diretoria e Equipe"
          size="lg"
          (closed)="closeMemberModal()"
        >
          <div sheet-header-actions class="relative">
            @if (editingMemberId() && isAdmin()) {
              <button
                type="button"
                (click)="showMemberFormOverflow.set(!showMemberFormOverflow())"
                aria-label="Mais opções"
                class="w-10 h-10 rounded-full hover:bg-slate-100 dark:hover:bg-white/[0.06] flex items-center justify-center text-slate-500 cursor-pointer"
                title="Mais opções"
              >
                <app-ui-icon name="more-vertical" [size]="18" />
              </button>
              @if (showMemberFormOverflow()) {
                <div class="absolute right-0 top-11 w-52 bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-white/10 rounded-2xl shadow-[var(--lj-shadow-float)] p-1.5 z-20">
                  <button
                    type="button"
                    (click)="requestPermanentDeleteById(editingMemberId()!)"
                    class="w-full px-3 py-2.5 rounded-xl text-left text-xs font-bold text-[#EF4444] hover:bg-rose-500/10 flex items-center gap-2 cursor-pointer"
                  >
                    <app-ui-icon name="trash-2" [size]="15" />
                    <span>Excluir definitivamente</span>
                  </button>
                </div>
              }
            }
          </div>

          <div class="space-y-4">
            @if (modalError()) {
              <div class="p-3.5 bg-rose-500/10 border border-rose-500/25 text-[#EF4444] rounded-2xl text-xs font-semibold">
                {{ modalError() }}
              </div>
            }

            <form [formGroup]="memberForm" (submit)="$event.preventDefault(); saveMember()" class="space-y-4">
              <div class="lj-field">
                <input id="bmName" type="text" formControlName="name" placeholder=" " class="lj-field-input" />
                <label for="bmName" class="lj-field-label">Nome completo *</label>
              </div>

              <div class="space-y-2">
                <div class="lj-field">
                  <input id="bmRole" type="text" formControlName="role" placeholder=" " class="lj-field-input" />
                  <label for="bmRole" class="lj-field-label">Cargo *</label>
                </div>
                <div class="flex flex-wrap gap-1.5">
                  @for (s of roleSuggestions; track s) {
                    <button
                      type="button"
                      (click)="applyRoleSuggestion(s)"
                      class="min-h-[40px] px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-white/[0.06] hover:bg-teal-500/15 hover:text-teal-600 dark:hover:text-teal-300 text-slate-600 dark:text-slate-300 text-xs font-semibold transition cursor-pointer"
                    >
                      {{ s }}
                    </button>
                  }
                </div>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div class="lj-field">
                  <input id="bmArea" type="text" formControlName="area" placeholder=" " class="lj-field-input" />
                  <label for="bmArea" class="lj-field-label">Área *</label>
                </div>
                <div class="lj-field">
                  <input id="bmWhatsApp" type="tel" formControlName="whatsapp" placeholder=" " class="lj-field-input" />
                  <label for="bmWhatsApp" class="lj-field-label">WhatsApp (DDD + número)</label>
                </div>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div class="lj-field">
                  <input id="bmBirth" type="date" formControlName="birth_date" class="lj-field-input" />
                  <label for="bmBirth" class="lj-field-label">Aniversário</label>
                </div>
                <div class="lj-field">
                  <input id="bmPhoto" type="url" formControlName="photo_url" placeholder=" " class="lj-field-input" />
                  <label for="bmPhoto" class="lj-field-label">Foto (URL opcional)</label>
                </div>
              </div>

              <div class="lj-field">
                <textarea id="bmObs" rows="2" formControlName="observations" placeholder=" " class="lj-field-input"></textarea>
                <label for="bmObs" class="lj-field-label">Observações</label>
              </div>

              <label class="flex items-center gap-2.5 p-3.5 min-h-[48px] rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.06] cursor-pointer text-sm">
                <input type="checkbox" formControlName="active" class="w-5 h-5 accent-teal-500 shrink-0" />
                <span class="font-semibold text-slate-700 dark:text-slate-200">Membro ativo na equipe</span>
              </label>
            </form>
          </div>

          <div sheet-footer class="flex gap-3">
            <app-ui-button variant="secondary" size="md" [fullWidth]="true" (clicked)="closeMemberModal()">
              Cancelar
            </app-ui-button>
            <app-ui-button variant="primary" size="md" [fullWidth]="true" [loading]="saving()" (clicked)="saveMember()">
              {{ editingMemberId() ? 'Salvar Alterações' : 'Salvar' }}
            </app-ui-button>
          </div>
        </app-ui-bottom-sheet>
      }

      <!-- Bottom Sheet: Nova / Editar Tarefa da Equipe -->
      @if (showTaskModal()) {
        <app-ui-bottom-sheet
          [title]="editingTaskId() ? 'Editar Tarefa da Equipe' : 'Nova Tarefa da Equipe'"
          subtitle="Delegação de Equipe"
          size="md"
          (closed)="showTaskModal.set(false)"
        >
          <div class="space-y-4">
            @if (modalError()) {
              <div class="p-3.5 bg-rose-500/10 border border-rose-500/25 text-[#EF4444] rounded-2xl text-xs font-semibold">
                {{ modalError() }}
              </div>
            }

            <form [formGroup]="taskForm" (submit)="$event.preventDefault(); saveTask()" class="space-y-4">
              <div class="lj-field">
                <input id="taskTitle" type="text" formControlName="title" placeholder=" " class="lj-field-input" />
                <label for="taskTitle" class="lj-field-label">Título da tarefa *</label>
              </div>

              <div class="lj-field">
                @if (boardMembers().length > 0) {
                  <select id="taskAssignee" formControlName="assignee_id" class="lj-field-input">
                    <option value="">Selecione um membro da equipe</option>
                    @for (m of boardMembers(); track m.id) {
                      <option [value]="m.id">{{ m.name }} ({{ m.role }})</option>
                    }
                  </select>
                } @else {
                  <input id="taskAssignee" type="text" formControlName="assignee_name" placeholder=" " class="lj-field-input" />
                }
                <label for="taskAssignee" class="lj-field-label">Responsável *</label>
              </div>

              <div class="grid grid-cols-1 min-[360px]:grid-cols-2 gap-3">
                <div class="lj-field">
                  <input id="taskDue" type="date" formControlName="due_date" class="lj-field-input" />
                  <label for="taskDue" class="lj-field-label">Prazo</label>
                </div>

                <div class="lj-field">
                  <select id="taskStatus" formControlName="status" class="lj-field-input">
                    <option value="pendente">Pendente</option>
                    <option value="andamento">Em Andamento</option>
                    <option value="feito">Feito</option>
                  </select>
                  <label for="taskStatus" class="lj-field-label">Status</label>
                </div>
              </div>
            </form>
          </div>

          <div sheet-footer class="flex gap-3">
            <app-ui-button variant="secondary" size="md" [fullWidth]="true" (clicked)="showTaskModal.set(false)">
              Cancelar
            </app-ui-button>
            <app-ui-button variant="primary" size="md" [fullWidth]="true" [loading]="saving()" (clicked)="saveTask()">
              {{ editingTaskId() ? 'Salvar Alterações' : 'Criar Tarefa' }}
            </app-ui-button>
          </div>
        </app-ui-bottom-sheet>
      }

      <!-- Bottom Sheet: Perfil do Membro da Equipe -->
      @if (selectedMember(); as member) {
        @let bdayInfo = getMemberBirthdayInfo(member);
        <app-ui-bottom-sheet
          [title]="member.name"
          [subtitle]="member.role + ' · ' + member.area"
          size="md"
          (closed)="closeMemberProfile()"
        >
          <div sheet-header-actions class="relative">
            @if (isAdmin()) {
              <button
                type="button"
                (click)="showProfileOverflow.set(!showProfileOverflow())"
                aria-label="Mais opções"
                class="w-10 h-10 rounded-full hover:bg-slate-100 dark:hover:bg-white/[0.06] flex items-center justify-center text-slate-500 cursor-pointer"
                title="Mais opções"
              >
                <app-ui-icon name="more-vertical" [size]="18" />
              </button>
              @if (showProfileOverflow()) {
                <div class="absolute right-0 top-11 w-52 bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-white/10 rounded-2xl shadow-[var(--lj-shadow-float)] p-1.5 z-20">
                  <button
                    type="button"
                    (click)="requestPermanentDeleteMember(member)"
                    class="w-full px-3 py-2.5 rounded-xl text-left text-xs font-bold text-[#EF4444] hover:bg-rose-500/10 flex items-center gap-2 cursor-pointer"
                  >
                    <app-ui-icon name="trash-2" [size]="15" />
                    <span>Excluir definitivamente</span>
                  </button>
                </div>
              }
            }
          </div>

          <div class="space-y-4">
            <div class="flex items-center gap-3.5">
              <app-ui-avatar [name]="member.name" [src]="member.photo_url" size="xl" [tone]="getMemberAvatarTone(member.area)" />
              <div>
                <div class="font-display font-bold text-slate-900 dark:text-white text-base">{{ member.name }}</div>
                <div class="text-xs font-semibold text-teal-600 dark:text-teal-400">{{ member.role }} · {{ member.area }}</div>
              </div>
            </div>

            <div class="grid grid-cols-1 min-[340px]:grid-cols-2 gap-3 text-xs bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] p-4 rounded-2xl">
              <div>
                <span class="text-slate-400 block mb-0.5">WhatsApp</span>
                <span class="font-semibold text-slate-900 dark:text-white tabular-nums break-words">{{ member.whatsapp || 'Não informado' }}</span>
              </div>
              <div>
                <span class="text-slate-400 block mb-0.5">Status</span>
                <span class="font-semibold text-slate-900 dark:text-white">{{ member.active ? 'Ativo' : 'Arquivado' }}</span>
              </div>
              @if (member.observations) {
                <div class="min-[340px]:col-span-2 pt-2.5 border-t border-slate-200/70 dark:border-white/[0.06]">
                  <span class="text-slate-400 block mb-0.5">Observações</span>
                  <p class="text-slate-700 dark:text-slate-200 whitespace-pre-line leading-relaxed break-words">{{ member.observations }}</p>
                </div>
              }
            </div>

            <!-- Seção Aniversário -->
            <div class="p-4 bg-[#E8B84A]/10 border border-[#E8B84A]/25 rounded-2xl space-y-2.5 text-xs">
              <div class="flex items-center justify-between gap-2">
                <h4 class="font-bold text-slate-900 dark:text-white text-sm flex items-center gap-1.5">
                  <app-ui-icon name="cake" [size]="15" iconClass="text-[#E8B84A]" />
                  <span>Aniversário</span>
                </h4>
                @if (bdayInfo.daysUntil === 0) {
                  <span class="px-2.5 py-0.5 rounded-full bg-[#E8B84A] text-[#0A0F1E] text-[10px] font-extrabold">Hoje!</span>
                } @else if (bdayInfo.daysUntil !== null && bdayInfo.daysUntil <= 7) {
                  <span class="px-2.5 py-0.5 rounded-full bg-[#E8B84A]/20 text-amber-800 dark:text-[#E8B84A] text-[10px] font-bold tabular-nums">
                    Faltam {{ bdayInfo.daysUntil }} dias
                  </span>
                }
              </div>

              <div class="grid grid-cols-1 min-[340px]:grid-cols-2 gap-3 tabular-nums">
                <div>
                  <span class="text-slate-500 dark:text-slate-400 block mb-0.5">Data</span>
                  <span class="font-semibold text-slate-900 dark:text-white">{{ bdayInfo.formattedDate }}</span>
                </div>
                <div>
                  <span class="text-slate-500 dark:text-slate-400 block mb-0.5">Idade</span>
                  <span class="font-semibold text-slate-900 dark:text-white">{{ bdayInfo.ageLabel }}</span>
                </div>
              </div>

              @if (greetingsTableAvailable() || bdayInfo.greetedYears.length > 0) {
                <div class="pt-2.5 border-t border-[#E8B84A]/20 flex items-center justify-between gap-2 flex-wrap">
                  <div class="flex items-center gap-1.5 flex-wrap">
                    <span class="text-slate-500 dark:text-slate-400 font-medium">Anos parabenizados:</span>
                    @if (bdayInfo.greetedYears.length === 0) {
                      <span class="text-slate-400">Nenhum registro</span>
                    } @else {
                      @for (yr of bdayInfo.greetedYears; track yr) {
                        <span class="px-2 py-0.5 rounded-lg bg-[#22C55E]/15 text-[#22C55E] font-bold text-[11px] tabular-nums">
                          {{ yr }} ✓
                        </span>
                      }
                    }
                  </div>
                  @if (canEdit() && greetingsTableAvailable() && !bdayInfo.greetedCurrentYear) {
                    <app-ui-button variant="emerald" size="sm" (clicked)="markMemberGreeted(member.id)">
                      Marcar {{ currentYear }} ✓
                    </app-ui-button>
                  }
                </div>
              }
            </div>
          </div>

          <div sheet-footer class="flex flex-wrap gap-2.5">
            @if (member.whatsapp) {
              <a
                [href]="getWhatsAppUrl(member.whatsapp, 'Olá, ' + getFirstName(member.name) + '! Paz do Senhor!')"
                target="_blank"
                rel="noopener noreferrer"
                class="flex-1 py-3 px-4 bg-[#22C55E] hover:bg-emerald-600 text-white rounded-2xl text-sm font-semibold flex items-center justify-center gap-2 min-h-[48px] shadow-[0_6px_16px_rgba(34,197,94,0.28)] transition active:scale-[0.97]"
              >
                <app-ui-icon name="message-circle" [size]="18" />
                <span>WhatsApp</span>
              </a>
            }
            @if (canEdit()) {
              <app-ui-button variant="primary" size="md" icon="pencil" (clicked)="editFromProfile(member)">
                Editar
              </app-ui-button>
              <app-ui-button
                variant="gold"
                size="md"
                [icon]="member.active ? 'archive' : 'archive-restore'"
                (clicked)="requestArchiveMember(member)"
              >
                {{ member.active ? 'Arquivar' : 'Reativar' }}
              </app-ui-button>
            }
          </div>
        </app-ui-bottom-sheet>
      }

      <!-- Bottom Sheet: Confirmar Arquivamento Membro -->
      @if (confirmArchiveMember(); as target) {
        <app-ui-bottom-sheet
          [title]="target.active ? 'Arquivar membro?' : 'Reativar membro?'"
          subtitle="Status de Cadastro"
          size="sm"
          [zIndex]="70"
          (closed)="confirmArchiveMember.set(null)"
        >
          <p class="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            @if (target.active) {
              <strong class="text-slate-900 dark:text-white">{{ target.name }}</strong> sairá da lista ativa, organograma e aniversariantes. Você poderá reativar em "Mostrar arquivados".
            } @else {
              <strong class="text-slate-900 dark:text-white">{{ target.name }}</strong> voltará para a equipe ativa.
            }
          </p>

          <div sheet-footer class="flex gap-3">
            <app-ui-button variant="secondary" size="md" [fullWidth]="true" (clicked)="confirmArchiveMember.set(null)">
              Cancelar
            </app-ui-button>
            <app-ui-button variant="gold" size="md" [fullWidth]="true" [loading]="saving()" (clicked)="executeArchiveMember()">
              {{ target.active ? 'Arquivar' : 'Reativar' }}
            </app-ui-button>
          </div>
        </app-ui-bottom-sheet>
      }

      <!-- Bottom Sheet: Excluir Membro Definitivamente (Admin) -->
      @if (confirmDeleteMember(); as target) {
        <app-ui-bottom-sheet
          title="Excluir definitivamente"
          subtitle="Ação irreversível"
          size="sm"
          [zIndex]="80"
          (closed)="confirmDeleteMember.set(null)"
        >
          <div class="space-y-3">
            <div class="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/25 flex items-start gap-2.5 text-xs text-[#EF4444]">
              <app-ui-icon name="alert-triangle" [size]="18" iconClass="shrink-0 mt-0.5" />
              <p class="leading-relaxed">
                Esta ação apaga permanentemente <strong>{{ target.name }}</strong> da equipe. Digite o nome exato para confirmar:
              </p>
            </div>
            <div class="p-3 rounded-2xl bg-slate-100 dark:bg-white/[0.04] text-xs font-mono font-bold text-slate-800 dark:text-slate-200 select-all">
              {{ target.name }}
            </div>
            <div class="lj-field">
              <input id="delMemberName" type="text" [formControl]="deleteMemberNameControl" placeholder=" " class="lj-field-input" />
              <label for="delMemberName" class="lj-field-label">Digite o nome exato</label>
            </div>
          </div>

          <div sheet-footer class="flex gap-3">
            <app-ui-button variant="secondary" size="md" [fullWidth]="true" (clicked)="confirmDeleteMember.set(null)">
              Cancelar
            </app-ui-button>
            <app-ui-button
              variant="danger"
              size="md"
              [fullWidth]="true"
              [loading]="saving()"
              [disabled]="!isDeleteMemberNameMatch()"
              (clicked)="executePermanentDeleteMember()"
            >
              Excluir agora
            </app-ui-button>
          </div>
        </app-ui-bottom-sheet>
      }

      <!-- Bottom Sheet: Confirmar Exclusão de Tarefa (Admin) -->
      @if (confirmDeleteTask(); as task) {
        <app-ui-bottom-sheet
          title="Excluir tarefa?"
          subtitle="Ação definitiva"
          size="sm"
          [zIndex]="80"
          (closed)="confirmDeleteTask.set(null)"
        >
          <div class="flex items-start gap-3">
            <div class="w-11 h-11 rounded-2xl bg-rose-500/15 text-[#EF4444] flex items-center justify-center shrink-0">
              <app-ui-icon name="alert-triangle" [size]="20" />
            </div>
            <p class="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Deseja excluir definitivamente a tarefa <strong class="text-slate-900 dark:text-white">{{ task.title }}</strong>?
            </p>
          </div>

          <div sheet-footer class="flex gap-3">
            <app-ui-button variant="secondary" size="md" [fullWidth]="true" (clicked)="confirmDeleteTask.set(null)">
              Cancelar
            </app-ui-button>
            <app-ui-button variant="danger" size="md" [fullWidth]="true" icon="trash-2" (clicked)="executeDeleteTask()">
              Excluir
            </app-ui-button>
          </div>
        </app-ui-bottom-sheet>
      }
    </div>
  `,
})
export class DiretoriaComponent {
  private service = inject(TeamDynamicsService);
  private birthdaysService = inject(BirthdaysService);
  private toastService = inject(ToastService);

  readonly currentYear = new Date().getFullYear();
  canEdit = this.service.canEdit;
  isAdmin = this.service.isAdmin;
  greetingsTableAvailable = this.birthdaysService.greetingsTableAvailable;
  boardMembers = this.service.boardMembers;
  teamTasks = this.service.teamTasks;

  subView = signal<'lista' | 'organograma' | 'tarefas'>('lista');
  searchControl = new FormControl('', { nonNullable: true });
  searchQuery = signal('');
  selectedArea = signal('todas');
  showArchived = signal(false);
  taskStatusFilter = signal<'todas' | TaskStatus>('todas');

  selectedMember = signal<BoardMember | null>(null);
  showMemberModal = signal(false);
  editingMemberId = signal<string | null>(null);
  showMemberFormOverflow = signal(false);
  showProfileOverflow = signal(false);

  showTaskModal = signal(false);
  editingTaskId = signal<string | null>(null);

  confirmArchiveMember = signal<BoardMember | null>(null);
  confirmDeleteMember = signal<BoardMember | null>(null);
  deleteMemberNameControl = new FormControl('', { nonNullable: true });
  deleteMemberConfirmValue = signal('');
  confirmDeleteTask = signal<TeamTask | null>(null);

  saving = signal(false);
  feedbackError = signal<string | null>(null);
  modalError = signal<string | null>(null);

  readonly roleSuggestions = [
    'Presidente',
    'Vice',
    'Secretário',
    'Tesoureiro',
    'Líder de louvor',
    'Mídia',
    'Recepção',
    'Cozinha',
    'Intercessão'
  ];

  memberForm = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    role: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    area: new FormControl('Diretoria', { nonNullable: true, validators: [Validators.required] }),
    whatsapp: new FormControl('', { nonNullable: true }),
    birth_date: new FormControl('', { nonNullable: true }),
    photo_url: new FormControl('', { nonNullable: true }),
    observations: new FormControl('', { nonNullable: true }),
    active: new FormControl(true, { nonNullable: true })
  });

  taskForm = new FormGroup({
    title: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    assignee_id: new FormControl('', { nonNullable: true }),
    assignee_name: new FormControl('', { nonNullable: true }),
    due_date: new FormControl(new Date().toISOString().split('T')[0], { nonNullable: true }),
    status: new FormControl<TaskStatus>('pendente', { nonNullable: true })
  });

  constructor() {
    this.searchControl.valueChanges.subscribe(v => this.searchQuery.set(v));
    this.deleteMemberNameControl.valueChanges.subscribe(v => this.deleteMemberConfirmValue.set(v));
  }

  baseCount = computed(() =>
    this.showArchived()
      ? this.boardMembers().length
      : this.boardMembers().filter(m => m.active).length
  );

  archivedCount = computed(() =>
    this.boardMembers().filter(m => !m.active).length
  );

  availableAreas = computed(() => {
    const set = new Set<string>();
    const includeArchived = this.showArchived();
    for (const m of this.boardMembers()) {
      if (!includeArchived && !m.active) continue;
      if (m.area) set.add(m.area);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  });

  filteredMembers = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const area = this.selectedArea();
    const includeArchived = this.showArchived();

    return this.boardMembers().filter(m => {
      if (!includeArchived && !m.active) return false;
      if (area !== 'todas' && m.area !== area) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.role.toLowerCase().includes(q) ||
        m.area.toLowerCase().includes(q)
      );
    });
  });

  boardLeadership = computed(() => {
    const executiveRoles = ['presidente', 'vice', 'secretário', 'secretario', 'tesoureiro'];
    return this.boardMembers().filter(m => {
      if (!m.active) return false;
      const areaLower = m.area.toLowerCase();
      const roleLower = m.role.toLowerCase();
      return areaLower === 'diretoria' || executiveRoles.some(r => roleLower.includes(r));
    });
  });

  otherAreasGrouped = computed(() => {
    const leadershipIds = new Set(this.boardLeadership().map(l => l.id));
    const map = new Map<string, BoardMember[]>();
    for (const m of this.boardMembers()) {
      if (!m.active || leadershipIds.has(m.id)) continue;
      const list = map.get(m.area) || [];
      list.push(m);
      map.set(m.area, list);
    }
    return Array.from(map.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([area, members]) => ({ area, members }));
  });

  pendingTasksCount = computed(() =>
    this.teamTasks().filter(t => t.status !== 'feito').length
  );

  filteredTasks = computed(() => {
    const filter = this.taskStatusFilter();
    const list = this.teamTasks();
    if (filter === 'todas') return list;
    return list.filter(t => t.status === filter);
  });

  isDeleteMemberNameMatch = computed(() => {
    const target = this.confirmDeleteMember();
    if (!target) return false;
    return this.deleteMemberConfirmValue().trim().toLowerCase() === target.name.trim().toLowerCase();
  });

  getFirstName(name: string): string {
    return name.trim().split(/\s+/)[0] || 'líder';
  }

  getMemberAvatarTone(area: string): AvatarTone {
    const lower = area.toLowerCase();
    if (lower.includes('diretoria')) return 'gold';
    if (lower.includes('louvor')) return 'indigo';
    if (lower.includes('mídia') || lower.includes('midia')) return 'cyan';
    if (lower.includes('intercess')) return 'emerald';
    return 'teal';
  }

  getWhatsAppUrl(phone: string, text: string): string {
    const digits = normalizeWhatsAppDigits(phone);
    const withCountry = digits.startsWith('55') ? digits : `55${digits}`;
    return `https://wa.me/${withCountry}?text=${encodeURIComponent(text)}`;
  }

  openMemberWhatsApp(member: BoardMember) {
    if (!member.whatsapp || typeof document === 'undefined') return;
    const url = this.getWhatsAppUrl(member.whatsapp, `Olá, ${this.getFirstName(member.name)}! Paz do Senhor!`);
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  getTaskStatusLabel(status: TaskStatus): string {
    if (status === 'pendente') return 'Pendente';
    if (status === 'andamento') return 'Em andamento';
    return 'Feito';
  }

  getTaskWhatsAppUrl(task: TeamTask): string {
    const member = this.boardMembers().find(m => m.id === task.assignee_id || m.name === task.assignee_name);
    const firstName = this.getFirstName(task.assignee_name || 'amigo(a)');
    const dueText = task.due_date ? ` (prazo: ${task.due_date.split('-').reverse().join('/')})` : '';
    const message = `Olá, ${firstName}! Tudo bem? Passando para acompanhar nossa tarefa da equipe: "${task.title}"${dueText}. Como está o andamento por aí? 🙏`;
    if (member?.whatsapp) {
      return this.getWhatsAppUrl(member.whatsapp, message);
    }
    return `https://wa.me/?text=${encodeURIComponent(message)}`;
  }

  applyRoleSuggestion(role: string) {
    this.memberForm.controls.role.setValue(role);
    const lower = role.toLowerCase();
    if (['presidente', 'vice', 'secretário', 'tesoureiro'].includes(lower)) {
      this.memberForm.controls.area.setValue('Diretoria');
    } else if (lower.includes('louvor')) {
      this.memberForm.controls.area.setValue('Louvor');
    } else if (['mídia', 'recepção', 'cozinha', 'intercessão'].includes(lower)) {
      this.memberForm.controls.area.setValue(role);
    }
  }

  openMemberModal(member?: BoardMember) {
    this.modalError.set(null);
    this.feedbackError.set(null);
    this.showMemberFormOverflow.set(false);
    if (member) {
      this.editingMemberId.set(member.id);
      this.memberForm.reset({
        name: member.name,
        role: member.role,
        area: member.area,
        whatsapp: member.whatsapp,
        birth_date: member.birth_date || '',
        photo_url: member.photo_url || '',
        observations: member.observations || '',
        active: member.active
      });
    } else {
      this.editingMemberId.set(null);
      this.memberForm.reset({
        name: '',
        role: '',
        area: 'Diretoria',
        whatsapp: '',
        birth_date: '',
        photo_url: '',
        observations: '',
        active: true
      });
    }
    this.showMemberModal.set(true);
  }

  closeMemberModal() {
    this.showMemberFormOverflow.set(false);
    this.showMemberModal.set(false);
  }

  async saveMember() {
    this.modalError.set(null);
    if (this.memberForm.invalid) {
      this.modalError.set('Preencha nome, cargo e área.');
      return;
    }
    const v = this.memberForm.getRawValue();
    const waCheck = validateWhatsApp(v.whatsapp, false);
    if (!waCheck.valid) {
      this.modalError.set(waCheck.error || 'WhatsApp inválido.');
      return;
    }

    const cleanWhatsapp = normalizeWhatsAppDigits(v.whatsapp);
    this.saving.set(true);
    try {
      const editId = this.editingMemberId();
      const payload = {
        name: v.name.trim(),
        role: v.role.trim(),
        area: v.area.trim(),
        whatsapp: cleanWhatsapp,
        birth_date: v.birth_date.trim(),
        photo_url: v.photo_url.trim() || undefined,
        observations: v.observations.trim() || undefined,
        active: v.active
      };

      if (editId) {
        await this.service.updateBoardMember(editId, payload);
        const refreshed = this.service.boardMembers().find(m => m.id === editId);
        if (refreshed && this.selectedMember()?.id === editId) {
          this.selectedMember.set(refreshed);
        }
        this.toastService.success('Cadastro atualizado');
      } else {
        await this.service.addBoardMember(payload);
        this.toastService.success('Membro cadastrado com sucesso!');
      }
      this.showMemberModal.set(false);
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.modalError.set(err.message || 'Erro ao salvar membro.');
    } finally {
      this.saving.set(false);
    }
  }

  openTaskModal(task?: TeamTask) {
    this.modalError.set(null);
    this.feedbackError.set(null);
    if (task) {
      this.editingTaskId.set(task.id);
      this.taskForm.reset({
        title: task.title,
        assignee_id: task.assignee_id || '',
        assignee_name: task.assignee_name || '',
        due_date: task.due_date || new Date().toISOString().split('T')[0],
        status: task.status
      });
    } else {
      this.editingTaskId.set(null);
      this.taskForm.reset({
        title: '',
        assignee_id: '',
        assignee_name: '',
        due_date: new Date().toISOString().split('T')[0],
        status: 'pendente'
      });
    }
    this.showTaskModal.set(true);
  }

  async saveTask() {
    this.modalError.set(null);
    const v = this.taskForm.getRawValue();
    if (!v.title.trim()) {
      this.modalError.set('Informe o título da tarefa.');
      return;
    }

    let assigneeName = v.assignee_name.trim();
    if (v.assignee_id) {
      const found = this.boardMembers().find(m => m.id === v.assignee_id);
      if (found) assigneeName = found.name;
    }
    if (!assigneeName) {
      this.modalError.set('Selecione ou informe o responsável pela tarefa.');
      return;
    }

    this.saving.set(true);
    try {
      const editId = this.editingTaskId();
      if (editId) {
        await this.service.updateTeamTask(editId, {
          title: v.title,
          assignee_id: v.assignee_id || undefined,
          assignee_name: assigneeName,
          due_date: v.due_date,
          status: v.status
        });
        this.toastService.success('Tarefa atualizada!');
      } else {
        await this.service.addTeamTask({
          title: v.title,
          assignee_id: v.assignee_id || undefined,
          assignee_name: assigneeName,
          due_date: v.due_date,
          status: v.status
        });
        this.toastService.success('Tarefa criada!');
      }
      this.showTaskModal.set(false);
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.modalError.set(err.message || 'Erro ao salvar tarefa.');
    } finally {
      this.saving.set(false);
    }
  }

  async changeTaskStatus(id: string, status: TaskStatus) {
    try {
      await this.service.updateTeamTaskStatus(id, status);
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.feedbackError.set(err.message || 'Erro ao atualizar status.');
    }
  }

  requestDeleteTask(task: TeamTask) {
    if (!this.isAdmin()) return;
    this.confirmDeleteTask.set(task);
  }

  async executeDeleteTask() {
    const task = this.confirmDeleteTask();
    if (!task) return;
    try {
      await this.service.deleteTeamTask(task.id);
      this.confirmDeleteTask.set(null);
      this.toastService.success('Tarefa excluída.');
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.feedbackError.set(err.message || 'Erro ao excluir tarefa.');
      this.confirmDeleteTask.set(null);
    }
  }

  formatDayMonthOnly(birthDate: string): string {
    const parts = this.birthdaysService.parseBirthDateParts(birthDate);
    if (!parts) return birthDate;
    return `${String(parts.day).padStart(2, '0')}/${String(parts.month).padStart(2, '0')}`;
  }

  openMemberProfile(member: BoardMember) {
    this.showProfileOverflow.set(false);
    this.selectedMember.set(member);
  }

  closeMemberProfile() {
    this.showProfileOverflow.set(false);
    this.selectedMember.set(null);
  }

  editFromProfile(member: BoardMember) {
    this.selectedMember.set(null);
    this.openMemberModal(member);
  }

  requestArchiveMember(member: BoardMember) {
    this.confirmArchiveMember.set(member);
  }

  async reactivateMember(member: BoardMember) {
    try {
      await this.service.archiveBoardMember(member.id, true);
      this.toastService.success('Membro reativado!');
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.feedbackError.set(err.message || 'Erro ao reativar membro.');
    }
  }

  async executeArchiveMember() {
    const target = this.confirmArchiveMember();
    if (!target) return;
    const nextActive = !target.active;
    this.saving.set(true);
    try {
      await this.service.archiveBoardMember(target.id, nextActive);
      const refreshed = this.service.boardMembers().find(m => m.id === target.id);
      if (refreshed && this.selectedMember()?.id === target.id) {
        this.selectedMember.set(refreshed);
      }
      this.confirmArchiveMember.set(null);
      this.toastService.success(nextActive ? 'Membro reativado!' : 'Membro arquivado!');
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.feedbackError.set(err.message || 'Erro ao atualizar status do membro.');
      this.confirmArchiveMember.set(null);
    } finally {
      this.saving.set(false);
    }
  }

  requestPermanentDeleteMember(member: BoardMember) {
    if (!this.isAdmin()) return;
    this.showProfileOverflow.set(false);
    this.showMemberFormOverflow.set(false);
    this.deleteMemberNameControl.setValue('');
    this.deleteMemberConfirmValue.set('');
    this.confirmDeleteMember.set(member);
  }

  requestPermanentDeleteById(memberId: string) {
    const found = this.boardMembers().find(m => m.id === memberId);
    if (found) this.requestPermanentDeleteMember(found);
  }

  async executePermanentDeleteMember() {
    const target = this.confirmDeleteMember();
    if (!target || !this.isDeleteMemberNameMatch()) return;
    this.saving.set(true);
    try {
      await this.service.deleteBoardMember(target.id);
      this.confirmDeleteMember.set(null);
      this.showMemberModal.set(false);
      this.selectedMember.set(null);
      this.toastService.success('Membro excluído definitivamente.');
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.toastService.error(err.message || 'Erro ao excluir membro.');
    } finally {
      this.saving.set(false);
    }
  }

  getMemberBirthdayInfo(member: BoardMember): {
    formattedDate: string;
    ageLabel: string;
    daysUntil: number | null;
    greetedYears: number[];
    greetedCurrentYear: boolean;
  } {
    const parts = this.birthdaysService.parseBirthDateParts(member.birth_date);
    let formattedDate = 'Não informado';
    if (parts) {
      const d = String(parts.day).padStart(2, '0');
      const m = String(parts.month).padStart(2, '0');
      formattedDate = parts.year ? `${d}/${m}/${parts.year}` : `${d}/${m}`;
    }
    const { currentAge, turningAge, daysUntil } = this.birthdaysService.calculateAgeSummary(member.birth_date);
    const greetedYears = this.birthdaysService.getGreetingYears('team', member.id);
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

  async markMemberGreeted(memberId: string) {
    this.feedbackError.set(null);
    try {
      await this.birthdaysService.recordGreeting('team', memberId, this.currentYear);
      this.toastService.success('Parabéns registrado!');
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.feedbackError.set(err.message || 'Erro ao registrar parabéns.');
    }
  }
}
