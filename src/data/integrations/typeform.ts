import { IntegrationError } from './contracts';
import type { ExternalRecord, PageResult, SourceAdapter } from './contracts';
import type { TypeformInput } from './mappers';

/**
 * Typeform Responses API contract (GET /forms/{formId}/responses).
 * Field references are configuration: they must be read on the real evaluation form
 * before the first import. Nothing here assumes a real form ID.
 */
export interface TypeformAnswer {
  field?: { id?: string; ref?: string; type?: string };
  type?: string;
  number?: number;
  text?: string;
  boolean?: boolean;
  choice?: { label?: string };
}
export interface TypeformResponseItem {
  response_id?: string;
  token?: string;
  submitted_at?: string | null;
  landed_at?: string;
  hidden?: Record<string, string | undefined> | null;
  answers?: readonly TypeformAnswer[] | null;
}
export interface TypeformResponsePage { total_items?: number; page_count?: number; items?: readonly TypeformResponseItem[] }

export interface TypeformFormMapping {
  formId: string;
  /** Field ref (preferred) or field id of the 0–10 recommendation question. */
  recommendationField: string;
  /** Field ref or id of the 1–5 (or 0–5) training rating question. */
  satisfactionField: string;
  /** Hidden fields carried by the evaluation link. */
  hidden: { session: string; trainer?: string };
}

/** Stable session key shared with the HubSpot projection: one deal, one date slot. */
export function hubspotSessionKey(dealId: string, slot: number): string {
  if (!/^\d+$/.test(dealId) || !Number.isInteger(slot) || slot < 1 || slot > 6) throw new RangeError('Invalid HubSpot session reference');
  return `hubspot:deal:${dealId}:slot:${slot}`;
}
const sessionKeyPattern = /^hubspot:deal:\d+:slot:[1-6]$/;

function answerFor(item: TypeformResponseItem, field: string): TypeformAnswer | undefined {
  return item.answers?.find(answer => answer.field?.ref === field || answer.field?.id === field);
}
/** A missing answer stays undefined; a zero stays zero. */
function numericAnswer(item: TypeformResponseItem, field: string, max: number): number | undefined {
  const answer = answerFor(item, field);
  if (!answer || typeof answer.number !== 'number') return undefined;
  if (!Number.isFinite(answer.number) || answer.number < 0 || answer.number > max) throw new IntegrationError('invalid-record', 'Rating out of scale');
  return answer.number;
}

export type TypeformLinkage = { linked: true; record: ExternalRecord<TypeformInput> } | { linked: false; responseId: string; reason: string };

/** Converts one raw response. Unlinked responses are reported for AMO matching, never attached by guess. */
export function typeformResponseToRecord(item: TypeformResponseItem, mapping: TypeformFormMapping): TypeformLinkage {
  const responseId = item.response_id ?? item.token;
  if (!responseId) throw new IntegrationError('invalid-record', 'Missing response id');
  if (!item.submitted_at) return { linked: false, responseId, reason: 'Réponse non soumise' };
  const session = item.hidden?.[mapping.hidden.session]?.trim();
  if (!session) return { linked: false, responseId, reason: 'Session absente du lien d’évaluation' };
  if (!sessionKeyPattern.test(session)) return { linked: false, responseId, reason: 'Référence de session non reconnue' };
  const payload: TypeformInput = { sessionExternalId: session };
  const trainer = mapping.hidden.trainer ? item.hidden?.[mapping.hidden.trainer]?.trim() : undefined;
  if (trainer) payload.trainerExternalId = trainer;
  const recommendation = numericAnswer(item, mapping.recommendationField, 10);
  const satisfaction = numericAnswer(item, mapping.satisfactionField, 5);
  if (recommendation !== undefined) payload.recommendationScore = recommendation;
  if (satisfaction !== undefined) payload.satisfaction5 = satisfaction;
  return { linked: true, record: { source: 'typeform', externalId: responseId, updatedAt: item.submitted_at, payload } };
}

export interface TypeformTransportResponse { status: number; headers?: Record<string, string | undefined>; body: unknown }
export type TypeformTransport = (path: string, query: Record<string, string>) => Promise<TypeformTransportResponse>;

function transportError(response: TypeformTransportResponse): IntegrationError {
  const retryAfter = Number(response.headers?.['retry-after']);
  if (response.status === 401) return new IntegrationError('unauthorized', 'Typeform token rejected');
  if (response.status === 403 || response.status === 404) return new IntegrationError('forbidden', 'Typeform form not accessible');
  if (response.status === 429) return new IntegrationError('rate-limited', 'Typeform rate limit', Number.isFinite(retryAfter) ? retryAfter : undefined);
  return new IntegrationError('unavailable', 'Typeform unavailable');
}

export interface TypeformAdapterOptions {
  mapping: TypeformFormMapping;
  transport: TypeformTransport;
  pageSize?: number;
  /** ISO instant: only responses submitted since the last successful checkpoint (with overlap). */
  since?: string;
  /** Collects responses that could not be attached to a session. */
  onUnlinked?: (unlinked: { responseId: string; reason: string }) => void;
}

/**
 * Pages newest-first with the `before` token cursor. A short page ends the import.
 * Replaying a page is harmless: records are keyed by response id and reconciled idempotently.
 */
export function createTypeformAdapter(options: TypeformAdapterOptions): SourceAdapter<TypeformInput> {
  const pageSize = options.pageSize ?? 200;
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 1000) throw new RangeError('Invalid Typeform page size');
  if (!/^[A-Za-z0-9]+$/.test(options.mapping.formId)) throw new RangeError('Invalid Typeform form id');
  return {
    source: 'typeform',
    async readPage(cursor?: string): Promise<PageResult<TypeformInput>> {
      const query: Record<string, string> = { page_size: String(pageSize), completed: 'true' };
      if (cursor) query.before = cursor;
      if (options.since) query.since = options.since;
      const response = await options.transport(`/forms/${options.mapping.formId}/responses`, query);
      if (response.status !== 200) throw transportError(response);
      const body = response.body as TypeformResponsePage | null;
      if (!body || !Array.isArray(body.items)) throw new IntegrationError('unavailable', 'Unexpected Typeform payload');
      const records: ExternalRecord<TypeformInput>[] = [];
      for (const item of body.items) {
        let linkage: TypeformLinkage;
        try {
          linkage = typeformResponseToRecord(item, options.mapping);
        } catch (error) {
          if (!(error instanceof IntegrationError) || error.code !== 'invalid-record') throw error;
          linkage = { linked: false, responseId: item.response_id ?? item.token ?? 'inconnue', reason: 'Réponse invalide : ' + error.message };
        }
        if (linkage.linked) records.push(linkage.record);
        else options.onUnlinked?.({ responseId: linkage.responseId, reason: linkage.reason });
      }
      const last = body.items.at(-1)?.token;
      const nextCursor = body.items.length === pageSize && last ? last : null;
      return { records, nextCursor };
    },
  };
}
