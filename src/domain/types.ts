/** Domain contracts for the migration; legacy data remains the source for now. */
export type Id = string | number;
export type ISODate = string;
export type DocumentKind = 'AUDIT' | 'CADRAGE' | 'PROGRAMME' | 'SUPPORT' | 'BILANS';
export type AssignmentStatus = 'Confirmée' | 'Réalisée' | 'À revalider' | 'Annulée' | 'Remplacée';
export interface Trainer { id: number; name: string; rate: number; city: string; skills: string[] }
export interface Client { id: string; name: string }
export interface Formation { id: string; clientId: string; title: string; sessionIds: number[]; status: string }
export interface Session { id: number; formationId: string; date: ISODate; start: string; end: string; people: number; required: number; status: string; feedbackDays?: number }
export interface Assignment { id: string; sessionId: number; trainerId: number; status: AssignmentStatus; dailyRate?: number; proposalId?: string }
export interface DocumentVersion { number: number; filename: string; status: string; at?: string; fileKey?: string }
export interface Deliverable { id: string; formationId: string; sessionId: number; trainerId?: number; type: DocumentKind | string; owner: 'interne' | 'formateur'; status: string; versions: DocumentVersion[]; dueDate?: ISODate | null; title?: string }
export interface MissionRating { nps?: number | null; formation5?: number | null; public?: boolean }

export type ProposalStatus = 'Brouillon' | 'Autorisée à l’envoi' | 'Envoyée' | 'Acceptée' | 'Refusée' | 'Expirée' | 'Retirée' | 'Liste de remplacement';
export interface Proposal { id: string; sessionId: number; trainerId: number; status: ProposalStatus; approved: boolean; sent: boolean; conditions?: string; amount?: number; modes?: string[]; created?: ISODate; expires?: ISODate | null; expiresAt?: string; sentAt?: string; responseAt?: string; backupAllowed?: boolean; backupJoinedAt?: string; refusal?: { category?: string; comment?: string } }
export interface Availability { id: string; trainerId: number; date: ISODate; start?: string; end?: string; status: string; source?: string }
export interface TrainerFeedback { sessionId: number; trainerId: number; day: number; source: string; summary: string; sentAt: string | null }
export type ExternalSource = 'hubspot' | 'notion' | 'drive' | 'google-calendar' | 'typeform';
export interface ExternalReference { source: ExternalSource; externalId: string; entityType: 'client' | 'formation' | 'session' | 'trainer' | 'deliverable' | 'rating' | 'availability'; entityId: Id }
export interface BusinessSnapshot {
 clients: readonly Client[]; trainers: readonly Trainer[]; formations: readonly Formation[];
 sessions: readonly Session[]; proposals: readonly Proposal[]; assignments: readonly Assignment[];
 deliverables: readonly Deliverable[]; availability: readonly Availability[];
 ratings: Readonly<Record<string, MissionRating>>;
 trainerFeedback: readonly TrainerFeedback[];
}
