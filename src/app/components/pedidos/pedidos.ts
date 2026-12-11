import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  CampaignStatus,
  CampaignType,
  LiderJovemService,
  OrderCampaign,
  Youth,
  YouthOrder
} from '../../services/lider-jovem.service';
import { SupabaseService } from '../../services/supabase.service';
import { ToastService } from '../../services/toast.service';
import { normalizeWhatsAppDigits } from '../../utils/validation';
import { UiIcon } from '../../ui/ui-icon';
import { UiButton } from '../../ui/ui-button';
import { UiChip } from '../../ui/ui-chip';
import { UiChipBar } from '../../ui/ui-chip-bar';
import { UiBottomSheet } from '../../ui/ui-bottom-sheet';
import { UiEmptyState } from '../../ui/ui-empty-state';

interface SupplierSummary {
  totalPieces: number;
  totalCost: number;
  totalCollected: number;
  totalPending: number;
  sizeBreakdown: { size: string; count: number }[];
}

interface PendingPickupNotice {
  youth: Youth;
  order: YouthOrder;
  whatsappUrl: string;
}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-pedidos',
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
    <div class="max-w-5xl mx-auto px-3 sm:px-6 pt-3 pb-8 space-y-5 min-w-0">
      <!-- Module Header -->
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="min-w-0">
          <span class="text-xs uppercase tracking-wider text-orange-500 dark:text-orange-400 font-bold">
            Módulo de Encomendas
          </span>
          <h1 class="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Pedidos & Campanhas
          </h1>
        </div>
        @if (canEdit()) {
          <app-ui-button variant="primary" size="md" icon="shopping-bag" (clicked)="openNewCampaignModal()">
            Nova Campanha
          </app-ui-button>
        }
      </div>

      <!-- Horizontal Filter Chips -->
      <app-ui-chip-bar>
        <app-ui-chip [active]="filterTab() === 'todas'" tone="orange" icon="shopping-bag" (clicked)="filterTab.set('todas')">
          Todas ({{ campaigns().length }})
        </app-ui-chip>
        <app-ui-chip [active]="filterTab() === 'pendentes'" tone="orange" icon="banknote" (clicked)="filterTab.set('pendentes')">
          Pendentes Pagamento
        </app-ui-chip>
        <app-ui-chip [active]="filterTab() === 'retirada'" tone="orange" icon="package" (clicked)="filterTab.set('retirada')">
          Aguardando Retirada
        </app-ui-chip>
      </app-ui-chip-bar>

      <!-- Campaigns List -->
      @if (campaigns().length === 0) {
        <app-ui-empty-state
          variant="orders"
          title="Nenhuma campanha criada"
          description="Organize encomendas de camisetas, kits e lembrancinhas com controle de tamanhos, pagamentos e retiradas."
          [ctaLabel]="canEdit() ? 'Criar Primeira Campanha' : null"
          ctaIcon="shopping-bag"
          (ctaClick)="openNewCampaignModal()"
        />
      } @else {
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          @for (camp of campaigns(); track camp.id) {
            @let stats = getCampaignStats(camp.id);
            <div class="lj-card lj-card-hover p-5 space-y-4 flex flex-col justify-between">
              <div class="space-y-4">
                <div class="flex flex-col min-[400px]:flex-row min-[400px]:items-start justify-between gap-3">
                  <div class="flex items-start gap-3 min-w-0 flex-1">
                    @if (camp.photoUrl) {
                      <img
                        [src]="camp.photoUrl"
                        [alt]="camp.name"
                        referrerpolicy="no-referrer"
                        class="w-12 h-12 rounded-2xl object-cover border border-slate-200/80 dark:border-white/[0.06] shrink-0"
                      />
                    } @else {
                      <div class="w-12 h-12 rounded-2xl bg-orange-500/12 text-orange-500 flex items-center justify-center shrink-0">
                        <app-ui-icon name="shopping-bag" [size]="20" />
                      </div>
                    }
                    <div class="min-w-0 flex-1">
                      <div class="flex items-center gap-2 flex-wrap">
                        <span
                          class="text-[10px] uppercase font-bold px-2.5 py-0.5 rounded-full"
                          [class.bg-emerald-500/15]="camp.status === 'aberta'"
                          [class.text-[#22C55E]]="camp.status === 'aberta'"
                          [class.bg-orange-500/15]="camp.status !== 'aberta'"
                          [class.text-orange-500]="camp.status !== 'aberta'"
                        >
                          {{ getStatusLabel(camp.status) }}
                        </span>
                        <span class="text-xs font-semibold text-slate-400 tabular-nums">R$ {{ camp.unitPrice.toFixed(2) }} un.</span>
                      </div>
                      <h3 class="font-display font-bold text-slate-900 dark:text-white text-lg mt-1 break-words line-clamp-2 leading-snug">{{ camp.name }}</h3>
                    </div>
                  </div>

                  <div class="flex items-center gap-2 shrink-0 flex-wrap">
                    <app-ui-button variant="outline" size="md" icon="eye" (clicked)="openCampaignDetail(camp)">
                      Gerenciar
                    </app-ui-button>
                    @if (canEdit()) {
                      <button
                        type="button"
                        (click)="openEditCampaignModal(camp)"
                        aria-label="Editar campanha"
                        class="w-12 h-12 min-w-[48px] min-h-[48px] rounded-2xl hover:bg-indigo-500/10 text-slate-400 hover:text-[#6D5DFB] flex items-center justify-center transition active:scale-95 cursor-pointer"
                        title="Editar campanha"
                      >
                        <app-ui-icon name="pencil" [size]="17" />
                      </button>
                    }
                    @if (isAdmin()) {
                      <button
                        type="button"
                        (click)="askDeleteCampaign(camp)"
                        aria-label="Excluir campanha"
                        class="w-12 h-12 min-w-[48px] min-h-[48px] rounded-2xl hover:bg-rose-500/10 text-slate-400 hover:text-[#EF4444] flex items-center justify-center transition active:scale-95 cursor-pointer"
                        title="Excluir campanha"
                      >
                        <app-ui-icon name="trash-2" [size]="17" />
                      </button>
                    }
                  </div>
                </div>

                <!-- Progress Bars (% Paid and % Picked Up) -->
                <div class="grid grid-cols-1 min-[340px]:grid-cols-2 gap-3 text-xs bg-slate-50 dark:bg-white/[0.03] border border-slate-100 dark:border-white/[0.04] p-3.5 rounded-2xl">
                  <div class="space-y-1.5">
                    <div class="flex justify-between font-semibold text-slate-600 dark:text-slate-400 text-[11px] tabular-nums">
                      <span>Pago</span>
                      <span class="text-[#22C55E] font-bold">{{ stats.percentPaid }}%</span>
                    </div>
                    <div class="w-full bg-slate-200 dark:bg-white/[0.08] h-2 rounded-full overflow-hidden">
                      <div class="bg-[#22C55E] h-full rounded-full transition-all duration-500" [style.width.%]="stats.percentPaid"></div>
                    </div>
                  </div>

                  <div class="space-y-1.5">
                    <div class="flex justify-between font-semibold text-slate-600 dark:text-slate-400 text-[11px] tabular-nums">
                      <span>Retirado</span>
                      <span class="text-orange-500 font-bold">{{ stats.percentPickedUp }}%</span>
                    </div>
                    <div class="w-full bg-slate-200 dark:bg-white/[0.08] h-2 rounded-full overflow-hidden">
                      <div class="bg-orange-500 h-full rounded-full transition-all duration-500" [style.width.%]="stats.percentPickedUp"></div>
                    </div>
                  </div>
                </div>
              </div>

              <div class="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-1 tabular-nums">
                <span>Pedidos: <strong class="text-slate-800 dark:text-white">{{ stats.totalOrders }}</strong> ({{ stats.totalPieces }} pçs)</span>
                <span class="inline-flex items-center gap-1">
                  <app-ui-icon name="calendar" [size]="13" />
                  {{ camp.deadline | date:'dd/MM/yyyy' }}
                </span>
              </div>
            </div>
          }
        </div>

        @if (canEdit()) {
          <div class="pt-2">
            <app-ui-button variant="primary" size="lg" icon="shopping-bag" [fullWidth]="true" (clicked)="openNewCampaignModal()">
              Nova Campanha
            </app-ui-button>
          </div>
        }
      }

      <!-- Campaign Detail Bottom Sheet -->
      @if (selectedCampaign()) {
        @let curCamp = selectedCampaign()!;
        <app-ui-bottom-sheet
          [title]="curCamp.name"
          subtitle="Gestão de Campanha"
          size="lg"
          (closed)="selectedCampaign.set(null)"
        >
          <div sheet-header-actions>
            @if (canEdit()) {
              <app-ui-button variant="secondary" size="sm" icon="pencil" (clicked)="openEditCampaignModal(curCamp)">
                Editar
              </app-ui-button>
            }
          </div>

          <div class="space-y-5">
            <!-- Campaign Status Control & Supplier Summary Button -->
            <div class="flex flex-wrap items-center justify-between gap-3 bg-slate-50 dark:bg-white/[0.03] border border-slate-100 dark:border-white/[0.06] p-3.5 rounded-2xl text-xs">
              <div class="flex items-center gap-2">
                <span class="font-semibold text-slate-600 dark:text-slate-300">Status:</span>
                @if (canEdit()) {
                  <select
                    [value]="curCamp.status"
                    (change)="onStatusChange(curCamp.id, $event)"
                    class="min-h-[48px] px-3 py-2 bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-white/[0.08] rounded-xl text-base font-semibold text-slate-900 dark:text-white"
                  >
                    <option value="aberta">Aberta</option>
                    <option value="fechada">Fechada</option>
                    <option value="producao">Em Produção</option>
                    <option value="entregue">Entregue</option>
                  </select>
                } @else {
                  <span class="px-2.5 py-1 rounded-xl bg-white dark:bg-[#131A2E] border border-slate-200 dark:border-white/[0.08] font-bold text-slate-800 dark:text-slate-200">
                    {{ getStatusLabel(curCamp.status) }}
                  </span>
                }
              </div>

              <div class="flex flex-wrap gap-2">
                <app-ui-button variant="outline" size="sm" icon="package" (clicked)="openSupplierModal(curCamp)">
                  Fornecedor
                </app-ui-button>
                @if (canEdit()) {
                  <app-ui-button
                    variant="primary"
                    size="sm"
                    icon="plus"
                    [disabled]="curCamp.status === 'entregue'"
                    (clicked)="openAddOrderModal(curCamp)"
                  >
                    Novo Pedido
                  </app-ui-button>
                }
              </div>
            </div>

            <!-- Orders List for this Campaign -->
            <div class="space-y-3">
              <div class="flex items-center justify-between gap-2">
                <span class="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Pedidos dos Jovens</span>
                <app-ui-button variant="emerald" size="sm" icon="message-circle" (clicked)="notifyArrived(curCamp)">
                  Avisar que Chegou
                </app-ui-button>
              </div>

              <div class="space-y-2.5">
                @let campOrders = getCampaignOrders(curCamp.id);
                @if (campOrders.length === 0) {
                  <p class="text-center py-8 text-slate-400 text-xs">Nenhum pedido encontrado neste filtro.</p>
                } @else {
                  @for (ord of campOrders; track ord.id) {
                    @let youth = getYouth(ord.youthId);
                    @let totalCost = curCamp.unitPrice * ord.quantity;
                    @if (youth) {
                      <div class="p-3.5 bg-slate-50 dark:bg-white/[0.03] rounded-2xl border border-slate-200/70 dark:border-white/[0.06] flex flex-col gap-3 text-xs min-w-0">
                        <div class="flex items-center gap-3 min-w-0">
                          <div class="w-10 h-10 rounded-2xl bg-orange-500/15 text-orange-500 font-display font-bold flex items-center justify-center text-xs shrink-0">
                            {{ ord.size || 'UN' }}
                          </div>
                          <div class="min-w-0 flex-1">
                            <div class="font-bold text-slate-900 dark:text-white text-sm break-words line-clamp-2">{{ youth.name }}</div>
                            <div class="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 mt-0.5 flex-wrap tabular-nums">
                              <span>Qtd: <strong>{{ ord.quantity }}x</strong></span>
                              <span>· Pago: <strong class="text-[#22C55E]">R$ {{ ord.paidAmount.toFixed(2) }}</strong> / R$ {{ totalCost.toFixed(2) }}</span>
                            </div>
                            @if (ord.notes) {
                              <div class="text-xs text-slate-400 mt-0.5 break-words">Obs: {{ ord.notes }}</div>
                            }
                          </div>
                        </div>

                        <div class="flex flex-wrap items-center gap-2 w-full">
                          @if (canEdit()) {
                            <button
                              type="button"
                              (click)="togglePickup(ord.id)"
                              class="px-3.5 py-2 rounded-xl text-xs font-semibold transition min-h-[48px] active:scale-95 cursor-pointer"
                              [class.lj-gradient-primary]="ord.pickedUp"
                              [class.text-white]="ord.pickedUp"
                              [class.bg-slate-200]="!ord.pickedUp"
                              [class.text-slate-700]="!ord.pickedUp"
                              [class.dark:bg-white/[0.08]]="!ord.pickedUp"
                              [class.dark:text-slate-200]="!ord.pickedUp"
                            >
                              {{ ord.pickedUp ? 'Retirado ✓' : 'Aguardando' }}
                            </button>

                            @if (ord.paidAmount < totalCost) {
                              <app-ui-button variant="emerald" size="md" (clicked)="quickPayOrder(curCamp, ord)">
                                Quitar
                              </app-ui-button>
                            }

                            <button
                              type="button"
                              (click)="openEditOrderModal(curCamp, ord)"
                              aria-label="Editar pedido"
                              class="w-12 h-12 min-w-[48px] min-h-[48px] rounded-xl bg-white dark:bg-white/[0.06] border border-slate-200/70 dark:border-white/[0.06] text-slate-500 dark:text-slate-300 hover:text-[#6D5DFB] flex items-center justify-center transition cursor-pointer"
                              title="Editar pedido"
                            >
                              <app-ui-icon name="pencil" [size]="17" />
                            </button>
                          } @else {
                            <span
                              class="px-3 py-1.5 rounded-xl text-xs font-semibold"
                              [class.lj-gradient-primary]="ord.pickedUp"
                              [class.text-white]="ord.pickedUp"
                              [class.bg-slate-200]="!ord.pickedUp"
                              [class.text-slate-700]="!ord.pickedUp"
                              [class.dark:bg-white/[0.08]]="!ord.pickedUp"
                              [class.dark:text-slate-200]="!ord.pickedUp"
                            >
                              {{ ord.pickedUp ? 'Retirado ✓' : 'Aguardando' }}
                            </span>
                          }

                          @if (ord.paidAmount < totalCost) {
                            <a
                              [href]="getWhatsAppOrderLink(curCamp, youth, ord, totalCost)"
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label="Cobrar no WhatsApp"
                              class="w-12 h-12 min-w-[48px] min-h-[48px] bg-[#22C55E]/12 text-[#22C55E] rounded-xl flex items-center justify-center hover:bg-[#22C55E]/20 transition"
                              title="Cobrar no WhatsApp"
                            >
                              <app-ui-icon name="message-circle" [size]="18" />
                            </a>
                          }

                          @if (isAdmin()) {
                            <button
                              type="button"
                              (click)="askDeleteOrder(ord)"
                              aria-label="Excluir pedido"
                              class="w-12 h-12 min-w-[48px] min-h-[48px] rounded-xl hover:bg-rose-500/10 text-slate-400 hover:text-[#EF4444] flex items-center justify-center cursor-pointer"
                              title="Excluir pedido"
                            >
                              <app-ui-icon name="trash-2" [size]="17" />
                            </button>
                          }
                        </div>
                      </div>
                    }
                  }
                }
              </div>
            </div>
          </div>
        </app-ui-bottom-sheet>
      }

      <!-- Create / Edit Campaign Bottom Sheet -->
      @if (showCampaignModal()) {
        <app-ui-bottom-sheet
          [title]="editingCampaignId() ? 'Editar Campanha' : 'Criar Campanha de Pedidos'"
          subtitle="Módulo de Encomendas"
          size="md"
          [zIndex]="60"
          (closed)="closeCampaignModal()"
        >
          <form [formGroup]="campaignForm" (submit)="$event.preventDefault(); saveCampaign()" class="space-y-4">
            <div class="lj-field">
              <input id="campName" type="text" formControlName="name" placeholder=" " class="lj-field-input" />
              <label for="campName" class="lj-field-label">Nome da Campanha *</label>
            </div>

            <div class="grid grid-cols-1 min-[360px]:grid-cols-2 gap-3">
              <div class="lj-field">
                <select id="campType" formControlName="type" class="lj-field-input">
                  <option value="camiseta">Camiseta / Vestuário</option>
                  <option value="lembrancinha">Lembrancinha</option>
                  <option value="outro">Outro</option>
                </select>
                <label for="campType" class="lj-field-label">Tipo *</label>
              </div>
              <div class="lj-field">
                <input id="campPrice" type="number" min="0.01" step="0.01" formControlName="unitPrice" placeholder=" " class="lj-field-input" />
                <label for="campPrice" class="lj-field-label">Valor Unitário (R$) *</label>
              </div>
            </div>

            <div class="grid grid-cols-1 min-[360px]:grid-cols-2 gap-3">
              <div class="lj-field">
                <input id="campDead" type="date" formControlName="deadline" class="lj-field-input" />
                <label for="campDead" class="lj-field-label">Data Limite *</label>
              </div>
              <div class="lj-field">
                <input id="campDeliv" type="date" formControlName="deliveryDate" class="lj-field-input" />
                <label for="campDeliv" class="lj-field-label">Previsão Entrega *</label>
              </div>
            </div>

            @if (editingCampaignId()) {
              <div class="lj-field">
                <select id="campStatus" formControlName="status" class="lj-field-input">
                  <option value="aberta">Aberta</option>
                  <option value="fechada">Fechada</option>
                  <option value="producao">Em Produção</option>
                  <option value="entregue">Entregue</option>
                </select>
                <label for="campStatus" class="lj-field-label">Status</label>
              </div>
            }

            <div class="lj-field">
              <input id="campPhoto" type="url" formControlName="photoUrl" placeholder=" " class="lj-field-input" />
              <label for="campPhoto" class="lj-field-label">Foto / Arte (URL opcional)</label>
            </div>
          </form>

          <div sheet-footer class="flex gap-3">
            <app-ui-button variant="secondary" size="md" [fullWidth]="true" (clicked)="closeCampaignModal()">
              Cancelar
            </app-ui-button>
            <app-ui-button variant="primary" size="md" [fullWidth]="true" [loading]="saving()" (clicked)="saveCampaign()">
              {{ editingCampaignId() ? 'Salvar Alterações' : 'Criar Campanha' }}
            </app-ui-button>
          </div>
        </app-ui-bottom-sheet>
      }

      <!-- Create / Edit Order Bottom Sheet -->
      @if (showOrderModal()) {
        <app-ui-bottom-sheet
          [title]="editingOrderId() ? 'Editar Pedido' : 'Adicionar Pedido'"
          subtitle="Encomenda do Jovem"
          size="md"
          [zIndex]="60"
          (closed)="closeOrderModal()"
        >
          <form [formGroup]="orderForm" (submit)="$event.preventDefault(); saveOrder()" class="space-y-4">
            <div class="lj-field">
              <select id="ordYouth" formControlName="youthId" class="lj-field-input">
                <option value="" disabled>Selecione o Jovem</option>
                @for (y of orderSelectableYouths(); track y.id) {
                  <option [value]="y.id">{{ y.name }} ({{ y.cellGroup }})</option>
                }
              </select>
              <label for="ordYouth" class="lj-field-label">Jovem *</label>
            </div>

            <div class="grid grid-cols-1 min-[360px]:grid-cols-2 gap-3">
              <div class="lj-field">
                <select id="ordSize" formControlName="size" class="lj-field-input">
                  <option value="PP">PP</option>
                  <option value="P">P</option>
                  <option value="M">M</option>
                  <option value="G">G</option>
                  <option value="GG">GG</option>
                  <option value="XG">XG</option>
                  <option value="Infantil">Infantil</option>
                  <option value="Único">Único / N/A</option>
                </select>
                <label for="ordSize" class="lj-field-label">Tamanho</label>
              </div>
              <div class="lj-field">
                <input id="ordQty" type="number" min="1" formControlName="quantity" placeholder=" " class="lj-field-input" />
                <label for="ordQty" class="lj-field-label">Quantidade *</label>
              </div>
            </div>

            @if (editingOrderId()) {
              <div class="grid grid-cols-1 min-[360px]:grid-cols-2 gap-3">
                <div class="lj-field">
                  <input id="ordPaid" type="number" min="0" step="0.01" formControlName="paidAmount" placeholder=" " class="lj-field-input" />
                  <label for="ordPaid" class="lj-field-label">Valor Pago (R$)</label>
                </div>
                <label class="flex items-center gap-2.5 p-3.5 min-h-[48px] rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.06] cursor-pointer text-sm">
                  <input type="checkbox" formControlName="pickedUp" class="w-5 h-5 accent-[#6D5DFB] shrink-0" />
                  <span class="font-semibold text-slate-700 dark:text-slate-200">Já retirado</span>
                </label>
              </div>
            }

            <div class="lj-field">
              <input id="ordNotes" type="text" formControlName="notes" placeholder=" " class="lj-field-input" />
              <label for="ordNotes" class="lj-field-label">Observações (opcional)</label>
            </div>
          </form>

          <div sheet-footer class="flex gap-3">
            <app-ui-button variant="secondary" size="md" [fullWidth]="true" (clicked)="closeOrderModal()">
              Cancelar
            </app-ui-button>
            <app-ui-button variant="primary" size="md" [fullWidth]="true" [loading]="saving()" (clicked)="saveOrder()">
              {{ editingOrderId() ? 'Salvar Alterações' : 'Adicionar Pedido' }}
            </app-ui-button>
          </div>
        </app-ui-bottom-sheet>
      }

      <!-- Supplier Summary Bottom Sheet -->
      @if (supplierModalCampaign()) {
        @let suppCamp = supplierModalCampaign()!;
        @let supp = getSupplierSummary(suppCamp.id);
        <app-ui-bottom-sheet
          title="Resumo para Encomenda"
          subtitle="Fornecedor"
          size="md"
          [zIndex]="60"
          (closed)="supplierModalCampaign.set(null)"
        >
          <div class="space-y-4 text-xs">
            <div class="bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] p-4 rounded-2xl space-y-3">
              <div class="font-display font-bold text-sm text-slate-900 dark:text-white">{{ suppCamp.name }}</div>
              <div class="grid grid-cols-2 gap-2.5 pt-2.5 border-t border-slate-200/70 dark:border-white/[0.06] tabular-nums">
                <div>Total de Peças: <strong class="text-orange-500">{{ supp.totalPieces }}</strong></div>
                <div>Custo Total: <strong class="text-slate-900 dark:text-white">R$ {{ supp.totalCost.toFixed(2) }}</strong></div>
                <div>Arrecadado: <strong class="text-[#22C55E]">R$ {{ supp.totalCollected.toFixed(2) }}</strong></div>
                <div>Pendente: <strong class="text-[#EF4444]">R$ {{ supp.totalPending.toFixed(2) }}</strong></div>
              </div>
            </div>

            <div>
              <span class="block font-semibold text-slate-600 dark:text-slate-300 mb-2">Divisão por Tamanho:</span>
              <div class="grid grid-cols-2 min-[360px]:grid-cols-3 gap-2">
                @for (entry of supp.sizeBreakdown; track entry.size) {
                  <div class="bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] p-3 rounded-2xl text-center">
                    <div class="text-[10px] text-slate-400 uppercase font-bold">{{ entry.size }}</div>
                    <div class="font-display text-lg font-extrabold text-orange-500 mt-0.5 tabular-nums">{{ entry.count }}</div>
                  </div>
                }
              </div>
            </div>
          </div>

          <div sheet-footer>
            <app-ui-button variant="emerald" size="md" icon="share-2" [fullWidth]="true" (clicked)="shareSupplierSummary(suppCamp, supp)">
              Compartilhar Resumo no WhatsApp
            </app-ui-button>
          </div>
        </app-ui-bottom-sheet>
      }

      <!-- Notify Arrived Pending Pickup List Bottom Sheet -->
      @if (arrivedNotices().length > 0) {
        <app-ui-bottom-sheet
          [title]="'Avisar Jovens (' + arrivedNotices().length + ')'"
          subtitle="Retirada Disponível"
          size="md"
          [zIndex]="60"
          (closed)="arrivedNotices.set([])"
        >
          <div class="space-y-2 text-xs">
            @for (item of arrivedNotices(); track item.order.id) {
              <div class="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] flex flex-col min-[360px]:flex-row min-[360px]:items-center justify-between gap-2.5">
                <div class="min-w-0 flex-1">
                  <div class="font-bold text-slate-900 dark:text-white break-words text-sm">{{ item.youth.name }}</div>
                  <div class="text-xs text-slate-400">{{ item.order.quantity }}x ({{ item.order.size }})</div>
                </div>
                <a
                  [href]="item.whatsappUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="px-4 py-2.5 bg-[#22C55E] hover:bg-emerald-600 text-white rounded-xl font-bold flex items-center justify-center gap-1.5 shrink-0 min-h-[48px] transition active:scale-95"
                >
                  <app-ui-icon name="message-circle" [size]="16" />
                  <span>Avisar</span>
                </a>
              </div>
            }
          </div>
        </app-ui-bottom-sheet>
      }

      <!-- Delete Campaign Confirmation Bottom Sheet -->
      @if (campaignToDelete()) {
        <app-ui-bottom-sheet
          title="Excluir campanha?"
          subtitle="Ação definitiva"
          size="sm"
          [zIndex]="70"
          (closed)="campaignToDelete.set(null)"
        >
          <div class="flex items-start gap-3">
            <div class="w-11 h-11 rounded-2xl bg-rose-500/15 text-[#EF4444] flex items-center justify-center shrink-0">
              <app-ui-icon name="alert-triangle" [size]="20" />
            </div>
            <p class="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              A campanha <strong class="text-slate-900 dark:text-white">{{ campaignToDelete()!.name }}</strong> e todos os pedidos vinculados serão removidos definitivamente.
            </p>
          </div>

          <div sheet-footer class="flex gap-3">
            <app-ui-button variant="secondary" size="md" [fullWidth]="true" (clicked)="campaignToDelete.set(null)">
              Cancelar
            </app-ui-button>
            <app-ui-button variant="danger" size="md" [fullWidth]="true" icon="trash-2" (clicked)="confirmDeleteCampaign()">
              Excluir
            </app-ui-button>
          </div>
        </app-ui-bottom-sheet>
      }

      <!-- Delete Order Confirmation Bottom Sheet -->
      @if (orderToDelete()) {
        <app-ui-bottom-sheet
          title="Excluir pedido?"
          subtitle="Ação definitiva"
          size="sm"
          [zIndex]="70"
          (closed)="orderToDelete.set(null)"
        >
          <div class="flex items-start gap-3">
            <div class="w-11 h-11 rounded-2xl bg-rose-500/15 text-[#EF4444] flex items-center justify-center shrink-0">
              <app-ui-icon name="alert-triangle" [size]="20" />
            </div>
            <p class="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Deseja excluir este pedido definitivamente?
            </p>
          </div>

          <div sheet-footer class="flex gap-3">
            <app-ui-button variant="secondary" size="md" [fullWidth]="true" (clicked)="orderToDelete.set(null)">
              Cancelar
            </app-ui-button>
            <app-ui-button variant="danger" size="md" [fullWidth]="true" icon="trash-2" (clicked)="confirmDeleteOrder()">
              Excluir
            </app-ui-button>
          </div>
        </app-ui-bottom-sheet>
      }

      <!-- Share Text Fallback Bottom Sheet -->
      @if (shareTextModal()) {
        <app-ui-bottom-sheet
          title="Resumo para Fornecedor"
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
export class PedidosComponent {
  private liderService = inject(LiderJovemService);
  private supabaseService = inject(SupabaseService);
  private toastService = inject(ToastService);

  canEdit = computed(() => this.supabaseService.userRole() !== 'viewer');
  isAdmin = computed(() => this.supabaseService.userRole() === 'admin');

  campaigns = this.liderService.campaigns;
  orders = this.liderService.orders;
  youths = this.liderService.youths;
  activeYouths = this.liderService.activeYouths;
  pixSettings = this.liderService.pixSettings;

  filterTab = signal<'todas' | 'pendentes' | 'retirada'>('todas');
  selectedCampaign = signal<OrderCampaign | null>(null);
  supplierModalCampaign = signal<OrderCampaign | null>(null);

  showCampaignModal = signal(false);
  editingCampaignId = signal<string | null>(null);
  campaignToDelete = signal<OrderCampaign | null>(null);

  showOrderModal = signal(false);
  editingOrderId = signal<string | null>(null);
  orderToDelete = signal<YouthOrder | null>(null);

  arrivedNotices = signal<PendingPickupNotice[]>([]);
  shareTextModal = signal<string | null>(null);
  saving = signal(false);

  campaignForm = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    type: new FormControl<CampaignType>('camiseta', { nonNullable: true }),
    unitPrice: new FormControl(45, { nonNullable: true, validators: [Validators.required, Validators.min(0.01)] }),
    deadline: new FormControl(new Date().toISOString().split('T')[0], { nonNullable: true, validators: [Validators.required] }),
    deliveryDate: new FormControl(new Date().toISOString().split('T')[0], { nonNullable: true, validators: [Validators.required] }),
    status: new FormControl<CampaignStatus>('aberta', { nonNullable: true }),
    photoUrl: new FormControl('', { nonNullable: true })
  });

  orderForm = new FormGroup({
    youthId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    size: new FormControl('M', { nonNullable: true }),
    quantity: new FormControl(1, { nonNullable: true, validators: [Validators.required, Validators.min(1)] }),
    notes: new FormControl('', { nonNullable: true }),
    paidAmount: new FormControl(0, { nonNullable: true, validators: [Validators.min(0)] }),
    pickedUp: new FormControl(false, { nonNullable: true })
  });

  orderSelectableYouths = computed(() => {
    const active = this.activeYouths();
    const currentYouthId = this.orderForm.controls.youthId.value;
    if (currentYouthId && !active.some(y => y.id === currentYouthId)) {
      const archived = this.youths().find(y => y.id === currentYouthId);
      if (archived) return [archived, ...active];
    }
    return active;
  });

  getStatusLabel(status: CampaignStatus): string {
    switch (status) {
      case 'aberta': return 'Aberta';
      case 'fechada': return 'Fechada';
      case 'producao': return 'Em Produção';
      case 'entregue': return 'Entregue';
    }
  }

  getYouth(youthId: string) {
    return this.youths().find(y => y.id === youthId);
  }

  getCampaignOrders(campaignId: string) {
    const list = this.orders().filter(o => o.campaignId === campaignId);
    const tab = this.filterTab();
    if (tab === 'pendentes') {
      return list.filter(o => {
        const camp = this.campaigns().find(c => c.id === campaignId);
        const cost = camp ? camp.unitPrice * o.quantity : 0;
        return o.paidAmount < cost;
      });
    }
    if (tab === 'retirada') {
      return list.filter(o => !o.pickedUp);
    }
    return list;
  }

  getCampaignStats(campaignId: string) {
    const list = this.orders().filter(o => o.campaignId === campaignId);
    const camp = this.campaigns().find(c => c.id === campaignId);
    const unitPrice = camp ? camp.unitPrice : 0;

    const totalOrders = list.length;
    let totalPieces = 0;
    let paidCount = 0;
    let pickedUpCount = 0;

    for (const o of list) {
      totalPieces += o.quantity;
      const cost = unitPrice * o.quantity;
      if (o.paidAmount >= cost && cost > 0) {
        paidCount++;
      }
      if (o.pickedUp) {
        pickedUpCount++;
      }
    }

    const percentPaid = totalOrders > 0 ? Math.round((paidCount / totalOrders) * 100) : 0;
    const percentPickedUp = totalOrders > 0 ? Math.round((pickedUpCount / totalOrders) * 100) : 0;

    return { totalOrders, totalPieces, percentPaid, percentPickedUp };
  }

  openNewCampaignModal() {
    if (!this.canEdit()) return;
    this.editingCampaignId.set(null);
    const today = new Date().toISOString().split('T')[0];
    this.campaignForm.reset({
      name: '',
      type: 'camiseta',
      unitPrice: 45,
      deadline: today,
      deliveryDate: today,
      status: 'aberta',
      photoUrl: ''
    });
    this.showCampaignModal.set(true);
  }

  openEditCampaignModal(camp: OrderCampaign) {
    if (!this.canEdit()) return;
    this.editingCampaignId.set(camp.id);
    this.campaignForm.reset({
      name: camp.name,
      type: camp.type,
      unitPrice: camp.unitPrice,
      deadline: camp.deadline,
      deliveryDate: camp.deliveryDate,
      status: camp.status,
      photoUrl: camp.photoUrl || ''
    });
    this.showCampaignModal.set(true);
  }

  closeCampaignModal() {
    this.showCampaignModal.set(false);
    this.editingCampaignId.set(null);
  }

  async saveCampaign() {
    if (this.campaignForm.invalid) {
      this.toastService.error('Preencha o nome e o valor unitário.');
      return;
    }
    const v = this.campaignForm.getRawValue();
    this.saving.set(true);
    try {
      const editId = this.editingCampaignId();
      if (editId) {
        await this.liderService.updateCampaign(editId, {
          name: v.name,
          type: v.type,
          unitPrice: Number(v.unitPrice),
          deadline: v.deadline,
          deliveryDate: v.deliveryDate,
          status: v.status,
          photoUrl: v.photoUrl
        });
        const refreshed = this.campaigns().find(c => c.id === editId);
        if (refreshed && this.selectedCampaign()?.id === editId) {
          this.selectedCampaign.set(refreshed);
        }
        this.closeCampaignModal();
        this.toastService.success('Cadastro atualizado');
      } else {
        await this.liderService.addCampaign({
          name: v.name,
          type: v.type,
          unitPrice: Number(v.unitPrice),
          deadline: v.deadline,
          deliveryDate: v.deliveryDate,
          photoUrl: v.photoUrl.trim() || undefined,
          status: 'aberta'
        });
        this.closeCampaignModal();
        this.toastService.success('Campanha criada!');
      }
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.toastService.error(err.message || 'Erro ao salvar campanha.');
    } finally {
      this.saving.set(false);
    }
  }

  async onStatusChange(campaignId: string, event: Event) {
    if (!this.canEdit()) return;
    const status = (event.target as HTMLSelectElement).value as CampaignStatus;
    try {
      await this.liderService.updateCampaignStatus(campaignId, status);
      const refreshed = this.campaigns().find(c => c.id === campaignId);
      if (refreshed && this.selectedCampaign()?.id === campaignId) {
        this.selectedCampaign.set(refreshed);
      }
      this.toastService.success('Status da campanha atualizado!');
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.toastService.error(err.message || 'Erro ao atualizar status.');
    }
  }

  askDeleteCampaign(camp: OrderCampaign) {
    if (!this.isAdmin()) return;
    this.campaignToDelete.set(camp);
  }

  async confirmDeleteCampaign() {
    const camp = this.campaignToDelete();
    if (!camp || !this.isAdmin()) return;
    try {
      await this.liderService.deleteCampaign(camp.id);
      if (this.selectedCampaign()?.id === camp.id) {
        this.selectedCampaign.set(null);
      }
      this.campaignToDelete.set(null);
      this.toastService.success('Campanha excluída!');
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.toastService.error(err.message || 'Erro ao excluir campanha.');
    }
  }

  openCampaignDetail(camp: OrderCampaign) {
    this.selectedCampaign.set(camp);
  }

  openAddOrderModal(camp: OrderCampaign) {
    if (!this.canEdit()) return;
    if (camp.status === 'entregue') {
      this.toastService.info('Esta campanha já foi marcada como entregue.');
      return;
    }
    this.editingOrderId.set(null);
    this.orderForm.reset({
      youthId: '',
      size: 'M',
      quantity: 1,
      notes: '',
      paidAmount: 0,
      pickedUp: false
    });
    this.showOrderModal.set(true);
  }

  openEditOrderModal(_camp: OrderCampaign, ord: YouthOrder) {
    if (!this.canEdit()) return;
    this.editingOrderId.set(ord.id);
    this.orderForm.reset({
      youthId: ord.youthId,
      size: ord.size,
      quantity: ord.quantity,
      notes: ord.notes || '',
      paidAmount: ord.paidAmount,
      pickedUp: ord.pickedUp
    });
    this.showOrderModal.set(true);
  }

  closeOrderModal() {
    this.showOrderModal.set(false);
    this.editingOrderId.set(null);
  }

  async saveOrder() {
    const camp = this.selectedCampaign();
    if (!camp || this.orderForm.invalid) {
      this.toastService.error('Selecione o jovem e informe a quantidade.');
      return;
    }
    const v = this.orderForm.getRawValue();
    this.saving.set(true);
    try {
      const editId = this.editingOrderId();
      if (editId) {
        await this.liderService.updateOrder(editId, {
          youthId: v.youthId,
          size: v.size,
          quantity: Number(v.quantity),
          notes: v.notes,
          paidAmount: Math.max(0, Number(v.paidAmount) || 0),
          pickedUp: v.pickedUp
        });
        this.closeOrderModal();
        this.toastService.success('Cadastro atualizado');
      } else {
        await this.liderService.addOrder({
          campaignId: camp.id,
          youthId: v.youthId,
          size: v.size,
          quantity: Number(v.quantity),
          notes: v.notes
        });
        this.closeOrderModal();
        this.toastService.success('Pedido adicionado!');
      }
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.toastService.error(err.message || 'Erro ao salvar pedido.');
    } finally {
      this.saving.set(false);
    }
  }

  async quickPayOrder(camp: OrderCampaign, ord: YouthOrder) {
    if (!this.canEdit()) return;
    const totalCost = camp.unitPrice * ord.quantity;
    try {
      await this.liderService.updateOrderPayment(ord.id, totalCost);
      this.toastService.success('Pedido quitado!');
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.toastService.error(err.message || 'Erro ao quitar pedido.');
    }
  }

  async togglePickup(orderId: string) {
    if (!this.canEdit()) return;
    try {
      await this.liderService.toggleOrderPickup(orderId);
      this.toastService.success('Status de retirada atualizado!');
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.toastService.error(err.message || 'Erro ao atualizar retirada.');
    }
  }

  askDeleteOrder(ord: YouthOrder) {
    if (!this.isAdmin()) return;
    this.orderToDelete.set(ord);
  }

  async confirmDeleteOrder() {
    const ord = this.orderToDelete();
    if (!ord || !this.isAdmin()) return;
    try {
      await this.liderService.deleteOrder(ord.id);
      this.orderToDelete.set(null);
      this.toastService.success('Pedido excluído!');
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.toastService.error(err.message || 'Erro ao excluir pedido.');
    }
  }

  getWhatsAppOrderLink(camp: OrderCampaign, youth: Youth, ord: YouthOrder, totalCost: number): string {
    const firstName = youth.name.split(' ')[0];
    const due = Math.max(0, totalCost - ord.paidAmount);
    const pix = this.pixSettings().pixKey;
    const receiver = this.pixSettings().receiverName;
    const msg = `Oi, ${firstName}! Seu pedido de *${camp.name}* (tamanho ${ord.size}, qtd: ${ord.quantity}) está com R$ ${due.toFixed(2)} pendente. Chave Pix (${receiver}): \`${pix}\`. Pix copia e cola. Deus abençoe! 🙏`;
    const cleanNum = normalizeWhatsAppDigits(youth.whatsapp);
    return `https://wa.me/55${cleanNum}?text=${encodeURIComponent(msg)}`;
  }

  openSupplierModal(camp: OrderCampaign) {
    this.supplierModalCampaign.set(camp);
  }

  getSupplierSummary(campaignId: string): SupplierSummary {
    const list = this.orders().filter(o => o.campaignId === campaignId);
    const camp = this.campaigns().find(c => c.id === campaignId);
    const unitPrice = camp ? camp.unitPrice : 0;

    let totalPieces = 0;
    let totalCost = 0;
    let totalCollected = 0;
    const sizeMap: Record<string, number> = {};

    for (const ord of list) {
      totalPieces += ord.quantity;
      const cost = unitPrice * ord.quantity;
      totalCost += cost;
      totalCollected += ord.paidAmount;

      const sz = ord.size || 'Único';
      sizeMap[sz] = (sizeMap[sz] || 0) + ord.quantity;
    }

    const sizeBreakdown = Object.keys(sizeMap).map(size => ({ size, count: sizeMap[size] }));
    const totalPending = Math.max(0, totalCost - totalCollected);

    return { totalPieces, totalCost, totalCollected, totalPending, sizeBreakdown };
  }

  async shareSupplierSummary(camp: OrderCampaign, supp: SupplierSummary) {
    const breakdownText = supp.sizeBreakdown.map(b => `• ${b.size}: ${b.count} pçs`).join('\n');
    const msg = `📦 *Resumo para Fornecedor - ${camp.name}*\n\n${breakdownText}\n\n*Total de Peças:* ${supp.totalPieces}\n*Custo Total:* R$ ${supp.totalCost.toFixed(2)}\n\nObrigado!`;
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(msg);
        this.toastService.success('Resumo copiado! Cole para o fornecedor no WhatsApp.');
        return;
      } catch {
        // Fallback modal
      }
    }
    this.shareTextModal.set(msg);
  }

  notifyArrived(camp: OrderCampaign) {
    const list = this.orders().filter(o => o.campaignId === camp.id && !o.pickedUp);
    const notices: PendingPickupNotice[] = [];
    for (const ord of list) {
      const youth = this.getYouth(ord.youthId);
      if (youth) {
        const firstName = youth.name.split(' ')[0];
        const msg = `Oi, ${firstName}! Seu pedido de *${camp.name}* (${ord.quantity}x, tamanho ${ord.size}) já chegou e está disponível para retirada! 🎉`;
        const cleanNum = normalizeWhatsAppDigits(youth.whatsapp);
        notices.push({
          youth,
          order: ord,
          whatsappUrl: `https://wa.me/55${cleanNum}?text=${encodeURIComponent(msg)}`
        });
      }
    }
    if (notices.length === 0) {
      this.toastService.info('Todos os pedidos desta campanha já foram retirados!');
      return;
    }
    this.arrivedNotices.set(notices);
  }
}
