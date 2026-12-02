import type { BusinessSnapshot, Client, Trainer, Formation, Session, Proposal, Assignment, Deliverable, Availability } from '../../domain/types';
export interface ReadRepository<T, I> { list(): Promise<readonly T[]>; get(id:I): Promise<T | undefined> }
export interface HubRepositories {
 clients: ReadRepository<Client,string>; trainers: ReadRepository<Trainer,number>;
 formations: ReadRepository<Formation,string>; sessions: ReadRepository<Session,number>;
 proposals: ReadRepository<Proposal,string>; assignments: ReadRepository<Assignment,string>;
 deliverables: ReadRepository<Deliverable,string>; availability: ReadRepository<Availability,string>;
}
export interface DataProvider { readonly kind: 'demo' | 'api'; snapshot(): Promise<BusinessSnapshot>; readonly repositories: HubRepositories }
