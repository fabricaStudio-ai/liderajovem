import { Injectable, OnDestroy, computed, effect, inject, signal } from '@angular/core';
import { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { SupabaseService } from './supabase.service';
import { LiderJovemService, Youth } from './lider-jovem.service';
import { ToastService } from './toast.service';
import { normalizeWhatsAppDigits, translateSupabaseError } from '../utils/validation';

export type AgendaEventType =
  | 'Retiro'
  | 'Passeio'
  | 'Culto especial'
  | 'Cinema'
  | 'Lanche'
  | 'Ação social'
  | 'Outro';

export type AgendaEventStatus = 'Planejado' | 'Confirmado' | 'Realizado' | 'Cancelado';

export type InviteRsvpStatus = 'convidado' | 'confirmado' | 'talvez' | 'nao_vai';

export type MessageTemplateType =
  | 'convite'
  | 'lembrete'
  | 'cobranca'
  | 'confirmacao'
  | 'pos_evento'
  | 'personalizada';

export interface AgendaEvent {
  id: string;
  org_id: string;
  title: string;
  event_type: AgendaEventType;
  event_date: string; // YYYY-MM-DD
  start_time: string;
  end_time: string;
  location: string;
  meeting_point: string;
  price_per_person: number;
  payment_deadline: string;
  what_to_bring: string;
  description: string;
  requires_authorization: boolean;
  max_capacity: number | null;
  status: AgendaEventStatus;
  fin_event_id: string | null;
  registration_status?: 'aberto' | 'encerrado';
  reopened_until?: string | null;
  has_shirt?: boolean;
  shirt_price?: number;
  shirt_deadline?: string;
  shirt_sizes?: string[];
  created_at?: string;
}

export const DEFAULT_SHIRT_SIZES: string[] = [
  'PP', 'P', 'M', 'G', 'GG', 'XG',
  '2', '4', '6', '8', '10', '12', '14'
];

export interface EventInvite {
  id: string;
  org_id: string;
  event_id: string;
  youth_id: string;
  rsvp: InviteRsvpStatus;
  authorization_ok: boolean;
  note: string;
  message_sent_at: string | null;
  token?: string | null;
  rsvp_msg: string | null;
  rsvp_at: string | null;
  shirt_size?: string | null;
  shirt_qty?: number;
  shirt_paid?: boolean;
  shirt_picked_up?: boolean;
  created_at?: string;
}

export type PublicRsvpAnswer = 'confirmado' | 'talvez' | 'nao_vai';

export interface PublicRsvpData {
  inviteId: string | null;
  firstName: string;
  fullName: string;
  eventTitle: string;
  eventType: string;
  eventDate: string;
  startTime: string;
  endTime: string;
  location: string;
  meetingPoint: string;
  pricePerPerson: number;
  whatToBring: string;
  description: string;
  orgName: string;
  eventStatus: string;
  rsvpStatus: InviteRsvpStatus;
  rsvpMessage: string;
  respondedAt: string | null;
  canChangeAnswer: boolean;
  hasShirt?: boolean;
  shirtPrice?: number;
  shirtDeadline?: string;
  shirtSizes?: string[];
  locked?: boolean;
  selectedShirtSize?: string | null;
  selectedShirtQty?: number;
}

export interface PublicRsvpResult {
  ok: boolean;
  data?: PublicRsvpData;
  errorCode?: 'invalid_link' | 'cancelled' | 'ended' | 'network';
  errorMessage?: string;
}

export interface MessageTemplate {
  id: string;
  org_id: string;
  event_id: string | null;
  template_type: MessageTemplateType;
  title: string;
  content: string;
  isDefaultPreset?: boolean;
  created_at?: string;
}

export interface EventStats {
  totalInvited: number;
  confirmedCount: number;
  maybeCount: number;
  declinedCount: number;
  pendingResponseCount: number;
  paidCount: number;
  partialCount: number;
  unpaidCount: number;
  missingAuthCount: number;
  confirmedPercent: number;
  daysUntil: number | null;
  paymentDeadlineDaysLeft: number | null;
  hasUrgentAlert: boolean;
}

export const AGENDA_EVENT_TYPES: AgendaEventType[] = [
  'Retiro',
  'Passeio',
  'Culto especial',
  'Cinema',
  'Lanche',
  'Ação social',
  'Outro'
];

export const AGENDA_EVENT_STATUSES: AgendaEventStatus[] = [
  'Planejado',
  'Confirmado',
  'Realizado',
  'Cancelado'
];

export const MESSAGE_TEMPLATE_TYPES: { key: MessageTemplateType; label: string }[] = [
  { key: 'convite', label: 'Convite' },
  { key: 'lembrete', label: 'Lembrete' },
  { key: 'cobranca', label: 'Cobrança' },
  { key: 'confirmacao', label: 'Confirmação' },
  { key: 'pos_evento', label: 'Pós-evento' },
  { key: 'personalizada', label: 'Personalizada' }
];

export const MESSAGE_PLACEHOLDERS: { token: string; label: string }[] = [
  { token: '{nome}', label: 'Primeiro nome' },
  { token: '{evento}', label: 'Nome do evento' },
  { token: '{data}', label: 'Data' },
  { token: '{hora}', label: 'Horário' },
  { token: '{local}', label: 'Local' },
  { token: '{ponto_encontro}', label: 'Ponto de encontro' },
  { token: '{valor}', label: 'Valor total' },
  { token: '{valor_pendente}', label: 'Valor pendente' },
  { token: '{prazo}', label: 'Prazo pgto' },
  { token: '{levar}', label: 'O que levar' },
  { token: '{pix}', label: 'Chave Pix' },
  { token: '{lider}', label: 'Líder' },
  { token: '{recado}', label: 'Recado pessoal' },
  { token: '{link_confirmacao}', label: 'Link de confirmação' },
  { token: '{tamanho}', label: 'Tamanho da camiseta' }
];

const DEFAULT_TEMPLATES: {
  template_type: MessageTemplateType;
  title: string;
  content: string;
}[] = [
  {
    template_type: 'convite',
    title: 'Convite oficial (pronto)',
    content:
      'Olá, {nome}! 🙌 Você está convidado(a) para o *{evento}* no dia {data}, às {hora}, em {local}!\n📍 Ponto de encontro: {ponto_encontro}\n🎒 O que levar: {levar}\n{recado}\nConfirme aqui: {link_confirmacao}\nVai ser incrível te ver lá!'
  },
  {
    template_type: 'lembrete',
    title: 'Lembrete de véspera',
    content:
      'Oi, {nome}! Passando para lembrar que está chegando o *{evento}*! ⏰\n📅 Data: {data} às {hora}\n📍 Ponto de encontro: {ponto_encontro} (Local: {local})\n🎒 Não esqueça de levar: {levar}\n{recado}\nConfirme aqui: {link_confirmacao}\nNos vemos lá! Qualquer dúvida chama o {lider}.'
  },
  {
    template_type: 'cobranca',
    title: 'Cobrança com Pix',
    content:
      'Oi, {nome}! Tudo bem? Passando sobre o *{evento}* ({data}).\n💰 Valor: {valor} (pendente: *{valor_pendente}*)\n⏳ Prazo de pagamento: {prazo}\n📲 Chave Pix: `{pix}`\nAssim que pagar, manda o comprovante aqui! Deus abençoe 🙏'
  },
  {
    template_type: 'confirmacao',
    title: 'Confirmação de vaga',
    content:
      'Aê, {nome}! Presença confirmada no *{evento}* ({data}, às {hora})! 🎉\nPonto de encontro: {ponto_encontro}.\nQualquer recado importante te avisamos por aqui. Até lá!'
  },
  {
    template_type: 'pos_evento',
    title: 'Pós-evento (agradecimento)',
    content:
      'Ei, {nome}! Que tempo abençoado vivemos juntos no *{evento}*! 💛 Obrigado pela sua presença e energia. Que Deus continue falando ao seu coração nessa semana. Até o próximo encontro!'
  }
];

@Injectable({
  providedIn: 'root'
})
export class EventsService implements OnDestroy {
  private supabaseService = inject(SupabaseService);
  private liderService = inject(LiderJovemService);
  private toastService = inject(ToastService);

  private tableColumns = new Map<string, Set<string>>();
  private unsupportedColumns = new Map<string, Set<string>>();
  private realtimeChannel: RealtimeChannel | null = null;
  private realtimeOrgId: string | null = null;
  private localInviteMutations = new Map<string, number>();

  private activeDetailEventId = signal<string | null>(null);
  private reopenedUntilMap = signal<Record<string, string>>({});

  events = signal<AgendaEvent[]>([]);
  invites = signal<EventInvite[]>([]);
  templates = signal<MessageTemplate[]>([]);
  loading = signal<boolean>(false);
  invitesError = signal<string | null>(null);

  // Navigation intent (e.g., open a specific event's reminder queue from Home)
  requestedEventAction = signal<{
    eventId: string;
    tab?: 'painel' | 'convidados' | 'camisetas' | 'mensagens';
    templateType?: MessageTemplateType;
    queueFilter?: 'todos' | 'nao_respondeu' | 'nao_pagou' | 'confirmados';
    seq: number;
  } | null>(null);
  private actionSeq = 0;

  canEdit = computed(() => this.supabaseService.userRole() !== 'viewer');
  isAdmin = computed(() => this.supabaseService.userRole() === 'admin');

  constructor() {
    effect(() => {
      const org = this.supabaseService.currentOrg();
      if (org?.id) {
        void this.loadAll(org.id);
      } else {
        this.teardownRealtime();
        this.events.set([]);
        this.invites.set([]);
        this.templates.set([]);
      }
    });
  }

  ngOnDestroy() {
    this.teardownRealtime();
  }

  requestOpenEvent(
    eventId: string,
    tab: 'painel' | 'convidados' | 'mensagens' = 'mensagens',
    templateType?: MessageTemplateType,
    queueFilter?: 'todos' | 'nao_respondeu' | 'nao_pagou' | 'confirmados'
  ) {
    this.actionSeq += 1;
    this.requestedEventAction.set({ eventId, tab, templateType, queueFilter, seq: this.actionSeq });
  }

  clearRequestedAction() {
    this.requestedEventAction.set(null);
  }

  setActiveDetailEventId(eventId: string | null) {
    this.activeDetailEventId.set(eventId);
  }

  markLocalInviteMutation(inviteId: string) {
    this.localInviteMutations.set(inviteId, Date.now());
  }

  wasRecentlyMutatedLocally(inviteId: string): boolean {
    const ts = this.localInviteMutations.get(inviteId);
    return ts !== undefined && Date.now() - ts < 3500;
  }

  private getOrgId(): string {
    return this.supabaseService.currentOrg()?.id || '';
  }

  private cacheKey(kind: 'events' | 'invites' | 'templates', orgId: string): string {
    return `lj_agenda_${kind}_${orgId}`;
  }

  private saveLocalCache(orgId: string) {
    if (typeof localStorage === 'undefined' || !orgId) return;
    try {
      localStorage.setItem(this.cacheKey('events', orgId), JSON.stringify(this.events()));
      localStorage.removeItem(this.cacheKey('invites', orgId));
      localStorage.setItem(this.cacheKey('templates', orgId), JSON.stringify(this.templates()));
    } catch {
      // Ignore storage quota errors
    }
  }

  private loadLocalCache(orgId: string) {
    if (typeof localStorage === 'undefined' || !orgId) return;
    try {
      const ev = localStorage.getItem(this.cacheKey('events', orgId));
      localStorage.removeItem(this.cacheKey('invites', orgId));
      const tpl = localStorage.getItem(this.cacheKey('templates', orgId));
      if (ev) this.events.set(JSON.parse(ev) as AgendaEvent[]);
      if (tpl) this.templates.set(JSON.parse(tpl) as MessageTemplate[]);
    } catch {
      // Ignore parse errors
    }
  }

  private async discoverSchema(client: SupabaseClient) {
    if (this.tableColumns.has('agenda_events') || typeof fetch === 'undefined') return;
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
      for (const tbl of ['agenda_events', 'event_invites', 'message_templates']) {
        const props = spec.definitions?.[tbl]?.properties;
        if (props) {
          this.tableColumns.set(tbl, new Set(Object.keys(props)));
        }
      }
    } catch {
      // Ignore OpenAPI schema inspection errors
    }
  }

  private resolveCol(table: string, candidates: string[]): string | null {
    const cols = this.tableColumns.get(table);
    const unsup = this.unsupportedColumns.get(table) || new Set<string>();
    if (cols && cols.size > 0) {
      for (const c of candidates) {
        if (cols.has(c) && !unsup.has(c)) return c;
      }
      return null;
    }
    for (const c of candidates) {
      if (!unsup.has(c)) return c;
    }
    return null;
  }

  private markUnsupported(table: string, col: string) {
    if (!this.unsupportedColumns.has(table)) {
      this.unsupportedColumns.set(table, new Set());
    }
    this.unsupportedColumns.get(table)!.add(col);
  }

  private extractMissingColumn(message?: string): string | null {
    const msg = message || '';
    const postgrestMatch = msg.match(/Could not find the '([^']+)' column/);
    if (postgrestMatch?.[1]) return postgrestMatch[1];
    const pgQuotedMatch = msg.match(/column "([^"]+)"(?: of relation "[^"]+")? does not exist/);
    if (pgQuotedMatch?.[1]) return pgQuotedMatch[1];
    const pgBareMatch = msg.match(/column ([a-zA-Z0-9_]+) does not exist/);
    return pgBareMatch?.[1] || null;
  }

  private extractNullColumn(message?: string): string | null {
    const msg = message || '';
    const match = msg.match(/null value in column "([^"]+)"/);
    return match?.[1] || null;
  }

  private getStatusCandidates(status: AgendaEventStatus): (string | null)[] {
    switch (status) {
      case 'Confirmado':
        return ['Confirmado', 'confirmado', 'confirmed', 'ativo', null];
      case 'Realizado':
        return ['Realizado', 'realizado', 'concluido', 'concluído', 'finalizado', 'completed', 'done', null];
      case 'Cancelado':
        return ['Cancelado', 'cancelado', 'cancelled', 'canceled', null];
      default:
        return ['Planejado', 'planejado', 'agendado', 'Agendado', 'aberto', 'ativo', 'planned', 'scheduled', null];
    }
  }

  private getEventTypeCandidates(eventType: AgendaEventType): (string | null)[] {
    const lower = eventType.toLowerCase();
    const slug = lower
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, '_');
    const noAccent = lower.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return Array.from(new Set([eventType, lower, slug, noAccent, 'outro', 'evento', null]));
  }

  private normalizeEventType(raw: unknown): AgendaEventType {
    const s = String(raw || '').trim().toLowerCase();
    if (s === 'retiro') return 'Retiro';
    if (s === 'passeio') return 'Passeio';
    if (s.includes('culto')) return 'Culto especial';
    if (s === 'cinema') return 'Cinema';
    if (s === 'lanche') return 'Lanche';
    if (s.includes('social')) return 'Ação social';
    if (s === 'outro') return 'Outro';
    return 'Passeio';
  }

  private normalizeEventStatus(raw: unknown): AgendaEventStatus {
    const s = String(raw || '').trim().toLowerCase();
    if (s === 'confirmado' || s === 'confirmed') return 'Confirmado';
    if (s === 'realizado' || s === 'concluido' || s === 'concluído' || s === 'finalizado' || s === 'completed' || s === 'done') {
      return 'Realizado';
    }
    if (s === 'cancelado' || s === 'cancelled' || s === 'canceled') return 'Cancelado';
    return 'Planejado';
  }

  private normalizeRsvpStatus(raw: unknown): InviteRsvpStatus {
    const s = String(raw || '').trim().toLowerCase();
    if (s === 'confirmado') return 'confirmado';
    if (s === 'talvez') return 'talvez';
    if (s === 'nao_vai' || s === 'não vai' || s === 'nao vai' || s === 'recusado') return 'nao_vai';
    return 'convidado';
  }

  private normalizeTemplateType(raw: unknown): MessageTemplateType {
    const s = String(raw || '').trim().toLowerCase();
    if (s === 'lembrete') return 'lembrete';
    if (s === 'cobranca' || s === 'cobrança') return 'cobranca';
    if (s === 'confirmacao' || s === 'confirmação') return 'confirmacao';
    if (s === 'pos_evento' || s === 'pós-evento' || s === 'pos-evento') return 'pos_evento';
    if (s === 'personalizada' || s === 'personalizado') return 'personalizada';
    return 'convite';
  }

  todaySaoPauloYmd(): string {
    return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  }

  tomorrowSaoPauloYmd(): string {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  }

  isEventClosed(event: AgendaEvent): boolean {
    if (event.status === 'Cancelado' || event.status === 'Realizado') return true;
    if (event.registration_status === 'encerrado') return true;
    const todayStr = this.todaySaoPauloYmd();
    const effectiveLimit = event.reopened_until || this.reopenedUntilMap()[event.id] || event.event_date;
    if (!effectiveLimit) return false;
    return todayStr > effectiveLimit;
  }

  async reopenEvent(eventId: string): Promise<AgendaEvent> {
    if (!this.isAdmin()) throw new Error('Apenas administradores podem reabrir eventos.');
    const tomorrow = this.tomorrowSaoPauloYmd();
    this.reopenedUntilMap.update(m => ({ ...m, [eventId]: tomorrow }));
    return this.updateEvent(eventId, {
      registration_status: 'aberto',
      reopened_until: tomorrow
    });
  }

  private mapEventRow(r: Record<string, unknown>, prev?: AgendaEvent): AgendaEvent {
    const hasFin = 'fin_event_id' in r || 'financial_event_id' in r;
    const rawFin = r['fin_event_id'] ?? r['financial_event_id'];
    const rawMax = r['max_capacity'] ?? r['capacity'] ?? r['vagas'];
    const rawRegStatus = r['registration_status'] ?? r['reg_status'];
    const registration_status = rawRegStatus === 'encerrado' ? 'encerrado' : 'aberto';
    const reopened_until = String(r['reopened_until'] ?? r['reaberto_ate'] ?? prev?.reopened_until ?? '') || null;
    const has_shirt = Boolean(r['has_shirt'] ?? r['vender_camiseta'] ?? prev?.has_shirt ?? false);
    const shirt_price = Number(r['shirt_price'] ?? r['valor_camiseta'] ?? prev?.shirt_price ?? 0);
    const shirt_deadline = String(r['shirt_deadline'] ?? r['prazo_camiseta'] ?? prev?.shirt_deadline ?? '');
    const shirt_sizes = (r['shirt_sizes'] as string[]) || prev?.shirt_sizes || ['PP', 'P', 'M', 'G', 'GG', 'XG', '2', '4', '6', '8', '10', '12', '14'];

    return {
      id: String(r['id']),
      org_id: String(r['org_id'] || prev?.org_id || ''),
      title: String(r['title'] ?? r['name'] ?? r['titulo'] ?? prev?.title ?? ''),
      event_type: this.normalizeEventType(r['event_type'] ?? r['type'] ?? r['tipo'] ?? prev?.event_type),
      event_date: String(r['event_date'] ?? r['date'] ?? r['data'] ?? prev?.event_date ?? ''),
      start_time: String(r['start_time'] ?? r['hora_inicio'] ?? prev?.start_time ?? ''),
      end_time: String(r['end_time'] ?? r['hora_fim'] ?? prev?.end_time ?? ''),
      location: String(r['location'] ?? r['local'] ?? prev?.location ?? ''),
      meeting_point: String(r['meeting_point'] ?? r['ponto_encontro'] ?? prev?.meeting_point ?? ''),
      price_per_person: Number(r['price_per_person'] ?? r['price'] ?? r['valor'] ?? prev?.price_per_person ?? 0),
      payment_deadline: String(r['payment_deadline'] ?? r['prazo_pagamento'] ?? prev?.payment_deadline ?? ''),
      what_to_bring: String(r['what_to_bring'] ?? r['o_que_levar'] ?? prev?.what_to_bring ?? ''),
      description: String(r['description'] ?? r['descricao'] ?? prev?.description ?? ''),
      requires_authorization: Boolean(r['requires_authorization'] ?? r['exige_autorizacao'] ?? prev?.requires_authorization ?? false),
      max_capacity: rawMax !== null && rawMax !== undefined && rawMax !== '' ? Number(rawMax) : prev?.max_capacity ?? null,
      status: this.normalizeEventStatus(r['status'] ?? prev?.status),
      fin_event_id: hasFin ? (rawFin ? String(rawFin) : null) : (prev?.fin_event_id ?? null),
      registration_status,
      reopened_until,
      has_shirt,
      shirt_price,
      shirt_deadline,
      shirt_sizes,
      created_at: r['created_at'] ? String(r['created_at']) : prev?.created_at
    };
  }

  mapInviteRow(r: Record<string, unknown>, prev?: EventInvite): EventInvite {
    const rawToken = r['token'] ?? r['rsvp_token'] ?? r['confirm_token'];
    const token = rawToken !== undefined && rawToken !== null && String(rawToken).trim() !== ''
      ? String(rawToken).trim()
      : (prev?.token ?? null);

    const rawMsg =
      r['rsvp_msg'] ??
      r['rsvp_message'] ??
      r['response_message'] ??
      r['reply_message'] ??
      r['youth_message'] ??
      r['message'] ??
      r['msg'];
    const hasMsg =
      'rsvp_msg' in r ||
      'rsvp_message' in r ||
      'response_message' in r ||
      'reply_message' in r ||
      'youth_message' in r ||
      'message' in r ||
      'msg' in r;
    const rsvpMsg = hasMsg
      ? (rawMsg !== null && rawMsg !== undefined && String(rawMsg).trim() !== '' ? String(rawMsg).trim() : null)
      : (prev?.rsvp_msg ?? null);

    const rawRsvpAt = r['rsvp_at'] ?? r['responded_at'] ?? r['answered_at'] ?? r['rsvp_updated_at'];
    const hasRsvpAt =
      'rsvp_at' in r ||
      'responded_at' in r ||
      'answered_at' in r ||
      'rsvp_updated_at' in r;
    const rsvpAt = hasRsvpAt
      ? (rawRsvpAt ? String(rawRsvpAt) : null)
      : (prev?.rsvp_at ?? null);

    const rawRsvp = r['rsvp'] ?? r['rsvp_status'] ?? r['status'];
    const shirt_size = r['shirt_size'] !== undefined ? (r['shirt_size'] ? String(r['shirt_size']) : null) : (prev?.shirt_size ?? null);
    const shirt_qty = Number(r['shirt_qty'] ?? r['quantity'] ?? prev?.shirt_qty ?? 1);
    const shirt_paid = Boolean(r['shirt_paid'] ?? prev?.shirt_paid ?? false);
    const shirt_picked_up = Boolean(r['shirt_picked_up'] ?? prev?.shirt_picked_up ?? false);

    return {
      id: String(r['id']),
      org_id: String(r['org_id'] || prev?.org_id || ''),
      event_id: String(r['event_id'] ?? prev?.event_id ?? ''),
      youth_id: String(r['youth_id'] ?? prev?.youth_id ?? ''),
      rsvp: this.normalizeRsvpStatus(rawRsvp),
      authorization_ok: Boolean(r['authorization_ok'] ?? r['auth_ok'] ?? prev?.authorization_ok ?? false),
      note: String(r['note'] ?? r['personal_note'] ?? r['recado'] ?? prev?.note ?? ''),
      message_sent_at: (r['message_sent_at'] ?? r['sent_at']) ? String(r['message_sent_at'] ?? r['sent_at']) : (prev?.message_sent_at ?? null),
      token,
      rsvp_msg: rsvpMsg,
      rsvp_at: rsvpAt,
      shirt_size,
      shirt_qty,
      shirt_paid,
      shirt_picked_up,
      created_at: r['created_at'] ? String(r['created_at']) : prev?.created_at
    };
  }

  private mapTemplateRow(r: Record<string, unknown>, prev?: MessageTemplate): MessageTemplate {
    return {
      id: String(r['id']),
      org_id: String(r['org_id'] || prev?.org_id || ''),
      event_id: r['event_id'] ? String(r['event_id']) : null,
      template_type: this.normalizeTemplateType(r['template_type'] ?? r['type'] ?? r['tipo'] ?? prev?.template_type),
      title: String(r['title'] ?? r['name'] ?? prev?.title ?? ''),
      content: String(r['content'] ?? r['body'] ?? r['text'] ?? r['message'] ?? prev?.content ?? ''),
      created_at: r['created_at'] ? String(r['created_at']) : prev?.created_at
    };
  }

  async loadAll(orgId: string) {
    this.loadLocalCache(orgId);
    const client = this.supabaseService.getClient();
    if (!client) return;

    this.loading.set(true);
    try {
      await this.discoverSchema(client);

      const [evRes, invRes, tplRes] = await Promise.all([
        client.from('agenda_events').select('*').eq('org_id', orgId),
        client.from('event_invites').select('*').eq('org_id', orgId),
        client.from('message_templates').select('*').eq('org_id', orgId)
      ]);

      if (!evRes.error && evRes.data) {
        const rows = evRes.data as Record<string, unknown>[];
        if (rows.length > 0) {
          this.tableColumns.set('agenda_events', new Set([...(this.tableColumns.get('agenda_events') || []), ...Object.keys(rows[0])]));
        }
        const prevMap = new Map(this.events().map(e => [e.id, e]));
        this.events.set(rows.map(r => this.mapEventRow(r, prevMap.get(String(r['id'])))));
      }

      if (invRes.error) {
        this.invitesError.set(translateSupabaseError(invRes.error, 'Erro ao carregar convidados no Supabase.'));
      } else if (invRes.data) {
        this.invitesError.set(null);
        const rows = invRes.data as Record<string, unknown>[];
        if (rows.length > 0) {
          this.tableColumns.set('event_invites', new Set([...(this.tableColumns.get('event_invites') || []), ...Object.keys(rows[0])]));
        }
        this.invites.set(rows.map(r => this.mapInviteRow(r)));
      }

      if (!tplRes.error && tplRes.data) {
        const rows = tplRes.data as Record<string, unknown>[];
        if (rows.length > 0) {
          this.tableColumns.set('message_templates', new Set([...(this.tableColumns.get('message_templates') || []), ...Object.keys(rows[0])]));
        }
        const prevMap = new Map(this.templates().map(t => [t.id, t]));
        this.templates.set(rows.map(r => this.mapTemplateRow(r, prevMap.get(String(r['id'])))));
      }

      this.saveLocalCache(orgId);
      this.subscribeToInvitesRealtime(client, orgId);
    } catch (err: unknown) {
      this.invitesError.set(translateSupabaseError(err, 'Erro ao conectar com o Supabase.'));
    } finally {
      this.loading.set(false);
    }
  }

  async fetchInvitesForEvent(eventId: string): Promise<EventInvite[]> {
    const orgId = this.getOrgId();
    const client = this.supabaseService.getClient();
    if (!client) {
      if (orgId === 'demo' || eventId.startsWith('ag_')) {
        return this.invites().filter(i => i.event_id === eventId);
      }
      throw new Error('Conexão com o Supabase indisponível.');
    }

    const { data, error } = await client
      .from('event_invites')
      .select('*')
      .eq('event_id', eventId);

    if (error) {
      const msg = translateSupabaseError(error, 'Erro ao carregar convidados no Supabase.');
      this.invitesError.set(msg);
      throw new Error(msg);
    }

    this.invitesError.set(null);
    const rows = (data || []) as Record<string, unknown>[];
    if (rows.length > 0) {
      this.tableColumns.set(
        'event_invites',
        new Set([...(this.tableColumns.get('event_invites') || []), ...Object.keys(rows[0])])
      );
    }

    const fresh = rows.map(r => this.mapInviteRow(r));
    this.invites.update(list => [
      ...list.filter(i => i.event_id !== eventId),
      ...fresh
    ]);
    return fresh;
  }

  private teardownRealtime() {
    if (this.realtimeChannel) {
      const client = this.supabaseService.getClient();
      if (client) {
        void client.removeChannel(this.realtimeChannel);
      }
      this.realtimeChannel = null;
      this.realtimeOrgId = null;
    }
  }

  private subscribeToInvitesRealtime(client: SupabaseClient, orgId: string) {
    if (typeof window === 'undefined' || !orgId || orgId === 'demo') return;
    if (this.realtimeChannel && this.realtimeOrgId === orgId) return;

    this.teardownRealtime();
    this.realtimeOrgId = orgId;

    try {
      const channel = client
        .channel(`event_invites_org_${orgId}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'event_invites',
            filter: `org_id=eq.${orgId}`
          },
          payload => {
            this.handleInviteRealtimePayload(orgId, payload as {
              eventType?: string;
              new?: Record<string, unknown>;
              old?: Record<string, unknown>;
            });
          }
        )
        .subscribe();

      this.realtimeChannel = channel;
    } catch {
      // Non-fatal if Realtime is disabled on project
    }
  }

  private handleInviteRealtimePayload(
    orgId: string,
    payload: { eventType?: string; new?: Record<string, unknown>; old?: Record<string, unknown> }
  ) {
    const evtType = (payload.eventType || '').toUpperCase();
    if (evtType === 'DELETE') {
      const deletedId = payload.old?.['id'] ? String(payload.old['id']) : '';
      if (!deletedId) return;
      this.invites.update(list => list.filter(i => i.id !== deletedId));
      return;
    }

    const row = payload.new;
    if (!row || !row['id']) return;
    const id = String(row['id']);
    const prev = this.invites().find(i => i.id === id);
    const mapped = this.mapInviteRow(row);

    this.invites.update(list => {
      const exists = list.some(i => i.id === id);
      if (exists) {
        return list.map(i => (i.id === id ? mapped : i));
      }
      return [...list, mapped];
    });

    if (this.activeDetailEventId() === mapped.event_id) {
      return;
    }

    if (this.wasRecentlyMutatedLocally(id)) return;

    const prevRsvp = prev?.rsvp;
    if (mapped.rsvp === 'confirmado' && prevRsvp !== 'confirmado') {
      const youth = this.liderService.youths().find(y => y.id === mapped.youth_id);
      const nome = youth?.name?.trim() || 'Jovem';
      this.toastService.success(`${nome} confirmou presença`);
    }
  }

  private buildEventPayload(
    orgId: string | undefined,
    input: Partial<Omit<AgendaEvent, 'id' | 'org_id'>>,
    opts?: {
      emptyStringTextCols?: Set<string>;
      creatorCol?: string | null;
      statusOverride?: string | null;
      useStatusOverride?: boolean;
      eventTypeOverride?: string | null;
      useEventTypeOverride?: boolean;
    }
  ): Record<string, unknown> {
    const p: Record<string, unknown> = {};
    if (orgId) p['org_id'] = orgId;

    const emptyText = opts?.emptyStringTextCols;
    const setIf = (val: unknown, candidates: string[], allowEmptyStringFallback = false) => {
      if (val === undefined) return;
      const col = this.resolveCol('agenda_events', candidates);
      if (!col) return;
      if (val === null && allowEmptyStringFallback && emptyText?.has(col)) {
        p[col] = '';
      } else {
        p[col] = val;
      }
    };

    if (input.title !== undefined) setIf(input.title.trim(), ['title', 'name', 'titulo']);
    if (input.event_type !== undefined) {
      if (opts?.useEventTypeOverride) {
        if (opts.eventTypeOverride !== null && opts.eventTypeOverride !== undefined) {
          setIf(opts.eventTypeOverride, ['event_type', 'type', 'tipo']);
        }
      } else {
        setIf(input.event_type, ['event_type', 'type', 'tipo']);
      }
    }
    if (input.event_date !== undefined) setIf(input.event_date || null, ['event_date', 'date', 'data']);
    if (input.start_time !== undefined) setIf(input.start_time.trim() || null, ['start_time', 'hora_inicio'], true);
    if (input.end_time !== undefined) setIf(input.end_time.trim() || null, ['end_time', 'hora_fim'], true);
    if (input.location !== undefined) setIf(input.location.trim() || null, ['location', 'local'], true);
    if (input.meeting_point !== undefined) setIf(input.meeting_point.trim() || null, ['meeting_point', 'ponto_encontro'], true);
    if (input.price_per_person !== undefined) setIf(Math.max(0, Number(input.price_per_person) || 0), ['price_per_person', 'price', 'valor']);
    if (input.payment_deadline !== undefined) setIf(input.payment_deadline || null, ['payment_deadline', 'prazo_pagamento']);
    if (input.what_to_bring !== undefined) setIf(input.what_to_bring.trim() || null, ['what_to_bring', 'o_que_levar'], true);
    if (input.description !== undefined) setIf(input.description.trim() || null, ['description', 'descricao'], true);
    if (input.requires_authorization !== undefined) setIf(input.requires_authorization, ['requires_authorization', 'exige_autorizacao']);
    if ('max_capacity' in input) {
      const cap = input.max_capacity !== null && input.max_capacity !== undefined ? Number(input.max_capacity) : null;
      setIf(cap && Number.isFinite(cap) && cap > 0 ? Math.floor(cap) : null, ['max_capacity', 'capacity', 'vagas']);
    }
    if (input.status !== undefined) {
      if (opts?.useStatusOverride) {
        if (opts.statusOverride !== null && opts.statusOverride !== undefined) {
          setIf(opts.statusOverride, ['status']);
        }
      } else {
        setIf(input.status, ['status']);
      }
    }
    if ('fin_event_id' in input) setIf(input.fin_event_id ?? null, ['fin_event_id', 'financial_event_id']);
    if (input.registration_status !== undefined) setIf(input.registration_status, ['registration_status', 'reg_status']);
    if (input.reopened_until !== undefined) setIf(input.reopened_until, ['reopened_until', 'reaberto_ate']);
    if (input.has_shirt !== undefined) setIf(input.has_shirt, ['has_shirt', 'vender_camiseta']);
    if (input.shirt_price !== undefined) setIf(Math.max(0, Number(input.shirt_price) || 0), ['shirt_price', 'valor_camiseta']);
    if (input.shirt_deadline !== undefined) setIf(input.shirt_deadline || null, ['shirt_deadline', 'prazo_camiseta']);
    if (input.shirt_sizes !== undefined) setIf(input.shirt_sizes, ['shirt_sizes', 'tamanhos_camiseta']);

    if (opts?.creatorCol) {
      const userId = this.supabaseService.currentUser()?.id;
      if (userId) p[opts.creatorCol] = userId;
    }

    return p;
  }

  async createEvent(input: Omit<AgendaEvent, 'id' | 'org_id' | 'created_at'>): Promise<AgendaEvent> {
    if (!this.canEdit()) throw new Error('Visualizadores não podem criar eventos.');
    const orgId = this.getOrgId() || 'demo';
    const localId = 'ag_' + Date.now();
    const draft: AgendaEvent = { ...input, id: localId, org_id: orgId, created_at: new Date().toISOString() };

    const client = this.supabaseService.getClient();
    if (client && orgId !== 'demo') {
      await this.discoverSchema(client);
      const emptyStringTextCols = new Set<string>();
      let creatorCol: string | null = null;
      const statusCandidates = this.getStatusCandidates(input.status);
      const typeCandidates = this.getEventTypeCandidates(input.event_type);
      let statusIdx = 0;
      let typeIdx = 0;
      let lastError: unknown = null;

      for (let attempt = 0; attempt < 55; attempt++) {
        const payload = this.buildEventPayload(orgId, input, {
          emptyStringTextCols,
          creatorCol,
          useStatusOverride: true,
          statusOverride: statusCandidates[statusIdx],
          useEventTypeOverride: true,
          eventTypeOverride: typeCandidates[typeIdx]
        });
        const { data, error } = await client.from('agenda_events').insert(payload).select().single();
        if (!error && data) {
          const row = data as Record<string, unknown>;
          this.tableColumns.set('agenda_events', new Set([...(this.tableColumns.get('agenda_events') || []), ...Object.keys(row)]));
          const created = this.mapEventRow(row, draft);
          this.events.update(list => [created, ...list]);
          this.saveLocalCache(orgId);
          return created;
        }
        if (error) {
          lastError = error;
          const missingCol = this.extractMissingColumn(error.message);
          if (missingCol) {
            this.markUnsupported('agenda_events', missingCol);
            continue;
          }

          if (error.code === '23502' || (error.message || '').toLowerCase().includes('null value in column')) {
            const nullCol = this.extractNullColumn(error.message);
            if (nullCol) {
              if (['created_by', 'user_id', 'leader_id', 'author_id'].includes(nullCol) && !creatorCol) {
                creatorCol = nullCol;
                continue;
              }
              if (!emptyStringTextCols.has(nullCol) && ['location', 'local', 'meeting_point', 'ponto_encontro', 'what_to_bring', 'o_que_levar', 'description', 'descricao', 'start_time', 'hora_inicio', 'end_time', 'hora_fim'].includes(nullCol)) {
                emptyStringTextCols.add(nullCol);
                continue;
              }
            }
          }

          if (error.code === '23514' || (error.message || '').toLowerCase().includes('violates check constraint')) {
            const msgLower = (error.message || '').toLowerCase();
            if (msgLower.includes('status') && statusIdx + 1 < statusCandidates.length) {
              statusIdx += 1;
              continue;
            }
            if ((msgLower.includes('type') || msgLower.includes('tipo')) && typeIdx + 1 < typeCandidates.length) {
              typeIdx += 1;
              continue;
            }
            if (!msgLower.includes('type') && !msgLower.includes('tipo') && statusIdx + 1 < statusCandidates.length) {
              statusIdx += 1;
              continue;
            }
            if (typeIdx + 1 < typeCandidates.length) {
              typeIdx += 1;
              continue;
            }
          }

          throw new Error(translateSupabaseError(error, 'Erro ao salvar evento.'));
        }
      }

      if (lastError) {
        throw new Error(translateSupabaseError(lastError, 'Erro ao salvar evento no Supabase.'));
      }
      throw new Error('Não foi possível salvar o evento no Supabase.');
    }

    this.events.update(list => [draft, ...list]);
    this.saveLocalCache(orgId);
    return draft;
  }

  async updateEvent(eventId: string, updated: Partial<Omit<AgendaEvent, 'id' | 'org_id'>>): Promise<AgendaEvent> {
    if (!this.canEdit()) throw new Error('Visualizadores não podem editar eventos.');
    const orgId = this.getOrgId();
    const existing = this.events().find(e => e.id === eventId);

    const client = this.supabaseService.getClient();
    if (client && !eventId.startsWith('ag_') && orgId) {
      await this.discoverSchema(client);
      const emptyStringTextCols = new Set<string>();
      const statusCandidates = updated.status ? this.getStatusCandidates(updated.status).filter((v): v is string => v !== null) : [];
      const typeCandidates = updated.event_type ? this.getEventTypeCandidates(updated.event_type).filter((v): v is string => v !== null) : [];
      let statusIdx = 0;
      let typeIdx = 0;
      let lastError: unknown = null;

      for (let attempt = 0; attempt < 55; attempt++) {
        const payload = this.buildEventPayload(undefined, updated, {
          emptyStringTextCols,
          useStatusOverride: Boolean(updated.status && statusCandidates.length > 0),
          statusOverride: statusCandidates[statusIdx],
          useEventTypeOverride: Boolean(updated.event_type && typeCandidates.length > 0),
          eventTypeOverride: typeCandidates[typeIdx]
        });
        if (Object.keys(payload).length === 0) break;
        const { data, error } = await client
          .from('agenda_events')
          .update(payload)
          .eq('id', eventId)
          .eq('org_id', orgId)
          .select()
          .single();

        if (!error && data) {
          const row = data as Record<string, unknown>;
          this.tableColumns.set('agenda_events', new Set([...(this.tableColumns.get('agenda_events') || []), ...Object.keys(row)]));
          const mapped = this.mapEventRow(row, { ...(existing || ({} as AgendaEvent)), ...updated } as AgendaEvent);
          this.events.update(list => list.map(e => (e.id === eventId ? mapped : e)));
          this.saveLocalCache(orgId);
          return mapped;
        }
        if (error) {
          lastError = error;
          const missingCol = this.extractMissingColumn(error.message);
          if (missingCol) {
            this.markUnsupported('agenda_events', missingCol);
            continue;
          }
          if (error.code === '23502' || (error.message || '').toLowerCase().includes('null value in column')) {
            const nullCol = this.extractNullColumn(error.message);
            if (nullCol && !emptyStringTextCols.has(nullCol) && ['location', 'local', 'meeting_point', 'ponto_encontro', 'what_to_bring', 'o_que_levar', 'description', 'descricao', 'start_time', 'hora_inicio', 'end_time', 'hora_fim'].includes(nullCol)) {
              emptyStringTextCols.add(nullCol);
              continue;
            }
          }
          if (error.code === '23514' || (error.message || '').toLowerCase().includes('violates check constraint')) {
            const msgLower = (error.message || '').toLowerCase();
            if (msgLower.includes('status') && statusIdx + 1 < statusCandidates.length) {
              statusIdx += 1;
              continue;
            }
            if ((msgLower.includes('type') || msgLower.includes('tipo')) && typeIdx + 1 < typeCandidates.length) {
              typeIdx += 1;
              continue;
            }
          }
          throw new Error(translateSupabaseError(error, 'Erro ao atualizar evento.'));
        }
      }
      if (lastError) {
        throw new Error(translateSupabaseError(lastError, 'Erro ao atualizar evento.'));
      }
    }

    const merged: AgendaEvent = { ...(existing as AgendaEvent), ...updated };
    this.events.update(list => list.map(e => (e.id === eventId ? merged : e)));
    this.saveLocalCache(orgId);
    return merged;
  }

  async deleteEvent(eventId: string) {
    if (!this.isAdmin()) throw new Error('Apenas administradores podem excluir eventos.');
    const orgId = this.getOrgId();
    const client = this.supabaseService.getClient();

    if (client && !eventId.startsWith('ag_') && orgId) {
      await client.from('event_invites').delete().eq('event_id', eventId).eq('org_id', orgId);
      await client.from('message_templates').delete().eq('event_id', eventId).eq('org_id', orgId);
      const { error } = await client.from('agenda_events').delete().eq('id', eventId).eq('org_id', orgId);
      if (error) {
        throw new Error(translateSupabaseError(error, 'Erro ao excluir evento.'));
      }
    }

    this.events.update(list => list.filter(e => e.id !== eventId));
    this.invites.update(list => list.filter(i => i.event_id !== eventId));
    this.templates.update(list => list.filter(t => t.event_id !== eventId));
    this.saveLocalCache(orgId);
  }

  // --- Financial Box Link ---
  async createFinancialBoxForEvent(eventId: string): Promise<string> {
    if (!this.canEdit()) throw new Error('Visualizadores não podem criar caixa financeiro.');
    const ev = this.events().find(e => e.id === eventId);
    if (!ev) throw new Error('Evento não encontrado.');
    if (ev.fin_event_id) {
      const exists = this.liderService.financialEvents().find(f => f.id === ev.fin_event_id);
      if (exists) return exists.id;
    }

    const eventInvites = this.getInvitesForEvent(eventId);
    const participantIds = eventInvites.length > 0
      ? eventInvites.map(i => i.youth_id)
      : this.liderService.activeYouths().map(y => y.id);

    const perPerson = Math.max(0, Number(ev.price_per_person) || 0);
    const goalAmount = perPerson * participantIds.length;

    const finEventId = await this.liderService.addFinancialEvent({
      name: ev.title,
      date: ev.event_date || new Date().toISOString().split('T')[0],
      goalAmount,
      perPersonAmount: perPerson,
      participantIds
    });

    await this.updateEvent(eventId, { fin_event_id: finEventId });

    // Generate pending fin_charges rows for each invited youth
    for (const yId of participantIds) {
      const existingCharge = this.liderService.youthPayments().find(
        p => p.eventId === finEventId && p.youthId === yId
      );
      if (!existingCharge) {
        try {
          await this.liderService.updateYouthPayment(finEventId, yId, 0);
        } catch {
          // Non-fatal if single row fails
        }
      }
    }

    return finEventId;
  }

  async syncFinancialChargesForEvent(eventId: string) {
    const ev = this.events().find(e => e.id === eventId);
    if (!ev?.fin_event_id) return;
    const finEv = this.liderService.financialEvents().find(f => f.id === ev.fin_event_id);
    if (!finEv) return;

    const inviteYouthIds = this.getInvitesForEvent(eventId).map(i => i.youth_id);
    const mergedParticipants = Array.from(new Set([...finEv.participantIds, ...inviteYouthIds]));
    if (mergedParticipants.length !== finEv.participantIds.length) {
      await this.liderService.updateFinancialEvent(finEv.id, {
        participantIds: mergedParticipants,
        goalAmount: Math.max(finEv.goalAmount, finEv.perPersonAmount * mergedParticipants.length)
      });
    }

    for (const yId of inviteYouthIds) {
      const exists = this.liderService.youthPayments().find(
        p => p.eventId === finEv.id && p.youthId === yId
      );
      if (!exists) {
        try {
          await this.liderService.updateYouthPayment(finEv.id, yId, 0);
        } catch {
          // ignore
        }
      }
    }
  }

  // --- Invites ---
  getInvitesForEvent(eventId: string): EventInvite[] {
    return this.invites().filter(i => i.event_id === eventId);
  }

  getYouthPaymentInfo(event: AgendaEvent, youthId: string): {
    hasFinancialBox: boolean;
    targetAmount: number;
    paidAmount: number;
    pendingAmount: number;
    status: 'pago' | 'parcial' | 'pendente' | 'gratuito';
  } {
    const targetAmount = Math.max(0, Number(event.price_per_person) || 0);
    if (!event.fin_event_id) {
      return {
        hasFinancialBox: false,
        targetAmount,
        paidAmount: 0,
        pendingAmount: targetAmount,
        status: targetAmount > 0 ? 'pendente' : 'gratuito'
      };
    }

    const finEv = this.liderService.financialEvents().find(f => f.id === event.fin_event_id);
    const effectiveTarget = finEv ? finEv.perPersonAmount : targetAmount;
    const payment = this.liderService.youthPayments().find(
      p => p.eventId === event.fin_event_id && p.youthId === youthId
    );
    const paidAmount = payment?.paidAmount ?? 0;
    const pendingAmount = Math.max(0, effectiveTarget - paidAmount);

    let status: 'pago' | 'parcial' | 'pendente' | 'gratuito' = 'pendente';
    if (effectiveTarget <= 0) status = 'gratuito';
    else if (paidAmount >= effectiveTarget) status = 'pago';
    else if (paidAmount > 0) status = 'parcial';

    return {
      hasFinancialBox: true,
      targetAmount: effectiveTarget,
      paidAmount,
      pendingAmount,
      status
    };
  }

  private generateToken(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID().replace(/-/g, '');
    }
    return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
  }

  async inviteYouths(eventId: string, youthIds: string[]): Promise<number> {
    if (!this.canEdit()) throw new Error('Visualizadores não podem convidar jovens.');
    const orgId = this.getOrgId() || 'demo';
    const existingIds = new Set(this.getInvitesForEvent(eventId).map(i => i.youth_id));
    const toAdd = youthIds.filter(id => !existingIds.has(id));
    if (toAdd.length === 0) return 0;

    const client = this.supabaseService.getClient();
    const added: EventInvite[] = [];

    for (const youthId of toAdd) {
      const localToken = this.generateToken();
      const localInvite: EventInvite = {
        id: `inv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        org_id: orgId,
        event_id: eventId,
        youth_id: youthId,
        rsvp: 'convidado',
        authorization_ok: false,
        note: '',
        message_sent_at: null,
        token: localToken,
        rsvp_msg: null,
        rsvp_at: null
      };

      if (client && orgId !== 'demo' && !eventId.startsWith('ag_') && !youthId.startsWith('y_')) {
        await this.discoverSchema(client);
        let saved = false;
        for (let attempt = 0; attempt < 8; attempt++) {
          const payload: Record<string, unknown> = {
            org_id: orgId,
            event_id: eventId,
            youth_id: youthId
          };
          const cRsvp = this.resolveCol('event_invites', ['rsvp', 'rsvp_status', 'status']);
          const cAuth = this.resolveCol('event_invites', ['authorization_ok', 'auth_ok']);
          const cNote = this.resolveCol('event_invites', ['note', 'personal_note', 'recado']);
          if (cRsvp) payload[cRsvp] = 'convidado';
          if (cAuth) payload[cAuth] = false;
          if (cNote) payload[cNote] = '';

          const { data, error } = await client.from('event_invites').insert(payload).select().single();
          if (!error && data) {
            const row = data as Record<string, unknown>;
            this.tableColumns.set('event_invites', new Set([...(this.tableColumns.get('event_invites') || []), ...Object.keys(row)]));
            const mapped = this.mapInviteRow(row);
            if (!mapped.token) {
              const tokenCol = this.resolveCol('event_invites', ['token', 'rsvp_token', 'confirm_token']);
              if (tokenCol) {
                const { data: tokData, error: tokErr } = await client
                  .from('event_invites')
                  .update({ [tokenCol]: localToken })
                  .eq('id', mapped.id)
                  .eq('org_id', orgId)
                  .select()
                  .single();
                if (!tokErr && tokData) {
                  added.push(this.mapInviteRow(tokData as Record<string, unknown>));
                  saved = true;
                  break;
                }
              }
            }
            added.push(mapped);
            saved = true;
            break;
          }
          if (error) {
            const missingCol = this.extractMissingColumn(error.message);
            if (missingCol) {
              this.markUnsupported('event_invites', missingCol);
              continue;
            }
            if (error.code === '23505') {
              saved = true;
              break;
            }
            throw new Error(translateSupabaseError(error, 'Erro ao adicionar convidado.'));
          }
        }
        if (!saved) added.push(localInvite);
      } else {
        added.push(localInvite);
      }
    }

    if (added.length > 0) {
      this.invites.update(list => [...list, ...added]);
      await this.syncFinancialChargesForEvent(eventId);
    }

    return added.length;
  }

  async updateInvite(
    inviteId: string,
    patch: Partial<Pick<EventInvite, 'rsvp' | 'authorization_ok' | 'note' | 'message_sent_at' | 'rsvp_msg' | 'rsvp_at' | 'shirt_size' | 'shirt_qty' | 'shirt_paid' | 'shirt_picked_up'>>
  ) {
    if (!this.canEdit()) throw new Error('Visualizadores não podem alterar convites.');
    const orgId = this.getOrgId();
    const existing = this.invites().find(i => i.id === inviteId);
    if (!existing) return;

    const effectiveRsvpAt = patch.rsvp_at !== undefined
      ? patch.rsvp_at
      : (patch.rsvp !== undefined && patch.rsvp !== 'convidado'
          ? new Date().toISOString()
          : (patch.rsvp === 'convidado' ? null : existing.rsvp_at));

    const mergedPatch = {
      ...patch,
      ...(patch.rsvp !== undefined ? { rsvp_at: effectiveRsvpAt } : {})
    };

    this.markLocalInviteMutation(inviteId);

    const client = this.supabaseService.getClient();
    if (client && !inviteId.startsWith('inv_') && orgId) {
      await this.discoverSchema(client);
      let updatedFromDb: EventInvite | null = null;

      for (let attempt = 0; attempt < 10; attempt++) {
        const payload: Record<string, unknown> = {};
        if (mergedPatch.rsvp !== undefined) {
          const col = this.resolveCol('event_invites', ['rsvp', 'rsvp_status', 'status']);
          if (col) payload[col] = mergedPatch.rsvp;
        }
        if (mergedPatch.authorization_ok !== undefined) {
          const col = this.resolveCol('event_invites', ['authorization_ok', 'auth_ok']);
          if (col) payload[col] = mergedPatch.authorization_ok;
        }
        if (mergedPatch.note !== undefined) {
          const col = this.resolveCol('event_invites', ['note', 'personal_note', 'recado']);
          if (col) payload[col] = mergedPatch.note;
        }
        if ('message_sent_at' in mergedPatch) {
          const col = this.resolveCol('event_invites', ['message_sent_at', 'sent_at']);
          if (col) payload[col] = mergedPatch.message_sent_at;
        }
        if ('rsvp_msg' in mergedPatch) {
          const col = this.resolveCol('event_invites', ['rsvp_msg', 'rsvp_message', 'response_message', 'reply_message', 'youth_message', 'message']);
          if (col) payload[col] = mergedPatch.rsvp_msg;
        }
        if ('rsvp_at' in mergedPatch) {
          const col = this.resolveCol('event_invites', ['rsvp_at', 'responded_at', 'answered_at', 'rsvp_updated_at']);
          if (col) payload[col] = mergedPatch.rsvp_at;
        }
        if ('shirt_size' in mergedPatch) {
          const col = this.resolveCol('event_invites', ['shirt_size', 'tamanho_camiseta', 'tamanho']);
          if (col) payload[col] = mergedPatch.shirt_size;
        }
        if ('shirt_qty' in mergedPatch) {
          const col = this.resolveCol('event_invites', ['shirt_qty', 'quantidade_camiseta', 'quantity']);
          if (col) payload[col] = mergedPatch.shirt_qty;
        }
        if ('shirt_paid' in mergedPatch) {
          const col = this.resolveCol('event_invites', ['shirt_paid', 'camiseta_paga']);
          if (col) payload[col] = mergedPatch.shirt_paid;
        }
        if ('shirt_picked_up' in mergedPatch) {
          const col = this.resolveCol('event_invites', ['shirt_picked_up', 'camiseta_retirada', 'picked_up']);
          if (col) payload[col] = mergedPatch.shirt_picked_up;
        }

        if (Object.keys(payload).length === 0) break;

        const { data, error } = await client
          .from('event_invites')
          .update(payload)
          .eq('id', inviteId)
          .eq('org_id', orgId)
          .select()
          .single();

        if (!error && data) {
          const row = data as Record<string, unknown>;
          this.tableColumns.set(
            'event_invites',
            new Set([...(this.tableColumns.get('event_invites') || []), ...Object.keys(row)])
          );
          updatedFromDb = this.mapInviteRow(row);
          break;
        }

        if (error) {
          const missingCol = this.extractMissingColumn(error.message);
          if (missingCol) {
            this.markUnsupported('event_invites', missingCol);
            continue;
          }
          throw new Error(translateSupabaseError(error, 'Erro ao atualizar convite no Supabase.'));
        }
      }

      if (updatedFromDb) {
        this.invites.update(list => list.map(i => (i.id === inviteId ? updatedFromDb! : i)));
        return;
      }
      await this.fetchInvitesForEvent(existing.event_id);
      return;
    }

    const updated: EventInvite = { ...existing, ...mergedPatch };
    this.invites.update(list => list.map(i => (i.id === inviteId ? updated : i)));
  }

  async removeInvite(inviteId: string) {
    if (!this.canEdit()) return;
    const orgId = this.getOrgId();
    const prev = this.invites();
    this.invites.update(list => list.filter(i => i.id !== inviteId));
    this.saveLocalCache(orgId);

    const client = this.supabaseService.getClient();
    if (client && !inviteId.startsWith('inv_') && orgId) {
      const { error } = await client.from('event_invites').delete().eq('id', inviteId).eq('org_id', orgId);
      if (error) {
        this.invites.set(prev);
        this.saveLocalCache(orgId);
        throw new Error(translateSupabaseError(error, 'Erro ao remover convidado.'));
      }
    }
  }

  // --- Message Templates ---
  getTemplatesForEvent(eventId: string): MessageTemplate[] {
    const orgId = this.getOrgId() || 'demo';
    const saved = this.templates();
    const eventSpecific = saved.filter(t => t.event_id === eventId);
    const general = saved.filter(t => !t.event_id);

    const combined: MessageTemplate[] = [...eventSpecific, ...general];

    // Ensure the 4 required pre-populated defaults + confirmação always appear even before saving to DB
    for (const preset of DEFAULT_TEMPLATES) {
      const alreadyHasType = combined.some(t => t.template_type === preset.template_type);
      if (!alreadyHasType) {
        combined.push({
          id: `preset_${preset.template_type}`,
          org_id: orgId,
          event_id: eventId,
          template_type: preset.template_type,
          title: preset.title,
          content: preset.content,
          isDefaultPreset: true
        });
      }
    }

    const order: Record<MessageTemplateType, number> = {
      convite: 1,
      lembrete: 2,
      cobranca: 3,
      confirmacao: 4,
      pos_evento: 5,
      personalizada: 6
    };
    return combined.sort((a, b) => (order[a.template_type] ?? 9) - (order[b.template_type] ?? 9));
  }

  async saveTemplate(input: {
    id?: string;
    event_id: string | null;
    template_type: MessageTemplateType;
    title: string;
    content: string;
  }): Promise<MessageTemplate> {
    if (!this.canEdit()) throw new Error('Visualizadores não podem editar modelos.');
    const orgId = this.getOrgId() || 'demo';
    const isExistingReal = Boolean(input.id && !input.id.startsWith('preset_') && !input.id.startsWith('tpl_'));
    const isExistingLocal = Boolean(input.id && input.id.startsWith('tpl_'));

    const client = this.supabaseService.getClient();

    if (client && orgId !== 'demo') {
      await this.discoverSchema(client);
      if (isExistingReal && input.id) {
        for (let attempt = 0; attempt < 8; attempt++) {
          const payload: Record<string, unknown> = { event_id: input.event_id };
          const cType = this.resolveCol('message_templates', ['template_type', 'type', 'tipo']);
          const cTitle = this.resolveCol('message_templates', ['title', 'name']);
          const cBody = this.resolveCol('message_templates', ['content', 'body', 'text', 'message']);
          if (cType) payload[cType] = input.template_type;
          if (cTitle) payload[cTitle] = input.title.trim();
          if (cBody) payload[cBody] = input.content;

          const { data, error } = await client
            .from('message_templates')
            .update(payload)
            .eq('id', input.id)
            .eq('org_id', orgId)
            .select()
            .single();

          if (!error && data) {
            const mapped = this.mapTemplateRow(data as Record<string, unknown>);
            this.templates.update(list => list.map(t => (t.id === mapped.id ? mapped : t)));
            this.saveLocalCache(orgId);
            return mapped;
          }
          if (error) {
            const missingCol = this.extractMissingColumn(error.message);
            if (missingCol) {
              this.markUnsupported('message_templates', missingCol);
              continue;
            }
            throw new Error(translateSupabaseError(error, 'Erro ao atualizar modelo de mensagem.'));
          }
        }
      } else {
        for (let attempt = 0; attempt < 8; attempt++) {
          const payload: Record<string, unknown> = {
            org_id: orgId,
            event_id: input.event_id
          };
          const cType = this.resolveCol('message_templates', ['template_type', 'type', 'tipo']);
          const cTitle = this.resolveCol('message_templates', ['title', 'name']);
          const cBody = this.resolveCol('message_templates', ['content', 'body', 'text', 'message']);
          if (cType) payload[cType] = input.template_type;
          if (cTitle) payload[cTitle] = input.title.trim();
          if (cBody) payload[cBody] = input.content;

          const { data, error } = await client.from('message_templates').insert(payload).select().single();
          if (!error && data) {
            const mapped = this.mapTemplateRow(data as Record<string, unknown>);
            this.templates.update(list => {
              const filtered = input.id && isExistingLocal ? list.filter(t => t.id !== input.id) : list;
              return [mapped, ...filtered];
            });
            this.saveLocalCache(orgId);
            return mapped;
          }
          if (error) {
            const missingCol = this.extractMissingColumn(error.message);
            if (missingCol) {
              this.markUnsupported('message_templates', missingCol);
              continue;
            }
            throw new Error(translateSupabaseError(error, 'Erro ao salvar modelo de mensagem.'));
          }
        }
      }
    }

    const localTpl: MessageTemplate = {
      id: isExistingLocal && input.id ? input.id : 'tpl_' + Date.now(),
      org_id: orgId,
      event_id: input.event_id,
      template_type: input.template_type,
      title: input.title.trim(),
      content: input.content
    };
    this.templates.update(list => {
      const idx = list.findIndex(t => t.id === localTpl.id);
      if (idx >= 0) {
        const copy = [...list];
        copy[idx] = localTpl;
        return copy;
      }
      return [localTpl, ...list];
    });
    this.saveLocalCache(orgId);
    return localTpl;
  }

  async deleteTemplate(templateId: string) {
    if (!this.canEdit()) return;
    if (templateId.startsWith('preset_')) return;
    const orgId = this.getOrgId();
    const client = this.supabaseService.getClient();
    if (client && !templateId.startsWith('tpl_') && orgId) {
      const { error } = await client.from('message_templates').delete().eq('id', templateId).eq('org_id', orgId);
      if (error) {
        throw new Error(translateSupabaseError(error, 'Erro ao excluir modelo.'));
      }
    }
    this.templates.update(list => list.filter(t => t.id !== templateId));
    this.saveLocalCache(orgId);
  }

  // --- Variable Substitution & WhatsApp ---
  formatDateBr(dateStr: string): string {
    if (!dateStr || !dateStr.includes('-')) return dateStr || 'A definir';
    const [y, m, d] = dateStr.split('-');
    if (!y || !m || !d) return dateStr;
    return `${d.padStart(2, '0')}/${m.padStart(2, '0')}/${y}`;
  }

  formatCurrency(val: number): string {
    return `R$ ${val.toFixed(2).replace('.', ',')}`;
  }

  buildConfirmUrl(invite?: EventInvite | null): string {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const tok = invite?.token?.trim();
    if (tok) {
      return `${origin}/#/confirmar/${encodeURIComponent(tok)}`;
    }
    return origin ? `${origin}/#/confirmar/link-do-convite` : '';
  }

  renderMessage(templateText: string, event: AgendaEvent, youth?: Youth | null, invite?: EventInvite | null): string {
    const firstName = youth ? youth.name.trim().split(/\s+/)[0] : 'Jovem';
    const hora = event.start_time && event.end_time
      ? `${event.start_time} às ${event.end_time}`
      : event.start_time || 'A confirmar';

    const priceVal = Number(event.price_per_person) || 0;
    const payInfo = youth ? this.getYouthPaymentInfo(event, youth.id) : null;
    const pendingVal = payInfo ? payInfo.pendingAmount : priceVal;

    const pix = this.liderService.pixSettings();
    const pixStr = pix.pixKey
      ? (pix.receiverName ? `${pix.pixKey} (${pix.receiverName})` : pix.pixKey)
      : 'Chave Pix da liderança';

    const leaderName = this.supabaseService.getLeaderDisplayName().split(' ')[0] || 'Liderança';
    const personalNote = invite?.note?.trim() ? `💬 ${invite.note.trim()}` : '';
    const confirmLink = this.buildConfirmUrl(invite);

    const replacements: Record<string, string> = {
      '{nome}': firstName,
      '{evento}': event.title || 'Evento',
      '{data}': this.formatDateBr(event.event_date),
      '{hora}': hora,
      '{local}': event.location || 'A definir',
      '{ponto_encontro}': event.meeting_point || event.location || 'A combinar',
      '{valor}': priceVal > 0 ? this.formatCurrency(priceVal) : 'Gratuito',
      '{valor_pendente}': pendingVal > 0 ? this.formatCurrency(pendingVal) : 'Quitado',
      '{prazo}': event.payment_deadline ? this.formatDateBr(event.payment_deadline) : 'Antes do evento',
      '{levar}': event.what_to_bring || 'Bíblia e disposição',
      '{pix}': pixStr,
      '{lider}': leaderName,
      '{recado}': personalNote,
      '{link_confirmacao}': confirmLink,
      '{tamanho}': invite?.shirt_size || 'P'
    };

    let result = templateText || '';
    for (const [token, value] of Object.entries(replacements)) {
      result = result.split(token).join(value);
    }

    // Clean up extra blank lines if {recado} was empty
    return result.replace(/\n{3,}/g, '\n\n').trim();
  }

  buildWhatsAppUrl(phone: string, message: string): string {
    const digits = normalizeWhatsAppDigits(phone);
    if (!digits) {
      return `https://wa.me/?text=${encodeURIComponent(message)}`;
    }
    return `https://wa.me/55${digits}?text=${encodeURIComponent(message)}`;
  }

  // --- Public RSVP (No Login Required) ---
  private unwrapRpcRow(data: unknown): Record<string, unknown> | null {
    if (!data) return null;
    if (Array.isArray(data)) {
      if (data.length === 0) return null;
      const first = data[0];
      return first && typeof first === 'object' ? (first as Record<string, unknown>) : null;
    }
    if (typeof data === 'object') {
      const obj = data as Record<string, unknown>;
      if (obj['rsvp_get'] && typeof obj['rsvp_get'] === 'object') {
        return obj['rsvp_get'] as Record<string, unknown>;
      }
      if (obj['rsvp_set'] && typeof obj['rsvp_set'] === 'object') {
        return obj['rsvp_set'] as Record<string, unknown>;
      }
      return obj;
    }
    return null;
  }

  private classifyPublicError(rawMessage: string, rawCode?: string): {
    errorCode: 'invalid_link' | 'cancelled' | 'ended' | 'network';
    errorMessage: string;
  } {
    const combined = `${rawCode || ''} ${rawMessage || ''}`.toLowerCase();
    if (combined.includes('cancelad') || combined.includes('cancelled') || combined.includes('canceled')) {
      return {
        errorCode: 'cancelled',
        errorMessage: 'Este evento foi cancelado pela liderança.'
      };
    }
    if (
      combined.includes('encerrad') ||
      combined.includes('realizad') ||
      combined.includes('passou') ||
      combined.includes('expir') ||
      combined.includes('closed') ||
      combined.includes('ended') ||
      combined.includes('finished')
    ) {
      return {
        errorCode: 'ended',
        errorMessage: 'As confirmações para este evento já foram encerradas.'
      };
    }
    if (
      combined.includes('invalid') ||
      combined.includes('inválid') ||
      combined.includes('not_found') ||
      combined.includes('not found') ||
      combined.includes('não encontrado') ||
      combined.includes('nao encontrado') ||
      combined.includes('token') ||
      combined.includes('convite')
    ) {
      return {
        errorCode: 'invalid_link',
        errorMessage: 'Este link de confirmação é inválido ou não existe mais.'
      };
    }
    return {
      errorCode: 'network',
      errorMessage: rawMessage || 'Não foi possível carregar o convite agora. Tente novamente em instantes.'
    };
  }

  private mapPublicRsvpRow(row: Record<string, unknown>): PublicRsvpResult {
    if (row['ok'] === false || row['valid'] === false || row['error'] || row['error_code']) {
      const msg = String(row['message'] ?? row['error_message'] ?? row['error'] ?? '');
      const code = row['error_code'] ? String(row['error_code']) : '';
      return { ok: false, ...this.classifyPublicError(msg, code) };
    }

    const evObj = (row['event'] && typeof row['event'] === 'object' ? row['event'] : null) as Record<string, unknown> | null;
    const invObj = (row['invite'] && typeof row['invite'] === 'object' ? row['invite'] : null) as Record<string, unknown> | null;
    const yObj = (row['youth'] && typeof row['youth'] === 'object' ? row['youth'] : null) as Record<string, unknown> | null;
    const oObj = (row['organization'] && typeof row['organization'] === 'object' ? row['organization'] : null) as Record<string, unknown> | null;

    const rawEventStatus = String(
      row['event_status'] ?? row['status_evento'] ?? evObj?.['status'] ?? row['status'] ?? ''
    ).trim();
    const normEventStatus = rawEventStatus.toLowerCase();

    if (normEventStatus === 'cancelado' || normEventStatus === 'cancelled' || normEventStatus === 'canceled') {
      return {
        ok: false,
        errorCode: 'cancelled',
        errorMessage: 'Este evento foi cancelado pela liderança.'
      };
    }

    const eventDate = String(
      row['event_date'] ?? row['data_evento'] ?? row['date'] ?? row['data'] ?? evObj?.['event_date'] ?? ''
    ).trim();
    const endTime = String(row['end_time'] ?? row['hora_fim'] ?? evObj?.['end_time'] ?? '').trim();

    const isExplicitlyEnded =
      normEventStatus === 'realizado' ||
      normEventStatus === 'encerrado' ||
      normEventStatus === 'concluido' ||
      normEventStatus === 'concluído' ||
      normEventStatus === 'finalizado' ||
      normEventStatus === 'ended' ||
      normEventStatus === 'closed';

    const daysLeft = eventDate ? this.daysFromToday(eventDate) : null;
    const isPastDate = daysLeft !== null && daysLeft < 0;

    if (isExplicitlyEnded || isPastDate || row['ended'] === true || row['closed'] === true) {
      return {
        ok: false,
        errorCode: 'ended',
        errorMessage: 'Este evento já aconteceu e as confirmações foram encerradas.'
      };
    }

    const rawFullName = String(
      row['youth_name'] ?? row['full_name'] ?? row['nome_jovem'] ?? row['nome_completo'] ?? row['name'] ?? yObj?.['name'] ?? ''
    ).trim();
    const explicitFirst = String(row['first_name'] ?? row['primeiro_nome'] ?? '').trim();
    const firstName = explicitFirst || (rawFullName ? rawFullName.split(/\s+/)[0] : 'Jovem');

    const eventTitle = String(
      row['event_title'] ?? row['title'] ?? row['titulo'] ?? row['evento'] ?? row['event_name'] ?? evObj?.['title'] ?? ''
    ).trim();
    if (!eventTitle) {
      return {
        ok: false,
        errorCode: 'invalid_link',
        errorMessage: 'Este link de confirmação é inválido ou não foi encontrado.'
      };
    }

    const rawAnswer =
      row['answer'] ??
      row['rsvp'] ??
      row['rsvp_status'] ??
      row['resposta'] ??
      invObj?.['rsvp'] ??
      invObj?.['rsvp_status'] ??
      'convidado';
    const rawMsg =
      row['rsvp_msg'] ??
      row['rsvp_message'] ??
      row['msg'] ??
      row['message'] ??
      row['recado'] ??
      row['response_message'] ??
      invObj?.['rsvp_msg'] ??
      invObj?.['rsvp_message'] ??
      '';
    const rawRespondedAt =
      row['rsvp_at'] ?? row['responded_at'] ?? row['answered_at'] ?? invObj?.['rsvp_at'] ?? invObj?.['responded_at'] ?? null;

    const hasShirt = Boolean(row['has_shirt'] ?? evObj?.['has_shirt'] ?? row['vender_camiseta'] ?? false);
    const shirtPrice = Number(row['shirt_price'] ?? evObj?.['shirt_price'] ?? row['valor_camiseta'] ?? 0);
    const shirtDeadline = String(row['shirt_deadline'] ?? evObj?.['shirt_deadline'] ?? '') || undefined;
    const shirtSizes = (row['shirt_sizes'] ?? evObj?.['shirt_sizes'] ?? ['PP', 'P', 'M', 'G', 'GG', 'XG', '2', '4', '6', '8', '10', '12', '14']) as string[];
    const regStatusClosed = row['registration_status'] === 'encerrado' || evObj?.['registration_status'] === 'encerrado';
    const lockedRaw = Boolean(row['locked'] || row['closed'] || regStatusClosed);
    const locked = Boolean(lockedRaw || isExplicitlyEnded || isPastDate);
    const selectedShirtSize = String(row['shirt_size'] ?? invObj?.['shirt_size'] ?? '') || null;
    const selectedShirtQty = Number(row['shirt_qty'] ?? invObj?.['shirt_qty'] ?? 1) || 1;

    return {
      ok: true,
      data: {
        inviteId: (row['invite_id'] ?? invObj?.['id']) ? String(row['invite_id'] ?? invObj?.['id']) : null,
        firstName,
        fullName: rawFullName || firstName,
        eventTitle,
        eventType: String(row['event_type'] ?? row['tipo'] ?? evObj?.['event_type'] ?? 'Evento').trim(),
        eventDate,
        startTime: String(row['start_time'] ?? row['hora_inicio'] ?? evObj?.['start_time'] ?? '').trim(),
        endTime,
        location: String(row['location'] ?? row['local'] ?? evObj?.['location'] ?? '').trim(),
        meetingPoint: String(row['meeting_point'] ?? row['ponto_encontro'] ?? evObj?.['meeting_point'] ?? '').trim(),
        pricePerPerson: Number(row['price_per_person'] ?? row['price'] ?? row['valor'] ?? evObj?.['price_per_person'] ?? 0) || 0,
        whatToBring: String(row['what_to_bring'] ?? row['o_que_levar'] ?? evObj?.['what_to_bring'] ?? '').trim(),
        description: String(row['description'] ?? row['descricao'] ?? evObj?.['description'] ?? '').trim(),
        orgName: String(row['org_name'] ?? row['organization_name'] ?? oObj?.['name'] ?? '').trim(),
        eventStatus: rawEventStatus || 'Confirmado',
        rsvpStatus: this.normalizeRsvpStatus(rawAnswer),
        rsvpMessage: rawMsg ? String(rawMsg).trim() : '',
        respondedAt: rawRespondedAt ? String(rawRespondedAt) : null,
        canChangeAnswer: row['can_change'] !== false && !locked,
        hasShirt,
        shirtPrice,
        shirtDeadline,
        shirtSizes,
        locked,
        selectedShirtSize,
        selectedShirtQty
      }
    };
  }

  async getPublicRsvp(token: string): Promise<PublicRsvpResult> {
    const cleanToken = (token || '').trim();
    if (!cleanToken) {
      return {
        ok: false,
        errorCode: 'invalid_link',
        errorMessage: 'Link de confirmação inválido.'
      };
    }

    const client = await this.supabaseService.getPublicClient();
    if (!client) {
      return {
        ok: false,
        errorCode: 'network',
        errorMessage: 'Não foi possível conectar ao servidor neste momento.'
      };
    }

    try {
      const { data, error } = await client.rpc('rsvp_get', { t: cleanToken });
      if (error) {
        return { ok: false, ...this.classifyPublicError(error.message || '', error.code) };
      }

      const row = this.unwrapRpcRow(data);
      if (!row) {
        return {
          ok: false,
          errorCode: 'invalid_link',
          errorMessage: 'Este link de confirmação é inválido ou não foi encontrado.'
        };
      }

      return this.mapPublicRsvpRow(row);
    } catch {
      return {
        ok: false,
        errorCode: 'network',
        errorMessage: 'Falha de conexão ao buscar seu convite. Verifique sua internet e tente novamente.'
      };
    }
  }

  async setPublicRsvp(token: string, answer: PublicRsvpAnswer, msg: string, pSize?: string | null, pQty?: number): Promise<PublicRsvpResult> {
    const cleanToken = (token || '').trim();
    if (!cleanToken) {
      return {
        ok: false,
        errorCode: 'invalid_link',
        errorMessage: 'Link de confirmação inválido.'
      };
    }

    const client = await this.supabaseService.getPublicClient();
    if (!client) {
      return {
        ok: false,
        errorCode: 'network',
        errorMessage: 'Não foi possível conectar ao servidor neste momento.'
      };
    }

    try {
      const cleanMsg = (msg || '').trim();
      const rpcArgs: Record<string, unknown> = {
        t: cleanToken,
        answer,
        msg: cleanMsg || null
      };
      if (pSize) rpcArgs['p_size'] = pSize;
      if (pQty !== undefined) rpcArgs['p_qty'] = pQty;
      const { data, error } = await client.rpc('rsvp_set', rpcArgs);

      if (error) {
        return { ok: false, ...this.classifyPublicError(error.message || '', error.code) };
      }

      const row = this.unwrapRpcRow(data);
      if (row) {
        if (row['ok'] === false || row['error'] || row['error_code']) {
          return this.mapPublicRsvpRow(row);
        }
        if (row['event_title'] || row['title'] || row['titulo'] || row['event']) {
          return this.mapPublicRsvpRow(row);
        }
      }

      const refreshed = await this.getPublicRsvp(cleanToken);
      if (refreshed.ok && refreshed.data) {
        return {
          ok: true,
          data: {
            ...refreshed.data,
            rsvpStatus: answer,
            rsvpMessage: cleanMsg,
            respondedAt: refreshed.data.respondedAt || new Date().toISOString()
          }
        };
      }
      return refreshed;
    } catch {
      return {
        ok: false,
        errorCode: 'network',
        errorMessage: 'Falha ao enviar sua resposta. Tente novamente em instantes.'
      };
    }
  }

  // --- Computed Stats & Cross-Module Queries ---
  daysFromToday(dateStr: string): number | null {
    if (!dateStr || !dateStr.includes('-')) return null;
    const [y, m, d] = dateStr.split('-').map(Number);
    if (!y || !m || !d) return null;
    const now = new Date();
    const todayZero = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const targetZero = new Date(y, m - 1, d);
    return Math.round((targetZero.getTime() - todayZero.getTime()) / 86400000);
  }

  getEventStats(event: AgendaEvent): EventStats {
    const eventInvites = this.getInvitesForEvent(event.id);
    const totalInvited = eventInvites.length;
    const confirmedCount = eventInvites.filter(i => i.rsvp === 'confirmado').length;
    const maybeCount = eventInvites.filter(i => i.rsvp === 'talvez').length;
    const declinedCount = eventInvites.filter(i => i.rsvp === 'nao_vai').length;
    const pendingResponseCount = eventInvites.filter(i => i.rsvp === 'convidado').length;

    let paidCount = 0;
    let partialCount = 0;
    let unpaidCount = 0;
    let missingAuthCount = 0;

    for (const inv of eventInvites) {
      if (event.requires_authorization && !inv.authorization_ok && inv.rsvp !== 'nao_vai') {
        missingAuthCount += 1;
      }
      if (event.price_per_person > 0 && inv.rsvp !== 'nao_vai') {
        const pay = this.getYouthPaymentInfo(event, inv.youth_id);
        if (pay.status === 'pago') paidCount += 1;
        else if (pay.status === 'parcial') {
          partialCount += 1;
          unpaidCount += 1;
        } else {
          unpaidCount += 1;
        }
      }
    }

    const confirmedPercent = totalInvited > 0 ? Math.round((confirmedCount / totalInvited) * 100) : 0;
    const daysUntil = this.daysFromToday(event.event_date);
    const paymentDeadlineDaysLeft = this.daysFromToday(event.payment_deadline);

    const paymentDeadlineUrgent =
      event.price_per_person > 0 &&
      unpaidCount > 0 &&
      paymentDeadlineDaysLeft !== null &&
      paymentDeadlineDaysLeft >= 0 &&
      paymentDeadlineDaysLeft < 3;

    const authUrgent =
      event.requires_authorization &&
      missingAuthCount > 0 &&
      daysUntil !== null &&
      daysUntil >= 0 &&
      daysUntil < 3;

    return {
      totalInvited,
      confirmedCount,
      maybeCount,
      declinedCount,
      pendingResponseCount,
      paidCount,
      partialCount,
      unpaidCount,
      missingAuthCount,
      confirmedPercent,
      daysUntil,
      paymentDeadlineDaysLeft,
      hasUrgentAlert: paymentDeadlineUrgent || authUrgent
    };
  }

  upcomingEvents = computed(() => {
    return [...this.events()]
      .filter(e => e.status === 'Planejado' || e.status === 'Confirmado')
      .filter(e => !this.isEventClosed(e))
      .sort((a, b) => (a.event_date || '9999').localeCompare(b.event_date || '9999'));
  });

  nextUpcomingEvent = computed(() => {
    const list = this.upcomingEvents();
    return list.length > 0 ? list[0] : null;
  });

  getEventsOnDate(dateStr: string): AgendaEvent[] {
    if (!dateStr) return [];
    return this.events().filter(
      e => e.event_date === dateStr && e.status !== 'Cancelado'
    );
  }

  getYouthEventsSummary(youthId: string): {
    event: AgendaEvent;
    invite: EventInvite;
    paymentStatus: 'pago' | 'parcial' | 'pendente' | 'gratuito';
    paidAmount: number;
    pendingAmount: number;
  }[] {
    const youthInvites = this.invites().filter(i => i.youth_id === youthId);
    const eventMap = new Map(this.events().map(e => [e.id, e]));
    const rows: {
      event: AgendaEvent;
      invite: EventInvite;
      paymentStatus: 'pago' | 'parcial' | 'pendente' | 'gratuito';
      paidAmount: number;
      pendingAmount: number;
    }[] = [];

    for (const inv of youthInvites) {
      const ev = eventMap.get(inv.event_id);
      if (!ev) continue;
      const pay = this.getYouthPaymentInfo(ev, youthId);
      rows.push({
        event: ev,
        invite: inv,
        paymentStatus: pay.status,
        paidAmount: pay.paidAmount,
        pendingAmount: pay.pendingAmount
      });
    }

    return rows.sort((a, b) => (b.event.event_date || '').localeCompare(a.event.event_date || ''));
  }

  // --- Calendar .ics Export ---
  generateIcsForEvents(eventsToExport: AgendaEvent[]): string {
    const pad = (n: number) => String(n).padStart(2, '0');
    const now = new Date();
    const stamp =
      `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T` +
      `${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}Z`;

    const clean = (s: string) => (s || '').replace(/[,;\\]/g, ' ').replace(/\r?\n/g, ' ');

    const lines: string[] = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//CuidaJovem//Eventos e Saidas//PT-BR',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH'
    ];

    for (const ev of eventsToExport) {
      if (!ev.event_date || !ev.event_date.includes('-')) continue;
      const [y, m, d] = ev.event_date.split('-').map(Number);
      if (!y || !m || !d) continue;

      const dateCompact = `${y}${pad(m)}${pad(d)}`;
      const hasStart = /^\d{2}:\d{2}$/.test(ev.start_time || '');
      const hasEnd = /^\d{2}:\d{2}$/.test(ev.end_time || '');

      let dtStartLine = `DTSTART;VALUE=DATE:${dateCompact}`;
      let dtEndLine = '';

      if (hasStart) {
        const [sh, sm] = ev.start_time.split(':').map(Number);
        dtStartLine = `DTSTART:${dateCompact}T${pad(sh)}${pad(sm)}00`;
        if (hasEnd) {
          const [eh, em] = ev.end_time.split(':').map(Number);
          dtEndLine = `DTEND:${dateCompact}T${pad(eh)}${pad(em)}00`;
        } else {
          const endHour = Math.min(23, sh + 2);
          dtEndLine = `DTEND:${dateCompact}T${pad(endHour)}${pad(sm)}00`;
        }
      } else {
        const nextDay = new Date(y, m - 1, d + 1);
        const endCompact = `${nextDay.getFullYear()}${pad(nextDay.getMonth() + 1)}${pad(nextDay.getDate())}`;
        dtEndLine = `DTEND;VALUE=DATE:${endCompact}`;
      }

      const descParts = [
        `Tipo: ${ev.event_type}`,
        ev.meeting_point ? `Ponto de encontro: ${clean(ev.meeting_point)}` : '',
        ev.what_to_bring ? `O que levar: ${clean(ev.what_to_bring)}` : '',
        ev.price_per_person > 0 ? `Valor: ${this.formatCurrency(ev.price_per_person)}` : 'Gratuito',
        ev.description ? clean(ev.description) : ''
      ].filter(Boolean);

      lines.push(
        'BEGIN:VEVENT',
        `UID:event-${ev.id}@cuidajovem.app`,
        `DTSTAMP:${stamp}`,
        dtStartLine,
        dtEndLine,
        `SUMMARY:${clean(ev.title)}`,
        ...(ev.location ? [`LOCATION:${clean(ev.location)}`] : []),
        `DESCRIPTION:${descParts.join(' | ')}`,
        'END:VEVENT'
      );
    }

    lines.push('END:VCALENDAR');
    return lines.join('\r\n');
  }
}
