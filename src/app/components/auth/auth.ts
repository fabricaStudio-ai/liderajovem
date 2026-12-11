import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { SupabaseService } from '../../services/supabase.service';
import { LiderJovemService } from '../../services/lider-jovem.service';
import { UiIcon } from '../../ui/ui-icon';
import { UiButton } from '../../ui/ui-button';
import { UiLogo } from '../../ui/ui-logo';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-auth',
  imports: [CommonModule, ReactiveFormsModule, UiIcon, UiButton, UiLogo],
  template: `
    <div class="min-h-[100dvh] lj-aurora text-slate-900 dark:text-slate-100 flex flex-col justify-between items-center px-3 sm:px-4 py-5 sm:py-8 transition-colors duration-200 relative overflow-x-hidden max-w-[100vw]">
      <!-- Ambient Aurora Glows (violet, blue & touch of rose) -->
      <div class="pointer-events-none absolute -top-28 -right-20 w-96 h-96 rounded-full bg-[#6D5DFB]/40 blur-3xl"></div>
      <div class="pointer-events-none absolute -bottom-32 -left-24 w-96 h-96 rounded-full bg-[#3B82F6]/35 blur-3xl"></div>
      <div class="pointer-events-none absolute top-1/3 right-1/4 w-72 h-72 rounded-full bg-pink-500/25 blur-3xl"></div>

      <!-- Theme toggle top-right -->
      <div class="w-full max-w-md flex justify-end relative z-10 min-w-0">
        <button
          type="button"
          (click)="toggleTheme()"
          class="px-4 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/25 text-white shadow-sm flex items-center gap-2 text-xs font-semibold transition min-h-[48px] cursor-pointer"
          title="Alternar tema"
        >
          <app-ui-icon [name]="isDarkActive() ? 'sun' : 'moon'" [size]="16" iconClass="text-[#E8B84A]" />
          <span>{{ isDarkActive() ? 'Modo Claro' : 'Modo Escuro' }}</span>
        </button>
      </div>

      <!-- Centered Logo + Card -->
      <div class="w-full max-w-md my-4 space-y-5 relative z-10 min-w-0">
        <div class="text-center space-y-2.5 px-2">
          <app-ui-logo
            variant="full"
            [size]="56"
            textSize="2xl"
            tone="light"
            badge="aurora"
            [stacked]="true"
          />
          <p class="text-sm sm:text-base font-medium text-indigo-100/95 tracking-wide">
            Cuidar de quem cuida.
          </p>
        </div>

        <div class="w-full bg-white/95 dark:bg-[#131A2E]/95 backdrop-blur-xl rounded-3xl overflow-hidden shadow-[var(--lj-shadow-float)] border border-white/40 dark:border-white/[0.08] transition-colors duration-200 min-w-0">
          <!-- Context Strip -->
          <div class="px-4 sm:px-7 pt-5 pb-3 border-b border-slate-100 dark:border-white/[0.06] text-center">
            <p class="text-xs font-semibold text-slate-500 dark:text-slate-300 break-words">
              @switch (activeGate()) {
                @case ('missing-secrets') { Conexão CuidaJovem · Configuração do Supabase via Secrets }
                @case ('org-setup') { Primeiro acesso ao CuidaJovem · Configure sua organização }
                @default { Acesse sua conta do CuidaJovem }
              }
            </p>
          </div>

          <div class="p-5 sm:p-7 space-y-5">
            <!-- Alerts -->
            @if (errorMessage()) {
              <div class="p-3.5 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 rounded-2xl text-sm font-medium flex items-start gap-2.5">
                <app-ui-icon name="alert-triangle" [size]="18" iconClass="shrink-0 mt-0.5 text-[#EF4444]" />
                <span class="break-words min-w-0">{{ errorMessage() }}</span>
              </div>
            }

            @if (successMessage()) {
              <div class="p-3.5 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 rounded-2xl text-sm font-medium flex items-start gap-2.5">
                <app-ui-icon name="check-circle-2" [size]="18" iconClass="shrink-0 mt-0.5 text-[#22C55E]" />
                <span class="break-words min-w-0">{{ successMessage() }}</span>
              </div>
            }

            <!-- 1) AVISO DE SECRETS NÃO CONFIGURADOS -->
            @if (activeGate() === 'missing-secrets') {
              <div class="space-y-4 text-sm">
                <div class="p-4 bg-amber-50 dark:bg-amber-950/30 border border-amber-200/80 dark:border-[#E8B84A]/25 rounded-2xl text-amber-900 dark:text-amber-200 space-y-2 leading-relaxed">
                  <div class="font-bold flex items-center gap-2 text-sm">
                    <app-ui-icon name="key" [size]="16" iconClass="text-[#E8B84A]" />
                    <span>Variáveis do Supabase não encontradas</span>
                  </div>
                  <p>
                    Adicione as credenciais do seu projeto no painel <strong>Secrets</strong> do ambiente:
                  </p>
                  <ul class="list-disc pl-4 space-y-1 font-mono text-xs">
                    <li>SUPABASE_URL</li>
                    <li>SUPABASE_ANON_KEY</li>
                  </ul>
                  <p class="text-xs opacity-80">
                    Também aceita <code>VITE_SUPABASE_URL</code> e <code>VITE_SUPABASE_ANON_KEY</code>.
                  </p>
                </div>

                <app-ui-button
                  variant="primary"
                  [fullWidth]="true"
                  icon="refresh-cw"
                  [loading]="loading()"
                  (clicked)="recheckSecrets()"
                >
                  {{ loading() ? 'Verificando...' : 'Verificar novamente' }}
                </app-ui-button>
              </div>
            }

            <!-- 2) TELA DE LOGIN / CRIAR CONTA / ESQUECI SENHA -->
            @if (activeGate() === 'auth') {
              @if (authSubMode() === 'login') {
                <form [formGroup]="loginForm" (submit)="$event.preventDefault(); handleLogin()" class="space-y-4 text-sm">
                  <div class="lj-field">
                    <input
                      id="loginEmail"
                      type="email"
                      formControlName="email"
                      autocomplete="email"
                      placeholder=" "
                      class="lj-field-input"
                    />
                    <label for="loginEmail" class="lj-field-label">E-mail</label>
                  </div>

                  <div class="lj-field">
                    <input
                      id="loginPassword"
                      [type]="showPassword() ? 'text' : 'password'"
                      formControlName="password"
                      autocomplete="current-password"
                      placeholder=" "
                      class="lj-field-input pr-14"
                    />
                    <label for="loginPassword" class="lj-field-label">Senha</label>
                    <button
                      type="button"
                      (click)="showPassword.set(!showPassword())"
                      class="absolute right-2 top-1/2 -translate-y-1/2 w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 flex items-center justify-center cursor-pointer"
                      aria-label="Mostrar ou ocultar senha"
                    >
                      <app-ui-icon [name]="showPassword() ? 'eye-off' : 'eye'" [size]="18" />
                    </button>
                  </div>

                  <div class="flex justify-end">
                    <button type="button" (click)="switchSubMode('forgot')" class="min-h-[44px] px-2 inline-flex items-center text-sm text-[#6D5DFB] dark:text-indigo-400 font-semibold hover:underline cursor-pointer">
                      Esqueci minha senha
                    </button>
                  </div>

                  <app-ui-button
                    type="submit"
                    variant="primary"
                    [fullWidth]="true"
                    icon="log-in"
                    [loading]="loading()"
                  >
                    {{ loading() ? 'Entrando...' : 'Entrar' }}
                  </app-ui-button>

                  <app-ui-button
                    variant="outline"
                    [fullWidth]="true"
                    icon="user-plus"
                    (clicked)="switchSubMode('register')"
                  >
                    Criar conta
                  </app-ui-button>
                </form>
              }

              @if (authSubMode() === 'register') {
                <form [formGroup]="registerForm" (submit)="$event.preventDefault(); handleRegister()" class="space-y-4 text-sm">
                  <div class="lj-field">
                    <input
                      id="regName"
                      type="text"
                      formControlName="fullName"
                      autocomplete="name"
                      placeholder=" "
                      class="lj-field-input"
                    />
                    <label for="regName" class="lj-field-label">Seu nome completo</label>
                  </div>

                  <div class="lj-field">
                    <input
                      id="regEmail"
                      type="email"
                      formControlName="email"
                      autocomplete="email"
                      placeholder=" "
                      class="lj-field-input"
                    />
                    <label for="regEmail" class="lj-field-label">E-mail</label>
                  </div>

                  <div class="lj-field">
                    <input
                      id="regPassword"
                      [type]="showPassword() ? 'text' : 'password'"
                      formControlName="password"
                      autocomplete="new-password"
                      placeholder=" "
                      class="lj-field-input pr-14"
                    />
                    <label for="regPassword" class="lj-field-label">Senha (mín. 6 caracteres)</label>
                    <button
                      type="button"
                      (click)="showPassword.set(!showPassword())"
                      class="absolute right-2 top-1/2 -translate-y-1/2 w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 flex items-center justify-center cursor-pointer"
                      aria-label="Mostrar ou ocultar senha"
                    >
                      <app-ui-icon [name]="showPassword() ? 'eye-off' : 'eye'" [size]="18" />
                    </button>
                  </div>

                  <app-ui-button
                    type="submit"
                    variant="primary"
                    [fullWidth]="true"
                    icon="user-plus"
                    [loading]="loading()"
                  >
                    {{ loading() ? 'Criando conta...' : 'Criar conta' }}
                  </app-ui-button>

                  <div class="text-center pt-1 flex items-center justify-center gap-1 flex-wrap">
                    <span class="text-slate-500 dark:text-slate-400">Já tem conta?</span>
                    <button type="button" (click)="switchSubMode('login')" class="min-h-[44px] px-2 inline-flex items-center text-[#6D5DFB] dark:text-indigo-400 font-bold hover:underline cursor-pointer">
                      Entrar
                    </button>
                  </div>
                </form>
              }

              @if (authSubMode() === 'forgot') {
                <form [formGroup]="forgotForm" (submit)="$event.preventDefault(); handleForgot()" class="space-y-4 text-sm">
                  <div class="lj-field">
                    <input
                      id="forgotEmail"
                      type="email"
                      formControlName="email"
                      autocomplete="email"
                      placeholder=" "
                      class="lj-field-input"
                    />
                    <label for="forgotEmail" class="lj-field-label">E-mail cadastrado</label>
                  </div>

                  <app-ui-button
                    type="submit"
                    variant="primary"
                    [fullWidth]="true"
                    icon="key"
                    [loading]="loading()"
                  >
                    {{ loading() ? 'Enviando...' : 'Enviar instruções de recuperação' }}
                  </app-ui-button>

                  <div class="text-center pt-1">
                    <button type="button" (click)="switchSubMode('login')" class="min-h-[44px] px-3 inline-flex items-center text-slate-500 dark:text-slate-400 font-bold hover:underline cursor-pointer">
                      Voltar ao login
                    </button>
                  </div>
                </form>
              }
            }

            <!-- 3) PRIMEIRO ACESSO: CRIAR OU ENTRAR EM ORGANIZAÇÃO -->
            @if (activeGate() === 'org-setup') {
              <div class="space-y-4 text-sm">
                <div class="p-3.5 bg-indigo-50/70 dark:bg-white/[0.04] border border-indigo-200/70 dark:border-white/[0.06] rounded-2xl flex flex-wrap items-center justify-between gap-2.5">
                  <div class="min-w-0 flex-1">
                    <span class="block text-[10px] uppercase tracking-wider font-bold text-[#6D5DFB] dark:text-indigo-300">Conectado como</span>
                    <span class="font-bold text-slate-900 dark:text-white text-sm break-words block">{{ supabaseService.currentUser()?.email }}</span>
                  </div>
                  <button
                    type="button"
                    (click)="handleSignOut()"
                    class="px-3.5 py-2 min-h-[48px] rounded-xl bg-white dark:bg-[#0A0F1E] border border-slate-200/80 dark:border-white/[0.06] text-rose-600 dark:text-rose-400 font-bold text-xs shrink-0 flex items-center gap-1.5 cursor-pointer"
                  >
                    <app-ui-icon name="log-out" [size]="15" />
                    <span>Sair</span>
                  </button>
                </div>

                @if (supabaseService.permissionError()) {
                  <div class="p-4 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-500/30 rounded-2xl text-rose-800 dark:text-rose-200 space-y-2.5">
                    <div class="font-bold flex items-center gap-1.5">
                      <app-ui-icon name="shield" [size]="16" />
                      <span>Permissão necessária no Supabase</span>
                    </div>
                    <p class="leading-relaxed opacity-90">
                      {{ supabaseService.permissionError() }}
                    </p>
                    <pre class="p-2.5 bg-white/80 dark:bg-[#0A0F1E] border border-rose-200 dark:border-white/[0.08] rounded-xl font-mono text-[10px] overflow-x-auto select-all text-slate-800 dark:text-slate-200">{{ grantSql }}</pre>
                    <div class="flex gap-2">
                      <app-ui-button variant="outline" size="sm" icon="copy" (clicked)="copyGrantSql()" class="flex-1">
                        Copiar SQL
                      </app-ui-button>
                      <app-ui-button variant="danger" size="sm" icon="refresh-cw" (clicked)="retryProfile()" class="flex-1">
                        Tentar novamente
                      </app-ui-button>
                    </div>
                  </div>
                }

                <div [formGroup]="orgForm" class="lj-field">
                  <input
                    id="leaderName"
                    type="text"
                    formControlName="leaderName"
                    placeholder=" "
                    class="lj-field-input"
                  />
                  <label for="leaderName" class="lj-field-label">Seu nome de líder</label>
                </div>

                <!-- Choice Tabs -->
                <div class="grid grid-cols-1 min-[340px]:grid-cols-2 gap-1.5 p-1 bg-[#F6F7FB] dark:bg-[#0A0F1E] rounded-2xl border border-slate-200/70 dark:border-white/[0.06]">
                  <button
                    type="button"
                    (click)="orgChoice.set('create')"
                    class="py-2.5 px-3 min-h-[48px] rounded-xl font-bold text-xs transition cursor-pointer"
                    [class]="orgChoice() === 'create'
                      ? 'bg-white dark:bg-[#131A2E] text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 dark:text-slate-400'"
                  >
                    Criar organização
                  </button>
                  <button
                    type="button"
                    (click)="orgChoice.set('join')"
                    class="py-2.5 px-3 min-h-[48px] rounded-xl font-bold text-xs transition cursor-pointer"
                    [class]="orgChoice() === 'join'
                      ? 'bg-white dark:bg-[#131A2E] text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 dark:text-slate-400'"
                  >
                    Código de convite
                  </button>
                </div>

                @if (orgChoice() === 'create') {
                  <form [formGroup]="orgForm" (submit)="$event.preventDefault(); createOrg()" class="space-y-4">
                    <div class="lj-field">
                      <input
                        id="orgName"
                        type="text"
                        formControlName="orgName"
                        placeholder=" "
                        class="lj-field-input"
                      />
                      <label for="orgName" class="lj-field-label">Nome da organização / ministério</label>
                    </div>

                    <app-ui-button
                      type="submit"
                      variant="primary"
                      [fullWidth]="true"
                      icon="sparkles"
                      [loading]="loading()"
                    >
                      {{ loading() ? 'Criando...' : 'Criar minha organização' }}
                    </app-ui-button>
                  </form>
                } @else {
                  <form [formGroup]="orgForm" (submit)="$event.preventDefault(); joinOrg()" class="space-y-4">
                    <div class="lj-field">
                      <input
                        id="inviteCode"
                        type="text"
                        formControlName="inviteCode"
                        placeholder=" "
                        class="lj-field-input uppercase font-mono tracking-wider"
                      />
                      <label for="inviteCode" class="lj-field-label">Código de convite</label>
                    </div>

                    <app-ui-button
                      type="submit"
                      variant="primary"
                      [fullWidth]="true"
                      icon="users"
                      [loading]="loading()"
                    >
                      {{ loading() ? 'Entrando...' : 'Entrar com código de convite' }}
                    </app-ui-button>
                  </form>
                }
              </div>
            }
          </div>
        </div>
      </div>

      <!-- Footer -->
      <footer class="relative z-10 text-center text-[11px] text-indigo-100/80 font-medium pb-1">
        CuidaJovem · Cuidar de quem cuida.
      </footer>
    </div>
  `,
})
export class AuthComponent {
  supabaseService = inject(SupabaseService);
  private liderService = inject(LiderJovemService);

  authSubMode = signal<'login' | 'register' | 'forgot'>('login');
  orgChoice = signal<'create' | 'join'>('create');

  loading = signal(false);
  showPassword = signal(false);

  errorMessage = signal<string | null>(null);
  successMessage = signal<string | null>(null);

  activeGate = computed<'missing-secrets' | 'auth' | 'org-setup'>(() => {
    if (!this.supabaseService.isConfigured()) {
      return 'missing-secrets';
    }
    if (!this.supabaseService.currentUser()) {
      return 'auth';
    }
    return 'org-setup';
  });

  isDarkActive = computed(() => {
    const mode = this.liderService.themeMode();
    if (mode === 'escuro') return true;
    if (mode === 'claro') return false;
    return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  loginForm = new FormGroup({
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required] })
  });

  registerForm = new FormGroup({
    fullName: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(6)] })
  });

  forgotForm = new FormGroup({
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] })
  });

  orgForm = new FormGroup({
    leaderName: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    orgName: new FormControl('', { nonNullable: true }),
    inviteCode: new FormControl('', { nonNullable: true })
  });

  constructor() {
    effect(() => {
      const user = this.supabaseService.currentUser();
      if (user) {
        const metaName = user.user_metadata?.['full_name'];
        const currentLeader = this.orgForm.controls.leaderName.value.trim();
        if (!currentLeader && typeof metaName === 'string' && metaName.trim()) {
          this.orgForm.controls.leaderName.setValue(metaName.trim());
        }
      }
    });
  }

  toggleTheme() {
    const next = this.isDarkActive() ? 'claro' : 'escuro';
    this.liderService.setThemeMode(next);
  }

  switchSubMode(mode: 'login' | 'register' | 'forgot') {
    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.authSubMode.set(mode);
  }

  async recheckSecrets() {
    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.loading.set(true);
    try {
      await this.supabaseService.reloadConfig();
      if (!this.supabaseService.isConfigured()) {
        this.errorMessage.set('As variáveis SUPABASE_URL e SUPABASE_ANON_KEY ainda não estão disponíveis.');
      }
    } finally {
      this.loading.set(false);
    }
  }

  async handleLogin() {
    if (this.loginForm.invalid) {
      this.errorMessage.set('Informe um e-mail válido e sua senha.');
      return;
    }
    this.loading.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);
    const { email, password } = this.loginForm.getRawValue();
    try {
      await this.supabaseService.signIn(email, password);
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.errorMessage.set(err.message || 'Erro ao fazer login.');
    } finally {
      this.loading.set(false);
    }
  }

  async handleRegister() {
    if (this.registerForm.invalid) {
      this.errorMessage.set('Preencha nome, e-mail válido e uma senha com pelo menos 6 caracteres.');
      return;
    }
    this.loading.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);
    const { fullName, email, password } = this.registerForm.getRawValue();
    try {
      const data = await this.supabaseService.signUp(email, password, fullName);
      if (!data.session) {
        this.successMessage.set('Conta criada! Verifique seu e-mail para confirmar o cadastro e depois faça login.');
        this.authSubMode.set('login');
      } else {
        this.successMessage.set('Conta criada com sucesso!');
      }
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.errorMessage.set(err.message || 'Erro ao criar conta.');
    } finally {
      this.loading.set(false);
    }
  }

  async handleForgot() {
    if (this.forgotForm.invalid) {
      this.errorMessage.set('Informe um e-mail válido.');
      return;
    }
    this.loading.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);
    const { email } = this.forgotForm.getRawValue();
    try {
      await this.supabaseService.resetPassword(email);
      this.successMessage.set('Enviamos as instruções de recuperação para o seu e-mail.');
      this.authSubMode.set('login');
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.errorMessage.set(err.message || 'Erro ao enviar recuperação de senha.');
    } finally {
      this.loading.set(false);
    }
  }

  async createOrg() {
    this.errorMessage.set(null);
    this.successMessage.set(null);
    const { leaderName, orgName } = this.orgForm.getRawValue();
    if (!leaderName.trim()) {
      this.errorMessage.set('Informe seu nome de líder.');
      return;
    }
    if (!orgName.trim()) {
      this.errorMessage.set('Informe o nome da organização.');
      return;
    }
    this.loading.set(true);
    try {
      await this.supabaseService.createOrganization(orgName, leaderName);
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.errorMessage.set(err.message || 'Erro ao criar organização.');
    } finally {
      this.loading.set(false);
    }
  }

  async joinOrg() {
    this.errorMessage.set(null);
    this.successMessage.set(null);
    const { leaderName, inviteCode } = this.orgForm.getRawValue();
    if (!leaderName.trim()) {
      this.errorMessage.set('Informe seu nome de líder.');
      return;
    }
    if (!inviteCode.trim()) {
      this.errorMessage.set('Informe o código de convite.');
      return;
    }
    this.loading.set(true);
    try {
      await this.supabaseService.joinOrganization(inviteCode.trim(), leaderName);
    } catch (e: unknown) {
      const err = e as { message?: string };
      this.errorMessage.set(err.message || 'Código de convite inválido.');
    } finally {
      this.loading.set(false);
    }
  }

  readonly grantSql = `GRANT USAGE ON SCHEMA public TO authenticated;\nGRANT SELECT, INSERT, UPDATE ON public.members TO authenticated;\nGRANT SELECT ON public.organizations TO authenticated;`;

  copyGrantSql() {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(this.grantSql);
      this.successMessage.set('SQL copiado! Cole e execute no SQL Editor do Supabase.');
    }
  }

  async retryProfile() {
    this.errorMessage.set(null);
    this.successMessage.set(null);
    await this.supabaseService.retryLoadProfile();
  }

  async handleSignOut() {
    this.errorMessage.set(null);
    this.successMessage.set(null);
    await this.supabaseService.signOut();
  }
}
