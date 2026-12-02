/** Domain contracts for the migration; legacy data remains the source for now. */
export type Id = string | number;
export type ISODate = string;
export type DocumentKind = 'AUDIT' | 'CADRAGE' | 'PROGRAMME' | 'SUPPORT' | 'BILANS';
export type AssignmentStatus = 'Confirmée' | 'Réalisée' | 'À revalider' | 'Annulée';
export interface Trainer { id: number; name: string; rate: number; city: string; skills: string[] }
export interface Client { id: string; name: string }
export interface Formation { id: string; clientId: string; title: string; sessionIds: number[]; status: string }
export interface Session { id: number; formationId: string; date: ISODate; start: string; end: string; people: number; required: number; status: string; feedbackDays?: number }
export interface Assignment { id: string; sessionId: number; trainerId: number; status: AssignmentStatus; dailyRate?: number }
export interface DocumentVersion { number: number; filename: string; status: string; at?: string; fileKey?: string }
export interface Deliverable { id: string; formationId: string; sessionId: number; trainerId?: number; type: DocumentKind | string; owner: 'interne' | 'formateur'; status: string; versions: DocumentVersion[]; dueDate?: ISODate }
export interface MissionRating { nps?: number | null; formation5?: number | null; public?: boolean }
