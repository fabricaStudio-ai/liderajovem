import { ChangeDetectionStrategy, Component, computed, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { DynamicCategory } from '../../data/initial-dynamics';
import { DynamicItem, TeamDynamicsService } from '../../services/team-dynamics.service';
import { ToastService } from '../../services/toast.service';
import { UiIcon } from '../../ui/ui-icon';
import { UiButton } from '../../ui/ui-button';
import { UiChip } from '../../ui/ui-chip';
import { UiChipBar } from '../../ui/ui-chip-bar';
import { UiBottomSheet } from '../../ui/ui-bottom-sheet';
import { UiEmptyState } from '../../ui/ui-empty-state';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-dinamicas',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    UiIcon,
    UiButton,
    UiChip,
    UiChipBar,
    UiBottomSheet,
    UiEmptyState
  ],
  template: `
    <div class="space-y-5 min-w-0">
      <!-- Header -->
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="min-w-0">
          <span class="text-xs uppercase tracking-wider text-pink-500 font-bold">
            Biblioteca de Encontros
          </span>
          <h2 class="font-display text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Dinâmicas
          </h2>
        </div>

        <div class="flex items-center gap-2 flex-wrap">
          @if (filteredDynamics().length > 0) {
            <app-ui-button variant="primary" size="md" icon="dices" (clicked)="drawDynamic()">
              Sortear
            </app-ui-button>
          }

          @if (canEdit()) {
            <app-ui-button
              variant="secondary"
              size="md"
              icon="plus"
              (clicked)="openNewDynamicModal()"
            >
              Nova
            </app-ui-button>
          }
        </div>
      </div>

      @if (feedbackError()) {
        <div class="p-3.5 bg-rose-500/10 border border-rose-500/25 text-[#EF4444] rounded-2xl text-xs font-semibold">
          {{ feedbackError() }}
        </div>
      }

      <!-- Empty State: Carregar dinâmicas clássicas / iniciais -->
      @if (dynamics().length === 0) {
        <div class="space-y-4">
          <app-ui-empty-state
            variant="dynamics"
            title="Sua biblioteca está pronta para começar"
            description="Carregue as 16 dinâmicas clássicas de grupos de jovens (com objetivo, materiais, referência bíblica e passo a passo completo) ou crie a sua do zero."
            [ctaLabel]="canEdit() ? (loadingClassics() ? 'Carregando...' : 'Carregar dinâmicas clássicas') : null"
            ctaIcon="sparkles"
            (ctaClick)="loadClassics()"
          />
          @if (canEdit()) {
            <div class="flex flex-wrap items-center justify-center gap-2.5">
              <app-ui-button
                variant="secondary"
                size="md"
                icon="download"
                [loading]="loadingInitial()"
                [disabled]="loadingClassics()"
                (clicked)="loadInitial()"
              >
                Carregar dinâmicas iniciais (15)
              </app-ui-button>
              <app-ui-button variant="outline" size="md" icon="plus" (clicked)="openNewDynamicModal()">
                Criar manualmente
              </app-ui-button>
            </div>
          }
        </div>
      } @else {
        @if (canEdit() && pendingClassicCount() > 0) {
          <div class="lj-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-pink-500/20 bg-gradient-to-r from-pink-500/[0.06] to-indigo-500/[0.05]">
            <div class="flex items-start sm:items-center gap-3 min-w-0">
              <div class="w-10 h-10 rounded-2xl bg-pink-500/15 text-pink-500 flex items-center justify-center shrink-0">
                <app-ui-icon name="sparkles" [size]="18" />
              </div>
              <div class="min-w-0">
                <p class="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                  Dinâmicas clássicas de grupos de jovens
                </p>
                <p class="text-xs text-slate-500 dark:text-slate-400">
                  {{ pendingClassicCount() }} {{ pendingClassicCount() === 1 ? 'dinâmica disponível' : 'dinâmicas disponíveis' }} para adicionar sem duplicar as existentes.
                </p>
              </div>
            </div>
            <app-ui-button
              variant="primary"
              size="sm"
              icon="download"
              [loading]="loadingClassics()"
              [disabled]="loadingInitial()"
              (clicked)="loadClassics()"
            >
              Carregar dinâmicas clássicas
            </app-ui-button>
          </div>
        }
        <!-- Horizontal Filter Chips -->
        <div class="space-y-2.5">
          <app-ui-chip-bar>
            <app-ui-chip [active]="categoryFilter() === 'todas'" tone="pink" icon="sparkles" (clicked)="categoryFilter.set('todas')">
              Todas ({{ dynamics().length }})
            </app-ui-chip>

            @for (cat of categories; track cat) {
              <app-ui-chip [active]="categoryFilter() === cat" tone="pink" (clicked)="categoryFilter.set(cat)">
                {{ cat }}
              </app-ui-chip>
            }
          </app-ui-chip-bar>

          <app-ui-chip-bar>
            <app-ui-chip
              [active]="onlyFavorites()"
              tone="rose"
              icon="heart"
              (clicked)="onlyFavorites.set(!onlyFavorites())"
            >
              Favoritas
            </app-ui-chip>

            <app-ui-chip [active]="durationFilter() === 'todas'" tone="indigo" icon="clock" (clicked)="durationFilter.set('todas')">
              Qualquer duração
            </app-ui-chip>

            <app-ui-chip [active]="durationFilter() === 'short'" tone="indigo" (clicked)="durationFilter.set('short')">
              Até 10 min
            </app-ui-chip>

            <app-ui-chip [active]="durationFilter() === 'medium'" tone="indigo" (clicked)="durationFilter.set('medium')">
              10 a 20 min
            </app-ui-chip>

            <app-ui-chip [active]="durationFilter() === 'long'" tone="indigo" (clicked)="durationFilter.set('long')">
              20+ min
            </app-ui-chip>
          </app-ui-chip-bar>
        </div>

        <!-- Dynamics Cards Grid -->
        @if (filteredDynamics().length === 0) {
          <div class="lj-card p-8 text-center space-y-3">
            <div class="w-12 h-12 rounded-2xl bg-pink-500/12 text-pink-500 flex items-center justify-center mx-auto">
              <app-ui-icon name="filter-x" [size]="22" />
            </div>
            <p class="text-sm font-bold text-slate-900 dark:text-white">Nenhuma dinâmica combina com estes filtros</p>
            <div class="flex justify-center">
              <app-ui-button variant="secondary" size="sm" (clicked)="clearFilters()">
                Limpar filtros
              </app-ui-button>
            </div>
          </div>
        } @else {
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            @for (dyn of filteredDynamics(); track dyn.id) {
              @let stats = getStats(dyn.id);
              <div class="lj-card lj-card-hover p-4 sm:p-5 flex flex-col justify-between gap-3">
                <div class="flex items-start justify-between gap-2">
                  <button type="button" (click)="openDetail(dyn, false)" class="text-left flex-1 min-w-0 cursor-pointer">
                    <span class="inline-block text-[11px] font-bold uppercase tracking-wider mb-1" [class]="getCategoryTextClass(dyn.category)">
                      {{ dyn.category }}
                    </span>
                    <h3 class="font-display font-bold text-slate-900 dark:text-white text-base leading-snug break-words">{{ dyn.title }}</h3>
                  </button>

                  <div class="flex items-center gap-1.5 shrink-0">
                    @if (canEdit()) {
                      <button
                        type="button"
                        (click)="openEditDynamicModal(dyn)"
                        aria-label="Editar dinâmica"
                        class="w-12 h-12 min-w-[48px] min-h-[48px] rounded-xl flex items-center justify-center text-slate-400 hover:text-[#6D5DFB] hover:bg-indigo-500/10 transition cursor-pointer"
                        title="Editar dinâmica"
                      >
                        <app-ui-icon name="pencil" [size]="17" />
                      </button>
                      <button
                        type="button"
                        (click)="toggleFavorite(dyn.id)"
                        class="w-12 h-12 min-w-[48px] min-h-[48px] rounded-xl flex items-center justify-center transition cursor-pointer active:scale-90"
                        [class.text-pink-500]="dyn.is_favorite"
                        [class.text-slate-400]="!dyn.is_favorite"
                        [attr.aria-label]="dyn.is_favorite ? 'Remover dos favoritos' : 'Favoritar'"
                      >
                        <app-ui-icon name="heart" [size]="20" [filled]="dyn.is_favorite" />
                      </button>
                    } @else if (dyn.is_favorite) {
                      <span class="text-pink-500 shrink-0 p-1">
                        <app-ui-icon name="heart" [size]="17" [filled]="true" />
                      </span>
                    }
                  </div>
                </div>

                <button type="button" (click)="openDetail(dyn, false)" class="text-left space-y-2.5 cursor-pointer">
                  <div class="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                    <span class="inline-flex items-center gap-1 tabular-nums">
                      <app-ui-icon name="clock" [size]="13" iconClass="text-pink-500" />
                      {{ dyn.duration_minutes }} min
                    </span>
                    @if (dyn.participants) {
                      <span class="inline-flex items-center gap-1">
                        <app-ui-icon name="users" [size]="13" iconClass="text-[#6D5DFB]" />
                        {{ dyn.participants }}
                      </span>
                    }
                  </div>

                  <div class="flex items-center justify-between pt-2.5 border-t border-slate-100 dark:border-white/[0.06] text-xs">
                    <span class="text-slate-400 tabular-nums">
                      @if (stats.lastUsedAt) {
                        Usada em {{ stats.lastUsedAt | date:'dd/MM/yy' }}
                      } @else {
                        Nunca usada
                      }
                    </span>
                    @if (stats.usesCount > 0) {
                      <span class="font-bold text-[#E8B84A] inline-flex items-center gap-1 tabular-nums">
                        <app-ui-icon name="star" [size]="13" [filled]="true" />
                        {{ stats.avgRating }}
                      </span>
                    }
                  </div>
                </button>
              </div>
            }
          </div>

          <div class="flex flex-col sm:flex-row gap-2.5 pt-2">
            <app-ui-button variant="primary" size="lg" icon="dices" [fullWidth]="true" (clicked)="drawDynamic()">
              Sortear dinâmica
            </app-ui-button>
            @if (canEdit()) {
              <app-ui-button variant="outline" size="lg" icon="plus" [fullWidth]="true" (clicked)="openNewDynamicModal()">
                Nova Dinâmica
              </app-ui-button>
            }
          </div>
        }
      }

      <!-- Bottom Sheet: Detalhe da Dinâmica -->
      @if (selectedDynamic()) {
        @let dyn = selectedDynamic()!;
        @let stats = getStats(dyn.id);
        <app-ui-bottom-sheet
          [title]="dyn.title"
          [subtitle]="wasDrawn() ? 'Dinâmica Sorteada' : dyn.category"
          size="lg"
          (closed)="selectedDynamic.set(null)"
        >
          <div sheet-header-actions>
            @if (canEdit()) {
              <app-ui-button variant="secondary" size="sm" icon="pencil" (clicked)="openEditDynamicModal(dyn)">
                Editar
              </app-ui-button>
            }
          </div>

          <div class="space-y-4">
            <!-- Quick Info Line -->
            <div class="flex items-center gap-3 flex-wrap text-xs text-slate-500 dark:text-slate-400">
              @if (wasDrawn()) {
                <span class="px-2.5 py-0.5 rounded-full lj-gradient-primary text-white text-[10px] font-extrabold uppercase tracking-wider">
                  Sorteada!
                </span>
              }
              <span class="font-bold" [class]="getCategoryTextClass(dyn.category)">{{ dyn.category }}</span>
              <span>·</span>
              <span class="inline-flex items-center gap-1 tabular-nums">
                <app-ui-icon name="clock" [size]="13" />
                {{ dyn.duration_minutes }} min
              </span>
              @if (dyn.participants) {
                <span>·</span>
                <span class="inline-flex items-center gap-1">
                  <app-ui-icon name="users" [size]="13" />
                  {{ dyn.participants }}
                </span>
              }
            </div>

            <!-- Stats Row: Última vez usada & Média -->
            <div class="grid grid-cols-1 min-[340px]:grid-cols-2 gap-3 text-xs">
              <div class="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06]">
                <span class="text-[10px] uppercase tracking-wider text-slate-400 font-bold block">Última vez usada</span>
                <span class="font-bold text-slate-900 dark:text-white mt-0.5 block tabular-nums">
                  @if (stats.lastUsedAt) {
                    {{ stats.lastUsedAt | date:'dd/MM/yyyy' }}
                  } @else {
                    Ainda não usada
                  }
                </span>
              </div>
              <div class="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06]">
                <span class="text-[10px] uppercase tracking-wider text-slate-400 font-bold block">Avaliação média</span>
                <span class="font-bold text-[#E8B84A] mt-0.5 inline-flex items-center gap-1 tabular-nums">
                  @if (stats.usesCount > 0) {
                    <app-ui-icon name="star" [size]="13" [filled]="true" />
                    {{ stats.avgRating }} ({{ stats.usesCount }} {{ stats.usesCount === 1 ? 'uso' : 'usos' }})
                  } @else {
                    Sem avaliações
                  }
                </span>
              </div>
            </div>

            <!-- Objetivo -->
            <div class="space-y-1.5 text-xs">
              <div class="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <app-ui-icon name="flag" [size]="14" iconClass="text-pink-500" />
                <span>Objetivo</span>
              </div>
              <p class="text-slate-600 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-white/[0.03] p-3.5 rounded-2xl border border-slate-200/70 dark:border-white/[0.06]">
                {{ dyn.objective }}
              </p>
            </div>

            <!-- Materiais -->
            <div class="space-y-1.5 text-xs">
              <div class="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <app-ui-icon name="package" [size]="14" iconClass="text-[#6D5DFB]" />
                <span>Materiais necessários</span>
              </div>
              <p class="text-slate-600 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-white/[0.03] p-3.5 rounded-2xl border border-slate-200/70 dark:border-white/[0.06]">
                {{ dyn.materials || 'Nenhum material necessário.' }}
              </p>
            </div>

            <!-- Passo a Passo Numerado -->
            <div class="space-y-2 text-xs">
              <div class="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <app-ui-icon name="list-checks" [size]="14" iconClass="text-[#22C55E]" />
                <span>Passo a passo</span>
              </div>
              <ol class="space-y-2">
                @for (step of dyn.steps; track $index) {
                  <li class="flex items-start gap-2.5 p-3 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06]">
                    <span class="w-6 h-6 rounded-lg lj-gradient-primary text-white font-display font-bold text-[11px] flex items-center justify-center shrink-0 tabular-nums">
                      {{ $index + 1 }}
                    </span>
                    <span class="text-slate-700 dark:text-slate-200 leading-relaxed">{{ step }}</span>
                  </li>
                }
              </ol>
            </div>

            <!-- Referência Bíblica -->
            @if (dyn.bible_reference) {
              <div class="p-3.5 rounded-2xl bg-[#E8B84A]/10 border border-[#E8B84A]/25 text-xs">
                <span class="font-bold text-[#E8B84A] flex items-center gap-1.5 mb-0.5">
                  <app-ui-icon name="sparkles" [size]="13" />
                  Referência Bíblica
                </span>
                <p class="text-slate-800 dark:text-amber-100">{{ dyn.bible_reference }}</p>
              </div>
            }

            <!-- Histórico de Usos -->
            @if (stats.uses.length > 0) {
              <div class="space-y-2 text-xs">
                <div class="font-bold text-slate-900 dark:text-white">Histórico de avaliações</div>
                <div class="space-y-1.5 max-h-36 overflow-y-auto">
                  @for (u of stats.uses; track u.id) {
                    <div class="p-3 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06]">
                      <div class="flex items-center justify-between">
                        <span class="text-[11px] text-slate-400 tabular-nums">{{ u.used_at | date:'dd/MM/yyyy' }}</span>
                        <span class="text-[#E8B84A] font-bold">{{ getStarsText(u.rating) }}</span>
                      </div>
                      @if (u.comment) {
                        <p class="text-slate-700 dark:text-slate-300 mt-1">{{ u.comment }}</p>
                      }
                    </div>
                  }
                </div>
              </div>
            }

            @if (isAdmin()) {
              <div class="text-center pt-1">
                <button
                  type="button"
                  (click)="askDeleteDynamic(dyn)"
                  class="text-xs text-[#EF4444] hover:underline font-semibold cursor-pointer"
                >
                  Excluir definitivamente
                </button>
              </div>
            }
          </div>

          <div sheet-footer class="flex flex-col sm:flex-row gap-2.5">
            <a
              [href]="getShareWhatsAppUrl(dyn)"
              target="_blank"
              rel="noopener noreferrer"
              class="flex-1 py-3 px-4 bg-[#22C55E] hover:bg-emerald-600 text-white font-semibold rounded-2xl text-sm flex items-center justify-center gap-2 shadow-[0_6px_16px_rgba(34,197,94,0.28)] min-h-[48px] transition active:scale-[0.97]"
            >
              <app-ui-icon name="share-2" [size]="18" />
              <span>Compartilhar no WhatsApp</span>
            </a>

            @if (canEdit()) {
              <app-ui-button variant="primary" size="md" icon="check-circle-2" [fullWidth]="true" (clicked)="openUseModal(dyn)">
                Usei hoje
              </app-ui-button>
            }
          </div>
        </app-ui-bottom-sheet>
      }

      <!-- Bottom Sheet: Confirmar Exclusão (Admin) -->
      @if (dynamicToDelete()) {
        <app-ui-bottom-sheet
          title="Excluir dinâmica?"
          subtitle="Ação definitiva"
          size="sm"
          [zIndex]="70"
          (closed)="dynamicToDelete.set(null)"
        >
          <div class="flex items-start gap-3">
            <div class="w-11 h-11 rounded-2xl bg-rose-500/15 text-[#EF4444] flex items-center justify-center shrink-0">
              <app-ui-icon name="alert-triangle" [size]="20" />
            </div>
            <p class="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Esta ação removerá <strong class="text-slate-900 dark:text-white">{{ dynamicToDelete()!.title }}</strong> e todo o histórico de avaliações.
            </p>
          </div>

          <div sheet-footer class="flex gap-3">
            <app-ui-button variant="secondary" size="md" [fullWidth]="true" (clicked)="dynamicToDelete.set(null)">
              Cancelar
            </app-ui-button>
            <app-ui-button variant="danger" size="md" [fullWidth]="true" icon="trash-2" (clicked)="confirmDeleteDynamic()">
              Excluir
            </app-ui-button>
          </div>
        </app-ui-bottom-sheet>
      }

      <!-- Bottom Sheet: Registrar Uso ("Usei hoje") -->
      @if (useModalDynamic()) {
        <app-ui-bottom-sheet
          [title]="useModalDynamic()!.title"
          subtitle="Registrar Uso"
          size="md"
          [zIndex]="60"
          (closed)="useModalDynamic.set(null)"
        >
          <form [formGroup]="useForm" (submit)="$event.preventDefault(); saveDynamicUse()" class="space-y-4">
            <div class="lj-field">
              <input id="useDate" type="date" formControlName="used_at" class="lj-field-input" />
              <label for="useDate" class="lj-field-label">Data de uso</label>
            </div>

            <div>
              <span class="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">Avaliação (1 a 5 estrelas)</span>
              <div class="flex gap-2">
                @for (star of [1, 2, 3, 4, 5]; track star) {
                  <button
                    type="button"
                    (click)="setRating(star)"
                    [attr.aria-label]="star + ' estrelas'"
                    class="flex-1 min-h-[48px] py-3 rounded-2xl border transition flex items-center justify-center cursor-pointer active:scale-95"
                    [class.bg-amber-500/15]="useForm.controls.rating.value >= star"
                    [class.border-[#E8B84A]]="useForm.controls.rating.value >= star"
                    [class.text-[#E8B84A]]="useForm.controls.rating.value >= star"
                    [class.bg-slate-50]="useForm.controls.rating.value < star"
                    [class.dark:bg-white/[0.04]]="useForm.controls.rating.value < star"
                    [class.border-slate-200]="useForm.controls.rating.value < star"
                    [class.dark:border-white/[0.06]]="useForm.controls.rating.value < star"
                    [class.text-slate-400]="useForm.controls.rating.value < star"
                  >
                    <app-ui-icon name="star" [size]="20" [filled]="useForm.controls.rating.value >= star" />
                  </button>
                }
              </div>
            </div>

            <div class="lj-field">
              <textarea
                id="useComment"
                rows="3"
                formControlName="comment"
                placeholder=" "
                class="lj-field-input"
              ></textarea>
              <label for="useComment" class="lj-field-label">Comentário (opcional)</label>
            </div>
          </form>

          <div sheet-footer class="flex gap-3">
            <app-ui-button variant="secondary" size="md" [fullWidth]="true" (clicked)="useModalDynamic.set(null)">
              Cancelar
            </app-ui-button>
            <app-ui-button variant="primary" size="md" [fullWidth]="true" [loading]="saving()" (clicked)="saveDynamicUse()">
              Salvar Registro
            </app-ui-button>
          </div>
        </app-ui-bottom-sheet>
      }

      <!-- Bottom Sheet: Cadastrar / Editar Dinâmica -->
      @if (showDynamicModal()) {
        <app-ui-bottom-sheet
          [title]="editingDynamicId() ? 'Editar Dinâmica' : 'Cadastrar Nova Dinâmica'"
          subtitle="Biblioteca de Encontros"
          size="lg"
          [zIndex]="60"
          (closed)="closeDynamicModal()"
        >
          <form [formGroup]="dynamicForm" (submit)="$event.preventDefault(); saveDynamic()" class="space-y-4">
            <div class="lj-field">
              <input id="dynTitle" type="text" formControlName="title" placeholder=" " class="lj-field-input" />
              <label for="dynTitle" class="lj-field-label">Título *</label>
            </div>

            <div class="grid grid-cols-1 min-[360px]:grid-cols-2 gap-3">
              <div class="lj-field">
                <select id="dynCat" formControlName="category" class="lj-field-input">
                  @for (cat of categories; track cat) {
                    <option [value]="cat">{{ cat }}</option>
                  }
                </select>
                <label for="dynCat" class="lj-field-label">Categoria *</label>
              </div>

              <div class="lj-field">
                <input id="dynDur" type="number" min="1" formControlName="duration_minutes" placeholder=" " class="lj-field-input" />
                <label for="dynDur" class="lj-field-label">Duração (min) *</label>
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div class="lj-field">
                <input id="dynPart" type="text" formControlName="participants" placeholder=" " class="lj-field-input" />
                <label for="dynPart" class="lj-field-label">Nº de pessoas</label>
              </div>

              <div class="lj-field">
                <input id="dynBible" type="text" formControlName="bible_reference" placeholder=" " class="lj-field-input" />
                <label for="dynBible" class="lj-field-label">Referência bíblica</label>
              </div>
            </div>

            <div class="lj-field">
              <textarea id="dynObj" rows="2" formControlName="objective" placeholder=" " class="lj-field-input"></textarea>
              <label for="dynObj" class="lj-field-label">Objetivo *</label>
            </div>

            <div class="lj-field">
              <input id="dynMat" type="text" formControlName="materials" placeholder=" " class="lj-field-input" />
              <label for="dynMat" class="lj-field-label">Materiais necessários</label>
            </div>

            <div class="lj-field">
              <textarea id="dynSteps" rows="4" formControlName="stepsText" placeholder=" " class="lj-field-input"></textarea>
              <label for="dynSteps" class="lj-field-label">Passo a passo (1 passo por linha) *</label>
            </div>

            <label class="flex items-center gap-2.5 p-3.5 min-h-[48px] rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.06] cursor-pointer text-sm">
              <input type="checkbox" formControlName="is_favorite" class="w-5 h-5 accent-pink-500 shrink-0" />
              <span class="font-semibold text-slate-700 dark:text-slate-200">Marcar como favorita</span>
            </label>
          </form>

          <div sheet-footer class="flex gap-3">
            <app-ui-button variant="secondary" size="md" [fullWidth]="true" (clicked)="closeDynamicModal()">
              Cancelar
            </app-ui-button>
            <app-ui-button variant="primary" size="md" [fullWidth]="true" [loading]="saving()" (clicked)="saveDynamic()">
              {{ editingDynamicId() ? 'Salvar Alterações' : 'Salvar Dinâmica' }}
            </app-ui-button>
          </div>
        </app-ui-bottom-sheet>
      }
    </div>
  `,
})
export class DinamicasComponent implements OnInit, OnDestroy {
  private service = inject(TeamDynamicsService);
  private toastService = inject(ToastService);

  canEdit = this.service.canEdit;
  isAdmin = this.service.isAdmin;
  dynamics = this.service.dynamics;
  pendingClassicCount = this.service.pendingClassicDynamicsCount;

  readonly categories: DynamicCategory[] = [
    'Quebra-gelo',
    'Integração',
    'Estudo bíblico',
    'Competição',
    'Reflexão',
    'Oração'
  ];

  categoryFilter = signal<'todas' | DynamicCategory>('todas');
  durationFilter = signal<'todas' | 'short' | 'medium' | 'long'>('todas');
  onlyFavorites = signal(false);

  selectedDynamic = signal<DynamicItem | null>(null);
  wasDrawn = signal(false);
  useModalDynamic = signal<DynamicItem | null>(null);
  showDynamicModal = signal(false);
  editingDynamicId = signal<string | null>(null);
  dynamicToDelete = signal<DynamicItem | null>(null);

  loadingInitial = signal(false);
  loadingClassics = signal(false);
  saving = signal(false);
  feedbackError = signal<string | null>(null);

  dynamicForm = new FormGroup({
    title: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    category: new FormControl<DynamicCategory>('Quebra-gelo', { nonNullable: true }),
    duration_minutes: new FormControl(15, { nonNullable: true, validators: [Validators.required, Validators.min(1)] }),
    participants: new FormControl('6 a 30 pessoas', { nonNullable: true }),
    objective: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    materials: new FormControl('', { nonNullable: true }),
    stepsText: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    bible_reference: new FormControl('', { nonNullable: true }),
    is_favorite: new FormControl(false, { nonNullable: true })
  });

  useForm = new FormGroup({
    used_at: new FormControl(new Date().toISOString().split('T')[0], { nonNullable: true, validators: [Validators.required] }),
    rating: new FormControl(5, { nonNullable: true }),
    comment: new FormControl('', { nonNullable: true })
  });

  private newDynamicListener = () => {
    if (this.canEdit()) {
      this.openNewDynamicModal();
    }
  };

  ngOnInit() {
    if (typeof window !== 'undefined') {
      window.addEventListener('open-new-dynamic', this.newDynamicListener);
    }
  }

  ngOnDestroy() {
    if (typeof window !== 'undefined') {
      window.removeEventListener('open-new-dynamic', this.newDynamicListener);
    }
  }

  filteredDynamics = computed(() => {
    const cat = this.categoryFilter();
    const dur = this.durationFilter();
    const fav = this.onlyFavorites();

    return this.dynamics().filter(d => {
      if (cat !== 'todas' && d.category !== cat) return false;
      if (fav && !d.is_favorite) return false;
      if (dur === 'short' && d.duration_minutes > 10) return false;
      if (dur === 'medium' && (d.duration_minutes <= 10 || d.duration_minutes > 20)) return false;
      if (dur === 'long' && d.duration_minutes <= 20) return false;
      return true;
    });
  });

  clearFilters() {
    this.categoryFilter.set('todas');
    this.durationFilter.set('todas');
    this.onlyFavorites.set(false);
  }

  getStats(dynamicId: string) {
    return this.service.getDynamicStats(dynamicId);
  }

  getCategoryTextClass(cat: DynamicCategory): string {
    switch (cat) {
      case 'Quebra-gelo': return 'text-sky-500';
      case 'Integração': return 'text-[#22C55E]';
      case 'Estudo bíblico': return 'text-[#6D5DFB] dark:text-indigo-400';
      case 'Competição': return 'text-[#F59E0B]';
      case 'Reflexão': return 'text-violet-500';
      case 'Oração': return 'text-pink-500';
    }
  }

  getStarsText(rating: number): string {
    return '★'.repeat(Math.max(1, Math.min(5, rating)));
  }

  getShareWhatsAppUrl(dyn: DynamicItem): string {
    const stepsText = dyn.steps.map((s, i) => `${i + 1}. ${s}`).join('\n');
    const msg =
      `*Dinâmica: ${dyn.title}*\n` +
      `📂 Categoria: ${dyn.category} | ⏱ ${dyn.duration_minutes} min\n\n` +
      `🎯 *Objetivo:* ${dyn.objective}\n` +
      `🧰 *Materiais:* ${dyn.materials || 'Nenhum'}\n\n` +
      `📝 *Passo a passo:*\n${stepsText}` +
      (dyn.bible_reference ? `\n\n📖 *Referência:* ${dyn.bible_reference}` : '');
    return `https://wa.me/?text=${encodeURIComponent(msg)}`;
  }

  async loadInitial() {
    if (this.loadingInitial() || this.loadingClassics()) return;
    this.feedbackError.set(null);
    this.loadingInitial.set(true);
    try {
      const result = await this.service.loadInitialDynamics();
      if (result.insertedCount === 0) {
        this.toastService.info('Todas as dinâmicas iniciais já estão na biblioteca.');
      } else if (result.skippedCount > 0) {
        this.toastService.success(
          `${result.insertedCount} dinâmicas iniciais adicionadas (${result.skippedCount} já existiam).`
        );
      } else {
        this.toastService.success(`${result.insertedCount} dinâmicas iniciais carregadas!`);
      }
    } catch (e: unknown) {
      const err = e as { message?: string };
      const msg = err.message || 'Erro ao carregar dinâmicas iniciais.';
      this.feedbackError.set(msg);
      this.toastService.error(msg);
    } finally {
      this.loadingInitial.set(false);
    }
  }

  async loadClassics() {
    if (this.loadingClassics() || this.loadingInitial()) return;
    this.feedbackError.set(null);
    this.loadingClassics.set(true);
    try {
      const result = await this.service.loadClassicDynamics();
      if (result.insertedCount === 0) {
        this.toastService.info('Todas as 16 dinâmicas clássicas já estão na biblioteca.');
      } else if (result.skippedCount > 0) {
        this.toastService.success(
          `${result.insertedCount} dinâmicas clássicas adicionadas (${result.skippedCount} já existiam).`
        );
      } else {
        this.toastService.success('16 dinâmicas clássicas carregadas com sucesso!');
      }
    } catch (e: unknown) {
      const err = e as { message?: string };
      const msg = err.message || 'Erro ao carregar dinâmicas clássicas.';
      this.feedbackError.set(msg);
      this.toastService.error(msg);
    } finally {
      this.loadingClassics.set(false);
    }
  }

  drawDynamic() {
    const picked = this.service.drawRandomDynamic(this.filteredDynamics());
    if (picked) {
      this.openDetail(picked, true);
    }
  }

  openDetail(dyn: DynamicItem, drawn: boolean) {
    this.wasDrawn.set(drawn);
    this.selectedDynamic.set(dyn);
  }

  async toggleFavorite(id: string) {
    try {
      await this.service.toggleFavoriteDynamic(id);
      const cur = this.selectedDynamic();
      if (cur?.id === id) {
        const updated = this.dynamics().find(d => d.id === id);
        if (updated) this.selectedDynamic.set(updated);
      }
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.toastService.error(err.message || 'Erro ao atualizar favorita.');
    }
  }

  openUseModal(dyn: DynamicItem) {
    this.useForm.reset({
      used_at: new Date().toISOString().split('T')[0],
      rating: 5,
      comment: ''
    });
    this.useModalDynamic.set(dyn);
  }

  setRating(stars: number) {
    this.useForm.controls.rating.setValue(stars);
  }

  async saveDynamicUse() {
    const dyn = this.useModalDynamic();
    if (!dyn) return;
    this.saving.set(true);
    this.feedbackError.set(null);
    try {
      const v = this.useForm.getRawValue();
      await this.service.registerDynamicUse({
        dynamic_id: dyn.id,
        used_at: v.used_at,
        rating: v.rating,
        comment: v.comment
      });
      this.useModalDynamic.set(null);
      this.toastService.success('Uso registrado com sucesso!');
    } catch (e: unknown) {
      const err = e as { message?: string };
      const msg = err.message || 'Erro ao registrar uso.';
      this.feedbackError.set(msg);
      this.toastService.error(msg);
    } finally {
      this.saving.set(false);
    }
  }

  openNewDynamicModal() {
    if (!this.canEdit()) return;
    this.feedbackError.set(null);
    this.editingDynamicId.set(null);
    this.dynamicForm.reset({
      title: '',
      category: 'Quebra-gelo',
      duration_minutes: 15,
      participants: '6 a 30 pessoas',
      objective: '',
      materials: '',
      stepsText: '',
      bible_reference: '',
      is_favorite: false
    });
    this.showDynamicModal.set(true);
  }

  openEditDynamicModal(dyn: DynamicItem) {
    if (!this.canEdit()) return;
    this.feedbackError.set(null);
    this.editingDynamicId.set(dyn.id);
    this.dynamicForm.reset({
      title: dyn.title,
      category: dyn.category,
      duration_minutes: dyn.duration_minutes,
      participants: dyn.participants || '',
      objective: dyn.objective,
      materials: dyn.materials || '',
      stepsText: dyn.steps.join('\n'),
      bible_reference: dyn.bible_reference || '',
      is_favorite: dyn.is_favorite
    });
    this.showDynamicModal.set(true);
  }

  closeDynamicModal() {
    this.showDynamicModal.set(false);
    this.editingDynamicId.set(null);
  }

  async saveDynamic() {
    this.feedbackError.set(null);
    if (this.dynamicForm.invalid) {
      const msg = 'Preencha título, objetivo e pelo menos um passo.';
      this.feedbackError.set(msg);
      this.toastService.error(msg);
      return;
    }
    const v = this.dynamicForm.getRawValue();
    const steps = v.stepsText
      .split('\n')
      .map(s => s.trim())
      .filter(Boolean);

    if (steps.length === 0) {
      const msg = 'Informe o passo a passo da dinâmica.';
      this.feedbackError.set(msg);
      this.toastService.error(msg);
      return;
    }

    this.saving.set(true);
    try {
      const editId = this.editingDynamicId();
      const payload = {
        title: v.title,
        category: v.category,
        duration_minutes: Number(v.duration_minutes) || 15,
        participants: v.participants,
        objective: v.objective,
        materials: v.materials,
        steps,
        bible_reference: v.bible_reference,
        is_favorite: v.is_favorite
      };

      if (editId) {
        await this.service.updateDynamic(editId, payload);
        const refreshed = this.dynamics().find(d => d.id === editId);
        if (refreshed && this.selectedDynamic()?.id === editId) {
          this.selectedDynamic.set(refreshed);
        }
        this.closeDynamicModal();
        this.toastService.success('Cadastro atualizado');
      } else {
        await this.service.addDynamic(payload);
        this.closeDynamicModal();
        this.toastService.success('Dinâmica cadastrada!');
      }
    } catch (e: unknown) {
      const err = e as { message?: string };
      const msg = err.message || 'Erro ao salvar dinâmica.';
      this.feedbackError.set(msg);
      this.toastService.error(msg);
    } finally {
      this.saving.set(false);
    }
  }

  askDeleteDynamic(dyn: DynamicItem) {
    if (!this.isAdmin()) return;
    this.dynamicToDelete.set(dyn);
  }

  async confirmDeleteDynamic() {
    const dyn = this.dynamicToDelete();
    if (!dyn || !this.isAdmin()) return;
    try {
      await this.service.deleteDynamic(dyn.id);
      if (this.selectedDynamic()?.id === dyn.id) {
        this.selectedDynamic.set(null);
      }
      this.dynamicToDelete.set(null);
      this.toastService.success('Dinâmica excluída!');
    } catch (e: unknown) {
      const err = e as { message?: string };
      const msg = err.message || 'Erro ao excluir dinâmica.';
      this.feedbackError.set(msg);
      this.toastService.error(msg);
    }
  }
}
