import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { LiderJovemService } from '../../services/lider-jovem.service';
import { ToastService } from '../../services/toast.service';
import { UiIcon } from '../../ui/ui-icon';
import { UiButton } from '../../ui/ui-button';
import { UiBottomSheet } from '../../ui/ui-bottom-sheet';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-painel',
  imports: [CommonModule, ReactiveFormsModule, UiIcon, UiButton, UiBottomSheet],
  template: `
    <div class="space-y-5 min-w-0">
      <!-- Header & Period Filter -->
      <div class="flex items-start sm:items-center justify-between gap-3 flex-wrap min-w-0">
        <div class="min-w-0">
          <span class="text-xs uppercase tracking-wider text-violet-500 font-bold">
            Análises & Métricas
          </span>
          <h2 class="font-display text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Painel Gerencial
          </h2>
        </div>

        <select
          [formControl]="periodControl"
          aria-label="Período de análise"
          class="w-full min-[360px]:w-auto min-h-[48px] px-4 py-2.5 bg-white dark:bg-[#131A2E] border border-slate-200/80 dark:border-white/[0.06] rounded-2xl text-base font-semibold text-slate-900 dark:text-white shadow-[var(--lj-shadow-sm)] focus:outline-none focus:border-violet-500"
        >
          <option value="30d">Últimos 30 dias</option>
          <option value="3m">Últimos 3 meses</option>
          <option value="1y">Este Ano</option>
        </select>
      </div>

      <!-- Action Button: Share Report -->
      <app-ui-button variant="emerald" size="lg" icon="share-2" [fullWidth]="true" (clicked)="shareReport()">
        Compartilhar Relatório Geral no WhatsApp
      </app-ui-button>

      <!-- Thermometer Summary Card -->
      <div class="lj-card p-5 space-y-4">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2.5">
            <span class="w-9 h-9 rounded-2xl bg-violet-500/12 text-violet-500 flex items-center justify-center">
              <app-ui-icon name="flame" [size]="18" />
            </span>
            <h3 class="font-display font-bold text-slate-900 dark:text-white text-base">Termômetro de Cuidado</h3>
          </div>
          <span class="text-xs font-semibold text-slate-400 tabular-nums">{{ activeYouths().length }} jovens ativos</span>
        </div>

        <div class="grid grid-cols-1 min-[340px]:grid-cols-3 gap-2.5 text-center">
          <div class="bg-[#22C55E]/10 p-3.5 sm:p-4 rounded-2xl border border-[#22C55E]/25 min-w-0">
            <div class="font-display text-3xl font-extrabold text-[#22C55E] tabular-nums">{{ thermometerCounts().verde }}</div>
            <div class="text-xs font-bold text-emerald-700 dark:text-emerald-300 mt-1 break-words leading-snug">Verdes (Ativos)</div>
          </div>
          <div class="bg-[#F59E0B]/10 p-3.5 sm:p-4 rounded-2xl border border-[#F59E0B]/25 min-w-0">
            <div class="font-display text-3xl font-extrabold text-[#F59E0B] tabular-nums">{{ thermometerCounts().amarelo }}</div>
            <div class="text-xs font-bold text-amber-700 dark:text-amber-300 mt-1 break-words leading-snug">Amarelos (Alerta)</div>
          </div>
          <div class="bg-[#EF4444]/10 p-3.5 sm:p-4 rounded-2xl border border-[#EF4444]/25 min-w-0">
            <div class="font-display text-3xl font-extrabold text-[#EF4444] tabular-nums">{{ thermometerCounts().vermelho }}</div>
            <div class="text-xs font-bold text-rose-700 dark:text-rose-300 mt-1 break-words leading-snug">Vermelhos (Risco)</div>
          </div>
        </div>
      </div>

      <!-- Financial Dashboard Summary -->
      <div class="lj-card p-5 space-y-4">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2.5">
            <span class="w-9 h-9 rounded-2xl bg-[#22C55E]/12 text-[#22C55E] flex items-center justify-center">
              <app-ui-icon name="wallet" [size]="18" />
            </span>
            <h3 class="font-display font-bold text-slate-900 dark:text-white text-base">Fluxo de Caixa & Tesouraria</h3>
          </div>
          <span class="text-xs font-extrabold text-[#E8B84A] tabular-nums">
            Saldo: {{ finSummary().saldoGeral | currency:'BRL':'symbol':'1.2-2' }}
          </span>
        </div>

        <div class="grid grid-cols-1 min-[360px]:grid-cols-2 gap-3 text-sm">
          <div class="p-4 bg-slate-50 dark:bg-white/[0.03] border border-slate-100 dark:border-white/[0.04] rounded-2xl space-y-1 min-w-0">
            <span class="text-slate-500 dark:text-slate-400 font-medium text-xs">Total de Entradas</span>
            <div class="font-display text-xl font-extrabold text-[#22C55E] tabular-nums">
              {{ finSummary().totalEntradas | currency:'BRL':'symbol':'1.2-2' }}
            </div>
          </div>
          <div class="p-4 bg-slate-50 dark:bg-white/[0.03] border border-slate-100 dark:border-white/[0.04] rounded-2xl space-y-1 min-w-0">
            <span class="text-slate-500 dark:text-slate-400 font-medium text-xs">Total de Saídas</span>
            <div class="font-display text-xl font-extrabold text-[#EF4444] tabular-nums">
              {{ finSummary().totalSaidas | currency:'BRL':'symbol':'1.2-2' }}
            </div>
          </div>
        </div>
      </div>

      <!-- Orders Dashboard Summary -->
      <div class="lj-card p-5 space-y-4">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2.5">
            <span class="w-9 h-9 rounded-2xl bg-orange-500/12 text-orange-500 flex items-center justify-center">
              <app-ui-icon name="shopping-bag" [size]="18" />
            </span>
            <h3 class="font-display font-bold text-slate-900 dark:text-white text-base">Campanhas de Pedidos</h3>
          </div>
          <span class="text-xs font-semibold text-slate-400 tabular-nums">{{ campaigns().length }} campanhas</span>
        </div>

        <div class="space-y-3">
          @if (campaigns().length === 0) {
            <p class="text-xs text-slate-400 text-center py-4">Nenhuma campanha cadastrada.</p>
          } @else {
            @for (camp of campaigns(); track camp.id) {
              @let stats = getCampStats(camp.id);
              <div class="p-3.5 bg-slate-50 dark:bg-white/[0.03] border border-slate-100 dark:border-white/[0.04] rounded-2xl space-y-2.5 text-xs">
                <div class="flex justify-between items-start gap-2 font-bold text-slate-900 dark:text-white">
                  <span class="break-words min-w-0 flex-1">{{ camp.name }}</span>
                  <span class="tabular-nums shrink-0">{{ stats.totalPieces }} peças</span>
                </div>
                <div class="grid grid-cols-2 gap-3 tabular-nums">
                  <div class="space-y-1">
                    <span class="text-[11px] text-slate-500 dark:text-slate-400 font-semibold">Pago: {{ stats.percentPaid }}%</span>
                    <div class="w-full bg-slate-200 dark:bg-white/[0.08] h-2 rounded-full overflow-hidden">
                      <div class="bg-[#22C55E] h-full rounded-full transition-all" [style.width.%]="stats.percentPaid"></div>
                    </div>
                  </div>
                  <div class="space-y-1">
                    <span class="text-[11px] text-slate-500 dark:text-slate-400 font-semibold">Retirado: {{ stats.percentPickedUp }}%</span>
                    <div class="w-full bg-slate-200 dark:bg-white/[0.08] h-2 rounded-full overflow-hidden">
                      <div class="bg-orange-500 h-full rounded-full transition-all" [style.width.%]="stats.percentPickedUp"></div>
                    </div>
                  </div>
                </div>
              </div>
            }
          }
        </div>
      </div>

      <!-- Share Text Fallback Bottom Sheet -->
      @if (shareTextModal()) {
        <app-ui-bottom-sheet
          title="Relatório Gerencial"
          subtitle="Compartilhar"
          size="md"
          [zIndex]="70"
          (closed)="shareTextModal.set(null)"
        >
          <textarea
            readonly
            rows="6"
            [value]="shareTextModal()!"
            class="w-full p-3.5 bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.06] rounded-2xl text-base text-slate-900 dark:text-white leading-relaxed"
          ></textarea>

          <div sheet-footer>
            <app-ui-button variant="emerald" size="md" [fullWidth]="true" (clicked)="shareTextModal.set(null)">
              Fechar
            </app-ui-button>
          </div>
        </app-ui-bottom-sheet>
      }
    </div>
  `,
})
export class PainelComponent {
  private liderService = inject(LiderJovemService);
  private toastService = inject(ToastService);

  activeYouths = this.liderService.activeYouths;
  campaigns = this.liderService.campaigns;
  orders = this.liderService.orders;
  finSummary = this.liderService.getFinancialSummary;

  periodControl = new FormControl<'30d' | '3m' | '1y'>('30d', { nonNullable: true });
  shareTextModal = signal<string | null>(null);

  thermometerCounts = computed(() => {
    const map = this.liderService.getCarsStatusMap();
    let verde = 0;
    let amarelo = 0;
    let vermelho = 0;

    for (const id of Object.keys(map)) {
      const st = map[id];
      if (st === 'verde') verde++;
      else if (st === 'amarelo') amarelo++;
      else if (st === 'vermelho') vermelho++;
    }
    return { verde, amarelo, vermelho };
  });

  getCampStats(campaignId: string) {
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
      if (o.paidAmount >= cost && cost > 0) paidCount++;
      if (o.pickedUp) pickedUpCount++;
    }

    const percentPaid = totalOrders > 0 ? Math.round((paidCount / totalOrders) * 100) : 0;
    const percentPickedUp = totalOrders > 0 ? Math.round((pickedUpCount / totalOrders) * 100) : 0;

    return { totalPieces, percentPaid, percentPickedUp };
  }

  async shareReport() {
    const tCounts = this.thermometerCounts();
    const fin = this.finSummary();
    const msg = `📊 *Relatório Gerencial - CuidaJovem*\n\n🌡️ *Termômetro:* ${tCounts.verde} Ativos | ${tCounts.amarelo} Alerta | ${tCounts.vermelho} Risco\n\n💰 *Caixa:* Entradas R$ ${fin.totalEntradas.toFixed(2)} | Saídas R$ ${fin.totalSaidas.toFixed(2)} | Saldo R$ ${fin.saldoGeral.toFixed(2)}\n\nDeus abençoe nosso grupo! 🙌`;
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(msg);
        this.toastService.success('Relatório geral copiado! Cole no WhatsApp.');
        return;
      } catch {
        // Fallback modal
      }
    }
    this.shareTextModal.set(msg);
  }
}
