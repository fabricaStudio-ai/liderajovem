import { Injectable, signal } from '@angular/core';
import { createClient, SupabaseClient, User, Subscription } from '@supabase/supabase-js';
import { environment } from '../../environments/environment';

export type UserRole = 'admin' | 'leader' | 'viewer';

export interface Organization {
  id: string;
  name: string;
  invite_code: string;
  pix_key?: string;
  pix_name?: string;
}

export interface Member {
  id: string;
  user_id: string;
  org_id: string;
  role: UserRole;
  full_name: string;
}

@Injectable({
  providedIn: 'root'
})
export class SupabaseService {
  private supabase: SupabaseClient | null = null;
  private publicSupabase: SupabaseClient | null = null;
  private authSubscription: Subscription | null = null;
  private supabaseAnonKey = '';

  currentUser = signal<User | null>(null);
  currentMember = signal<Member | null>(null);
  currentOrg = signal<Organization | null>(null);
  userRole = signal<UserRole>('viewer');

  isConfigured = signal<boolean>(false);
  isInitialized = signal<boolean>(false);
  isLoadingProfile = signal<boolean>(false);
  isOnline = signal<boolean>(true);
  connectionUrl = signal<string>('');
  permissionError = signal<string | null>(null);

  constructor() {
    void this.initClient();
  }

  private getBuildEnvCredentials(): { url: string; anonKey: string } {
    const envMeta = (import.meta as { env?: { VITE_SUPABASE_URL?: string; VITE_SUPABASE_ANON_KEY?: string; [key: string]: unknown } }).env;
    const viteUrl = (envMeta?.VITE_SUPABASE_URL || '').trim();
    const viteKey = (envMeta?.VITE_SUPABASE_ANON_KEY || '').trim();
    if (viteUrl && viteKey) {
      return { url: viteUrl, anonKey: viteKey };
    }

    if (typeof process !== 'undefined' && process.env) {
      const srvUrl = (process.env['SUPABASE_URL'] || process.env['VITE_SUPABASE_URL'] || '').trim();
      const srvKey = (process.env['SUPABASE_ANON_KEY'] || process.env['VITE_SUPABASE_ANON_KEY'] || '').trim();
      if (srvUrl && srvKey) {
        return { url: srvUrl, anonKey: srvKey };
      }
    }

    return { url: '', anonKey: '' };
  }

  async reloadConfig() {
    this.isInitialized.set(false);
    await this.initClient();
  }

  private async initClient() {
    if (typeof window === 'undefined') {
      this.isConfigured.set(false);
      this.isInitialized.set(true);
      return;
    }

    const envCreds = this.getBuildEnvCredentials();
    if (envCreds.url && envCreds.anonKey) {
      this.createSupabaseClient(envCreds.url, envCreds.anonKey);
      return;
    }

    if (typeof environment !== 'undefined' && environment.supabaseUrl && environment.supabaseAnonKey) {
      this.createSupabaseClient(environment.supabaseUrl, environment.supabaseAnonKey);
      return;
    }

    try {
      const response = await fetch('/api/config', { cache: 'no-store' });
      if (response.ok) {
        const data = (await response.json()) as { supabaseUrl?: string; supabaseAnonKey?: string };
        const url = (data.supabaseUrl || '').trim();
        const anonKey = (data.supabaseAnonKey || '').trim();
        if (url && anonKey) {
          this.createSupabaseClient(url, anonKey);
          return;
        }
      }
    } catch {
      // Ignore network/config fetch error and fall through to unconfigured state
    }

    this.supabase = null;
    this.isConfigured.set(false);
    this.isInitialized.set(true);
  }

  private createSupabaseClient(url: string, anonKey: string) {
    const cleanUrl = url.replace(/\/+$/, '');
    try {
      this.supabase = createClient(cleanUrl, anonKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true
        }
      });
      this.supabaseAnonKey = anonKey;
      this.connectionUrl.set(cleanUrl);
      this.isConfigured.set(true);
      this.isOnline.set(true);
      void this.checkSession();
    } catch {
      this.supabase = null;
      this.supabaseAnonKey = '';
      this.isConfigured.set(false);
      this.isOnline.set(false);
      this.isInitialized.set(true);
    }
  }

  async checkSession() {
    if (!this.supabase) {
      this.isInitialized.set(true);
      return;
    }

    if (this.authSubscription) {
      this.authSubscription.unsubscribe();
      this.authSubscription = null;
    }

    const { data: listenerData } = this.supabase.auth.onAuthStateChange(async (_event, session) => {
      if (session?.user) {
        this.currentUser.set(session.user);
        await this.loadUserProfile(session.user.id);
      } else {
        this.currentUser.set(null);
        this.currentMember.set(null);
        this.currentOrg.set(null);
        this.userRole.set('viewer');
      }
    });
    this.authSubscription = listenerData.subscription;

    try {
      const { data: { session }, error } = await this.supabase.auth.getSession();
      if (error) throw error;
      if (session?.user) {
        this.currentUser.set(session.user);
        await this.loadUserProfile(session.user.id);
      } else {
        this.currentUser.set(null);
        this.currentMember.set(null);
        this.currentOrg.set(null);
        this.permissionError.set(null);
      }
    } catch {
      // Ignore transient session check issues
    } finally {
      this.isInitialized.set(true);
    }
  }

  async retryLoadProfile() {
    const user = this.currentUser();
    if (user?.id) {
      await this.loadUserProfile(user.id);
    }
  }

  async loadUserProfile(userId: string) {
    if (!this.supabase) return;
    this.isLoadingProfile.set(true);
    this.permissionError.set(null);
    try {
      const { data: memberData, error } = await this.supabase
        .from('members')
        .select('*, organizations(*)')
        .eq('user_id', userId)
        .maybeSingle();

      if (error) {
        const isPermErr = error.code === '42501' || (error.message || '').toLowerCase().includes('permission denied');
        if (isPermErr) {
          this.permissionError.set(
            'Permissão negada ao ler a tabela members no Supabase (código 42501). Execute o comando GRANT SELECT no SQL Editor do Supabase.'
          );
        } else {
          this.permissionError.set(error.message || 'Erro ao carregar perfil da organização.');
        }
        this.currentMember.set(null);
        this.currentOrg.set(null);
        this.userRole.set('viewer');
        return;
      }

      if (memberData) {
        const raw = memberData as Record<string, unknown>;
        const role = (raw['role'] as UserRole) || 'viewer';
        this.userRole.set(role);
        this.currentMember.set({
          id: String(raw['id']),
          user_id: String(raw['user_id']),
          org_id: String(raw['org_id']),
          role,
          full_name: String(raw['full_name'] || '')
        });

        const orgRaw = raw['organizations'];
        const orgObj = Array.isArray(orgRaw) ? orgRaw[0] : orgRaw;
        if (orgObj && typeof orgObj === 'object') {
          this.currentOrg.set(orgObj as Organization);
        } else {
          this.currentOrg.set(null);
        }
      } else {
        this.currentMember.set(null);
        this.currentOrg.set(null);
        this.userRole.set('viewer');
      }
    } catch {
      this.currentMember.set(null);
      this.currentOrg.set(null);
    } finally {
      this.isLoadingProfile.set(false);
    }
  }

  async signUp(email: string, pass: string, fullName: string) {
    if (!this.supabase) throw new Error('Supabase não configurado.');
    const { data, error } = await this.supabase.auth.signUp({
      email: email.trim(),
      password: pass,
      options: { data: { full_name: fullName.trim() } }
    });
    if (error) throw new Error(this.translateAuthError(error.message));
    if (data.session?.user) {
      this.currentUser.set(data.session.user);
      await this.loadUserProfile(data.session.user.id);
    }
    return data;
  }

  async signIn(email: string, pass: string) {
    if (!this.supabase) throw new Error('Supabase não configurado.');
    const { data, error } = await this.supabase.auth.signInWithPassword({
      email: email.trim(),
      password: pass
    });
    if (error) throw new Error(this.translateAuthError(error.message));
    if (data.user) {
      this.currentUser.set(data.user);
      await this.loadUserProfile(data.user.id);
    }
    return data;
  }

  async signOut() {
    this.permissionError.set(null);
    if (!this.supabase) {
      this.currentUser.set(null);
      this.currentMember.set(null);
      this.currentOrg.set(null);
      return;
    }
    await this.supabase.auth.signOut();
    this.currentUser.set(null);
    this.currentMember.set(null);
    this.currentOrg.set(null);
    this.userRole.set('viewer');
  }

  async resetPassword(email: string) {
    if (!this.supabase) throw new Error('Supabase não configurado.');
    const redirectTo = typeof window !== 'undefined' ? window.location.origin : undefined;
    const { error } = await this.supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo });
    if (error) throw new Error(this.translateAuthError(error.message));
  }

  async updatePassword(newPassword: string) {
    if (!this.supabase) throw new Error('Supabase não configurado.');
    const { error } = await this.supabase.auth.updateUser({ password: newPassword });
    if (error) throw new Error(this.translateAuthError(error.message));
  }

  async updateLeaderName(fullName: string) {
    if (!this.supabase) throw new Error('Supabase não configurado.');
    const trimmed = fullName.trim();
    if (!trimmed) throw new Error('Informe seu nome.');

    const { data, error } = await this.supabase.auth.updateUser({
      data: { full_name: trimmed }
    });
    if (error) throw new Error(this.translateAuthError(error.message));
    if (data.user) {
      this.currentUser.set(data.user);
    }

    const member = this.currentMember();
    if (member) {
      const { error: memberErr } = await this.supabase
        .from('members')
        .update({ full_name: trimmed })
        .eq('id', member.id);
      if (memberErr) throw new Error(memberErr.message);
      this.currentMember.set({ ...member, full_name: trimmed });
    }
  }

  async createOrganization(orgName: string, leaderName: string) {
    if (!this.supabase) throw new Error('Supabase não configurado.');
    const { data, error } = await this.supabase.rpc('create_organization', {
      org_name: orgName.trim(),
      leader_name: leaderName.trim()
    });
    if (error) throw new Error(this.translateRpcError(error.message));

    const user = this.currentUser();
    if (user?.id) {
      await this.loadUserProfile(user.id);
    }
    return data;
  }

  async joinOrganization(code: string, leaderName: string) {
    if (!this.supabase) throw new Error('Supabase não configurado.');
    const { data, error } = await this.supabase.rpc('join_organization', {
      code: code.trim(),
      leader_name: leaderName.trim()
    });
    if (error) throw new Error(this.translateRpcError(error.message));

    const user = this.currentUser();
    if (user?.id) {
      await this.loadUserProfile(user.id);
    }
    return data;
  }

  getClient(): SupabaseClient | null {
    return this.supabase;
  }

  async getPublicClient(): Promise<SupabaseClient | null> {
    if (typeof window === 'undefined') return null;
    if (this.publicSupabase) return this.publicSupabase;

    const envCreds = this.getBuildEnvCredentials();
    let url = envCreds.url;
    let anonKey = envCreds.anonKey;

    if ((!url || !anonKey) && typeof environment !== 'undefined') {
      url = (environment.supabaseUrl || '').trim();
      anonKey = (environment.supabaseAnonKey || '').trim();
    }

    if (!url || !anonKey) {
      try {
        const response = await fetch('/api/config', { cache: 'no-store' });
        if (response.ok) {
          const data = (await response.json()) as { supabaseUrl?: string; supabaseAnonKey?: string };
          url = (data.supabaseUrl || '').trim();
          anonKey = (data.supabaseAnonKey || '').trim();
        }
      } catch {
        // Ignore network/config fetch error
      }
    }

    if (!url || !anonKey) return null;

    const cleanUrl = url.replace(/\/+$/, '');
    this.publicSupabase = createClient(cleanUrl, anonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false
      }
    });
    return this.publicSupabase;
  }

  getAnonKey(): string {
    return this.supabaseAnonKey;
  }

  getLeaderDisplayName(): string {
    const memberName = this.currentMember()?.full_name?.trim();
    if (memberName) return memberName;
    const metaName = this.currentUser()?.user_metadata?.['full_name'];
    if (typeof metaName === 'string' && metaName.trim()) return metaName.trim();
    const email = this.currentUser()?.email;
    if (email) return email.split('@')[0];
    return 'Líder';
  }

  private translateAuthError(message: string): string {
    const lower = message.toLowerCase();
    if (lower.includes('invalid login credentials')) {
      return 'E-mail ou senha incorretos.';
    }
    if (lower.includes('email not confirmed')) {
      return 'Confirme seu e-mail antes de entrar. Verifique sua caixa de entrada.';
    }
    if (lower.includes('user already registered')) {
      return 'Este e-mail já está cadastrado. Tente entrar na sua conta.';
    }
    if (lower.includes('password should be at least')) {
      return 'A senha deve ter pelo menos 6 caracteres.';
    }
    if (lower.includes('same password') || lower.includes('different from the old password')) {
      return 'A nova senha deve ser diferente da senha atual.';
    }
    if (lower.includes('rate limit') || lower.includes('too many requests')) {
      return 'Muitas tentativas em sequência. Aguarde alguns instantes e tente novamente.';
    }
    return message;
  }

  private translateRpcError(message: string): string {
    const lower = message.toLowerCase();
    if (lower.includes('invalid') || lower.includes('not found') || lower.includes('convite')) {
      return 'Código de convite inválido ou organização não encontrada.';
    }
    if (lower.includes('already')) {
      return 'Você já faz parte de uma organização.';
    }
    return message;
  }
}
