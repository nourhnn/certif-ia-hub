import type { Session } from './types';
import { shiftDate } from './dates';
import { formationMilestoneOffsets as offsetsByKind } from './workflow-policy';
import { sessionDayCount } from './sessions';

const offsets: Readonly<Record<string, number>> = { AUDIT:offsetsByKind.audit, CADRAGE:offsetsByKind.scoping, PROGRAMME:offsetsByKind.program, SUPPORT:offsetsByKind.support, BILANS:offsetsByKind.report, BILAN:offsetsByKind.report, PHOTOS:offsetsByKind.photos, RETOUR:offsetsByKind.debrief };
type DatedSession = Pick<Session,'id'|'date'|'feedbackDays'>;
export function documentDeadline(session: DatedSession | null | undefined, type: string, defaults: readonly Pick<Session,'id'|'feedbackDays'>[] = []): string | null {
  if (!session?.date || !Object.hasOwn(offsets,type)) return null;
  return shiftDate(session.date, offsets[type] + (type==='BILANS'||type==='BILAN' ? sessionDayCount(session,defaults)-1 : 0));
}
export function docCategory(document: {type?:string;title?:string}): string {
  const type=(document.type||'').toUpperCase(),title=(document.title||'').toLowerCase();
  if(type==='CADRAGE'||title.includes('cadrage'))return 'CADRAGE';
  return type==='BILAN'?'BILANS':type;
}
