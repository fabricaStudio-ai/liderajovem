import { ChangeDetectionStrategy, Component, effect, inject, input, OnDestroy, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { LiderJovemService, ThemeMode } from '../../services/lider-jovem.service';
import { SupabaseService } from '../../services/supabase.service';
import { ToastService } from '../../services/toast.service';
import { PainelComponent } from '../painel/painel';
import { DiretoriaComponent } from '../diretoria/diretoria';
import { DinamicasComponent } from '../dinamicas/dinamicas';
import { BirthdaysComponent } from '../birthdays/birthdays';
import { EventosComponent } from '../eventos/eventos';
import { UiIcon, UiIconName } from '../../ui/ui-icon';
import { UiAvatar } from '../../ui/ui-avatar';
import { UiButton } from '../../ui/ui-button';
import { UiLogo } from '../../ui/ui-logo';

export type MoreSubTab = 'hub' | 'eventos' | 'diretoria' | 'dinamicas' | 'aniversariantes' | 'painel' | 'ajustes' | 'equipe' | 'conta';

interface MoreNavItem {
  id: Exclude<MoreSubTab, 'hub'>;
  label: string;
  description: string;
  icon: UiIconName;
  badgeBgClass: string;
}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-more',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    PainelComponent,
    DiretoriaComponent,
    DinamicasComponent,
    BirthdaysComponent,
    EventosComponent,
    UiIcon,
    UiAvatar,
    UiButton,
    UiLogo
  ],
  template: `
    <div class="max-w-5xl mx-auto px-3.5 sm:px-6 pt-3 pb-8 space-y-5 min-w-0">
      @if (subTab() === 'hub') {
        <!-- Hub Landing Grid -->
        <div class="space-y-4">
          <div class="space-y-1">
            <span class="text-xs uppercase tracking-wider text-[#6D5DFB] dark:text-indigo-400 font-bold">
              Central de Recursos
            </span>
            <h1 class="font-display text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Mais opções
            </h1>
            <p class="text-sm text-slate-600 dark:text-slate-400">
              Toque no que você deseja abrir agora
            </p>
          </div>

          <div class="grid grid-cols-2 min-[400px]:grid-cols-3 gap-3">
            @for (item of navItems; track item.id) {
              <button
                type="button"
                (click)="openSubTab(item.id)"
                class="lj-card p-4 flex flex-col items-center justify-center text-center gap-2.5 min-h-[124px] hover:-translate-y-0.5 active:scale-[0.97] transition duration-150 cursor-pointer"
              >
                <div class="w-13 h-13 rounded-2xl flex items-center justify-center shrink-0" [class]="item.badgeBgClass">
                  <app-ui-icon [name]="item.icon" [size]="24" />
                </div>
                <div class="space-y-0.5 min-w-0 w-full">
                  <span class="block text-sm font-bold text-slate-900 dark:text-white break-words leading-snug">
                    {{ item.label }}
                  </span>
                  <span class="block text-xs text-slate-500 dark:text-slate-400 break-words leading-tight">
                    {{ item.description }}
                  </span>
                </div>
              </button>
            }

            <!-- Pedidos shortcut tile -->
            <button
              type="button"
              (click)="navigateToModule('pedidos')"
              class="lj-card p-4 flex flex-col items-center justify-center text-center gap-2.5 min-h-[124px] hover:-translate-y-0.5 active:scale-[0.97] transition duration-150 cursor-pointer"
            >
              <div class="w-13 h-13 rounded-2xl bg-orange-500/15 text-orange-600 dark:text-orange-300 flex items-center justify-center shrink-0">
                <app-ui-icon name="shopping-bag" [size]="24" />
              </div>
              <div class="space-y-0.5 min-w-0 w-full">
                <span class="block text-sm font-bold text-slate-900 dark:text-white break-words leading-snug">
                  Pedidos
                </span>
                <span class="block text-xs text-slate-500 dark:text-slate-400 break-words leading-tight">
                  Camisetas e itens
                </span>
              </div>
            </button>
          </div>
        </div>
      } @else {
        <!-- Inner Module Bar with Clear Back Button -->
        <div class="flex items-center gap-3 min-w-0">
          <button
            type="button"
            (click)="backToHub()"
            class="inline-flex items-center gap-2 px-3.5 min-h-[48px] rounded-2xl bg-white dark:bg-[#131A2E] border border-slate-200/80 dark:border-white/[0.08] text-slate-800 dark:text-slate-100 text-sm font-bold shadow-xs transition active:scale-95 cursor-pointer shrink-0"
          >
            <app-ui-icon name="arrow-left" [size]="18" />
            <span>Voltar</span>
          </button>
          <div class="min-w-0 flex-1">
            <span class="block text-xs font-semibold text-[#6D5DFB] dark:text-indigo-400">Mais opções</span>
            <h1 class="font-display text-xl font-extrabold text-slate-900 dark:text-white break-words leading-tight">
              {{ currentLabel() }}
            </h1>
          </div>
        </div>
      }

      <!-- Subtab: Eventos e Saídas -->
      @if (subTab() === 'eventos') {
        <app-eventos />
      }

      <!-- Subtab: Diretoria e Equipe -->
      @if (subTab() === 'diretoria') {
        <app-diretoria />
      }

      <!-- Subtab: Dinâmicas -->
      @if (subTab() === 'dinamicas') {
        <app-dinamicas />
      }

      <!-- Subtab: Aniversariantes -->
      @if (subTab() === 'aniversariantes') {
        <app-birthdays />
      }

      <!-- Subtab: Painel -->
      @if (subTab() === 'painel') {
        <app-painel />
      }

      <!-- Subtab: Configurações (Theme & Pix) -->
      @if (subTab() === 'ajustes') {
        <div class="space-y-5">
          <!-- Theme / Aparência Card -->
          <div class="lj-card p-4 sm:p-6 space-y-4">
            <div class="flex items-center gap-3">
              <div class="w-11 h-11 rounded-2xl bg-[#6D5DFB]/12 text-[#6D5DFB] dark:text-indigo-400 flex items-center justify-center shrink-0">
                <app-ui-icon name="sun-moon" [size]="20" />
              </div>
              <div class="min-w-0">
                <h2 class="font-display font-bold text-slate-900 dark:text-white text-base">Aparência e Tema</h2>
                <p class="text-sm text-slate-600 dark:text-slate-400 break-words">Escolha como o aplicativo aparece na tela</p>
              </div>
            </div>

            <div class="grid grid-cols-1 min-[340px]:grid-cols-3 gap-2 pt-1">
              <button
                type="button"
                (click)="changeTheme('claro')"
                [class.lj-gradient-primary]="themeMode() === 'claro'"
                [class.text-white]="themeMode() === 'claro'"
                [class.shadow-[0_6px_16px_rgba(109,93,251,0.28)]]="themeMode() === 'claro'"
                [class.bg-slate-100]="themeMode() !== 'claro'"
                [class.dark:bg-white/[0.04]]="themeMode() !== 'claro'"
                [class.text-slate-800]="themeMode() !== 'claro'"
                [class.dark:text-slate-200]="themeMode() !== 'claro'"
                class="min-h-[52px] py-3 px-2 rounded-2xl text-sm font-bold transition flex flex-col items-center justify-center gap-1.5 cursor-pointer active:scale-[0.97]"
              >
                <app-ui-icon name="sun" [size]="18" />
                <span>Claro</span>
              </button>

              <button
                type="button"
                (click)="changeTheme('escuro')"
                [class.lj-gradient-primary]="themeMode() === 'escuro'"
                [class.text-white]="themeMode() === 'escuro'"
                [class.shadow-[0_6px_16px_rgba(109,93,251,0.28)]]="themeMode() === 'escuro'"
                [class.bg-slate-100]="themeMode() !== 'escuro'"
                [class.dark:bg-white/[0.04]]="themeMode() !== 'escuro'"
                [class.text-slate-800]="themeMode() !== 'escuro'"
                [class.dark:text-slate-200]="themeMode() !== 'escuro'"
                class="min-h-[52px] py-3 px-2 rounded-2xl text-sm font-bold transition flex flex-col items-center justify-center gap-1.5 cursor-pointer active:scale-[0.97]"
              >
                <app-ui-icon name="moon" [size]="18" />
                <span>Escuro</span>
              </button>

              <button
                type="button"
                (click)="changeTheme('automatico')"
                [class.lj-gradient-primary]="themeMode() === 'automatico'"
                [class.text-white]="themeMode() === 'automatico'"
                [class.shadow-[0_6px_16px_rgba(109,93,251,0.28)]]="themeMode() === 'automatico'"
                [class.bg-slate-100]="themeMode() !== 'automatico'"
                [class.dark:bg-white/[0.04]]="themeMode() !== 'automatico'"
                [class.text-slate-800]="themeMode() !== 'automatico'"
                [class.dark:text-slate-200]="themeMode() !== 'automatico'"
                class="min-h-[52px] py-3 px-2 rounded-2xl text-sm font-bold transition flex flex-col items-center justify-center gap-1.5 cursor-pointer active:scale-[0.97]"
              >
                <app-ui-icon name="sun-moon" [size]="18" />
                <span>Automático</span>
              </button>
            </div>
          </div>

          <!-- Pix Config Card -->
          <div class="lj-card p-4 sm:p-6 space-y-4">
            <div class="flex items-center gap-3">
              <div class="w-11 h-11 rounded-2xl bg-[#E8B84A]/15 text-[#E8B84A] flex items-center justify-center shrink-0">
                <app-ui-icon name="qr-code" [size]="20" />
              </div>
              <div class="min-w-0">
                <h2 class="font-display font-bold text-slate-900 dark:text-white text-base">Chave Pix para Cobranças</h2>
                <p class="text-sm text-slate-600 dark:text-slate-400 break-words">Usada nas mensagens de cobrança pelo WhatsApp</p>
              </div>
            </div>

            <form [formGroup]="pixForm" (submit)="$event.preventDefault(); savePix()" class="space-y-3.5 pt-1">
              <div class="lj-field">
                <input
                  id="pixReceiver"
                  type="text"
                  formControlName="receiverName"
                  [readonly]="userRole() === 'viewer'"
                  placeholder=" "
                  class="lj-field-input"
                />
                <label for="pixReceiver" class="lj-field-label">Nome do Recebedor / Igreja</label>
              </div>

              <div class="lj-field">
                <input
                  id="pixKeyInput"
                  type="text"
                  formControlName="pixKey"
                  [readonly]="userRole() === 'viewer'"
                  placeholder=" "
                  class="lj-field-input font-mono"
                />
                <label for="pixKeyInput" class="lj-field-label">Chave Pix</label>
              </div>

              <div class="flex flex-col min-[360px]:flex-row gap-2 pt-1">
                @if (userRole() !== 'viewer') {
                  <app-ui-button
                    type="submit"
                    variant="primary"
                    size="md"
                    [fullWidth]="true"
                    [loading]="savingPix()"
                  >
                    Salvar Chave Pix
                  </app-ui-button>
                }
                <app-ui-button variant="secondary" size="md" icon="copy" (clicked)="copyPix()">
                  Copiar
                </app-ui-button>
              </div>
            </form>
          </div>

          @if (userRole() !== 'viewer') {
            <!-- Migration Card -->
            <div class="lj-card p-4 sm:p-6 space-y-4">
              <div class="flex items-center gap-3">
                <div class="w-11 h-11 rounded-2xl bg-[#22C55E]/12 text-[#22C55E] flex items-center justify-center shrink-0">
                  <app-ui-icon name="cloud-upload" [size]="20" />
                </div>
                <div class="min-w-0">
                  <h2 class="font-display font-bold text-slate-900 dark:text-white text-base">Migrar Dados</h2>
                  <p class="text-sm text-slate-600 dark:text-slate-400 break-words">Envie dados salvos no aparelho para a nuvem</p>
                </div>
              </div>
              <app-ui-button
                variant="emerald"
                size="md"
                icon="cloud-upload"
                [fullWidth]="true"
                [loading]="migrating()"
                (clicked)="migrateData()"
              >
                Importar dados para a nuvem
              </app-ui-button>
            </div>
          }

          <!-- Sobre o CuidaJovem -->
          <div class="lj-card p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <app-ui-logo variant="full" [size]="34" textSize="md" badge="soft" />
            <p class="text-sm text-slate-600 dark:text-slate-400 break-words">
              Cuidar de quem cuida: gestão de jovens, frequência, finanças e eventos.
            </p>
          </div>
        </div>
      }

      <!-- Subtab: Equipe & Convite -->
      @if (subTab() === 'equipe') {
        <div class="lj-card p-4 sm:p-6 space-y-5">
          <div class="flex items-center gap-3">
            <div class="w-11 h-11 rounded-2xl bg-[#3B82F6]/12 text-[#3B82F6] flex items-center justify-center shrink-0">
              <app-ui-icon name="users-round" [size]="20" />
            </div>
            <div class="min-w-0">
              <h2 class="font-display font-bold text-slate-900 dark:text-white text-base">Equipe e Convites</h2>
              <p class="text-sm text-slate-600 dark:text-slate-400 break-words">Compartilhe o código para novos líderes entrarem na igreja</p>
            </div>
          </div>

          <div class="p-5 bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] rounded-3xl space-y-3 text-center">
            <span class="text-sm font-medium text-slate-600 dark:text-slate-300 block">Código de Convite</span>
            <div class="font-display text-2xl sm:text-3xl font-extrabold font-mono tracking-widest text-[#6D5DFB] dark:text-indigo-400 select-all tabular-nums break-all">
              {{ currentOrg()?.invite_code || '---' }}
            </div>
            <div class="pt-1 flex justify-center">
              <app-ui-button variant="primary" size="md" icon="copy" [fullWidth]="true" (clicked)="copyInviteCode()">
                Copiar Código
              </app-ui-button>
            </div>
          </div>
        </div>
      }

      <!-- Subtab: Conta -->
      @if (subTab() === 'conta') {
        <div class="space-y-5">
          <!-- Profile Summary & Name Card -->
          <div class="lj-card p-4 sm:p-6 space-y-4">
            <div class="flex items-start gap-3.5 min-w-0">
              <app-ui-avatar [name]="leaderDisplayName()" size="xl" tone="gold" />
              <div class="min-w-0 flex-1 space-y-1">
                <h2 class="font-display font-bold text-slate-900 dark:text-white text-lg break-words leading-snug">{{ leaderDisplayName() }}</h2>
                <p class="text-sm text-slate-600 dark:text-slate-400 break-all">{{ currentUser()?.email }}</p>
                <div class="flex flex-wrap items-center gap-2 pt-1">
                  <span class="px-2.5 py-0.5 rounded-full bg-[#E8B84A]/20 text-amber-800 dark:text-[#E8B84A] font-bold text-xs uppercase tracking-wider">
                    {{ userRole() }}
                  </span>
                  @if (currentOrg()) {
                    <span class="text-xs text-slate-600 dark:text-slate-400 break-words">{{ currentOrg()?.name }}</span>
                  }
                </div>
              </div>
            </div>

            @if (accountMessage()) {
              <div class="p-3.5 bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 rounded-2xl text-sm font-semibold break-words">
                {{ accountMessage() }}
              </div>
            }
            @if (accountError()) {
              <div class="p-3.5 bg-rose-500/10 border border-rose-500/25 text-rose-700 dark:text-rose-300 rounded-2xl text-sm font-semibold break-words">
                {{ accountError() }}
              </div>
            }

            <form [formGroup]="profileForm" (submit)="$event.preventDefault(); saveLeaderName()" class="pt-3 border-t border-slate-100 dark:border-white/[0.06] flex flex-col gap-3">
              <div class="lj-field flex-1">
                <input
                  id="accountName"
                  type="text"
                  formControlName="fullName"
                  placeholder=" "
                  class="lj-field-input"
                />
                <label for="accountName" class="lj-field-label">Nome do líder</label>
              </div>
              <app-ui-button type="submit" variant="primary" size="md" [fullWidth]="true" [loading]="savingProfile()">
                Salvar Nome
              </app-ui-button>
            </form>
          </div>

          <!-- Change Password Card -->
          <div class="lj-card p-4 sm:p-6 space-y-4">
            <div class="flex items-center gap-3">
              <div class="w-11 h-11 rounded-2xl bg-[#6D5DFB]/12 text-[#6D5DFB] dark:text-indigo-400 flex items-center justify-center shrink-0">
                <app-ui-icon name="key" [size]="20" />
              </div>
              <div class="min-w-0">
                <h3 class="font-display font-bold text-slate-900 dark:text-white text-base">Trocar Senha</h3>
                <p class="text-sm text-slate-600 dark:text-slate-400 break-words">Defina uma nova senha (mínimo 6 caracteres)</p>
              </div>
            </div>

            <form [formGroup]="passwordForm" (submit)="$event.preventDefault(); changePassword()" class="space-y-3.5">
              <div class="lj-field">
                <input
                  id="newPass"
                  type="password"
                  formControlName="newPassword"
                  placeholder=" "
                  class="lj-field-input"
                />
                <label for="newPass" class="lj-field-label">Nova senha</label>
              </div>

              <div class="lj-field">
                <input
                  id="confirmPass"
                  type="password"
                  formControlName="confirmPassword"
                  placeholder=" "
                  class="lj-field-input"
                />
                <label for="confirmPass" class="lj-field-label">Confirmar nova senha</label>
              </div>

              <app-ui-button
                type="submit"
                variant="primary"
                size="md"
                icon="key"
                [fullWidth]="true"
                [loading]="savingPassword()"
              >
                Atualizar Senha
              </app-ui-button>
            </form>
          </div>

          <!-- Sign Out Card -->
          <div class="lj-card p-4 sm:p-6">
            <app-ui-button variant="danger" size="md" icon="log-out" [fullWidth]="true" (clicked)="logout()">
              Sair da Conta
            </app-ui-button>
          </div>
        </div>
      }
    </div>
  `,
})
export class MoreComponent implements OnInit, OnDestroy {
  private liderService = inject(LiderJovemService);
  private supabaseService = inject(SupabaseService);
  private toastService = inject(ToastService);

  requestedSubTab = input<{ tab: MoreSubTab; seq: number } | null>(null);
  subTab = signal<MoreSubTab>('hub');

  readonly navItems: MoreNavItem[] = [
    { id: 'eventos', label: 'Eventos', description: 'Saídas e confirmações', icon: 'map-pin', badgeBgClass: 'bg-[#6D5DFB]/15 text-[#6D5DFB] dark:text-indigo-300' },
    { id: 'aniversariantes', label: 'Aniversariantes', description: 'Festas do mês', icon: 'cake', badgeBgClass: 'bg-[#E8B84A]/20 text-amber-700 dark:text-[#E8B84A]' },
    { id: 'diretoria', label: 'Equipe', description: 'Diretoria e cargos', icon: 'briefcase', badgeBgClass: 'bg-teal-500/15 text-teal-600 dark:text-teal-300' },
    { id: 'dinamicas', label: 'Dinâmicas', description: 'Jogos e quebra-gelos', icon: 'sparkles', badgeBgClass: 'bg-pink-500/15 text-pink-600 dark:text-pink-300' },
    { id: 'painel', label: 'Painel', description: 'Resumo e gráficos', icon: 'bar-chart-3', badgeBgClass: 'bg-violet-500/15 text-violet-600 dark:text-violet-300' },
    { id: 'ajustes', label: 'Configurações', description: 'Tema, Pix e dados', icon: 'settings', badgeBgClass: 'bg-slate-500/15 text-slate-700 dark:text-slate-300' },
    { id: 'equipe', label: 'Convite', description: 'Código da igreja', icon: 'users-round', badgeBgClass: 'bg-sky-500/15 text-sky-600 dark:text-sky-300' },
    { id: 'conta', label: 'Minha Conta', description: 'Perfil e senha', icon: 'shield', badgeBgClass: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300' }
  ];

  themeMode = this.liderService.themeMode;
  pixSettings = this.liderService.pixSettings;
  currentUser = this.supabaseService.currentUser;
  currentOrg = this.supabaseService.currentOrg;
  userRole = this.supabaseService.userRole;

  savingPix = signal(false);
  migrating = signal(false);
  savingProfile = signal(false);
  savingPassword = signal(false);
  accountMessage = signal<string | null>(null);
  accountError = signal<string | null>(null);

  pixForm = new FormGroup({
    receiverName: new FormControl('', { nonNullable: true }),
    pixKey: new FormControl('', { nonNullable: true })
  });

  profileForm = new FormGroup({
    fullName: new FormControl('', { nonNullable: true, validators: [Validators.required] })
  });

  passwordForm = new FormGroup({
    newPassword: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(6)] }),
    confirmPassword: new FormControl('', { nonNullable: true, validators: [Validators.required] })
  });

  private subTabListener = (e: Event) => {
    const detail = (e as CustomEvent).detail as MoreSubTab;
    if (['hub', 'eventos', 'diretoria', 'dinamicas', 'aniversariantes', 'painel', 'ajustes', 'equipe', 'conta'].includes(detail)) {
      this.subTab.set(detail);
    }
  };

  constructor() {
    effect(() => {
      const req = this.requestedSubTab();
      if (req?.tab) {
        this.subTab.set(req.tab);
      }
    });

    effect(() => {
      const pix = this.pixSettings();
      if (!this.pixForm.dirty) {
        this.pixForm.reset({ receiverName: pix.receiverName, pixKey: pix.pixKey });
      }
    });

    effect(() => {
      const name = this.supabaseService.getLeaderDisplayName();
      if (name && !this.profileForm.controls.fullName.dirty) {
        this.profileForm.controls.fullName.setValue(name);
      }
    });
  }

  ngOnInit() {
    if (typeof window !== 'undefined') {
      window.addEventListener('navigate-more-subtab', this.subTabListener);
    }
  }

  ngOnDestroy() {
    if (typeof window !== 'undefined') {
      window.removeEventListener('navigate-more-subtab', this.subTabListener);
    }
  }

  openSubTab(tab: Exclude<MoreSubTab, 'hub'>) {
    this.subTab.set(tab);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  backToHub() {
    this.subTab.set('hub');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  currentLabel(): string {
    return this.navItems.find(i => i.id === this.subTab())?.label ?? '';
  }

  navigateToModule(tab: 'financeiro' | 'pedidos') {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('navigate-tab', { detail: tab }));
    }
  }

  leaderDisplayName(): string {
    return this.supabaseService.getLeaderDisplayName();
  }

  changeTheme(mode: ThemeMode) {
    this.liderService.setThemeMode(mode);
  }

  async savePix() {
    const v = this.pixForm.getRawValue();
    this.savingPix.set(true);
    try {
      await this.liderService.updatePixSettings({
        pixKey: v.pixKey.trim(),
        receiverName: v.receiverName.trim()
      });
      this.pixForm.markAsPristine();
      this.toastService.success('Chave Pix atualizada!');
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.toastService.error(err.message || 'Erro ao salvar chave Pix.');
    } finally {
      this.savingPix.set(false);
    }
  }

  async copyPix() {
    const key = this.pixForm.controls.pixKey.value;
    if (typeof navigator !== 'undefined' && navigator.clipboard && key) {
      await navigator.clipboard.writeText(key);
      this.toastService.success('Chave Pix copiada!');
    }
  }

  async copyInviteCode() {
    const code = this.currentOrg()?.invite_code;
    if (code && typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(code);
      this.toastService.success('Código de convite copiado!');
    }
  }

  async saveLeaderName() {
    this.accountMessage.set(null);
    this.accountError.set(null);
    const fullName = this.profileForm.controls.fullName.value.trim();
    if (!fullName) {
      this.accountError.set('Informe seu nome.');
      return;
    }
    this.savingProfile.set(true);
    try {
      await this.supabaseService.updateLeaderName(fullName);
      this.profileForm.markAsPristine();
      this.accountMessage.set('Nome atualizado com sucesso!');
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.accountError.set(err.message || 'Erro ao atualizar nome.');
    } finally {
      this.savingProfile.set(false);
    }
  }

  async changePassword() {
    this.accountMessage.set(null);
    this.accountError.set(null);
    const { newPassword, confirmPassword } = this.passwordForm.getRawValue();
    if (newPassword.length < 6) {
      this.accountError.set('A nova senha deve ter pelo menos 6 caracteres.');
      return;
    }
    if (newPassword !== confirmPassword) {
      this.accountError.set('As senhas não coincidem.');
      return;
    }
    this.savingPassword.set(true);
    try {
      await this.supabaseService.updatePassword(newPassword);
      this.passwordForm.reset({ newPassword: '', confirmPassword: '' });
      this.accountMessage.set('Senha alterada com sucesso!');
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.accountError.set(err.message || 'Erro ao alterar senha.');
    } finally {
      this.savingPassword.set(false);
    }
  }

  async migrateData() {
    this.migrating.set(true);
    try {
      const res = await this.liderService.migrateLocalToSupabase();
      this.toastService.success(`Migração concluída: ${res.youthsCount} jovens e ${res.meetingsCount} encontros.`);
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.toastService.error(err.message || 'Erro na migração.');
    } finally {
      this.migrating.set(false);
    }
  }

  async logout() {
    await this.supabaseService.signOut();
  }
}
