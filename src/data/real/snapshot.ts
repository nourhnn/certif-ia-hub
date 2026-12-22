import type { ExternalSource } from '../../domain/types';

/** Server → browser contract of the real-data beta (`GET /api/beta/snapshot`). Already filtered by role. */
export type SourceState = 'pending' | 'ok' | 'stale' | 'error';
export interface SourceStatus { state: SourceState; lastSuccessAt: string | null; detail?: string }
export interface RealTrainerProfessional { career: string | null; education: string | null; expertise: string | null; achievements: string | null; linkedin: string | null; verticals: string[] }
export interface RealTrainerStaffing { statusQ1: string | null; email: string | null; phone: string | null; dailyRateTtc: number | null; provenance: string | null; notes: string | null; decision: string | null; toConfirm: string | null; historicRank: string | null; historicMissions: number | null; historicNote: number | null }
export interface RealTrainerProfile { id: number; name: string; preferredName: string | null; city: string | null; activity: 'Actif' | 'En pause' | 'Inactif'; skills: string[]; models: string[]; photo?: string | null; professional?: RealTrainerProfessional | null; staffing?: RealTrainerStaffing | null }
export interface RealClient { id: string; name: string }
export interface RealFormation { id: string; clientId: string; title: string; status: string; sessionIds: number[]; location?: string | null; hours?: string | null; participants?: number | null; plannedTrainerId?: number | null; driveFolderLinked?: boolean | null }
export interface RealContact { id: string; clientId: string; name: string; role: string | null; email: string | null; phone: string | null; dealContact: boolean }
export interface RealDeliverableVersion { id: string; number: number; filename: string; mimeType: string; status: string; submittedAt: string; comment: string | null; note: string | null }
export interface RealDeliverable { id: string; formationId: string; sessionId: number; trainerId: number; kind: string; title: string; status: string; dueDate: string | null; filedInDrive?: boolean; versions: RealDeliverableVersion[] }
export interface RealClientProfile {
  clientId: string; domain: string | null; website: string | null; linkedin: string | null; industry: string | null; companyType: string | null;
  foundedYear: number | null; description: string | null; employeesCompany: number | null; employeesDeclared: number | null;
  address: string | null; postalCode: string | null; city: string | null; region: string | null; country: string | null;
  owner: string | null; lastActivityAt: string | null; lastContactedAt: string | null; hubspotUrl: string | null;
}
export interface RealEvaluation {
  id: string; kind: 'nps' | 'fin-de-formation'; submittedAt: string; clientLabel: string | null; clientId: string | null; sessionId: number | null;
  match: 'auto' | 'amo' | 'ambiguous' | 'unmatched' | 'unknown-client'; recommendation: number | null; rating5: number | null; comments: Record<string, string>;
}
export interface RealDocument { id: string; formationId: string; sessionId: number | null; kind: string; title: string; mimeType: string; modifiedAt: string | null; trainerVisible: boolean }
export interface RealSession { id: number; formationId: string; date: string; start: string | null; end: string | null; city: string | null; address: string | null; people: number | null; required: number; status: string; topic: string | null }
export interface RealSnapshot {
  version: 1;
  generatedAt: string;
  sources: Record<ExternalSource, SourceStatus>;
  trainers: RealTrainerProfile[];
  clients: RealClient[];
  formations: RealFormation[];
  sessions: RealSession[];
  assignments: { id: string; sessionId: number; trainerId: number; status: string }[];
  proposals: unknown[];
  deliverables: RealDeliverable[];
  availability: unknown[];
  documents: RealDocument[];
  /** AMO only; absent for trainers. */
  contacts?: RealContact[];
  clientProfiles?: RealClientProfile[];
  evaluations?: RealEvaluation[];
  scopingCalls?: { formationId: string; status: 'done'; doneOn: string; outsideHub: boolean }[];
}

const sources: readonly ExternalSource[] = ['hubspot', 'notion', 'drive', 'google-calendar', 'typeform'];
function isRecord(value: unknown): value is Record<string, unknown> { return !!value && typeof value === 'object' && !Array.isArray(value); }

/** Rejects anything that does not match the contract instead of rendering partial data as if complete. */
export function parseRealSnapshot(value: unknown): RealSnapshot {
  if (!isRecord(value) || value.version !== 1 || typeof value.generatedAt !== 'string' || !isRecord(value.sources)) throw new Error('Invalid snapshot');
  for (const source of sources) {
    const status = value.sources[source];
    if (!isRecord(status) || !['pending', 'ok', 'stale', 'error'].includes(String(status.state))) throw new Error('Invalid source status');
  }
  for (const key of ['trainers', 'clients', 'formations', 'sessions', 'assignments', 'proposals', 'deliverables', 'availability', 'documents']) {
    if (!Array.isArray(value[key])) throw new Error('Invalid collection ' + key);
  }
  for (const trainer of value.trainers as unknown[]) {
    if (!isRecord(trainer) || !Number.isSafeInteger(trainer.id) || typeof trainer.name !== 'string' || !Array.isArray(trainer.skills) || !Array.isArray(trainer.models)) throw new Error('Invalid trainer');
  }
  return value as unknown as RealSnapshot;
}
