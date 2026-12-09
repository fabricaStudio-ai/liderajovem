import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { SupabaseClient } from '@supabase/supabase-js';
import { SupabaseService } from './supabase.service';
import { DynamicCategory, INITIAL_DYNAMICS, InitialDynamicTemplate } from '../data/initial-dynamics';
import { CLASSIC_DYNAMICS } from '../data/classic-dynamics';
import { normalizeWhatsAppDigits, translateSupabaseError } from '../utils/validation';

export function normalizeDynamicTitle(title: string): string {
  return title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface BoardMember {
  id: string;
  org_id: string;
  name: string;
  role: string;
  area: string;
  whatsapp: string;
  birth_date: string;
  photo_url?: string;
  observations?: string;
  active: boolean;
}

export type TaskStatus = 'pendente' | 'andamento' | 'feito';

export interface TeamTask {
  id: string;
  org_id: string;
  title: string;
  assignee_id?: string;
  assignee_name: string;
  due_date: string;
  status: TaskStatus;
}

export interface DynamicItem {
  id: string;
  org_id: string;
  title: string;
  category: DynamicCategory;
  duration_minutes: number;
  participants: string;
  objective: string;
  materials: string;
  steps: string[];
  bible_reference: string;
  is_favorite: boolean;
}

export interface DynamicUse {
  id: string;
  org_id: string;
  dynamic_id: string;
  meeting_id?: string | null;
  used_at: string;
  rating: number;
  comment?: string;
}

type TableName = 'board_members' | 'team_tasks' | 'dynamics' | 'dynamic_uses';

const FIELD_ALIASES: Record<TableName, Record<string, string[]>> = {
  board_members: {
    org_id: ['org_id'],
    name: ['name', 'full_name', 'nome'],
    role: ['role', 'cargo', 'position'],
    area: ['area', 'department', 'ministry'],
    whatsapp: ['whatsapp', 'phone', 'telefone'],
    birth_date: ['birth_date', 'birthday', 'birthdate', 'data_nascimento'],
    photo_url: ['photo_url', 'avatar_url', 'photo', 'foto_url'],
    observations: ['observations', 'observacoes', 'obs', 'notes'],
    active: ['active', 'is_active', 'ativo']
  },
  team_tasks: {
    org_id: ['org_id'],
    title: ['title', 'titulo', 'name'],
    assignee_id: ['assignee_id', 'member_id', 'assigned_to', 'responsavel_id'],
    assignee_name: ['assignee_name', 'responsible_name', 'assignee', 'responsavel'],
    due_date: ['due_date', 'deadline', 'prazo'],
    status: ['status']
  },
  dynamics: {
    org_id: ['org_id'],
    title: ['title', 'name', 'titulo'],
    category: ['category', 'categoria'],
    duration_minutes: ['duration_minutes', 'duration', 'duration_min', 'duracao_minutos', 'duracao'],
    participants: ['participants', 'people_count', 'num_participants', 'pessoas', 'participantes'],
    objective: ['objective', 'goal', 'objetivo', 'description'],
    materials: ['materials', 'material', 'materiais'],
    steps: ['steps', 'instructions', 'step_by_step', 'passo_a_passo'],
    bible_reference: [
      'bible_reference',
      'bible_ref',
      'biblical_reference',
      'bible_verse',
      'verse',
      'scripture',
      'reference',
      'referencia_biblica',
      'referencia'
    ],
    is_favorite: ['is_favorite', 'favorite', 'favorita']
  },
  dynamic_uses: {
    org_id: ['org_id'],
    dynamic_id: ['dynamic_id', 'dinamica_id'],
    meeting_id: ['meeting_id', 'encontro_id'],
    used_at: ['used_at', 'date', 'used_date', 'data_uso'],
    rating: ['rating', 'stars', 'score', 'avaliacao'],
    comment: ['comment', 'notes', 'observation', 'comentario']
  }
};

@Injectable({
  providedIn: 'root'
})
export class TeamDynamicsService {
  private supabaseService = inject(SupabaseService);

  private tableColumns: Partial<Record<TableName, Set<string>>> = {};
  private tableColumnTypes: Partial<Record<TableName, Record<string, string>>> = {};
  private unsupportedColumns: Record<TableName, Set<string>> = {
    board_members: new Set<string>(),
    team_tasks: new Set<string>(),
    dynamics: new Set<string>(),
    dynamic_uses: new Set<string>()
  };

  boardMembers = signal<BoardMember[]>([]);
  teamTasks = signal<TeamTask[]>([]);
  dynamics = signal<DynamicItem[]>([]);
  dynamicUses = signal<DynamicUse[]>([]);

  loading = signal<boolean>(false);
  errorMessage = signal<string | null>(null);

  canEdit = computed(() => this.supabaseService.userRole() !== 'viewer');
  isAdmin = computed(() => this.supabaseService.userRole() === 'admin');
  pendingClassicDynamicsCount = computed(() => {
    const existing = new Set(this.dynamics().map(d => normalizeDynamicTitle(d.title)));
    return CLASSIC_DYNAMICS.filter(d => !existing.has(normalizeDynamicTitle(d.title))).length;
  });

  constructor() {
    effect(() => {
      const org = this.supabaseService.currentOrg();
      if (org?.id) {
        void this.loadAll(org.id);
      } else {
        this.boardMembers.set([]);
        this.teamTasks.set([]);
        this.dynamics.set([]);
        this.dynamicUses.set([]);
      }
    });
  }

  private getOrgId(): string {
    return this.supabaseService.currentOrg()?.id || '';
  }

  private cacheKey(orgId: string, suffix: string): string {
    return `lj_${suffix}_${orgId}`;
  }

  private saveLocalCache(orgId: string) {
    if (typeof localStorage === 'undefined' || !orgId) return;
    try {
      localStorage.setItem(this.cacheKey(orgId, 'board_members'), JSON.stringify(this.boardMembers()));
      localStorage.setItem(this.cacheKey(orgId, 'team_tasks'), JSON.stringify(this.teamTasks()));
      localStorage.setItem(this.cacheKey(orgId, 'dynamics'), JSON.stringify(this.dynamics()));
      localStorage.setItem(this.cacheKey(orgId, 'dynamic_uses'), JSON.stringify(this.dynamicUses()));
    } catch {
      // ignore storage quota errors
    }
  }

  private loadLocalCache(orgId: string) {
    if (typeof localStorage === 'undefined' || !orgId) return;
    try {
      const bm = localStorage.getItem(this.cacheKey(orgId, 'board_members'));
      const tt = localStorage.getItem(this.cacheKey(orgId, 'team_tasks'));
      const dy = localStorage.getItem(this.cacheKey(orgId, 'dynamics'));
      const du = localStorage.getItem(this.cacheKey(orgId, 'dynamic_uses'));
      if (bm) this.boardMembers.set(JSON.parse(bm) as BoardMember[]);
      if (tt) this.teamTasks.set(JSON.parse(tt) as TeamTask[]);
      if (dy) this.dynamics.set(JSON.parse(dy) as DynamicItem[]);
      if (du) this.dynamicUses.set(JSON.parse(du) as DynamicUse[]);
    } catch {
      // ignore parse errors
    }
  }

  private async discoverTableSchemas(client: SupabaseClient) {
    if (typeof fetch === 'undefined') return;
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
        definitions?: Record<string, { properties?: Record<string, { type?: string; format?: string }> }>;
      };
      if (!spec.definitions) return;

      const tables: TableName[] = ['board_members', 'team_tasks', 'dynamics', 'dynamic_uses'];
      for (const table of tables) {
        const props = spec.definitions[table]?.properties;
        if (props) {
          this.tableColumns[table] = new Set(Object.keys(props));
          const typesMap: Record<string, string> = {};
          for (const [col, meta] of Object.entries(props)) {
            typesMap[col] = meta.type || meta.format || '';
          }
          this.tableColumnTypes[table] = typesMap;
        }
      }
    } catch {
      // Ignore OpenAPI schema inspection failures; runtime PGRST204 fallback handles mismatches
    }
  }

  private recordColumnsFromRows(table: TableName, rows: Record<string, unknown>[]) {
    if (rows.length === 0) return;
    const existing = this.tableColumns[table] ?? new Set<string>();
    for (const key of Object.keys(rows[0])) {
      existing.add(key);
    }
    this.tableColumns[table] = existing;
  }

  private resolveColumnName(table: TableName, logicalField: string): string | null {
    const candidates = FIELD_ALIASES[table][logicalField] || [logicalField];
    const knownCols = this.tableColumns[table];
    const blocked = this.unsupportedColumns[table];

    if (knownCols && knownCols.size > 0) {
      for (const c of candidates) {
        if (knownCols.has(c) && !blocked.has(c)) {
          return c;
        }
      }
      return null;
    }

    for (const c of candidates) {
      if (!blocked.has(c)) {
        return c;
      }
    }
    return null;
  }

  private buildDbPayload(table: TableName, logicalData: Record<string, unknown>): Record<string, unknown> {
    const payload: Record<string, unknown> = {};
    for (const [logicalKey, value] of Object.entries(logicalData)) {
      if (value === undefined) continue;
      const col = this.resolveColumnName(table, logicalKey);
      if (!col) continue;

      if (table === 'dynamics' && logicalKey === 'steps' && Array.isArray(value)) {
        const colType = this.tableColumnTypes['dynamics']?.[col] || '';
        payload[col] = colType === 'string' ? value.join('\n') : value;
      } else {
        payload[col] = value;
      }
    }
    return payload;
  }

  private extractMissingColumn(errorMessage: string): string | null {
    const match = errorMessage.match(/Could not find the '([^']+)' column/);
    return match ? match[1] : null;
  }

  private findLogicalFieldForColumn(table: TableName, colName: string): string | null {
    for (const [logicalKey, aliases] of Object.entries(FIELD_ALIASES[table])) {
      if (aliases.includes(colName)) {
        return logicalKey;
      }
    }
    return null;
  }

  private async insertWithSchemaFallback(
    client: SupabaseClient,
    table: TableName,
    logicalRows: Record<string, unknown>[]
  ): Promise<Record<string, unknown>[]> {
    let forceStepsString = false;

    for (let attempt = 0; attempt < 40; attempt++) {
      const payloads = logicalRows.map(row => {
        const built = this.buildDbPayload(table, row);
        if (forceStepsString && table === 'dynamics') {
          const stepsCol = this.resolveColumnName('dynamics', 'steps');
          if (stepsCol && Array.isArray(built[stepsCol])) {
            built[stepsCol] = (built[stepsCol] as string[]).join('\n');
          }
        }
        return built;
      });

      const { data, error } = await client.from(table).insert(payloads).select();
      if (!error) {
        const rows = (data as Record<string, unknown>[]) || [];
        this.recordColumnsFromRows(table, rows);
        return rows;
      }

      const missingCol = this.extractMissingColumn(error.message || '');
      if (missingCol) {
        this.unsupportedColumns[table].add(missingCol);
        const logicalField = this.findLogicalFieldForColumn(table, missingCol);
        if (logicalField) {
          continue;
        }
      }

      const lowerMsg = (error.message || '').toLowerCase();
      if (
        table === 'dynamics' &&
        !forceStepsString &&
        (lowerMsg.includes('malformed array') || lowerMsg.includes('cannot cast') || lowerMsg.includes('steps'))
      ) {
        forceStepsString = true;
        continue;
      }

      throw new Error(translateSupabaseError(error, `Não foi possível salvar os dados na tabela ${table}.`));
    }

    throw new Error(`Não foi possível salvar os dados na tabela ${table}.`);
  }

  private async updateWithSchemaFallback(
    client: SupabaseClient,
    table: TableName,
    logicalPatch: Record<string, unknown>,
    id: string,
    orgId: string
  ) {
    let forceStepsString = false;

    for (let attempt = 0; attempt < 40; attempt++) {
      const payload = this.buildDbPayload(table, logicalPatch);
      if (forceStepsString && table === 'dynamics') {
        const stepsCol = this.resolveColumnName('dynamics', 'steps');
        if (stepsCol && Array.isArray(payload[stepsCol])) {
          payload[stepsCol] = (payload[stepsCol] as string[]).join('\n');
        }
      }

      if (Object.keys(payload).length === 0) {
        return;
      }

      let query = client.from(table).update(payload).eq('id', id);
      if (orgId) {
        query = query.eq('org_id', orgId);
      }
      const { error } = await query;
      if (!error) {
        return;
      }

      const missingCol = this.extractMissingColumn(error.message || '');
      if (missingCol) {
        this.unsupportedColumns[table].add(missingCol);
        continue;
      }

      const lowerMsg = (error.message || '').toLowerCase();
      if (
        table === 'dynamics' &&
        !forceStepsString &&
        (lowerMsg.includes('malformed array') || lowerMsg.includes('cannot cast') || lowerMsg.includes('steps'))
      ) {
        forceStepsString = true;
        continue;
      }

      throw new Error(translateSupabaseError(error, `Não foi possível atualizar os dados na tabela ${table}.`));
    }
  }

  async loadAll(orgId: string) {
    const client = this.supabaseService.getClient();
    this.loadLocalCache(orgId);
    if (!client) return;

    const cachedDynamics = this.dynamics();
    this.loading.set(true);
    this.errorMessage.set(null);
    try {
      await this.discoverTableSchemas(client);

      const [bmRes, ttRes, dyRes, duRes] = await Promise.all([
        client.from('board_members').select('*').eq('org_id', orgId),
        client.from('team_tasks').select('*').eq('org_id', orgId),
        client.from('dynamics').select('*').eq('org_id', orgId),
        client.from('dynamic_uses').select('*').eq('org_id', orgId)
      ]);

      if (bmRes.data) {
        const prevMembers = this.boardMembers();
        const rows = bmRes.data as Record<string, unknown>[];
        this.recordColumnsFromRows('board_members', rows);
        this.boardMembers.set(
          rows
            .map(r => this.mapBoardMember(r, prevMembers.find(p => p.id === String(r['id']))))
            .sort((a, b) => a.name.localeCompare(b.name))
        );
      }
      if (ttRes.data) {
        const rows = ttRes.data as Record<string, unknown>[];
        this.recordColumnsFromRows('team_tasks', rows);
        this.teamTasks.set(rows.map(r => this.mapTeamTask(r)).sort((a, b) => (a.due_date || '').localeCompare(b.due_date || '')));
      }
      if (dyRes.data) {
        const rows = dyRes.data as Record<string, unknown>[];
        this.recordColumnsFromRows('dynamics', rows);
        this.dynamics.set(
          rows
            .map(r => this.mapDynamic(r, cachedDynamics))
            .sort((a, b) => a.title.localeCompare(b.title))
        );
      }
      if (duRes.data) {
        const rows = duRes.data as Record<string, unknown>[];
        this.recordColumnsFromRows('dynamic_uses', rows);
        this.dynamicUses.set(rows.map(r => this.mapDynamicUse(r)).sort((a, b) => b.used_at.localeCompare(a.used_at)));
      }

      const firstErr = bmRes.error || ttRes.error || dyRes.error || duRes.error;
      if (firstErr) {
        this.errorMessage.set(translateSupabaseError(firstErr));
      } else {
        this.saveLocalCache(orgId);
      }
    } catch {
      this.errorMessage.set('Não foi possível sincronizar os módulos com o Supabase.');
    } finally {
      this.loading.set(false);
    }
  }

  private pickValue(r: Record<string, unknown>, keys: string[]): unknown {
    for (const k of keys) {
      if (r[k] !== undefined && r[k] !== null) {
        return r[k];
      }
    }
    return undefined;
  }

  private mapBoardMember(r: Record<string, unknown>, prevMember?: BoardMember): BoardMember {
    const activeVal = this.pickValue(r, FIELD_ALIASES.board_members['active']);
    const photoVal = this.pickValue(r, FIELD_ALIASES.board_members['photo_url']);
    const hasObsCol = FIELD_ALIASES.board_members['observations'].some(k => k in r);
    const obsVal = this.pickValue(r, FIELD_ALIASES.board_members['observations']);
    return {
      id: String(r['id']),
      org_id: String(r['org_id'] || ''),
      name: String(this.pickValue(r, FIELD_ALIASES.board_members['name']) ?? ''),
      role: String(this.pickValue(r, FIELD_ALIASES.board_members['role']) ?? ''),
      area: String(this.pickValue(r, FIELD_ALIASES.board_members['area']) ?? 'Geral'),
      whatsapp: normalizeWhatsAppDigits(String(this.pickValue(r, FIELD_ALIASES.board_members['whatsapp']) ?? '')),
      birth_date: String(this.pickValue(r, FIELD_ALIASES.board_members['birth_date']) ?? ''),
      photo_url: photoVal ? String(photoVal) : undefined,
      observations: hasObsCol ? (obsVal ? String(obsVal) : undefined) : prevMember?.observations,
      active: activeVal !== false
    };
  }

  private mapTeamTask(r: Record<string, unknown>): TeamTask {
    const st = String(this.pickValue(r, FIELD_ALIASES.team_tasks['status']) ?? 'pendente');
    const validStatus: TaskStatus = st === 'andamento' || st === 'feito' ? st : 'pendente';
    const assigneeIdVal = this.pickValue(r, FIELD_ALIASES.team_tasks['assignee_id']);
    return {
      id: String(r['id']),
      org_id: String(r['org_id'] || ''),
      title: String(this.pickValue(r, FIELD_ALIASES.team_tasks['title']) ?? ''),
      assignee_id: assigneeIdVal ? String(assigneeIdVal) : undefined,
      assignee_name: String(this.pickValue(r, FIELD_ALIASES.team_tasks['assignee_name']) ?? ''),
      due_date: String(this.pickValue(r, FIELD_ALIASES.team_tasks['due_date']) ?? ''),
      status: validStatus
    };
  }

  private mapDynamic(r: Record<string, unknown>, fallbackList: DynamicItem[] = []): DynamicItem {
    let parsedSteps: string[] = [];
    const rawSteps = this.pickValue(r, FIELD_ALIASES.dynamics['steps']);
    if (Array.isArray(rawSteps)) {
      parsedSteps = rawSteps.map(s => String(s));
    } else if (typeof rawSteps === 'string') {
      parsedSteps = rawSteps.split('\n').map(s => s.trim()).filter(Boolean);
    }

    const id = String(r['id']);
    const title = String(this.pickValue(r, FIELD_ALIASES.dynamics['title']) ?? '');
    const normalizedTitle = normalizeDynamicTitle(title);
    let bibleRef = String(this.pickValue(r, FIELD_ALIASES.dynamics['bible_reference']) ?? '');
    if (!bibleRef) {
      const cached = fallbackList.find(d => d.id === id || (normalizedTitle && normalizeDynamicTitle(d.title) === normalizedTitle));
      if (cached?.bible_reference) {
        bibleRef = cached.bible_reference;
      } else {
        const templateMatch =
          CLASSIC_DYNAMICS.find(d => normalizeDynamicTitle(d.title) === normalizedTitle) ||
          INITIAL_DYNAMICS.find(d => normalizeDynamicTitle(d.title) === normalizedTitle);
        if (templateMatch?.bible_reference) {
          bibleRef = templateMatch.bible_reference;
        }
      }
    }

    return {
      id,
      org_id: String(r['org_id'] || ''),
      title,
      category: String(this.pickValue(r, FIELD_ALIASES.dynamics['category']) ?? 'Quebra-gelo') as DynamicCategory,
      duration_minutes: Number(this.pickValue(r, FIELD_ALIASES.dynamics['duration_minutes']) ?? 15),
      participants: String(this.pickValue(r, FIELD_ALIASES.dynamics['participants']) ?? ''),
      objective: String(this.pickValue(r, FIELD_ALIASES.dynamics['objective']) ?? ''),
      materials: String(this.pickValue(r, FIELD_ALIASES.dynamics['materials']) ?? ''),
      steps: parsedSteps,
      bible_reference: bibleRef,
      is_favorite: Boolean(this.pickValue(r, FIELD_ALIASES.dynamics['is_favorite']) ?? false)
    };
  }

  private mapDynamicUse(r: Record<string, unknown>): DynamicUse {
    const meetingVal = this.pickValue(r, FIELD_ALIASES.dynamic_uses['meeting_id']);
    const commentVal = this.pickValue(r, FIELD_ALIASES.dynamic_uses['comment']);
    return {
      id: String(r['id']),
      org_id: String(r['org_id'] || ''),
      dynamic_id: String(this.pickValue(r, FIELD_ALIASES.dynamic_uses['dynamic_id']) ?? ''),
      meeting_id: meetingVal ? String(meetingVal) : null,
      used_at: String(this.pickValue(r, FIELD_ALIASES.dynamic_uses['used_at']) ?? ''),
      rating: Number(this.pickValue(r, FIELD_ALIASES.dynamic_uses['rating']) ?? 5),
      comment: commentVal ? String(commentVal) : undefined
    };
  }

  // ---- DIRETORIA E EQUIPE ----

  async addBoardMember(data: Omit<BoardMember, 'id' | 'org_id'>) {
    if (!this.canEdit()) return;
    const orgId = this.getOrgId();
    if (!orgId) return;

    const cleanWhatsapp = normalizeWhatsAppDigits(data.whatsapp);
    const logical = {
      org_id: orgId,
      name: data.name.trim(),
      role: data.role.trim(),
      area: data.area.trim() || 'Geral',
      whatsapp: cleanWhatsapp,
      birth_date: data.birth_date || null,
      photo_url: data.photo_url?.trim() || null,
      observations: data.observations?.trim() || null,
      active: data.active
    };

    const client = this.supabaseService.getClient();
    if (client) {
      const insertedRows = await this.insertWithSchemaFallback(client, 'board_members', [logical]);
      const created = this.mapBoardMember(insertedRows[0], {
        ...data,
        whatsapp: cleanWhatsapp,
        id: String(insertedRows[0]['id']),
        org_id: orgId
      });
      this.boardMembers.update(list => [...list, created].sort((a, b) => a.name.localeCompare(b.name)));
      this.saveLocalCache(orgId);
      return;
    }

    const local: BoardMember = { ...data, whatsapp: cleanWhatsapp, id: 'bm_' + Date.now(), org_id: orgId };
    this.boardMembers.update(list => [...list, local]);
    this.saveLocalCache(orgId);
  }

  async updateBoardMember(id: string, data: Partial<Omit<BoardMember, 'id' | 'org_id'>>) {
    if (!this.canEdit()) return;
    const orgId = this.getOrgId();
    const cleanPatch: Partial<Omit<BoardMember, 'id' | 'org_id'>> = { ...data };
    if (cleanPatch.whatsapp !== undefined) {
      cleanPatch.whatsapp = normalizeWhatsAppDigits(cleanPatch.whatsapp);
    }

    const client = this.supabaseService.getClient();
    if (client && !id.startsWith('bm_')) {
      const logicalPatch: Record<string, unknown> = {};
      if (cleanPatch.name !== undefined) logicalPatch['name'] = cleanPatch.name.trim();
      if (cleanPatch.role !== undefined) logicalPatch['role'] = cleanPatch.role.trim();
      if (cleanPatch.area !== undefined) logicalPatch['area'] = cleanPatch.area.trim() || 'Geral';
      if (cleanPatch.whatsapp !== undefined) logicalPatch['whatsapp'] = cleanPatch.whatsapp;
      if (cleanPatch.birth_date !== undefined) logicalPatch['birth_date'] = cleanPatch.birth_date || null;
      if (cleanPatch.photo_url !== undefined) logicalPatch['photo_url'] = cleanPatch.photo_url?.trim() || null;
      if (cleanPatch.observations !== undefined) logicalPatch['observations'] = cleanPatch.observations?.trim() || null;
      if (cleanPatch.active !== undefined) logicalPatch['active'] = cleanPatch.active;

      await this.updateWithSchemaFallback(client, 'board_members', logicalPatch, id, orgId);
    }

    this.boardMembers.update(list =>
      list
        .map(m => m.id === id ? { ...m, ...cleanPatch } : m)
        .sort((a, b) => a.name.localeCompare(b.name))
    );
    this.saveLocalCache(orgId);
  }

  async archiveBoardMember(id: string, active: boolean) {
    await this.updateBoardMember(id, { active });
  }

  async deleteBoardMember(id: string) {
    if (!this.isAdmin()) {
      throw new Error('Apenas administradores podem excluir definitivamente.');
    }
    const orgId = this.getOrgId();
    const client = this.supabaseService.getClient();
    if (client && !id.startsWith('bm_')) {
      const { error } = await client.from('board_members').delete().eq('id', id).eq('org_id', orgId);
      if (error) throw new Error(translateSupabaseError(error, 'Erro ao excluir membro da equipe.'));
    }

    this.boardMembers.update(list => list.filter(m => m.id !== id));
    this.saveLocalCache(orgId);
  }

  getTeamBirthdaysThisWeek(): BoardMember[] {
    const today = new Date();
    const todayZero = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
    return this.boardMembers().filter(m => {
      if (!m.active || !m.birth_date) return false;
      const parts = m.birth_date.split('-');
      if (parts.length < 3) return false;
      const month = parseInt(parts[1], 10);
      const day = parseInt(parts[2], 10);
      if (Number.isNaN(month) || Number.isNaN(day)) return false;

      let bDate = new Date(today.getFullYear(), month - 1, day).getTime();
      if (bDate < todayZero) {
        bDate = new Date(today.getFullYear() + 1, month - 1, day).getTime();
      }
      const diffDays = Math.ceil((bDate - todayZero) / (1000 * 60 * 60 * 24));
      return diffDays >= 0 && diffDays <= 7;
    });
  }

  // ---- TAREFAS DA EQUIPE ----

  async addTeamTask(data: Omit<TeamTask, 'id' | 'org_id'>) {
    if (!this.canEdit()) return;
    const orgId = this.getOrgId();
    if (!orgId) return;

    const logical = {
      org_id: orgId,
      title: data.title.trim(),
      assignee_id: data.assignee_id || null,
      assignee_name: data.assignee_name.trim(),
      due_date: data.due_date || null,
      status: data.status
    };

    const client = this.supabaseService.getClient();
    if (client) {
      const insertedRows = await this.insertWithSchemaFallback(client, 'team_tasks', [logical]);
      const created = this.mapTeamTask(insertedRows[0]);
      this.teamTasks.update(list => [...list, created]);
      this.saveLocalCache(orgId);
      return;
    }

    const local: TeamTask = { ...data, id: 'tt_' + Date.now(), org_id: orgId };
    this.teamTasks.update(list => [...list, local]);
    this.saveLocalCache(orgId);
  }

  async updateTeamTask(id: string, data: Partial<Omit<TeamTask, 'id' | 'org_id'>>) {
    if (!this.canEdit()) return;
    const orgId = this.getOrgId();
    const client = this.supabaseService.getClient();

    if (client && !id.startsWith('tt_')) {
      const logicalPatch: Record<string, unknown> = {};
      if (data.title !== undefined) logicalPatch['title'] = data.title.trim();
      if (data.assignee_id !== undefined) logicalPatch['assignee_id'] = data.assignee_id || null;
      if (data.assignee_name !== undefined) logicalPatch['assignee_name'] = data.assignee_name.trim();
      if (data.due_date !== undefined) logicalPatch['due_date'] = data.due_date || null;
      if (data.status !== undefined) logicalPatch['status'] = data.status;

      await this.updateWithSchemaFallback(client, 'team_tasks', logicalPatch, id, orgId);
    }

    this.teamTasks.update(list => list.map(t => t.id === id ? {
      ...t,
      ...data,
      ...(data.title !== undefined ? { title: data.title.trim() } : {}),
      ...(data.assignee_name !== undefined ? { assignee_name: data.assignee_name.trim() } : {})
    } : t));
    this.saveLocalCache(orgId);
  }

  async updateTeamTaskStatus(id: string, status: TaskStatus) {
    await this.updateTeamTask(id, { status });
  }

  async deleteTeamTask(id: string) {
    if (!this.isAdmin()) {
      throw new Error('Apenas administradores podem excluir definitivamente.');
    }
    const orgId = this.getOrgId();
    const client = this.supabaseService.getClient();
    if (client && !id.startsWith('tt_')) {
      const { error } = await client.from('team_tasks').delete().eq('id', id).eq('org_id', orgId);
      if (error) throw new Error(translateSupabaseError(error, 'Erro ao excluir tarefa.'));
    }

    this.teamTasks.update(list => list.filter(t => t.id !== id));
    this.saveLocalCache(orgId);
  }

  // ---- DINÂMICAS ----

  private async insertMissingDynamicTemplates(
    templates: InitialDynamicTemplate[]
  ): Promise<{ insertedCount: number; skippedCount: number }> {
    if (!this.canEdit()) {
      return { insertedCount: 0, skippedCount: templates.length };
    }
    const orgId = this.getOrgId();
    if (!orgId) {
      return { insertedCount: 0, skippedCount: templates.length };
    }

    const existingTitles = new Set(this.dynamics().map(d => normalizeDynamicTitle(d.title)));
    const client = this.supabaseService.getClient();

    if (client) {
      await this.discoverTableSchemas(client);
      const { data: existingRows, error: checkError } = await client
        .from('dynamics')
        .select('*')
        .eq('org_id', orgId);

      if (checkError) {
        throw new Error(translateSupabaseError(checkError, 'Não foi possível verificar dinâmicas existentes.'));
      }

      if (existingRows) {
        const rows = existingRows as Record<string, unknown>[];
        this.recordColumnsFromRows('dynamics', rows);
        const mappedExisting = rows
          .map(r => this.mapDynamic(r, this.dynamics()))
          .sort((a, b) => a.title.localeCompare(b.title));
        this.dynamics.set(mappedExisting);
        for (const item of mappedExisting) {
          existingTitles.add(normalizeDynamicTitle(item.title));
        }
      }
    }

    const batchSeen = new Set<string>();
    const missingTemplates: InitialDynamicTemplate[] = [];
    for (const tpl of templates) {
      const key = normalizeDynamicTitle(tpl.title);
      if (!key || existingTitles.has(key) || batchSeen.has(key)) {
        continue;
      }
      batchSeen.add(key);
      missingTemplates.push(tpl);
    }

    if (missingTemplates.length === 0) {
      this.saveLocalCache(orgId);
      return { insertedCount: 0, skippedCount: templates.length };
    }

    const logicalRows = missingTemplates.map(d => ({
      org_id: orgId,
      title: d.title,
      category: d.category,
      duration_minutes: d.duration_minutes,
      participants: d.participants,
      objective: d.objective,
      materials: d.materials,
      steps: d.steps,
      bible_reference: d.bible_reference,
      is_favorite: false
    }));

    if (client) {
      const insertedRows = await this.insertWithSchemaFallback(client, 'dynamics', logicalRows);
      const inserted = insertedRows.map((r, idx) => {
        const mapped = this.mapDynamic(r, this.dynamics());
        if (!mapped.bible_reference && missingTemplates[idx]) {
          mapped.bible_reference = missingTemplates[idx].bible_reference;
        }
        return mapped;
      });
      this.dynamics.update(list => [...list, ...inserted].sort((a, b) => a.title.localeCompare(b.title)));
      this.saveLocalCache(orgId);
      return {
        insertedCount: inserted.length,
        skippedCount: templates.length - missingTemplates.length
      };
    }

    const locals: DynamicItem[] = logicalRows.map((p, idx) => ({
      ...p,
      id: `dyn_${Date.now()}_${idx}`
    }));
    this.dynamics.update(list => [...list, ...locals].sort((a, b) => a.title.localeCompare(b.title)));
    this.saveLocalCache(orgId);
    return {
      insertedCount: locals.length,
      skippedCount: templates.length - missingTemplates.length
    };
  }

  async loadInitialDynamics(): Promise<{ insertedCount: number; skippedCount: number }> {
    return this.insertMissingDynamicTemplates(INITIAL_DYNAMICS);
  }

  async loadClassicDynamics(): Promise<{ insertedCount: number; skippedCount: number }> {
    return this.insertMissingDynamicTemplates(CLASSIC_DYNAMICS);
  }

  async addDynamic(data: Omit<DynamicItem, 'id' | 'org_id'>) {
    if (!this.canEdit()) return;
    const orgId = this.getOrgId();
    if (!orgId) return;

    const logical = {
      org_id: orgId,
      title: data.title.trim(),
      category: data.category,
      duration_minutes: Number(data.duration_minutes) || 15,
      participants: data.participants.trim(),
      objective: data.objective.trim(),
      materials: data.materials.trim(),
      steps: data.steps,
      bible_reference: data.bible_reference.trim(),
      is_favorite: data.is_favorite
    };

    const client = this.supabaseService.getClient();
    if (client) {
      const insertedRows = await this.insertWithSchemaFallback(client, 'dynamics', [logical]);
      const created = this.mapDynamic(insertedRows[0]);
      if (!created.bible_reference && logical.bible_reference) {
        created.bible_reference = logical.bible_reference;
      }
      this.dynamics.update(list => [created, ...list]);
      this.saveLocalCache(orgId);
      return created;
    }

    const local: DynamicItem = { ...data, id: 'dyn_' + Date.now(), org_id: orgId };
    this.dynamics.update(list => [local, ...list]);
    this.saveLocalCache(orgId);
    return local;
  }

  async updateDynamic(id: string, data: Partial<Omit<DynamicItem, 'id' | 'org_id'>>) {
    if (!this.canEdit()) return;
    const orgId = this.getOrgId();
    const client = this.supabaseService.getClient();

    if (client && !id.startsWith('dyn_')) {
      const logicalPatch: Record<string, unknown> = {};
      if (data.title !== undefined) logicalPatch['title'] = data.title.trim();
      if (data.category !== undefined) logicalPatch['category'] = data.category;
      if (data.duration_minutes !== undefined) logicalPatch['duration_minutes'] = Number(data.duration_minutes) || 15;
      if (data.participants !== undefined) logicalPatch['participants'] = data.participants.trim();
      if (data.objective !== undefined) logicalPatch['objective'] = data.objective.trim();
      if (data.materials !== undefined) logicalPatch['materials'] = data.materials.trim();
      if (data.steps !== undefined) logicalPatch['steps'] = data.steps;
      if (data.bible_reference !== undefined) logicalPatch['bible_reference'] = data.bible_reference.trim();
      if (data.is_favorite !== undefined) logicalPatch['is_favorite'] = data.is_favorite;

      await this.updateWithSchemaFallback(client, 'dynamics', logicalPatch, id, orgId);
    }

    this.dynamics.update(list => list.map(d => d.id === id ? { ...d, ...data } : d));
    this.saveLocalCache(orgId);
  }

  async toggleFavoriteDynamic(id: string) {
    if (!this.canEdit()) return;
    const target = this.dynamics().find(d => d.id === id);
    if (!target) return;
    await this.updateDynamic(id, { is_favorite: !target.is_favorite });
  }

  async deleteDynamic(id: string) {
    if (!this.isAdmin()) {
      throw new Error('Apenas administradores podem excluir definitivamente.');
    }
    const orgId = this.getOrgId();
    const client = this.supabaseService.getClient();
    if (client && !id.startsWith('dyn_')) {
      const { error } = await client.from('dynamics').delete().eq('id', id).eq('org_id', orgId);
      if (error) throw new Error(translateSupabaseError(error, 'Erro ao excluir dinâmica.'));
    }

    this.dynamics.update(list => list.filter(d => d.id !== id));
    this.dynamicUses.update(list => list.filter(u => u.dynamic_id !== id));
    this.saveLocalCache(orgId);
  }

  async registerDynamicUse(data: {
    dynamic_id: string;
    meeting_id?: string | null;
    used_at: string;
    rating: number;
    comment?: string;
  }) {
    if (!this.canEdit()) return;
    const orgId = this.getOrgId();
    if (!orgId) return;

    const logical: Record<string, unknown> = {
      org_id: orgId,
      dynamic_id: data.dynamic_id,
      used_at: data.used_at,
      rating: data.rating,
      comment: data.comment?.trim() || null
    };
    if (data.meeting_id) {
      logical['meeting_id'] = data.meeting_id;
    }

    const client = this.supabaseService.getClient();
    if (client) {
      const insertedRows = await this.insertWithSchemaFallback(client, 'dynamic_uses', [logical]);
      const created = this.mapDynamicUse(insertedRows[0]);
      this.dynamicUses.update(list => [created, ...list]);
      this.saveLocalCache(orgId);
      return created;
    }

    const local: DynamicUse = {
      id: 'du_' + Date.now(),
      org_id: orgId,
      dynamic_id: data.dynamic_id,
      meeting_id: data.meeting_id || null,
      used_at: data.used_at,
      rating: data.rating,
      comment: data.comment?.trim()
    };
    this.dynamicUses.update(list => [local, ...list]);
    this.saveLocalCache(orgId);
    return local;
  }

  getDynamicStats(dynamicId: string): {
    lastUsedAt: string | null;
    avgRating: number;
    usesCount: number;
    uses: DynamicUse[];
  } {
    const uses = this.dynamicUses()
      .filter(u => u.dynamic_id === dynamicId)
      .sort((a, b) => b.used_at.localeCompare(a.used_at));

    if (uses.length === 0) {
      return { lastUsedAt: null, avgRating: 0, usesCount: 0, uses: [] };
    }

    const total = uses.reduce((acc, u) => acc + u.rating, 0);
    return {
      lastUsedAt: uses[0].used_at,
      avgRating: Math.round((total / uses.length) * 10) / 10,
      usesCount: uses.length,
      uses
    };
  }

  drawRandomDynamic(candidates: DynamicItem[]): DynamicItem | null {
    if (candidates.length === 0) return null;
    const withLastUsed = candidates.map(d => ({
      dynamic: d,
      lastUsedAt: this.getDynamicStats(d.id).lastUsedAt
    }));

    const neverUsed = withLastUsed.filter(item => !item.lastUsedAt);
    if (neverUsed.length > 0) {
      const idx = Math.floor(Math.random() * neverUsed.length);
      return neverUsed[idx].dynamic;
    }

    const sorted = [...withLastUsed].sort((a, b) =>
      (a.lastUsedAt || '').localeCompare(b.lastUsedAt || '')
    );
    const poolSize = Math.max(1, Math.ceil(sorted.length / 2));
    const oldestPool = sorted.slice(0, poolSize);
    const idx = Math.floor(Math.random() * oldestPool.length);
    return oldestPool[idx].dynamic;
  }
}
