import type { ExternalSource, ExternalReference } from '../../domain/types';

export type EntityKind=ExternalReference['entityType'];
export interface ExternalRecord<T> {
 source:ExternalSource; externalId:string; updatedAt:string; payload:T;
}
export interface PageResult<T> { records:readonly ExternalRecord<T>[]; nextCursor:string|null }
export interface SourceAdapter<T> {
 readonly source:ExternalSource;
 readPage(cursor?:string):Promise<PageResult<T>>;
}
export type IntegrationErrorCode='unauthorized'|'forbidden'|'rate-limited'|'unavailable'|'invalid-record'|'conflict';
export class IntegrationError extends Error {
 constructor(readonly code:IntegrationErrorCode,message:string,readonly retryAfterSeconds?:number){super(message);this.name='IntegrationError';}
}
export const sourceOfTruth = {
 client:'hubspot',formation:'hubspot',session:'hubspot',trainer:'notion',deliverable:'drive',rating:'typeform',availability:'google-calendar'
} as const satisfies Record<EntityKind,ExternalSource>;
export function ownsEntity(source:ExternalSource,entity:EntityKind):boolean{return sourceOfTruth[entity]===source;}
export function externalKey(source:ExternalSource,kind:EntityKind,id:string):string{return JSON.stringify([source,kind,id]);}
