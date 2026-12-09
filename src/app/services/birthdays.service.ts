import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { SupabaseClient } from '@supabase/supabase-js';
import { SupabaseService } from './supabase.service';
import { LiderJovemService } from './lider-jovem.service';
import { TeamDynamicsService } from './team-dynamics.service';

export type BirthdayPersonType = 'youth' | 'team';
export type GreetingTemplateKey = 'curta' | 'versiculo' | 'adolescente' | 'equipe';

export interface BirthdayGreeting {
  id: string;
  org_id: string;
  person_type: BirthdayPersonType;
  person_id: string;
  year: number;
  created_at?: string;
}

export interface BirthdayPersonEntry {
  key: string;
  personType: BirthdayPersonType;
  personId: string;
  name: string;
  firstName: string;
  group: string;
  whatsapp: string;
  birthDate: string;
  birthDay: number;
  birthMonth: number;
  birthYear: number | null;
  turningAge: number | null;
  currentAge: number | null;
  daysUntil: number;
  targetYear: number;
  isToday: boolean;
  isThisWeek: boolean;
  isNext30Days: boolean;
}

export interface MissingBirthDateEntry {
  key: string;
  personType: BirthdayPersonType;
  personId: string;
  name: string;
  group: string;
  whatsapp: string;
}

export const MONTH_NAMES_FULL = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro'
];

export const MONTH_NAMES_SHORT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez'
];

const GREETING_ALIASES: Record<string, string[]> = {
  org_id: ['org_id'],
  person_type: ['person_type', 'type'],
  person_id: ['person_id', 'member_id'],
  year: ['year', 'greeting_year']
};

@Injectable({
  providedIn: 'root'
})
export class BirthdaysService {
  private supabaseService = inject(SupabaseService);
  private liderService = inject(LiderJovemService);
  private teamDynamicsService = inject(TeamDynamicsService);

  private greetingColumns: Set<string> | null = null;
  private unsupportedColumns = new Set<string>();

  greetings = signal<BirthdayGreeting[]>([]);
  loading = signal<boolean>(false);
  greetingsTableAvailable = signal<boolean>(true);

  canEdit = computed(() => this.supabaseService.userRole() !== 'viewer');

  constructor() {
    effect(() => {
      const org = this.supabaseService.currentOrg();
      if (org?.id) {
        void this.loadGreetings(org.id);
      } else {
        this.greetings.set([]);
      }
    });
  }

  private getOrgId(): string {
    return this.supabaseService.currentOrg()?.id || '';
  }

  private isMissingTableError(error: { code?: string; message?: string } | null | undefined): boolean {
    if (!error) return false;
    const code = error.code || '';
    const msg = (error.message || '').toLowerCase();
    return (
      code === '42P01' ||
      code === 'PGRST205' ||
      msg.includes('does not exist') ||
      msg.includes('could not find the table') ||
      msg.includes('schema cache')
    );
  }

  private cacheKey(orgId: string): string {
    return `lj_birthday_greetings_${orgId}`;
  }

  private saveLocalCache(orgId: string) {
    if (typeof localStorage === 'undefined' || !orgId) return;
    try {
      localStorage.setItem(this.cacheKey(orgId), JSON.stringify(this.greetings()));
    } catch {
      // ignore storage quota errors
    }
  }

  private loadLocalCache(orgId: string) {
    if (typeof localStorage === 'undefined' || !orgId) return;
    try {
      const raw = localStorage.getItem(this.cacheKey(orgId));
      if (raw) {
        this.greetings.set(JSON.parse(raw) as BirthdayGreeting[]);
      }
    } catch {
      // ignore parse errors
    }
  }

  private async discoverColumns(client: SupabaseClient) {
    if (this.greetingColumns || typeof fetch === 'undefined') return;
    const baseUrl = this.supabaseService.connectionUrl();
    const anonKey = this.supabaseService.getAnonKey();
    if (!baseUrl || !anonKey) return;

    try {
      const { data: sessionData } = await client.auth.getSession();
      const token = sessionData.session?.access_token || anonKey;
      const res = await fetch(`${baseUrl}/rest/v1/`, {
        method: 'GET',
        headers: {
          apikey: anonKey,
          Authorization: `Bearer ${token}`,
          Accept: 'application/openapi+json'
        }
      });
      if (!res.ok) return;
      const spec = (await res.json()) as {
        definitions?: Record<string, { properties?: Record<string, unknown> }>;
      };
      const props = spec.definitions?.['birthday_greetings']?.properties;
      if (props) {
        this.greetingColumns = new Set(Object.keys(props));
      }
    } catch {
      // Ignore OpenAPI schema inspection errors
    }
  }

  private resolveColumn(logicalKey: string): string | null {
    const candidates = GREETING_ALIASES[logicalKey] || [logicalKey];
    if (this.greetingColumns && this.greetingColumns.size > 0) {
      for (const c of candidates) {
        if (this.greetingColumns.has(c) && !this.unsupportedColumns.has(c)) {
          return c;
        }
      }
      return null;
    }
    for (const c of candidates) {
      if (!this.unsupportedColumns.has(c)) {
        return c;
      }
    }
    return null;
  }

  private mapGreetingRow(r: Record<string, unknown>): BirthdayGreeting {
    const rawType = String(r['person_type'] ?? r['type'] ?? 'youth');
    const personType: BirthdayPersonType = rawType === 'team' ? 'team' : 'youth';
    return {
      id: String(r['id']),
      org_id: String(r['org_id'] || ''),
      person_type: personType,
      person_id: String(r['person_id'] ?? r['member_id'] ?? ''),
      year: Number(r['year'] ?? r['greeting_year'] ?? new Date().getFullYear()),
      created_at: r['created_at'] ? String(r['created_at']) : undefined
    };
  }

  async loadGreetings(orgId: string) {
    this.loadLocalCache(orgId);
    const client = this.supabaseService.getClient();
    if (!client) return;

    this.loading.set(true);
    try {
      await this.discoverColumns(client);
      const { data, error } = await client
        .from('birthday_greetings')
        .select('*')
        .eq('org_id', orgId);

      if (error) {
        if (this.isMissingTableError(error)) {
          this.greetingsTableAvailable.set(false);
        }
        return;
      }

      this.greetingsTableAvailable.set(true);
      if (data) {
        const rows = data as Record<string, unknown>[];
        if (rows.length > 0) {
          this.greetingColumns = new Set([...(this.greetingColumns || []), ...Object.keys(rows[0])]);
        }
        this.greetings.set(rows.map(r => this.mapGreetingRow(r)));
        this.saveLocalCache(orgId);
      }
    } catch {
      // Keep local cache on transient errors
    } finally {
      this.loading.set(false);
    }
  }

  isGreeted(personType: BirthdayPersonType, personId: string, year: number): boolean {
    return this.greetings().some(
      g => g.person_type === personType && g.person_id === personId && g.year === year
    );
  }

  getGreetingYears(personType: BirthdayPersonType, personId: string): number[] {
    const years = new Set<number>();
    for (const g of this.greetings()) {
      if (g.person_type === personType && g.person_id === personId) {
        years.add(g.year);
      }
    }
    return Array.from(years).sort((a, b) => b - a);
  }

  async recordGreeting(personType: BirthdayPersonType, personId: string, year: number) {
    if (!this.canEdit()) return;
    const orgId = this.getOrgId();
    if (!orgId) return;
    if (this.isGreeted(personType, personId, year)) return;

    const client = this.supabaseService.getClient();
    if (client && this.greetingsTableAvailable()) {
      await this.discoverColumns(client);
      for (let attempt = 0; attempt < 10; attempt++) {
        const payload: Record<string, unknown> = {};
        const cOrg = this.resolveColumn('org_id');
        const cType = this.resolveColumn('person_type');
        const cPerson = this.resolveColumn('person_id');
        const cYear = this.resolveColumn('year');
        if (cOrg) payload[cOrg] = orgId;
        if (cType) payload[cType] = personType;
        if (cPerson) payload[cPerson] = personId;
        if (cYear) payload[cYear] = year;

        const { data, error } = await client
          .from('birthday_greetings')
          .insert(payload)
          .select()
          .single();

        if (!error && data) {
          const created = this.mapGreetingRow(data as Record<string, unknown>);
          this.greetings.update(list => [created, ...list]);
          this.saveLocalCache(orgId);
          return;
        }

        if (error) {
          if (this.isMissingTableError(error)) {
            this.greetingsTableAvailable.set(false);
            break;
          }
          const match = (error.message || '').match(/Could not find the '([^']+)' column/);
          if (match?.[1]) {
            this.unsupportedColumns.add(match[1]);
            continue;
          }
          if (error.code === '23505') {
            await this.loadGreetings(orgId);
            return;
          }
          // Silently fallback if table/RLS isn't configured yet, or surface unexpected errors?
          // User specifically requested: "Se o gravar do selo 'Parabenizado' já existir (tabela birthday_greetings), mostrar o selo; se não existir, ignorar."
          return;
        }
      }
    }

    if (!this.greetingsTableAvailable()) {
      return;
    }

    const local: BirthdayGreeting = {
      id: 'bg_' + Date.now(),
      org_id: orgId,
      person_type: personType,
      person_id: personId,
      year
    };
    this.greetings.update(list => [local, ...list]);
    this.saveLocalCache(orgId);
  }

  parseBirthDateParts(birthDate: string): { year: number | null; month: number; day: number } | null {
    const raw = (birthDate || '').trim();
    if (!raw) return null;

    if (raw.includes('-')) {
      const parts = raw.split('-');
      if (parts.length >= 3) {
        const year = parseInt(parts[0], 10);
        const month = parseInt(parts[1], 10);
        const day = parseInt(parts[2], 10);
        if (!Number.isNaN(month) && !Number.isNaN(day) && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
          return { year: Number.isNaN(year) ? null : year, month, day };
        }
      }
    } else if (raw.includes('/')) {
      const parts = raw.split('/');
      if (parts.length >= 2) {
        const day = parseInt(parts[0], 10);
        const month = parseInt(parts[1], 10);
        const year = parts[2] ? parseInt(parts[2], 10) : NaN;
        if (!Number.isNaN(month) && !Number.isNaN(day) && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
          return { year: Number.isNaN(year) ? null : year, month, day };
        }
      }
    }
    return null;
  }

  calculateAgeSummary(birthDate: string): {
    currentAge: number | null;
    turningAge: number | null;
    daysUntil: number | null;
  } {
    const parsed = this.parseBirthDateParts(birthDate);
    if (!parsed) {
      return { currentAge: null, turningAge: null, daysUntil: null };
    }

    const now = new Date();
    const todayZero = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const currentYear = todayZero.getFullYear();

    let nextBirthday = new Date(currentYear, parsed.month - 1, parsed.day);
    if (nextBirthday.getTime() < todayZero.getTime()) {
      nextBirthday = new Date(currentYear + 1, parsed.month - 1, parsed.day);
    }

    const daysUntil = Math.round((nextBirthday.getTime() - todayZero.getTime()) / 86400000);
    let currentAge: number | null = null;
    let turningAge: number | null = null;

    if (parsed.year && parsed.year > 1900 && parsed.year <= currentYear) {
      turningAge = nextBirthday.getFullYear() - parsed.year;
      currentAge = currentYear - parsed.year;
      const hadBirthdayThisYear =
        now.getMonth() + 1 > parsed.month ||
        (now.getMonth() + 1 === parsed.month && now.getDate() >= parsed.day);
      if (!hadBirthdayThisYear) {
        currentAge = Math.max(0, currentAge - 1);
      }
    }

    return { currentAge, turningAge, daysUntil };
  }

  isBirthdayToday(birthDate: string): boolean {
    const parsed = this.parseBirthDateParts(birthDate);
    if (!parsed) return false;
    const now = new Date();
    return parsed.month === now.getMonth() + 1 && parsed.day === now.getDate();
  }

  isBirthdayThisWeek(birthDate: string): boolean {
    const { daysUntil } = this.calculateAgeSummary(birthDate);
    return daysUntil !== null && daysUntil >= 0 && daysUntil <= 7;
  }

  allBirthdays = computed<BirthdayPersonEntry[]>(() => {
    const now = new Date();
    const todayZero = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const currentYear = todayZero.getFullYear();
    const entries: BirthdayPersonEntry[] = [];

    const pushEntry = (
      personType: BirthdayPersonType,
      personId: string,
      name: string,
      group: string,
      whatsapp: string,
      birthDate: string
    ) => {
      const parsed = this.parseBirthDateParts(birthDate);
      if (!parsed) return;

      let nextBirthday = new Date(currentYear, parsed.month - 1, parsed.day);
      if (nextBirthday.getTime() < todayZero.getTime()) {
        nextBirthday = new Date(currentYear + 1, parsed.month - 1, parsed.day);
      }

      const daysUntil = Math.round((nextBirthday.getTime() - todayZero.getTime()) / 86400000);
      const targetYear = nextBirthday.getFullYear();
      const { currentAge, turningAge } = this.calculateAgeSummary(birthDate);
      const firstName = name.trim().split(/\s+/)[0] || 'amigo(a)';

      entries.push({
        key: `${personType}_${personId}`,
        personType,
        personId,
        name,
        firstName,
        group,
        whatsapp,
        birthDate,
        birthDay: parsed.day,
        birthMonth: parsed.month,
        birthYear: parsed.year,
        turningAge,
        currentAge,
        daysUntil,
        targetYear,
        isToday: daysUntil === 0,
        isThisWeek: daysUntil >= 0 && daysUntil <= 7,
        isNext30Days: daysUntil >= 0 && daysUntil <= 30
      });
    };

    for (const y of this.liderService.activeYouths()) {
      pushEntry('youth', y.id, y.name, y.cellGroup || 'Sem grupo', y.whatsapp, y.birthDate);
    }

    for (const m of this.teamDynamicsService.boardMembers()) {
      if (!m.active) continue;
      const groupLabel = [m.role, m.area].filter(Boolean).join(' · ') || 'Equipe';
      pushEntry('team', m.id, m.name, groupLabel, m.whatsapp, m.birth_date);
    }

    return entries.sort((a, b) => a.daysUntil - b.daysUntil || a.name.localeCompare(b.name));
  });

  missingBirthDates = computed<MissingBirthDateEntry[]>(() => {
    const missing: MissingBirthDateEntry[] = [];

    for (const y of this.liderService.activeYouths()) {
      if (!this.parseBirthDateParts(y.birthDate)) {
        missing.push({
          key: `youth_${y.id}`,
          personType: 'youth',
          personId: y.id,
          name: y.name,
          group: y.cellGroup || 'Sem grupo',
          whatsapp: y.whatsapp
        });
      }
    }

    for (const m of this.teamDynamicsService.boardMembers()) {
      if (!m.active) continue;
      if (!this.parseBirthDateParts(m.birth_date)) {
        missing.push({
          key: `team_${m.id}`,
          personType: 'team',
          personId: m.id,
          name: m.name,
          group: [m.role, m.area].filter(Boolean).join(' · ') || 'Equipe',
          whatsapp: m.whatsapp
        });
      }
    }

    return missing.sort((a, b) => a.name.localeCompare(b.name));
  });

  getTemplateMessage(template: GreetingTemplateKey, firstName: string): string {
    switch (template) {
      case 'curta':
        return `Feliz aniversário, ${firstName}! 🎂 Que Deus abençoe muito a sua vida, sua família e seus sonhos. Um grande abraço!`;
      case 'versiculo':
        return `Feliz aniversário, ${firstName}! 🎉 "O Senhor te abençoe e te guarde; o Senhor faça resplandecer o Seu rosto sobre ti e te dê a paz" (Nm 6:24-26). Feliz novo ciclo! 🙏`;
      case 'adolescente':
        return `Parabéns, ${firstName}! 🥳🎂 Que este novo ano seja cheio da presença de Deus, alegria, amizades verdadeiras e grandes conquistas. Aproveita muito o seu dia!`;
      case 'equipe':
        return `Feliz aniversário, ${firstName}! 🙌🎂 Muito obrigado por servir com tanto amor e dedicação na nossa equipe. Que Deus renove suas forças e multiplique Suas bênçãos sobre você!`;
    }
  }

  buildWhatsAppUrl(phone: string, message: string): string {
    const digits = (phone || '').replace(/\D/g, '');
    if (!digits) {
      return `https://wa.me/?text=${encodeURIComponent(message)}`;
    }
    const withCountry = digits.startsWith('55') ? digits : `55${digits}`;
    return `https://wa.me/${withCountry}?text=${encodeURIComponent(message)}`;
  }

  generateIcsContent(entries: BirthdayPersonEntry[]): string {
    const pad = (n: number) => String(n).padStart(2, '0');
    const now = new Date();
    const stamp =
      `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T` +
      `${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}Z`;

    const lines: string[] = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Lider Jovem//Aniversariantes//PT-BR',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH'
    ];

    for (const p of entries) {
      const startDate = `${p.targetYear}${pad(p.birthMonth)}${pad(p.birthDay)}`;
      const nextDayDateObj = new Date(p.targetYear, p.birthMonth - 1, p.birthDay + 1);
      const endDate =
        `${nextDayDateObj.getFullYear()}${pad(nextDayDateObj.getMonth() + 1)}${pad(nextDayDateObj.getDate())}`;
      const roleLabel = p.personType === 'team' ? 'Equipe' : 'Jovem';
      const safeName = p.name.replace(/[,;\\]/g, ' ');
      const safeGroup = p.group.replace(/[,;\\]/g, ' ');

      lines.push(
        'BEGIN:VEVENT',
        `UID:${p.personType}-${p.personId}@liderjovem.app`,
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${startDate}`,
        `DTEND;VALUE=DATE:${endDate}`,
        'RRULE:FREQ=YEARLY',
        `SUMMARY:🎂 Aniversário de ${safeName}`,
        `DESCRIPTION:${roleLabel} · ${safeGroup}`,
        'END:VEVENT'
      );
    }

    lines.push('END:VCALENDAR');
    return lines.join('\r\n');
  }
}
