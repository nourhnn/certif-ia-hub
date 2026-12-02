import type { Session } from './types';
import { shiftDate } from './dates';

type SessionDuration = Pick<Session,'id'|'feedbackDays'>;
export function sessionDayCount(session?: SessionDuration | null, defaults: readonly SessionDuration[] = []): number {
  const n = session?.feedbackDays ?? defaults.find(x=>x.id===session?.id)?.feedbackDays ?? 1;
  return Number.isInteger(n) && n>0 ? n : 1;
}
export function sessionEndDate(session: SessionDuration & Pick<Session,'date'>, defaults: readonly SessionDuration[] = []): string {
  return shiftDate(session.date, sessionDayCount(session,defaults)-1);
}
export function isCompletedAssignment(assignment: {status:string} | null | undefined, session: {status:string} | null | undefined): boolean {
  return assignment?.status==='Réalisée' && session?.status==='Réalisée';
}
