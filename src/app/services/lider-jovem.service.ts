import { Injectable, signal, computed, effect, inject } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { normalizeWhatsAppDigits, translateSupabaseError } from '../utils/validation';

export interface Note {
  id: string;
  youth_id: string;
  date: string;
  text: string;
  source: 'text' | 'voice';
  author?: string;
}

export type CareStatus = 'verde' | 'amarelo' | 'vermelho';
export type StatusMode = 'automatico' | 'manual';

export interface StatusHistoryEntry {
  id: string;
  org_id: string;
  youth_id: string;
  previous_status: CareStatus | null;
  new_status: CareStatus;
  reason?: string;
  mode?: StatusMode;
  author: string;
  created_at: string;
}

export interface YouthCareSummary {
  youthId: string;
  effectiveStatus: CareStatus | null;
  autoStatus: CareStatus;
  statusMode: StatusMode;
  careReason?: string;
  suggestedStatus: CareStatus | null;
  consecutiveAbsences: number;
  daysSinceLastContact: number | null;
  noContactOver14Days: boolean;
  redWithoutRecentNote: boolean;
  lastContactAt?: string;
  statusUpdatedAt?: string;
}

export interface CareAlertItem {
  youth: Youth;
  summary: YouthCareSummary;
  isSnoozed: boolean;
  snoozedUntil?: string;
}

export interface Youth {
  id: string;
  org_id: string;
  name: string;
  whatsapp: string;
  birthDate: string;
  cellGroup: string;
  guardianName?: string;
  observations?: string;
  active?: boolean;
  careStatus?: CareStatus | null;
  statusMode?: StatusMode;
  careReason?: string;
  lastContactAt?: string;
  statusUpdatedAt?: string;
  createdAt?: string;
  notes: Note[];
}

export type MeetingType = 'culto' | 'celula' | 'ensaio' | 'evento';

export interface Meeting {
  id: string;
  org_id: string;
  date: string;
  name: string;
  type: MeetingType;
  agenda_event_id?: string | null;
}

export interface AttendanceRecord {
  id: string;
  meetingId: string;
  youthId: string;
  present: boolean;
}

export interface PixSettings {
  pixKey: string;
  receiverName: string;
}

export interface FinancialEvent {
  id: string;
  org_id: string;
  name: string;
  date: string;
  goalAmount: number;
  perPersonAmount: number;
  participantIds: string[];
}

export interface FinancialTransaction {
  id: string;
  org_id: string;
  eventId: string;
  type: 'entrada' | 'saida';
  amount: number;
  description: string;
  category: 'alimentacao' | 'transporte' | 'material' | 'camisetas' | 'contribuicao' | 'lembrancinhas' | 'outros';
  date: string;
  paymentMethod: 'pix' | 'dinheiro' | 'cartao';
  orderId?: string;
}

export interface YouthPayment {
  id: string;
  eventId: string;
  youthId: string;
  paidAmount: number;
  status: 'pago' | 'parcial' | 'pendente';
}

export type CampaignType = 'camiseta' | 'lembrancinha' | 'outro';
export type CampaignStatus = 'aberta' | 'fechada' | 'producao' | 'entregue';
export type PaymentStatus = 'pago' | 'parcial' | 'pendente';

export interface OrderCampaign {
  id: string;
  org_id: string;
  name: string;
  type: CampaignType;
  unitPrice: number;
  deadline: string;
  deliveryDate: string;
  photoUrl?: string;
  status: CampaignStatus;
}

export interface YouthOrder {
  id: string;
  campaignId: string;
  youthId: string;
  size: string;
  quantity: number;
  notes?: string;
  paidAmount: number;
  paymentStatus: PaymentStatus;
  pickedUp: boolean;
  pickedUpDate?: string;
}

export type ThemeMode = 'claro' | 'escuro' | 'automatico';

@Injectable({
  providedIn: 'root'
})
export class LiderJovemService {
  private supabaseService = inject(SupabaseService);

  private youthColumns: Set<string> | null = null;
  private unsupportedYouthColumns = new Set<string>();
  private statusHistoryColumns: Set<string> | null = null;
  private unsupportedHistoryColumns = new Set<string>();

  youths = signal<Youth[]>([]);
  activeYouths = computed(() => this.youths().filter(y => y.active !== false));
  statusHistory = signal<StatusHistoryEntry[]>([]);
  alertSnoozes = signal<Record<string, string>>({});
  meetings = signal<Meeting[]>([]);
  attendance = signal<AttendanceRecord[]>([]);
  financialEvents = signal<FinancialEvent[]>([]);
  financialTransactions = signal<FinancialTransaction[]>([]);
  youthPayments = signal<YouthPayment[]>([]);
  campaigns = signal<OrderCampaign[]>([]);
  orders = signal<YouthOrder[]>([]);
  themeMode = signal<ThemeMode>('automatico');

  requestedMeetingAction = signal<{ meetingId: string; seq: number } | null>(null);
  private meetingActionSeq = 0;

  requestOpenMeeting(meetingId: string) {
    this.meetingActionSeq += 1;
    this.requestedMeetingAction.set({ meetingId, seq: this.meetingActionSeq });
  }

  clearRequestedMeeting() {
    this.requestedMeetingAction.set(null);
  }

  pixSettings = computed<PixSettings>(() => {
    const org = this.supabaseService.currentOrg();
    return {
      pixKey: org?.pix_key || '11987654321',
      receiverName: org?.pix_name || 'Igreja Comunidade Jovem'
    };
  });

  constructor() {
    this.initTheme();
    this.loadFromLocalStorage();
    effect(() => {
      const org = this.supabaseService.currentOrg();
      if (org) {
        this.loadDataFromSupabase(org.id);
      }
    });
  }

  private initTheme() {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem('lider_jovem_theme_v4') as ThemeMode;
      if (saved === 'claro' || saved === 'escuro' || saved === 'automatico') {
        this.themeMode.set(saved);
      }
    }
    this.applyThemeToDOM();
    if (typeof window !== 'undefined' && window.matchMedia) {
      window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
        if (this.themeMode() === 'automatico') {
          this.applyThemeToDOM();
        }
      });
    }
  }

  setThemeMode(mode: ThemeMode) {
    this.themeMode.set(mode);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('lider_jovem_theme_v4', mode);
    }
    this.applyThemeToDOM();
  }

  private applyThemeToDOM() {
    if (typeof document === 'undefined') return;
    const mode = this.themeMode();
    const root = document.documentElement;
    if (mode === 'escuro') {
      root.classList.add('dark');
    } else if (mode === 'claro') {
      root.classList.remove('dark');
    } else {
      const prefersDark = typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
      if (prefersDark) root.classList.add('dark');
      else root.classList.remove('dark');
    }
  }

  private loadFromLocalStorage() {
    if (typeof localStorage === 'undefined') return;
    try {
      const savedYouths = localStorage.getItem('lj_youths');
      const savedMeetings = localStorage.getItem('lj_meetings');
      const savedAttendance = localStorage.getItem('lj_attendance');
      const savedFinEvents = localStorage.getItem('lj_fin_events');
      const savedFinTx = localStorage.getItem('lj_fin_tx');
      const savedYouthPayments = localStorage.getItem('lj_youth_payments');
      const savedCampaigns = localStorage.getItem('lj_campaigns');
      const savedOrders = localStorage.getItem('lj_orders');
      const savedHistory = localStorage.getItem('lj_status_history');
      const savedSnoozes = localStorage.getItem('lj_alert_snoozes');

      if (savedYouths) this.youths.set(JSON.parse(savedYouths));
      if (savedMeetings) this.meetings.set(JSON.parse(savedMeetings));
      if (savedAttendance) this.attendance.set(JSON.parse(savedAttendance));
      if (savedFinEvents) this.financialEvents.set(JSON.parse(savedFinEvents));
      if (savedFinTx) this.financialTransactions.set(JSON.parse(savedFinTx));
      if (savedYouthPayments) this.youthPayments.set(JSON.parse(savedYouthPayments));
      if (savedCampaigns) this.campaigns.set(JSON.parse(savedCampaigns));
      if (savedOrders) this.orders.set(JSON.parse(savedOrders));
      if (savedHistory) this.statusHistory.set(JSON.parse(savedHistory));
      if (savedSnoozes) this.alertSnoozes.set(JSON.parse(savedSnoozes));
    } catch (e) {
      console.error('Error loading local storage fallback', e);
    }
  }

  private saveToLocalStorage() {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem('lj_youths', JSON.stringify(this.youths()));
      localStorage.setItem('lj_meetings', JSON.stringify(this.meetings()));
      localStorage.setItem('lj_attendance', JSON.stringify(this.attendance()));
      localStorage.setItem('lj_fin_events', JSON.stringify(this.financialEvents()));
      localStorage.setItem('lj_fin_tx', JSON.stringify(this.financialTransactions()));
      localStorage.setItem('lj_youth_payments', JSON.stringify(this.youthPayments()));
      localStorage.setItem('lj_campaigns', JSON.stringify(this.campaigns()));
      localStorage.setItem('lj_orders', JSON.stringify(this.orders()));
      localStorage.setItem('lj_status_history', JSON.stringify(this.statusHistory()));
      localStorage.setItem('lj_alert_snoozes', JSON.stringify(this.alertSnoozes()));
    } catch (e) {
      console.error('Error saving to localStorage', e);
    }
  }

  private async discoverYouthColumns() {
    if (this.youthColumns && this.statusHistoryColumns) return;
    if (typeof fetch === 'undefined') return;
    const baseUrl = this.supabaseService.connectionUrl();
    const anonKey = this.supabaseService.getAnonKey();
    const client = this.supabaseService.getClient();
    if (!baseUrl || !anonKey || !client) return;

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
      const props = spec.definitions?.['youths']?.properties;
      if (props) {
        this.youthColumns = new Set(Object.keys(props));
      }
      const histProps = spec.definitions?.['status_history']?.properties;
      if (histProps) {
        this.statusHistoryColumns = new Set(Object.keys(histProps));
      }
    } catch {
      // Ignore OpenAPI schema inspection errors
    }
  }

  private resolveYouthCol(candidates: string[]): string | null {
    if (this.youthColumns && this.youthColumns.size > 0) {
      for (const c of candidates) {
        if (this.youthColumns.has(c) && !this.unsupportedYouthColumns.has(c)) {
          return c;
        }
      }
      return null;
    }
    for (const c of candidates) {
      if (!this.unsupportedYouthColumns.has(c)) {
        return c;
      }
    }
    return null;
  }

  private resolveHistoryCol(candidates: string[]): string | null {
    if (this.statusHistoryColumns && this.statusHistoryColumns.size > 0) {
      for (const c of candidates) {
        if (this.statusHistoryColumns.has(c) && !this.unsupportedHistoryColumns.has(c)) {
          return c;
        }
      }
      return null;
    }
    for (const c of candidates) {
      if (!this.unsupportedHistoryColumns.has(c)) {
        return c;
      }
    }
    return null;
  }

  private normalizeCareStatus(raw: unknown): CareStatus | undefined {
    if (typeof raw !== 'string') return undefined;
    const val = raw.trim().toLowerCase();
    if (val === 'verde' || val === 'green' || val === 'bem') return 'verde';
    if (val === 'amarelo' || val === 'yellow' || val === 'atencao' || val === 'atenção') return 'amarelo';
    if (val === 'vermelho' || val === 'red' || val === 'preocupante') return 'vermelho';
    return undefined;
  }

  private normalizeStatusMode(raw: unknown): StatusMode {
    if (typeof raw !== 'string') return 'automatico';
    const val = raw.trim().toLowerCase();
    return val === 'manual' ? 'manual' : 'automatico';
  }

  private mapYouthRow(y: Record<string, unknown>, prevYouth?: Youth): Youth {
    const hasActiveCol = 'active' in y || 'is_active' in y || 'ativo' in y;
    const rawActive = y['active'] ?? y['is_active'] ?? y['ativo'];
    const active = hasActiveCol
      ? rawActive !== false && rawActive !== 'false' && rawActive !== 0
      : prevYouth?.active ?? true;

    const hasObsCol = 'observations' in y || 'observacoes' in y || 'obs' in y || 'notes_text' in y;
    const rawObs = y['observations'] ?? y['observacoes'] ?? y['obs'] ?? y['notes_text'];
    const observations = hasObsCol
      ? (rawObs ? String(rawObs) : undefined)
      : prevYouth?.observations;

    const hasCareStatus = 'care_status' in y;
    const rawCare = y['care_status'];
    const careStatus = hasCareStatus
      ? (rawCare !== null && rawCare !== undefined && String(rawCare).trim() !== '' ? this.normalizeCareStatus(rawCare) : null)
      : prevYouth?.careStatus ?? null;

    const hasStatusMode = 'status_mode' in y;
    const statusMode = hasStatusMode
      ? this.normalizeStatusMode(y['status_mode'])
      : prevYouth?.statusMode ?? 'automatico';

    const hasCareReason = 'care_reason' in y;
    const careReason = hasCareReason
      ? (y['care_reason'] ? String(y['care_reason']) : undefined)
      : prevYouth?.careReason;

    const hasLastContact = 'last_contact_at' in y;
    const lastContactAt = hasLastContact
      ? (y['last_contact_at'] ? String(y['last_contact_at']) : undefined)
      : prevYouth?.lastContactAt;

    const hasStatusUpdated = 'status_updated_at' in y;
    const statusUpdatedAt = hasStatusUpdated
      ? (y['status_updated_at'] ? String(y['status_updated_at']) : undefined)
      : prevYouth?.statusUpdatedAt;

    const createdAt = y['created_at'] ? String(y['created_at']) : prevYouth?.createdAt;

    return {
      id: String(y['id']),
      org_id: String(y['org_id'] || ''),
      name: String(y['name'] || y['full_name'] || y['nome'] || ''),
      whatsapp: normalizeWhatsAppDigits(String(y['whatsapp'] || y['phone'] || y['telefone'] || '')),
      birthDate: String(y['birth_date'] || y['birthdate'] || y['birthday'] || y['data_nascimento'] || y['birthDate'] || ''),
      cellGroup: String(y['cell_group'] || y['group_name'] || y['cell'] || y['grupo'] || y['celula'] || y['cellGroup'] || ''),
      guardianName: (y['guardian_name'] || y['guardian'] || y['responsavel'] || y['guardianName'])
        ? String(y['guardian_name'] || y['guardian'] || y['responsavel'] || y['guardianName'])
        : undefined,
      observations,
      active,
      careStatus,
      statusMode,
      careReason,
      lastContactAt,
      statusUpdatedAt,
      createdAt,
      notes: ((y['notes'] as Record<string, unknown>[]) || []).map(n => ({
        id: String(n['id']),
        youth_id: String(n['youth_id']),
        date: String(n['date']),
        text: String(n['text']),
        source: (n['source'] === 'voice' ? 'voice' : 'text') as 'text' | 'voice',
        author: n['author'] ? String(n['author']) : undefined
      }))
    };
  }

  private mapStatusHistoryRow(row: Record<string, unknown>): StatusHistoryEntry {
    const prevRaw = row['previous_status'] ?? row['old_status'] ?? row['from_status'];
    const newRaw = row['new_status'] ?? row['status'] ?? row['to_status'];
    const reasonRaw = row['reason'] ?? row['care_reason'] ?? row['motivo'];
    const authorRaw = row['author'] ?? row['changed_by'] ?? row['leader_name'];
    const modeRaw = row['mode'] ?? row['status_mode'];
    const createdRaw = row['created_at'] ?? row['changed_at'] ?? new Date().toISOString();

    return {
      id: String(row['id']),
      org_id: String(row['org_id'] || ''),
      youth_id: String(row['youth_id']),
      previous_status: this.normalizeCareStatus(prevRaw) ?? null,
      new_status: this.normalizeCareStatus(newRaw) ?? 'verde',
      reason: reasonRaw ? String(reasonRaw) : undefined,
      mode: modeRaw ? this.normalizeStatusMode(modeRaw) : undefined,
      author: authorRaw ? String(authorRaw) : 'Líder',
      created_at: String(createdRaw)
    };
  }

  async loadDataFromSupabase(orgId: string) {
    const client = this.supabaseService.getClient();
    if (!client) return;

    try {
      await this.discoverYouthColumns();

      let youthsData: Record<string, unknown>[] | null = null;
      const withNotes = await client.from('youths').select('*, notes(*)').eq('org_id', orgId);
      if (!withNotes.error && withNotes.data) {
        youthsData = withNotes.data as Record<string, unknown>[];
      } else {
        const plainYouths = await client.from('youths').select('*').eq('org_id', orgId);
        if (!plainYouths.error && plainYouths.data) {
          youthsData = plainYouths.data as Record<string, unknown>[];
        }
      }

      if (youthsData && youthsData.length > 0) {
        const previousYouths = this.youths();
        this.youthColumns = new Set([...(this.youthColumns || []), ...Object.keys(youthsData[0])]);
        this.youths.set(youthsData.map(y => {
          const prev = previousYouths.find(p => p.id === String(y['id']));
          return this.mapYouthRow(y, prev);
        }));
      }

      const { data: meetingsData } = await client.from('meetings').select('*').eq('org_id', orgId);
      if (meetingsData?.length) {
        const prevMeetings = this.meetings();
        this.meetings.set(meetingsData.map((m: Record<string, unknown>) => {
          const prev = prevMeetings.find(p => p.id === String(m['id']));
          const hasAgendaEventId = 'agenda_event_id' in m;
          return {
            id: String(m['id']),
            org_id: String(m['org_id'] || orgId),
            date: String(m['date']),
            name: String(m['name']),
            type: (m['type'] || 'culto') as MeetingType,
            agenda_event_id: hasAgendaEventId
              ? (m['agenda_event_id'] ? String(m['agenda_event_id']) : null)
              : (prev?.agenda_event_id ?? null)
          };
        }));
      }

      const { data: attData } = await client.from('attendance').select('*').eq('org_id', orgId);
      if (attData?.length) {
        this.attendance.set(attData.map((a: Record<string, unknown>) => ({
          id: String(a['id']),
          meetingId: String(a['meeting_id']),
          youthId: String(a['youth_id']),
          present: Boolean(a['present'])
        })));
      }

      const { data: finEventsData } = await client.from('fin_events').select('*').eq('org_id', orgId);
      if (finEventsData?.length) {
        this.financialEvents.set(finEventsData.map((e: Record<string, unknown>) => ({
          id: String(e['id']),
          org_id: String(e['org_id']),
          name: String(e['name']),
          date: String(e['date']),
          goalAmount: Number(e['goal_amount'] || 0),
          perPersonAmount: Number(e['per_person_amount'] || 0),
          participantIds: (e['participant_ids'] as string[]) || []
        })));
      }

      const { data: finEntriesData } = await client.from('fin_entries').select('*').eq('org_id', orgId);
      if (finEntriesData?.length) {
        this.financialTransactions.set(finEntriesData.map((t: Record<string, unknown>) => ({
          id: String(t['id']),
          org_id: String(t['org_id']),
          eventId: String(t['event_id'] || 'general'),
          type: t['type'] as 'entrada' | 'saida',
          amount: Number(t['amount'] || 0),
          description: String(t['description']),
          category: t['category'] as FinancialTransaction['category'],
          date: String(t['date']),
          paymentMethod: (t['payment_method'] || 'pix') as 'pix' | 'dinheiro' | 'cartao',
          orderId: t['order_id'] ? String(t['order_id']) : undefined
        })));
      }

      const { data: chargesData } = await client.from('fin_charges').select('*');
      if (chargesData?.length) {
        this.youthPayments.set(chargesData.map((p: Record<string, unknown>) => ({
          id: String(p['id']),
          eventId: String(p['event_id']),
          youthId: String(p['youth_id']),
          paidAmount: Number(p['paid_amount'] || 0),
          status: (p['status'] || 'pendente') as 'pago' | 'parcial' | 'pendente'
        })));
      }

      const { data: campaignsData } = await client.from('campaigns').select('*').eq('org_id', orgId);
      if (campaignsData?.length) {
        const previousCampaigns = this.campaigns();
        this.campaigns.set(campaignsData.map((c: Record<string, unknown>) => {
          const prev = previousCampaigns.find(p => p.id === String(c['id']));
          const hasPhoto = 'photo_url' in c;
          return {
            id: String(c['id']),
            org_id: String(c['org_id']),
            name: String(c['name']),
            type: c['type'] as CampaignType,
            unitPrice: Number(c['unit_price'] || 0),
            deadline: String(c['deadline']),
            deliveryDate: String(c['delivery_date']),
            photoUrl: hasPhoto ? (c['photo_url'] ? String(c['photo_url']) : undefined) : prev?.photoUrl,
            status: (c['status'] || 'aberta') as CampaignStatus
          };
        }));
      }

      const { data: ordersData } = await client.from('orders').select('*');
      if (ordersData?.length) {
        this.orders.set(ordersData.map((o: Record<string, unknown>) => ({
          id: String(o['id']),
          campaignId: String(o['campaign_id']),
          youthId: String(o['youth_id']),
          size: String(o['size']),
          quantity: Number(o['quantity']),
          notes: o['notes'] ? String(o['notes']) : undefined,
          paidAmount: Number(o['paid_amount'] || 0),
          paymentStatus: (o['payment_status'] || 'pendente') as PaymentStatus,
          pickedUp: Boolean(o['picked_up']),
          pickedUpDate: o['picked_up_date'] ? String(o['picked_up_date']) : undefined
        })));
      }

      if (this.supabaseService.userRole() !== 'viewer') {
        const { data: historyData, error: historyError } = await client
          .from('status_history')
          .select('*')
          .eq('org_id', orgId);
        if (!historyError && historyData) {
          const rows = (historyData as Record<string, unknown>[]).map(r => this.mapStatusHistoryRow(r));
          rows.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
          this.statusHistory.set(rows);
        }
      } else {
        this.statusHistory.set([]);
      }

      if (typeof localStorage !== 'undefined') {
        try {
          const rawSnoozes = localStorage.getItem(`lj_alert_snoozes_${orgId}`);
          if (rawSnoozes) {
            this.alertSnoozes.set(JSON.parse(rawSnoozes));
          }
        } catch {
          // Ignore snooze parse error
        }
      }

    } catch (e) {
      console.error('Error loading data from Supabase', e);
    }
  }

  async migrateLocalToSupabase(): Promise<{ youthsCount: number; meetingsCount: number }> {
    const org = this.supabaseService.currentOrg();
    const client = this.supabaseService.getClient();
    if (!org || !client) throw new Error('Organização ou Supabase não conectados.');

    this.loadFromLocalStorage();
    const orgId = org.id;
    let youthsCount = 0;
    let meetingsCount = 0;

    for (const y of this.youths()) {
      const { data, error } = await client.from('youths').upsert({
        id: y.id.length > 15 ? y.id : undefined,
        org_id: orgId,
        name: y.name,
        whatsapp: normalizeWhatsAppDigits(y.whatsapp),
        birth_date: y.birthDate || null,
        cell_group: y.cellGroup,
        guardian_name: y.guardianName || null
      }).select().single();
      if (error) throw new Error(translateSupabaseError(error));
      youthsCount += 1;

      if (data && y.notes) {
        for (const n of y.notes) {
          await client.from('notes').insert({
            youth_id: data.id,
            date: n.date,
            text: n.text,
            source: n.source || 'text',
            author: n.author || 'Líder'
          });
        }
      }
    }

    for (const m of this.meetings()) {
      const { error } = await client.from('meetings').upsert({
        org_id: orgId,
        name: m.name,
        date: m.date,
        type: m.type
      });
      if (error) throw new Error(translateSupabaseError(error));
      meetingsCount += 1;
    }

    await this.loadDataFromSupabase(orgId);
    return { youthsCount, meetingsCount };
  }

  async updatePixSettings(settings: PixSettings) {
    const org = this.supabaseService.currentOrg();
    const client = this.supabaseService.getClient();
    if (org && client) {
      const { error } = await client.from('organizations').update({
        pix_key: settings.pixKey,
        pix_name: settings.receiverName
      }).eq('id', org.id);
      if (error) {
        throw new Error(translateSupabaseError(error, 'Erro ao atualizar configurações do Pix.'));
      }

      this.supabaseService.currentOrg.set({
        ...org,
        pix_key: settings.pixKey,
        pix_name: settings.receiverName
      });
    }
  }

  private buildYouthPayload(orgId: string | undefined, youth: Partial<Omit<Youth, 'id' | 'notes' | 'org_id'>>): Record<string, unknown> {
    const payload: Record<string, unknown> = {};
    if (orgId) {
      payload['org_id'] = orgId;
    }
    if (youth.name !== undefined) {
      const col = this.resolveYouthCol(['name', 'full_name', 'nome']);
      if (col) payload[col] = youth.name.trim();
    }
    if (youth.whatsapp !== undefined) {
      const col = this.resolveYouthCol(['whatsapp', 'phone', 'telefone', 'celular']);
      if (col) payload[col] = normalizeWhatsAppDigits(youth.whatsapp);
    }
    if (youth.birthDate !== undefined) {
      const col = this.resolveYouthCol(['birth_date', 'birthdate', 'birthday', 'data_nascimento', 'birthDate']);
      if (col) payload[col] = youth.birthDate.trim() || null;
    }
    if (youth.cellGroup !== undefined) {
      const col = this.resolveYouthCol(['cell_group', 'group_name', 'cell', 'grupo', 'celula', 'cellGroup']);
      if (col) payload[col] = youth.cellGroup.trim();
    }
    if (youth.guardianName !== undefined) {
      const col = this.resolveYouthCol(['guardian_name', 'guardian', 'responsavel', 'nome_responsavel', 'guardianName']);
      if (col) payload[col] = youth.guardianName.trim() || null;
    }
    if (youth.observations !== undefined) {
      const col = this.resolveYouthCol(['observations', 'observacoes', 'obs', 'notes_text', 'bio']);
      if (col) payload[col] = youth.observations.trim() || null;
    }
    if (youth.active !== undefined) {
      const col = this.resolveYouthCol(['active', 'is_active', 'ativo']);
      if (col) payload[col] = youth.active;
    }
    if (youth.careStatus !== undefined) {
      const col = this.resolveYouthCol(['care_status']);
      if (col) {
        if (youth.careStatus === 'verde' || youth.careStatus === 'amarelo' || youth.careStatus === 'vermelho') {
          payload[col] = youth.careStatus;
        } else if (youth.careStatus === null) {
          payload[col] = null;
        }
      }
    }
    if (youth.statusMode !== undefined) {
      const col = this.resolveYouthCol(['status_mode']);
      if (col) payload[col] = youth.statusMode;
    }
    if ('careReason' in youth) {
      const col = this.resolveYouthCol(['care_reason']);
      if (col) payload[col] = youth.careReason?.trim() || null;
    }
    if (youth.lastContactAt !== undefined) {
      const col = this.resolveYouthCol(['last_contact_at']);
      if (col) payload[col] = youth.lastContactAt || null;
    }
    if (youth.statusUpdatedAt !== undefined) {
      const col = this.resolveYouthCol(['status_updated_at']);
      if (col) payload[col] = youth.statusUpdatedAt || null;
    }
    return payload;
  }

  private buildStatusHistoryPayload(orgId: string, entry: StatusHistoryEntry): Record<string, unknown> {
    const payload: Record<string, unknown> = {
      org_id: orgId,
      youth_id: entry.youth_id
    };

    const prevCol = this.resolveHistoryCol(['previous_status', 'old_status', 'from_status']);
    if (prevCol) payload[prevCol] = entry.previous_status;

    const newCol = this.resolveHistoryCol(['new_status', 'status', 'to_status']);
    if (newCol) payload[newCol] = entry.new_status;

    const reasonCol = this.resolveHistoryCol(['reason', 'care_reason', 'motivo']);
    if (reasonCol) payload[reasonCol] = entry.reason || null;

    const modeCol = this.resolveHistoryCol(['mode', 'status_mode']);
    if (modeCol && entry.mode) payload[modeCol] = entry.mode;

    const authorCol = this.resolveHistoryCol(['author', 'changed_by', 'leader_name']);
    if (authorCol) payload[authorCol] = entry.author;

    const createdCol = this.resolveHistoryCol(['created_at', 'changed_at']);
    if (createdCol) payload[createdCol] = entry.created_at;

    return payload;
  }

  private formatYouthDbError(error: { code?: string; message?: string }): string {
    return translateSupabaseError(error, 'Erro ao salvar jovem no Supabase.');
  }

  private async recordStatusHistoryEntry(
    orgId: string,
    youthId: string,
    previousStatus: CareStatus | null,
    newStatus: CareStatus,
    mode: StatusMode,
    reason?: string,
    createdAtIso?: string
  ) {
    const nowIso = createdAtIso || new Date().toISOString();
    const author = this.supabaseService.getLeaderDisplayName();
    const entry: StatusHistoryEntry = {
      id: 'sh_' + Date.now(),
      org_id: orgId || 'demo',
      youth_id: youthId,
      previous_status: previousStatus,
      new_status: newStatus,
      reason: reason?.trim() || undefined,
      mode,
      author,
      created_at: nowIso
    };

    const client = this.supabaseService.getClient();
    if (orgId && client && !youthId.startsWith('y_')) {
      await this.discoverYouthColumns();
      for (let attempt = 0; attempt < 15; attempt++) {
        const payload = this.buildStatusHistoryPayload(orgId, entry);
        const { data, error } = await client.from('status_history').insert(payload).select().single();
        if (!error && data) {
          const row = data as Record<string, unknown>;
          entry.id = String(row['id'] || entry.id);
          if (row['created_at']) entry.created_at = String(row['created_at']);
          break;
        }
        if (error) {
          const match =
            (error.message || '').match(/Could not find the '([^']+)' column/) ||
            (error.message || '').match(/column "([^"]+)"(?: of relation "[^"]+")? does not exist/);
          if (match?.[1]) {
            this.unsupportedHistoryColumns.add(match[1]);
            continue;
          }
          throw new Error(translateSupabaseError(error, 'Erro ao registrar histórico de status no Supabase.'));
        }
      }
    }

    this.statusHistory.update(list => [entry, ...list]);
    this.saveToLocalStorage();
  }

  async addYouth(youth: Omit<Youth, 'id' | 'notes' | 'org_id'>): Promise<Youth> {
    if (!youth.careStatus || !['verde', 'amarelo', 'vermelho'].includes(youth.careStatus)) {
      throw new Error('Escolha o status do jovem');
    }
    const org = this.supabaseService.currentOrg();
    const client = this.supabaseService.getClient();
    const cleanWhatsapp = normalizeWhatsAppDigits(youth.whatsapp);
    const nowIso = new Date().toISOString();
    const normalizedInput = {
      ...youth,
      whatsapp: cleanWhatsapp,
      active: youth.active !== false,
      careStatus: youth.careStatus,
      statusMode: youth.statusMode || 'automatico',
      careReason: youth.careReason?.trim() || undefined,
      statusUpdatedAt: youth.statusUpdatedAt || nowIso
    };

    let createdYouth: Youth | null = null;

    if (org && client) {
      await this.discoverYouthColumns();

      for (let attempt = 0; attempt < 20; attempt++) {
        const payload = this.buildYouthPayload(org.id, normalizedInput);
        const { data, error } = await client.from('youths').insert(payload).select().single();
        if (!error && data) {
          const row = data as Record<string, unknown>;
          this.youthColumns = new Set([...(this.youthColumns || []), ...Object.keys(row)]);
          createdYouth = this.mapYouthRow(row, {
            id: String(row['id']),
            org_id: org.id,
            ...normalizedInput,
            notes: []
          });
          this.youths.update(list => [createdYouth!, ...list]);
          this.saveToLocalStorage();
          break;
        }

        if (error) {
          const match = (error.message || '').match(/Could not find the '([^']+)' column/);
          if (match?.[1]) {
            this.unsupportedYouthColumns.add(match[1]);
            continue;
          }
          throw new Error(this.formatYouthDbError(error));
        }
      }
      if (!createdYouth) {
        throw new Error('Não foi possível gravar o jovem na tabela youths.');
      }
    } else {
      createdYouth = {
        ...normalizedInput,
        id: 'y_' + Date.now(),
        org_id: org?.id || 'demo',
        notes: []
      };
      this.youths.update(list => [createdYouth!, ...list]);
      this.saveToLocalStorage();
    }

    if (
      normalizedInput.statusMode === 'manual' ||
      normalizedInput.careStatus !== 'verde' ||
      normalizedInput.careReason
    ) {
      try {
        await this.recordStatusHistoryEntry(
          createdYouth.org_id,
          createdYouth.id,
          null,
          normalizedInput.careStatus,
          normalizedInput.statusMode,
          normalizedInput.careReason,
          nowIso
        );
      } catch {
        // Youth was already persisted; do not block form completion if status_history table is unavailable
      }
    }

    return createdYouth;
  }

  async updateYouth(id: string, updated: Partial<Youth>) {
    const client = this.supabaseService.getClient();
    const normalizedPatch: Partial<Youth> = { ...updated };
    if (normalizedPatch.whatsapp !== undefined) {
      normalizedPatch.whatsapp = normalizeWhatsAppDigits(normalizedPatch.whatsapp);
    }

    if (client && !id.startsWith('y_')) {
      await this.discoverYouthColumns();
      for (let attempt = 0; attempt < 20; attempt++) {
        const payload = this.buildYouthPayload(undefined, normalizedPatch);
        if (Object.keys(payload).length === 0) break;

        const { error } = await client.from('youths').update(payload).eq('id', id);
        if (!error) break;

        const match =
          (error.message || '').match(/Could not find the '([^']+)' column/) ||
          (error.message || '').match(/column "([^"]+)"(?: of relation "[^"]+")? does not exist/);
        if (match?.[1]) {
          this.unsupportedYouthColumns.add(match[1]);
          continue;
        }
        throw new Error(this.formatYouthDbError(error));
      }
    }

    this.youths.update(list => list.map(y => y.id === id ? { ...y, ...normalizedPatch } : y));
    this.saveToLocalStorage();
  }

  async archiveYouth(id: string, active: boolean) {
    await this.updateYouth(id, { active });
  }

  async updateYouthCareStatus(
    youthId: string,
    input: { status: CareStatus; mode: StatusMode; reason?: string }
  ) {
    if (this.supabaseService.userRole() === 'viewer') {
      throw new Error('Seu papel de visualização não permite alterar o status.');
    }
    if (!input.status || !['verde', 'amarelo', 'vermelho'].includes(input.status)) {
      throw new Error('Escolha o status do jovem');
    }
    const youth = this.youths().find(y => y.id === youthId);
    if (!youth) {
      throw new Error('Jovem não encontrado.');
    }

    const prevSummary = this.youthCareSummaries()[youthId];
    const previousStatus: CareStatus | null = prevSummary?.effectiveStatus ?? youth.careStatus ?? null;
    const nowIso = new Date().toISOString();
    const cleanReason = input.reason?.trim() || undefined;

    await this.updateYouth(youthId, {
      careStatus: input.status,
      statusMode: input.mode,
      careReason: cleanReason,
      statusUpdatedAt: nowIso
    });

    const orgId = this.supabaseService.currentOrg()?.id || youth.org_id || 'demo';
    try {
      await this.recordStatusHistoryEntry(
        orgId,
        youthId,
        previousStatus,
        input.status,
        input.mode,
        cleanReason,
        nowIso
      );
    } catch {
      // Youth care status was already persisted; do not fail if status_history is unavailable
    }
  }

  async acceptAutoCareStatus(youthId: string) {
    const summary = this.youthCareSummaries()[youthId];
    if (!summary || !summary.suggestedStatus) return;
    await this.updateYouthCareStatus(youthId, {
      status: summary.suggestedStatus,
      mode: 'automatico',
      reason: 'Sugestão automática aceita pela frequência'
    });
  }

  async registerYouthContact(youthId: string, quickNoteText?: string) {
    if (this.supabaseService.userRole() === 'viewer') {
      throw new Error('Seu papel de visualização não permite registrar contatos.');
    }
    const nowIso = new Date().toISOString();
    await this.updateYouth(youthId, {
      lastContactAt: nowIso
    });

    const author = this.supabaseService.getLeaderDisplayName();
    const text = quickNoteText?.trim() || 'Contato pastoral registrado.';
    await this.addNoteToYouth(youthId, text, 'text', author);
  }

  snoozeAlert(youthId: string, days = 7) {
    if (this.supabaseService.userRole() === 'viewer') {
      throw new Error('Seu papel de visualização não permite silenciar alertas.');
    }
    const until = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
    this.alertSnoozes.update(prev => ({ ...prev, [youthId]: until }));
    this.persistSnoozes();
  }

  unsnoozeAlert(youthId: string) {
    if (this.supabaseService.userRole() === 'viewer') return;
    this.alertSnoozes.update(prev => {
      const next = { ...prev };
      delete next[youthId];
      return next;
    });
    this.persistSnoozes();
  }

  private persistSnoozes() {
    this.saveToLocalStorage();
    const orgId = this.supabaseService.currentOrg()?.id;
    if (orgId && typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(`lj_alert_snoozes_${orgId}`, JSON.stringify(this.alertSnoozes()));
      } catch {
        // Ignore storage errors
      }
    }
  }

  async deleteYouth(id: string) {
    if (this.supabaseService.userRole() !== 'admin') {
      throw new Error('Apenas administradores podem excluir definitivamente.');
    }
    const client = this.supabaseService.getClient();
    const org = this.supabaseService.currentOrg();
    if (client && !id.startsWith('y_')) {
      let query = client.from('youths').delete().eq('id', id);
      if (org?.id) {
        query = query.eq('org_id', org.id);
      }
      const { error } = await query;
      if (error) {
        throw new Error(this.formatYouthDbError(error));
      }
    }

    this.youths.update(list => list.filter(y => y.id !== id));
    this.attendance.update(list => list.filter(a => a.youthId !== id));
    this.youthPayments.update(list => list.filter(p => p.youthId !== id));
    this.orders.update(list => list.filter(o => o.youthId !== id));
    this.saveToLocalStorage();
  }

  async addNoteToYouth(youthId: string, text: string, source: 'text' | 'voice' = 'text', author = 'Líder') {
    const org = this.supabaseService.currentOrg();
    const newNote: Note = {
      id: 'n_' + Date.now(),
      youth_id: youthId,
      date: new Date().toISOString().split('T')[0],
      text: text.trim(),
      source,
      author
    };

    const client = this.supabaseService.getClient();
    if (client && !youthId.startsWith('y_')) {
      const payload: Record<string, unknown> = {
        youth_id: youthId,
        date: newNote.date,
        text: newNote.text,
        source,
        author
      };
      if (org?.id) {
        payload['org_id'] = org.id;
      }
      const { data, error } = await client.from('notes').insert(payload).select().single();
      if (error && (error.message || '').includes("Could not find the 'org_id' column")) {
        delete payload['org_id'];
        const retry = await client.from('notes').insert(payload).select().single();
        if (retry.error) {
          throw new Error(translateSupabaseError(retry.error, 'Erro ao salvar anotação.'));
        }
        if (retry.data) newNote.id = retry.data.id;
      } else if (error) {
        throw new Error(translateSupabaseError(error, 'Erro ao salvar anotação.'));
      } else if (data) {
        newNote.id = data.id;
      }
    }

    this.youths.update(list => list.map(y => {
      if (y.id === youthId) {
        return { ...y, notes: [newNote, ...y.notes] };
      }
      return y;
    }));
    this.saveToLocalStorage();
  }

  async updateNoteToYouth(youthId: string, noteId: string, text: string, source?: 'text' | 'voice') {
    const cleanText = text.trim();
    if (!cleanText) {
      throw new Error('A anotação não pode ficar vazia.');
    }

    const client = this.supabaseService.getClient();
    if (client && !noteId.startsWith('n_')) {
      const payload: Record<string, unknown> = { text: cleanText };
      if (source) payload['source'] = source;
      const { error } = await client.from('notes').update(payload).eq('id', noteId);
      if (error) {
        throw new Error(translateSupabaseError(error, 'Erro ao atualizar anotação.'));
      }
    }

    this.youths.update(list => list.map(y => {
      if (y.id === youthId) {
        return {
          ...y,
          notes: y.notes.map(n => n.id === noteId ? { ...n, text: cleanText, ...(source ? { source } : {}) } : n)
        };
      }
      return y;
    }));
    this.saveToLocalStorage();
  }

  async deleteNote(youthId: string, noteId: string) {
    if (this.supabaseService.userRole() !== 'admin') {
      throw new Error('Apenas administradores podem excluir definitivamente.');
    }
    const client = this.supabaseService.getClient();
    if (client && !noteId.startsWith('n_')) {
      const { error } = await client.from('notes').delete().eq('id', noteId);
      if (error) {
        throw new Error(translateSupabaseError(error, 'Erro ao excluir anotação.'));
      }
    }

    this.youths.update(list => list.map(y => {
      if (y.id === youthId) {
        return { ...y, notes: y.notes.filter(n => n.id !== noteId) };
      }
      return y;
    }));
    this.saveToLocalStorage();
  }

  async addMeeting(meeting: Omit<Meeting, 'id' | 'org_id'>): Promise<string> {
    const org = this.supabaseService.currentOrg();
    const id = 'm_' + Date.now();
    const newMeeting: Meeting = {
      ...meeting,
      id,
      org_id: org?.id || 'demo',
      agenda_event_id: meeting.agenda_event_id ?? null
    };

    const client = this.supabaseService.getClient();
    if (org && client) {
      const payload: Record<string, unknown> = {
        org_id: org.id,
        name: meeting.name.trim(),
        date: meeting.date,
        type: meeting.type
      };
      if (meeting.agenda_event_id && !meeting.agenda_event_id.startsWith('ag_')) {
        payload['agenda_event_id'] = meeting.agenda_event_id;
      }

      let { data, error } = await client.from('meetings').insert(payload).select().single();
      if (error && (error.message || '').includes("Could not find the 'agenda_event_id' column")) {
        delete payload['agenda_event_id'];
        const retry = await client.from('meetings').insert(payload).select().single();
        data = retry.data;
        error = retry.error;
      }
      if (error) {
        throw new Error(translateSupabaseError(error, 'Erro ao criar encontro.'));
      }
      const createdId = data ? String(data.id) : id;
      this.meetings.update(list => [{ ...newMeeting, id: createdId }, ...list]);
      this.saveToLocalStorage();
      return createdId;
    }

    this.meetings.update(list => [newMeeting, ...list]);
    this.saveToLocalStorage();
    return id;
  }

  async updateMeeting(id: string, updated: Partial<Omit<Meeting, 'id' | 'org_id'>>) {
    const client = this.supabaseService.getClient();
    const org = this.supabaseService.currentOrg();
    const cleanPatch: Partial<Meeting> = {
      ...(updated.name !== undefined ? { name: updated.name.trim() } : {}),
      ...(updated.date !== undefined ? { date: updated.date } : {}),
      ...(updated.type !== undefined ? { type: updated.type } : {}),
      ...(updated.agenda_event_id !== undefined ? { agenda_event_id: updated.agenda_event_id } : {})
    };

    if (client && !id.startsWith('m_')) {
      const dbPatch: Record<string, unknown> = { ...cleanPatch };
      if (typeof dbPatch['agenda_event_id'] === 'string' && dbPatch['agenda_event_id'].startsWith('ag_')) {
        dbPatch['agenda_event_id'] = null;
      }
      let query = client.from('meetings').update(dbPatch).eq('id', id);
      if (org?.id) query = query.eq('org_id', org.id);
      let { error } = await query;
      if (error && (error.message || '').includes("Could not find the 'agenda_event_id' column")) {
        delete dbPatch['agenda_event_id'];
        if (Object.keys(dbPatch).length > 0) {
          let retryQuery = client.from('meetings').update(dbPatch).eq('id', id);
          if (org?.id) retryQuery = retryQuery.eq('org_id', org.id);
          const retry = await retryQuery;
          error = retry.error;
        } else {
          error = null;
        }
      }
      if (error) {
        throw new Error(translateSupabaseError(error, 'Erro ao atualizar encontro.'));
      }
    }

    this.meetings.update(list => list.map(m => m.id === id ? { ...m, ...cleanPatch } : m));
    this.saveToLocalStorage();
  }

  async deleteMeeting(id: string) {
    if (this.supabaseService.userRole() !== 'admin') {
      throw new Error('Apenas administradores podem excluir definitivamente.');
    }
    const client = this.supabaseService.getClient();
    const org = this.supabaseService.currentOrg();
    if (client && !id.startsWith('m_')) {
      let query = client.from('meetings').delete().eq('id', id);
      if (org?.id) query = query.eq('org_id', org.id);
      const { error } = await query;
      if (error) {
        throw new Error(translateSupabaseError(error, 'Erro ao excluir encontro.'));
      }
    }

    this.meetings.update(list => list.filter(m => m.id !== id));
    this.attendance.update(list => list.filter(a => a.meetingId !== id));
    this.saveToLocalStorage();
  }

  async setAttendance(meetingId: string, youthId: string, present: boolean) {
    const previous = this.attendance();
    this.attendance.update(list => {
      const existingIndex = list.findIndex(a => a.meetingId === meetingId && a.youthId === youthId);
      if (existingIndex >= 0) {
        const copy = [...list];
        copy[existingIndex] = { ...copy[existingIndex], present };
        return copy;
      } else {
        return [...list, { id: 'a_' + Date.now(), meetingId, youthId, present }];
      }
    });

    const org = this.supabaseService.currentOrg();
    const client = this.supabaseService.getClient();
    if (org && client && !meetingId.startsWith('m_') && !youthId.startsWith('y_')) {
      const { error } = await client.from('attendance').upsert({
        org_id: org.id,
        meeting_id: meetingId,
        youth_id: youthId,
        present
      }, { onConflict: 'meeting_id,youth_id' });
      if (error) {
        this.attendance.set(previous);
        throw new Error(translateSupabaseError(error, 'Erro ao atualizar presença.'));
      }
    }
    this.saveToLocalStorage();
  }

  async addFinancialEvent(event: Omit<FinancialEvent, 'id' | 'org_id'>): Promise<string> {
    const org = this.supabaseService.currentOrg();
    const id = 'fe_' + Date.now();
    const newEvent: FinancialEvent = { ...event, id, org_id: org?.id || 'demo' };

    const client = this.supabaseService.getClient();
    if (org && client) {
      const { data, error } = await client.from('fin_events').insert({
        org_id: org.id,
        name: event.name.trim(),
        date: event.date,
        goal_amount: event.goalAmount,
        per_person_amount: event.perPersonAmount,
        participant_ids: event.participantIds
      }).select().single();
      if (error) {
        throw new Error(translateSupabaseError(error, 'Erro ao criar evento financeiro.'));
      }
      const createdId = data ? String(data.id) : id;
      this.financialEvents.update(list => [{ ...newEvent, id: createdId }, ...list]);
      this.saveToLocalStorage();
      return createdId;
    }

    this.financialEvents.update(list => [newEvent, ...list]);
    this.saveToLocalStorage();
    return id;
  }

  async updateFinancialEvent(eventId: string, updated: Partial<Omit<FinancialEvent, 'id' | 'org_id'>>) {
    const client = this.supabaseService.getClient();
    const org = this.supabaseService.currentOrg();

    if (client && !eventId.startsWith('fe_')) {
      const payload: Record<string, unknown> = {};
      if (updated.name !== undefined) payload['name'] = updated.name.trim();
      if (updated.date !== undefined) payload['date'] = updated.date;
      if (updated.goalAmount !== undefined) payload['goal_amount'] = updated.goalAmount;
      if (updated.perPersonAmount !== undefined) payload['per_person_amount'] = updated.perPersonAmount;
      if (updated.participantIds !== undefined) payload['participant_ids'] = updated.participantIds;

      let query = client.from('fin_events').update(payload).eq('id', eventId);
      if (org?.id) query = query.eq('org_id', org.id);
      const { error } = await query;
      if (error) {
        throw new Error(translateSupabaseError(error, 'Erro ao atualizar evento financeiro.'));
      }
    }

    this.financialEvents.update(list => list.map(e => e.id === eventId ? {
      ...e,
      ...updated,
      ...(updated.name !== undefined ? { name: updated.name.trim() } : {})
    } : e));

    // Recalculate payment statuses if perPersonAmount changed
    if (updated.perPersonAmount !== undefined) {
      const targetAmount = updated.perPersonAmount;
      this.youthPayments.update(list => list.map(p => {
        if (p.eventId !== eventId) return p;
        let status: 'pago' | 'parcial' | 'pendente' = 'pendente';
        if (p.paidAmount >= targetAmount && targetAmount > 0) status = 'pago';
        else if (p.paidAmount > 0) status = 'parcial';
        return { ...p, status };
      }));
    }

    this.saveToLocalStorage();
  }

  async deleteFinancialEvent(eventId: string) {
    if (this.supabaseService.userRole() !== 'admin') {
      throw new Error('Apenas administradores podem excluir definitivamente.');
    }
    const client = this.supabaseService.getClient();
    const org = this.supabaseService.currentOrg();
    if (client && !eventId.startsWith('fe_')) {
      let query = client.from('fin_events').delete().eq('id', eventId);
      if (org?.id) query = query.eq('org_id', org.id);
      const { error } = await query;
      if (error) {
        throw new Error(translateSupabaseError(error, 'Erro ao excluir evento financeiro.'));
      }
    }

    this.financialEvents.update(list => list.filter(e => e.id !== eventId));
    this.financialTransactions.update(list => list.filter(t => t.eventId !== eventId));
    this.youthPayments.update(list => list.filter(p => p.eventId !== eventId));
    this.saveToLocalStorage();
  }

  async addTransaction(tx: Omit<FinancialTransaction, 'id' | 'org_id'>) {
    const org = this.supabaseService.currentOrg();
    const id = 'tx_' + Date.now();
    const newTx: FinancialTransaction = { ...tx, id, org_id: org?.id || 'demo' };

    const client = this.supabaseService.getClient();
    if (org && client) {
      const { data, error } = await client.from('fin_entries').insert({
        org_id: org.id,
        event_id: tx.eventId === 'general' ? null : tx.eventId,
        type: tx.type,
        amount: tx.amount,
        description: tx.description.trim(),
        category: tx.category,
        date: tx.date,
        payment_method: tx.paymentMethod,
        order_id: tx.orderId || null
      }).select().single();
      if (error) {
        throw new Error(translateSupabaseError(error, 'Erro ao salvar lançamento financeiro.'));
      }
      const createdId = data ? String(data.id) : id;
      this.financialTransactions.update(list => [{ ...newTx, id: createdId }, ...list]);
      this.saveToLocalStorage();
      return;
    }

    this.financialTransactions.update(list => [newTx, ...list]);
    this.saveToLocalStorage();
  }

  async updateTransaction(txId: string, updated: Partial<Omit<FinancialTransaction, 'id' | 'org_id'>>) {
    const client = this.supabaseService.getClient();
    const org = this.supabaseService.currentOrg();

    if (client && !txId.startsWith('tx_')) {
      const payload: Record<string, unknown> = {};
      if (updated.eventId !== undefined) payload['event_id'] = updated.eventId === 'general' ? null : updated.eventId;
      if (updated.type !== undefined) payload['type'] = updated.type;
      if (updated.amount !== undefined) payload['amount'] = updated.amount;
      if (updated.description !== undefined) payload['description'] = updated.description.trim();
      if (updated.category !== undefined) payload['category'] = updated.category;
      if (updated.date !== undefined) payload['date'] = updated.date;
      if (updated.paymentMethod !== undefined) payload['payment_method'] = updated.paymentMethod;

      let query = client.from('fin_entries').update(payload).eq('id', txId);
      if (org?.id) query = query.eq('org_id', org.id);
      const { error } = await query;
      if (error) {
        throw new Error(translateSupabaseError(error, 'Erro ao atualizar lançamento financeiro.'));
      }
    }

    this.financialTransactions.update(list => list.map(t => t.id === txId ? {
      ...t,
      ...updated,
      ...(updated.description !== undefined ? { description: updated.description.trim() } : {})
    } : t));
    this.saveToLocalStorage();
  }

  async deleteTransaction(txId: string) {
    if (this.supabaseService.userRole() !== 'admin') {
      throw new Error('Apenas administradores podem excluir definitivamente.');
    }
    const client = this.supabaseService.getClient();
    const org = this.supabaseService.currentOrg();
    if (client && !txId.startsWith('tx_')) {
      let query = client.from('fin_entries').delete().eq('id', txId);
      if (org?.id) query = query.eq('org_id', org.id);
      const { error } = await query;
      if (error) {
        throw new Error(translateSupabaseError(error, 'Erro ao excluir lançamento.'));
      }
    }
    this.financialTransactions.update(list => list.filter(t => t.id !== txId));
    this.saveToLocalStorage();
  }

  async updateYouthPayment(eventId: string, youthId: string, paidAmount: number) {
    const event = this.financialEvents().find(e => e.id === eventId);
    const targetAmount = event ? event.perPersonAmount : 0;

    let status: 'pago' | 'parcial' | 'pendente' = 'pendente';
    if (paidAmount >= targetAmount && targetAmount > 0) status = 'pago';
    else if (paidAmount > 0) status = 'parcial';
    else status = 'pendente';

    const client = this.supabaseService.getClient();
    if (client && !eventId.startsWith('fe_') && !youthId.startsWith('y_')) {
      const { error } = await client.from('fin_charges').upsert({
        event_id: eventId,
        youth_id: youthId,
        paid_amount: paidAmount,
        status
      }, { onConflict: 'event_id,youth_id' });
      if (error) {
        throw new Error(translateSupabaseError(error, 'Erro ao atualizar cobrança.'));
      }
    }

    this.youthPayments.update(list => {
      const idx = list.findIndex(p => p.eventId === eventId && p.youthId === youthId);
      if (idx >= 0) {
        const copy = [...list];
        copy[idx] = { ...copy[idx], paidAmount, status };
        return copy;
      } else {
        return [...list, { id: 'yp_' + Date.now(), eventId, youthId, paidAmount, status }];
      }
    });
    this.saveToLocalStorage();
  }

  async deleteYouthPayment(eventId: string, youthId: string) {
    if (this.supabaseService.userRole() !== 'admin') {
      throw new Error('Apenas administradores podem excluir definitivamente.');
    }
    const client = this.supabaseService.getClient();
    if (client && !eventId.startsWith('fe_') && !youthId.startsWith('y_')) {
      const { error } = await client
        .from('fin_charges')
        .delete()
        .eq('event_id', eventId)
        .eq('youth_id', youthId);
      if (error) {
        throw new Error(translateSupabaseError(error, 'Erro ao remover cobrança.'));
      }
    }
    this.youthPayments.update(list => list.filter(p => !(p.eventId === eventId && p.youthId === youthId)));
    this.saveToLocalStorage();
  }

  async addCampaign(campaign: Omit<OrderCampaign, 'id' | 'org_id'>): Promise<string> {
    const org = this.supabaseService.currentOrg();
    const id = 'c_' + Date.now();
    const newCamp: OrderCampaign = { ...campaign, id, org_id: org?.id || 'demo' };

    const client = this.supabaseService.getClient();
    if (org && client) {
      const payload: Record<string, unknown> = {
        org_id: org.id,
        name: campaign.name.trim(),
        type: campaign.type,
        unit_price: campaign.unitPrice,
        deadline: campaign.deadline,
        delivery_date: campaign.deliveryDate,
        status: campaign.status
      };
      if (campaign.photoUrl?.trim()) {
        payload['photo_url'] = campaign.photoUrl.trim();
      }

      let res = await client.from('campaigns').insert(payload).select().single();
      if (res.error && (res.error.message || '').includes("Could not find the 'photo_url' column")) {
        delete payload['photo_url'];
        res = await client.from('campaigns').insert(payload).select().single();
      }
      if (res.error) {
        throw new Error(translateSupabaseError(res.error, 'Erro ao criar campanha.'));
      }
      const createdId = res.data ? String(res.data.id) : id;
      this.campaigns.update(list => [{ ...newCamp, id: createdId }, ...list]);
      this.saveToLocalStorage();
      return createdId;
    }

    this.campaigns.update(list => [newCamp, ...list]);
    this.saveToLocalStorage();
    return id;
  }

  async updateCampaign(campaignId: string, updated: Partial<Omit<OrderCampaign, 'id' | 'org_id'>>) {
    const client = this.supabaseService.getClient();
    const org = this.supabaseService.currentOrg();

    if (client && !campaignId.startsWith('c_')) {
      const payload: Record<string, unknown> = {};
      if (updated.name !== undefined) payload['name'] = updated.name.trim();
      if (updated.type !== undefined) payload['type'] = updated.type;
      if (updated.unitPrice !== undefined) payload['unit_price'] = updated.unitPrice;
      if (updated.deadline !== undefined) payload['deadline'] = updated.deadline;
      if (updated.deliveryDate !== undefined) payload['delivery_date'] = updated.deliveryDate;
      if (updated.status !== undefined) payload['status'] = updated.status;
      if (updated.photoUrl !== undefined) payload['photo_url'] = updated.photoUrl.trim() || null;

      let query = client.from('campaigns').update(payload).eq('id', campaignId);
      if (org?.id) query = query.eq('org_id', org.id);
      const res = await query;
      let updateError = res.error;
      if (updateError && (updateError.message || '').includes("Could not find the 'photo_url' column")) {
        delete payload['photo_url'];
        if (Object.keys(payload).length > 0) {
          let retryQuery = client.from('campaigns').update(payload).eq('id', campaignId);
          if (org?.id) retryQuery = retryQuery.eq('org_id', org.id);
          const retryRes = await retryQuery;
          updateError = retryRes.error;
        } else {
          updateError = null;
        }
      }
      if (updateError) {
        throw new Error(translateSupabaseError(updateError, 'Erro ao atualizar campanha.'));
      }
    }

    this.campaigns.update(list => list.map(c => c.id === campaignId ? {
      ...c,
      ...updated,
      ...(updated.name !== undefined ? { name: updated.name.trim() } : {})
    } : c));

    if (updated.unitPrice !== undefined) {
      const unitPrice = updated.unitPrice;
      this.orders.update(list => list.map(o => {
        if (o.campaignId !== campaignId) return o;
        const total = unitPrice * o.quantity;
        let paymentStatus: PaymentStatus = 'pendente';
        if (o.paidAmount >= total && total > 0) paymentStatus = 'pago';
        else if (o.paidAmount > 0) paymentStatus = 'parcial';
        return { ...o, paymentStatus };
      }));
    }

    this.saveToLocalStorage();
  }

  async updateCampaignStatus(campaignId: string, status: CampaignStatus) {
    await this.updateCampaign(campaignId, { status });
  }

  async deleteCampaign(campaignId: string) {
    if (this.supabaseService.userRole() !== 'admin') {
      throw new Error('Apenas administradores podem excluir definitivamente.');
    }
    const client = this.supabaseService.getClient();
    const org = this.supabaseService.currentOrg();
    if (client && !campaignId.startsWith('c_')) {
      let query = client.from('campaigns').delete().eq('id', campaignId);
      if (org?.id) query = query.eq('org_id', org.id);
      const { error } = await query;
      if (error) {
        throw new Error(translateSupabaseError(error, 'Erro ao excluir campanha.'));
      }
    }
    this.campaigns.update(list => list.filter(c => c.id !== campaignId));
    this.orders.update(list => list.filter(o => o.campaignId !== campaignId));
    this.saveToLocalStorage();
  }

  async addOrder(order: Omit<YouthOrder, 'id' | 'paidAmount' | 'paymentStatus' | 'pickedUp'>): Promise<string> {
    const id = 'ord_' + Date.now();
    const newOrder: YouthOrder = {
      ...order,
      id,
      paidAmount: 0,
      paymentStatus: 'pendente',
      pickedUp: false
    };

    const client = this.supabaseService.getClient();
    if (client && !order.campaignId.startsWith('c_') && !order.youthId.startsWith('y_')) {
      const { data, error } = await client.from('orders').insert({
        campaign_id: order.campaignId,
        youth_id: order.youthId,
        size: order.size,
        quantity: order.quantity,
        notes: order.notes?.trim() || null,
        paid_amount: 0,
        payment_status: 'pendente',
        picked_up: false
      }).select().single();
      if (error) {
        throw new Error(translateSupabaseError(error, 'Erro ao registrar pedido.'));
      }
      const createdId = data ? String(data.id) : id;
      this.orders.update(list => [{ ...newOrder, id: createdId }, ...list]);
      this.saveToLocalStorage();
      return createdId;
    }

    this.orders.update(list => [newOrder, ...list]);
    this.saveToLocalStorage();
    return id;
  }

  async updateOrder(
    orderId: string,
    updated: {
      youthId?: string;
      size?: string;
      quantity?: number;
      notes?: string;
      paidAmount?: number;
      pickedUp?: boolean;
    }
  ) {
    const existing = this.orders().find(o => o.id === orderId);
    if (!existing) return;

    const campaign = this.campaigns().find(c => c.id === existing.campaignId);
    const nextQty = updated.quantity ?? existing.quantity;
    const nextPaid = updated.paidAmount ?? existing.paidAmount;
    const totalCost = campaign ? campaign.unitPrice * nextQty : 0;

    let paymentStatus: PaymentStatus = 'pendente';
    if (nextPaid >= totalCost && totalCost > 0) paymentStatus = 'pago';
    else if (nextPaid > 0) paymentStatus = 'parcial';

    const diff = nextPaid - existing.paidAmount;
    const pickedUp = updated.pickedUp ?? existing.pickedUp;
    const pickedUpDate = updated.pickedUp !== undefined
      ? (pickedUp ? (existing.pickedUpDate || new Date().toISOString().split('T')[0]) : undefined)
      : existing.pickedUpDate;

    const client = this.supabaseService.getClient();
    if (client && !orderId.startsWith('ord_')) {
      const payload: Record<string, unknown> = {
        payment_status: paymentStatus,
        paid_amount: nextPaid
      };
      if (updated.youthId !== undefined) payload['youth_id'] = updated.youthId;
      if (updated.size !== undefined) payload['size'] = updated.size;
      if (updated.quantity !== undefined) payload['quantity'] = updated.quantity;
      if (updated.notes !== undefined) payload['notes'] = updated.notes.trim() || null;
      if (updated.pickedUp !== undefined) {
        payload['picked_up'] = pickedUp;
        payload['picked_up_date'] = pickedUpDate || null;
      }

      const { error } = await client.from('orders').update(payload).eq('id', orderId);
      if (error) {
        throw new Error(translateSupabaseError(error, 'Erro ao atualizar pedido.'));
      }
    }

    this.orders.update(list => list.map(o => o.id === orderId ? {
      ...o,
      ...updated,
      notes: updated.notes !== undefined ? (updated.notes.trim() || undefined) : o.notes,
      paidAmount: nextPaid,
      paymentStatus,
      pickedUp,
      pickedUpDate
    } : o));

    if (diff > 0 && campaign) {
      const cat = campaign.type === 'camiseta' ? 'camisetas' : 'lembrancinhas';
      await this.addTransaction({
        eventId: 'general',
        type: 'entrada',
        amount: diff,
        description: `Pagamento Pedido - ${campaign.name}`,
        category: cat,
        date: new Date().toISOString().split('T')[0],
        paymentMethod: 'pix',
        orderId
      });
    }

    this.saveToLocalStorage();
  }

  async updateOrderPayment(orderId: string, paidAmount: number) {
    await this.updateOrder(orderId, { paidAmount });
  }

  async toggleOrderPickup(orderId: string) {
    const existing = this.orders().find(o => o.id === orderId);
    if (!existing) return;
    await this.updateOrder(orderId, { pickedUp: !existing.pickedUp });
  }

  async deleteOrder(orderId: string) {
    if (this.supabaseService.userRole() !== 'admin') {
      throw new Error('Apenas administradores podem excluir definitivamente.');
    }
    const client = this.supabaseService.getClient();
    if (client && !orderId.startsWith('ord_')) {
      const { error } = await client.from('orders').delete().eq('id', orderId);
      if (error) {
        throw new Error(translateSupabaseError(error, 'Erro ao excluir pedido.'));
      }
    }
    this.orders.update(list => list.filter(o => o.id !== orderId));
    this.saveToLocalStorage();
  }

  private statusSeverity(status: CareStatus | null | undefined): number {
    if (status === 'vermelho') return 2;
    if (status === 'amarelo') return 1;
    return 0;
  }

  private diffDaysFromToday(dateStr?: string): number | null {
    if (!dateStr) return null;
    const raw = dateStr.trim();
    if (!raw) return null;
    const parsed = new Date(raw.length === 10 ? `${raw}T00:00:00` : raw);
    if (Number.isNaN(parsed.getTime())) return null;
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const targetStart = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate()).getTime();
    return Math.max(0, Math.floor((todayStart - targetStart) / (1000 * 60 * 60 * 24)));
  }

  youthCareSummaries = computed<Record<string, YouthCareSummary>>(() => {
    const meetingsList = [...this.meetings()].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    const attList = this.attendance();
    const todayYmd = new Date().toISOString().split('T')[0];

    const meetingsWithRecords = new Set(attList.map(a => a.meetingId));
    const result: Record<string, YouthCareSummary> = {};

    for (const youth of this.activeYouths()) {
      const youthCreatedYmd = youth.createdAt ? youth.createdAt.slice(0, 10) : '';
      let consecutiveAbsences = 0;

      if (meetingsList.length > 0) {
        const attendanceStates: (boolean | null)[] = meetingsList.map(m => {
          const att = attList.find(a => a.meetingId === m.id && a.youthId === youth.id);
          if (att) return att.present;
          if (
            meetingsWithRecords.has(m.id) &&
            m.date < todayYmd &&
            (!youthCreatedYmd || youthCreatedYmd <= m.date)
          ) {
            return false;
          }
          return null;
        });

        for (const state of attendanceStates) {
          if (state === true) break;
          if (state === false) {
            consecutiveAbsences += 1;
          } else {
            break;
          }
        }
      }

      let autoStatus: CareStatus = 'verde';
      if (consecutiveAbsences >= 2) {
        autoStatus = 'vermelho';
      } else if (consecutiveAbsences === 1) {
        autoStatus = 'amarelo';
      }

      const isUnset = youth.careStatus === null || youth.careStatus === undefined || String(youth.careStatus).trim() === '';
      const statusMode: StatusMode = youth.statusMode === 'manual' ? 'manual' : 'automatico';
      const hasManualStored = statusMode === 'manual' && !!youth.careStatus;
      const effectiveStatus: CareStatus | null = isUnset ? null : (hasManualStored ? youth.careStatus! : autoStatus);

      const suggestedStatus: CareStatus | null =
        effectiveStatus !== null && hasManualStored && this.statusSeverity(autoStatus) > this.statusSeverity(effectiveStatus)
          ? autoStatus
          : null;

      let latestNoteDate: string | undefined;
      for (const n of youth.notes || []) {
        if (!latestNoteDate || n.date > latestNoteDate) {
          latestNoteDate = n.date;
        }
      }

      const daysFromLastContact = this.diffDaysFromToday(youth.lastContactAt);
      const fallbackDays =
        daysFromLastContact ??
        this.diffDaysFromToday(latestNoteDate) ??
        this.diffDaysFromToday(youth.createdAt);

      const noContactOver14Days = fallbackDays !== null && fallbackDays > 14;

      const daysSinceLatestNote = this.diffDaysFromToday(latestNoteDate);
      const redWithoutRecentNote =
        effectiveStatus === 'vermelho' && (daysSinceLatestNote === null || daysSinceLatestNote > 14);

      result[youth.id] = {
        youthId: youth.id,
        effectiveStatus,
        autoStatus,
        statusMode,
        careReason: youth.careReason,
        suggestedStatus,
        consecutiveAbsences,
        daysSinceLastContact: fallbackDays,
        noContactOver14Days,
        redWithoutRecentNote,
        lastContactAt: youth.lastContactAt,
        statusUpdatedAt: youth.statusUpdatedAt
      };
    }

    return result;
  });

  careAlerts = computed<CareAlertItem[]>(() => {
    const summaries = this.youthCareSummaries();
    const snoozes = this.alertSnoozes();
    const now = Date.now();
    const items: CareAlertItem[] = [];

    for (const youth of this.activeYouths()) {
      const summary = summaries[youth.id];
      if (!summary) continue;

      const needsAttention =
        summary.effectiveStatus === 'vermelho' ||
        summary.effectiveStatus === 'amarelo' ||
        summary.noContactOver14Days ||
        summary.redWithoutRecentNote;

      if (!needsAttention) continue;

      const snoozedUntil = snoozes[youth.id];
      const isSnoozed = Boolean(snoozedUntil && new Date(snoozedUntil).getTime() > now);
      items.push({ youth, summary, isSnoozed, snoozedUntil });
    }

    return items.sort((a, b) => {
      const sevDiff = this.statusSeverity(b.summary.effectiveStatus) - this.statusSeverity(a.summary.effectiveStatus);
      if (sevDiff !== 0) return sevDiff;

      const absDiff = b.summary.consecutiveAbsences - a.summary.consecutiveAbsences;
      if (absDiff !== 0) return absDiff;

      const contactA = a.summary.daysSinceLastContact ?? -1;
      const contactB = b.summary.daysSinceLastContact ?? -1;
      if (contactB !== contactA) return contactB - contactA;

      return a.youth.name.localeCompare(b.youth.name);
    });
  });

  activeCareAlerts = computed(() => this.careAlerts().filter(item => !item.isSnoozed));

  snoozedCareAlerts = computed(() => this.careAlerts().filter(item => item.isSnoozed));

  careStatusCounts = computed(() => {
    const summaries = this.youthCareSummaries();
    let verde = 0;
    let amarelo = 0;
    let vermelho = 0;
    let semStatus = 0;
    for (const s of Object.values(summaries)) {
      if (s.effectiveStatus === 'verde') verde++;
      else if (s.effectiveStatus === 'amarelo') amarelo++;
      else if (s.effectiveStatus === 'vermelho') vermelho++;
      else semStatus++;
    }
    return { verde, amarelo, vermelho, semStatus };
  });

  getYouthStatusHistory(youthId: string): StatusHistoryEntry[] {
    return this.statusHistory()
      .filter(h => h.youth_id === youthId)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }

  getCarsStatusMap(): Record<string, CareStatus | null> {
    const summaries = this.youthCareSummaries();
    const result: Record<string, CareStatus | null> = {};
    for (const youth of this.activeYouths()) {
      result[youth.id] = summaries[youth.id]?.effectiveStatus ?? null;
    }
    return result;
  }

  getBirthdaysThisWeek(): Youth[] {
    const today = new Date();
    return this.activeYouths().filter(y => {
      if (!y.birthDate) return false;
      const parts = y.birthDate.split('-');
      if (parts.length < 3) return false;
      const m = parseInt(parts[1], 10);
      const d = parseInt(parts[2], 10);
      const bDateThisYear = new Date(today.getFullYear(), m - 1, d);
      const diffTime = bDateThisYear.getTime() - new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      return diffDays >= 0 && diffDays <= 7;
    });
  }

  getFinancialSummary = computed(() => {
    const txs = this.financialTransactions();
    const totalEntradas = txs.filter(t => t.type === 'entrada').reduce((acc, t) => acc + t.amount, 0);
    const totalSaidas = txs.filter(t => t.type === 'saida').reduce((acc, t) => acc + t.amount, 0);
    const saldoGeral = totalEntradas - totalSaidas;

    const events = this.financialEvents();
    const payments = this.youthPayments();
    let totalPendenteReceber = 0;

    for (const ev of events) {
      const target = ev.perPersonAmount;
      for (const pid of ev.participantIds) {
        const pRecord = payments.find(p => p.eventId === ev.id && p.youthId === pid);
        const paid = pRecord ? pRecord.paidAmount : 0;
        if (target > paid) totalPendenteReceber += (target - paid);
      }
    }

    return { totalEntradas, totalSaidas, saldoGeral, totalPendenteReceber };
  });

  getOrdersSummary = computed(() => {
    const allOrders = this.orders();
    const openCampaigns = this.campaigns().filter(c => c.status !== 'entregue');
    const openCampaignIds = new Set(openCampaigns.map(c => c.id));
    const openOrders = allOrders.filter(o => openCampaignIds.has(o.campaignId));

    let faltamPagar = 0;
    let faltamRetirar = 0;

    for (const ord of openOrders) {
      const camp = this.campaigns().find(c => c.id === ord.campaignId);
      const totalCost = camp ? camp.unitPrice * ord.quantity : 0;
      if (ord.paidAmount < totalCost) faltamPagar++;
      if (!ord.pickedUp) faltamRetirar++;
    }

    return { totalOpenOrders: openOrders.length, faltamPagar, faltamRetirar };
  });

  getStats = computed(() => {
    const activeList = this.activeYouths();
    const youthsCount = activeList.length;
    const activeIds = new Set(activeList.map(y => y.id));
    const meetingsList = this.meetings();
    const attList = this.attendance().filter(a => activeIds.has(a.youthId));

    let totalAttendanceRate = 0;
    if (meetingsList.length > 0 && youthsCount > 0) {
      const totalPossible = meetingsList.length * youthsCount;
      const totalPresent = attList.filter(a => a.present).length;
      totalAttendanceRate = Math.round((totalPresent / totalPossible) * 100);
    }

    const statusMap = this.getCarsStatusMap();
    const inRiskCount = Object.values(statusMap).filter(s => s === 'vermelho').length;
    const finSummary = this.getFinancialSummary();
    const ordersSummary = this.getOrdersSummary();

    return {
      youthsCount,
      meetingsCount: meetingsList.length,
      attendanceRate: Math.min(100, Math.max(0, totalAttendanceRate)),
      inRiskCount,
      saldoGeral: finSummary.saldoGeral,
      pendenteReceber: finSummary.totalPendenteReceber,
      ordersSummary
    };
  });
}
