import { parisInstant, parisToday, shiftDate } from './dates';
import { formationMilestoneOffsets } from './workflow-policy';

export type Milestone = keyof typeof formationMilestoneOffsets;
export type Urgency = 'normal' | 'watch' | 'today' | 'critical';

export function milestoneDate(kind: Milestone, firstDay: string, lastDay: string): string {
  const anchor = kind === 'report' || kind === 'debrief' ? lastDay : firstDay;
  return shiftDate(anchor, formationMilestoneOffsets[kind]);
}

export function deadlineUrgency(dueOn: string, now: number): Urgency {
  const today = parisToday(new Date(now));
  if (dueOn < today) return 'critical';
  if (dueOn === today) return 'today';
  const deadline = parisInstant(shiftDate(dueOn, 1), '00:00');
  return deadline !== null && deadline - now <= 48 * 3600000 ? 'watch' : 'normal';
}
