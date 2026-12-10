import { ChangeDetectionStrategy, Component, computed, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SupabaseService } from './services/supabase.service';
import { LiderJovemService } from './services/lider-jovem.service';
import { ToastService } from './services/toast.service';
import { AuthComponent } from './components/auth/auth';
import { Home } from './components/home/home';
import { YouthComponent } from './components/youth/youth';
import { AttendanceComponent } from './components/attendance/attendance';
import { FinanceComponent } from './components/finance/finance';
import { PedidosComponent } from './components/pedidos/pedidos';
import { MoreComponent, MoreSubTab } from './components/more/more';
import { AlertsComponent } from './components/alerts/alerts';
import { UiIcon } from './ui/ui-icon';
import { UiToast } from './ui/ui-toast';
import { UiSkeleton } from './ui/ui-skeleton';
import { UiLogo } from './ui/ui-logo';
import { PublicRsvpComponent } from './components/public-rsvp/public-rsvp';

export type AppTab = 'inicio' | 'jovens' | 'chamada' | 'financeiro' | 'pedidos' | 'alertas' | 'mais';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-root',
  imports: [
    CommonModule,
    AuthComponent,
    Home,
    YouthComponent,
    AttendanceComponent,
    FinanceComponent,
    PedidosComponent,
    AlertsComponent,
    MoreComponent,
    UiIcon,
    UiToast,
    UiSkeleton,
    UiLogo,
    PublicRsvpComponent
  ],
  templateUrl: './app.html',
  styleUrl: './app.css',
  host: {
    '(window:scroll)': 'onWindowScroll()',
    '(window:hashchange)': 'onHashOrUrlChange()',
    '(window:popstate)': 'onHashOrUrlChange()',
    '(document:keydown.escape)': 'closeQuickMenu()'
  }
})
export class App implements OnInit, OnDestroy {
  supabaseService = inject(SupabaseService);
  liderService = inject(LiderJovemService);
  toastService = inject(ToastService);

  currentTab = signal<AppTab>('inicio');
  requestedMoreSubTab = signal<{ tab: MoreSubTab; seq: number } | null>(null);
  private subTabSeq = 0;
  showQuickMenu = signal(false);
  isScrolled = signal(false);
  publicConfirmToken = signal<string | null>(this.extractPublicConfirmToken());

  isDarkActive = computed(() => {
    const mode = this.liderService.themeMode();
    if (mode === 'escuro') return true;
    if (mode === 'claro') return false;
    return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  private navigationListener = (e: Event) => {
    const detail = (e as CustomEvent).detail;
    if (['inicio', 'jovens', 'chamada', 'financeiro', 'pedidos', 'alertas', 'mais'].includes(detail)) {
      this.currentTab.set(detail as AppTab);
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  };

  private moreSubTabListener = (e: Event) => {
    const detail = (e as CustomEvent).detail as MoreSubTab;
    if (['eventos', 'diretoria', 'dinamicas', 'aniversariantes', 'painel', 'ajustes', 'equipe', 'conta'].includes(detail)) {
      this.subTabSeq += 1;
      this.requestedMoreSubTab.set({ tab: detail, seq: this.subTabSeq });
      this.currentTab.set('mais');
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  };

  private extractPublicConfirmToken(): string | null {
    if (typeof window === 'undefined') return null;
    const hash = window.location.hash || '';
    const match = hash.match(/^#\/?confirmar\/([^/?#]+)/i);
    if (match?.[1]) {
      try {
        return decodeURIComponent(match[1].trim());
      } catch {
        return match[1].trim();
      }
    }
    return null;
  }

  onHashOrUrlChange() {
    this.publicConfirmToken.set(this.extractPublicConfirmToken());
  }

  ngOnInit() {
    this.onHashOrUrlChange();
    if (typeof window !== 'undefined') {
      window.addEventListener('navigate-tab', this.navigationListener as EventListener);
      window.addEventListener('navigate-more-subtab', this.moreSubTabListener as EventListener);
    }
  }

  ngOnDestroy() {
    if (typeof window !== 'undefined') {
      window.removeEventListener('navigate-tab', this.navigationListener as EventListener);
      window.removeEventListener('navigate-more-subtab', this.moreSubTabListener as EventListener);
    }
  }

  onWindowScroll() {
    if (typeof window !== 'undefined') {
      this.isScrolled.set(window.scrollY > 18);
    }
  }

  selectTab(tab: AppTab) {
    this.showQuickMenu.set(false);
    this.currentTab.set(tab);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  toggleQuickMenu() {
    this.showQuickMenu.update(v => !v);
  }

  closeQuickMenu() {
    this.showQuickMenu.set(false);
  }

  toggleTheme() {
    this.liderService.setThemeMode(this.isDarkActive() ? 'claro' : 'escuro');
  }

  quickAction(tab: AppTab) {
    this.currentTab.set(tab);
    this.showQuickMenu.set(false);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  quickMoreAction(subTab: MoreSubTab, openNewDynamic = false) {
    this.subTabSeq += 1;
    this.requestedMoreSubTab.set({ tab: subTab, seq: this.subTabSeq });
    this.currentTab.set('mais');
    this.showQuickMenu.set(false);
    if (openNewDynamic && typeof window !== 'undefined') {
      setTimeout(() => {
        window.dispatchEvent(new CustomEvent('open-new-dynamic'));
      }, 60);
    }
  }
}
