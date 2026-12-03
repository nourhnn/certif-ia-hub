import { calendarDaysBetween, parisInstant, parisToday, shiftDate } from './dates';
import { formationMilestoneOffsets, scopingReminderTime, scopingRiskDays } from './workflow-policy';

export function scopingTiming(
  first: { date: string; start: string } | undefined,
  record: { status: string; handoffDate?: string; completedOn?: string },
  now: number,
) {
  if (!first) return { dueOn: null, lateOnboarding: false, timing: 'À préciser' };
  const dueOn = shiftDate(first.date, formationMilestoneOffsets.scoping);
  const lateOnboarding = Boolean(record.handoffDate && record.handoffDate > dueOn);
  const today = parisToday(new Date(now));
  const startsAt = parisInstant(first.date, first.start);
  const completed = record.status === 'done';
  const timing = completed
    ? record.completedOn ? record.completedOn > dueOn ? 'Réalisé en retard' : 'Dans les délais' : 'Date de réalisation inconnue'
    : startsAt !== null && now >= startsAt ? 'Impossible avant formation'
    : calendarDaysBetween(today, first.date) <= scopingRiskDays ? 'À risque'
    : today > dueOn ? 'En retard'
    : 'Dans les délais';
  return { dueOn, lateOnboarding, timing };
}

export function scopingNoteReminders(
  record: { status: string; date?: string; end?: string; noteStatus?: string },
  now: number,
): { trainer: boolean; amo: boolean } {
  if (record.status !== 'done' || !record.date || !record.end ||
      (record.noteStatus && record.noteStatus !== 'correction')) return { trainer: false, amo: false };
  const end = parisInstant(record.date, record.end);
  const preferred = parisInstant(record.date, scopingReminderTime);
  if (end === null || preferred === null || now < Math.max(end, preferred)) {
    return { trainer: false, amo: false };
  }
  return { trainer: true, amo: parisToday(new Date(now)) > record.date };
}
