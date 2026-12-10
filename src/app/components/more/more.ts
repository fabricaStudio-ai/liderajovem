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

export type MoreSubTab = 'eventos' | 'diretoria' | 'dinamicas' | 'aniversariantes' | 'painel' | 'ajustes' | 'equipe' | 'conta';

interface MoreNavItem {
  id: MoreSubTab;
  label: string;
  icon: UiIconName;
  iconColorClass: string;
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
    <div class="max-w-5xl mx-auto px-4 sm:px-6 pt-4 pb-8 space-y-6">
      <!-- Module Hub Header -->
      <div class="space-y-3">
        <div>
          <span class="text-xs uppercase tracking-wider text-[#6D5DFB] dark:text-indigo-400 font-bold">
            Central de Recursos
          </span>
          <h1 class="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Mais Módulos
          </h1>
        </div>

        <!-- Horizontal Scrollable Module Navigation -->
        <div class="flex gap-2 overflow-x-auto pb-1.5 no-scrollbar">
          @for (item of navItems; track item.id) {
            <button
              type="button"
              (click)="subTab.set(item.id)"
              [class.lj-gradient-primary]="subTab() === item.id"
              [class.text-white]="subTab() === item.id"
              [class.border-transparent]="subTab() === item.id"
              [class.shadow-[0_6px_16px_rgba(109,93,251,0.28)]]="subTab() === item.id"
              [class.bg-white]="subTab() !== item.id"
              [class.dark:bg-[#131A2E]]="subTab() !== item.id"
              [class.text-slate-700]="subTab() !== item.id"
              [class.dark:text-slate-200]="subTab() !== item.id"
              [class.border-slate-200/80]="subTab() !== item.id"
              [class.dark:border-white/[0.06]]="subTab() !== item.id"
              class="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-2xl border text-xs font-semibold whitespace-nowrap shrink-0 min-h-[44px] transition duration-150 active:scale-[0.97] cursor-pointer"
            >
              <app-ui-icon
                [name]="item.icon"
                [size]="16"
                [iconClass]="subTab() === item.id ? 'text-white' : item.iconColorClass"
              />
              <span>{{ item.label }}</span>
            </button>
          }

          <!-- Quick Module Shortcuts (Mobile Access to Caixa & Pedidos) -->
          <button
            type="button"
            (click)="navigateToModule('financeiro')"
            class="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-2xl border border-slate-200/80 dark:border-white/[0.06] bg-white dark:bg-[#131A2E] text-slate-700 dark:text-slate-200 text-xs font-semibold whitespace-nowrap shrink-0 min-h-[44px] transition hover:border-emerald-500/40 active:scale-[0.97] cursor-pointer"
          >
            <app-ui-icon name="wallet" [size]="16" iconClass="text-[#22C55E]" />
            <span>Caixa</span>
          </button>

          <button
            type="button"
            (click)="navigateToModule('pedidos')"
            class="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-2xl border border-slate-200/80 dark:border-white/[0.06] bg-white dark:bg-[#131A2E] text-slate-700 dark:text-slate-200 text-xs font-semibold whitespace-nowrap shrink-0 min-h-[44px] transition hover:border-orange-500/40 active:scale-[0.97] cursor-pointer"
          >
            <app-ui-icon name="shopping-bag" [size]="16" iconClass="text-orange-500" />
            <span>Pedidos</span>
          </button>
        </div>
      </div>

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

      <!-- Subtab: Ajustes (Theme & Pix) -->
      @if (subTab() === 'ajustes') {
        <div class="space-y-5">
          <!-- Theme / Aparência Card -->
          <div class="lj-card p-5 sm:p-6 space-y-4">
            <div class="flex items-center gap-3">
              <div class="w-11 h-11 rounded-2xl bg-[#6D5DFB]/12 text-[#6D5DFB] dark:text-indigo-400 flex items-center justify-center shrink-0">
                <app-ui-icon name="sun-moon" [size]="20" />
              </div>
              <div>
                <h2 class="font-display font-bold text-slate-900 dark:text-white text-base">Aparência & Tema</h2>
                <p class="text-xs text-slate-500 dark:text-slate-400">Escolha o modo de exibição do aplicativo</p>
              </div>
            </div>

            <div class="grid grid-cols-3 gap-2.5 pt-1">
              <button
                type="button"
                (click)="changeTheme('claro')"
                [class.lj-gradient-primary]="themeMode() === 'claro'"
                [class.text-white]="themeMode() === 'claro'"
                [class.shadow-[0_6px_16px_rgba(109,93,251,0.28)]]="themeMode() === 'claro'"
                [class.bg-slate-100]="themeMode() !== 'claro'"
                [class.dark:bg-white/[0.04]]="themeMode() !== 'claro'"
                [class.text-slate-700]="themeMode() !== 'claro'"
                [class.dark:text-slate-300]="themeMode() !== 'claro'"
                class="py-3.5 rounded-2xl text-xs font-bold transition flex flex-col items-center gap-1.5 cursor-pointer active:scale-[0.97]"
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
                [class.text-slate-700]="themeMode() !== 'escuro'"
                [class.dark:text-slate-300]="themeMode() !== 'escuro'"
                class="py-3.5 rounded-2xl text-xs font-bold transition flex flex-col items-center gap-1.5 cursor-pointer active:scale-[0.97]"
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
                [class.text-slate-700]="themeMode() !== 'automatico'"
                [class.dark:text-slate-300]="themeMode() !== 'automatico'"
                class="py-3.5 rounded-2xl text-xs font-bold transition flex flex-col items-center gap-1.5 cursor-pointer active:scale-[0.97]"
              >
                <app-ui-icon name="sun-moon" [size]="18" />
                <span>Automático</span>
              </button>
            </div>
          </div>

          <!-- Pix Config Card -->
          <div class="lj-card p-5 sm:p-6 space-y-4">
            <div class="flex items-center gap-3">
              <div class="w-11 h-11 rounded-2xl bg-[#E8B84A]/15 text-[#E8B84A] flex items-center justify-center shrink-0">
                <app-ui-icon name="qr-code" [size]="20" />
              </div>
              <div>
                <h2 class="font-display font-bold text-slate-900 dark:text-white text-base">Chave Pix para Cobranças</h2>
                <p class="text-xs text-slate-500 dark:text-slate-400">Usada automaticamente nas mensagens de cobrança via WhatsApp</p>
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

              <div class="flex gap-3 pt-1">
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
            <div class="lj-card p-5 sm:p-6 space-y-4">
              <div class="flex items-center gap-3">
                <div class="w-11 h-11 rounded-2xl bg-[#22C55E]/12 text-[#22C55E] flex items-center justify-center shrink-0">
                  <app-ui-icon name="cloud-upload" [size]="20" />
                </div>
                <div>
                  <h2 class="font-display font-bold text-slate-900 dark:text-white text-base">Migrar Dados</h2>
                  <p class="text-xs text-slate-500 dark:text-slate-400">Envie dados locais antigos para a nuvem Supabase</p>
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
                Importar dados do aparelho para a nuvem
              </app-ui-button>
            </div>
          }

          <!-- Sobre o CuidaJovem -->
          <div class="lj-card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <app-ui-logo variant="full" [size]="34" textSize="md" badge="soft" />
            <p class="text-xs text-slate-500 dark:text-slate-400">
              Cuidar de quem cuida: gestão de jovens, frequência, finanças e eventos.
            </p>
          </div>
        </div>
      }

      <!-- Subtab: Equipe & Convite -->
      @if (subTab() === 'equipe') {
        <div class="lj-card p-5 sm:p-6 space-y-5">
          <div class="flex items-center gap-3">
            <div class="w-11 h-11 rounded-2xl bg-[#3B82F6]/12 text-[#3B82F6] flex items-center justify-center shrink-0">
              <app-ui-icon name="users-round" [size]="20" />
            </div>
            <div>
              <h2 class="font-display font-bold text-slate-900 dark:text-white text-base">Equipe & Convites</h2>
              <p class="text-xs text-slate-500 dark:text-slate-400">Compartilhe o código para novos líderes entrarem na organização</p>
            </div>
          </div>

          <div class="p-6 bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] rounded-3xl space-y-3 text-center">
            <span class="text-xs font-medium text-slate-500 dark:text-slate-400 block">Código de Convite da Organização</span>
            <div class="font-display text-3xl font-extrabold font-mono tracking-widest text-[#6D5DFB] dark:text-indigo-400 select-all tabular-nums">
              {{ currentOrg()?.invite_code || '---' }}
            </div>
            <div class="pt-1 flex justify-center">
              <app-ui-button variant="primary" size="md" icon="copy" (clicked)="copyInviteCode()">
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
          <div class="lj-card p-5 sm:p-6 space-y-4">
            <div class="flex items-center gap-3.5">
              <app-ui-avatar [name]="leaderDisplayName()" size="xl" tone="gold" />
              <div class="min-w-0 flex-1">
                <h2 class="font-display font-bold text-slate-900 dark:text-white text-lg truncate">{{ leaderDisplayName() }}</h2>
                <p class="text-xs text-slate-500 dark:text-slate-400 truncate">{{ currentUser()?.email }}</p>
                <div class="flex items-center gap-2 mt-1.5">
                  <span class="px-2.5 py-0.5 rounded-full bg-[#E8B84A]/15 text-[#E8B84A] font-bold text-[10px] uppercase tracking-wider">
                    {{ userRole() }}
                  </span>
                  @if (currentOrg()) {
                    <span class="text-xs text-slate-500 dark:text-slate-400 truncate">{{ currentOrg()?.name }}</span>
                  }
                </div>
              </div>
            </div>

            @if (accountMessage()) {
              <div class="p-3.5 bg-emerald-500/10 border border-emerald-500/25 text-[#22C55E] rounded-2xl text-xs font-semibold">
                {{ accountMessage() }}
              </div>
            }
            @if (accountError()) {
              <div class="p-3.5 bg-rose-500/10 border border-rose-500/25 text-[#EF4444] rounded-2xl text-xs font-semibold">
                {{ accountError() }}
              </div>
            }

            <form [formGroup]="profileForm" (submit)="$event.preventDefault(); saveLeaderName()" class="pt-3 border-t border-slate-100 dark:border-white/[0.06] flex flex-col sm:flex-row gap-3">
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
              <app-ui-button type="submit" variant="primary" size="md" [loading]="savingProfile()">
                Salvar Nome
              </app-ui-button>
            </form>
          </div>

          <!-- Change Password Card -->
          <div class="lj-card p-5 sm:p-6 space-y-4">
            <div class="flex items-center gap-3">
              <div class="w-11 h-11 rounded-2xl bg-[#6D5DFB]/12 text-[#6D5DFB] dark:text-indigo-400 flex items-center justify-center shrink-0">
                <app-ui-icon name="key" [size]="20" />
              </div>
              <div>
                <h3 class="font-display font-bold text-slate-900 dark:text-white text-base">Trocar Senha</h3>
                <p class="text-xs text-slate-500 dark:text-slate-400">Defina uma nova senha de acesso (mínimo 6 caracteres)</p>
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
          <div class="lj-card p-5 sm:p-6">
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
  subTab = signal<MoreSubTab>('diretoria');

  readonly navItems: MoreNavItem[] = [
    { id: 'eventos', label: 'Eventos e Saídas', icon: 'map-pin', iconColorClass: 'text-[#6D5DFB]' },
    { id: 'diretoria', label: 'Diretoria e Equipe', icon: 'briefcase', iconColorClass: 'text-teal-500' },
    { id: 'dinamicas', label: 'Dinâmicas', icon: 'sparkles', iconColorClass: 'text-pink-500' },
    { id: 'aniversariantes', label: 'Aniversariantes do mês', icon: 'cake', iconColorClass: 'text-[#E8B84A]' },
    { id: 'painel', label: 'Painel', icon: 'bar-chart-3', iconColorClass: 'text-violet-500' },
    { id: 'ajustes', label: 'Ajustes', icon: 'settings', iconColorClass: 'text-[#6D5DFB]' },
    { id: 'equipe', label: 'Convite', icon: 'users-round', iconColorClass: 'text-[#3B82F6]' },
    { id: 'conta', label: 'Conta', icon: 'shield', iconColorClass: 'text-[#6D5DFB]' }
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
    if (['eventos', 'diretoria', 'dinamicas', 'aniversariantes', 'painel', 'ajustes', 'equipe', 'conta'].includes(detail)) {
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
