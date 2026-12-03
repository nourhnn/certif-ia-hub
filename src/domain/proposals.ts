import { calendarDaysBetween, parisInstant, parisToday } from './dates';
import { proposalReminderFraction, proposalResponseHours } from './workflow-policy';
import type { Proposal } from './types';

type Delivery = Pick<Proposal, 'status'> & { sent?: boolean };

export function wasProposalSent(proposal: Delivery): boolean {
  if (proposal.status === 'Brouillon' || proposal.status === 'Autorisée à l’envoi') return false;
  return proposal.sent === true ||
    (proposal.sent === undefined && ['Envoyée', 'Acceptée', 'Refusée', 'Expirée'].includes(proposal.status));
}

export function trainerProposals<T extends Delivery & { trainerId: number }>(
  proposals: readonly T[], trainerId: number,
): { active: T[]; history: T[] } {
  const active: T[] = [];
  const history: T[] = [];
  for (const proposal of proposals) {
    if (proposal.trainerId !== trainerId || !wasProposalSent(proposal)) continue;
    ((proposal.status === 'Envoyée' || (proposal.status === 'Liste de remplacement' && !('backupJoinedAt' in proposal && proposal.backupJoinedAt))) ? active : history).push(proposal);
  }
  return { active, history };
}

export function proposalDeadline(
  session: { date: string; start: string }, now: number, explicitHours?: number,
): { expiresAt: string; recommendedHours: number | null } | { error: string } {
  const start = parisInstant(session.date, session.start);
  if (start === null || start <= now) return { error: 'Cette session a commencé ou son horaire est invalide.' };
  const days = calendarDaysBetween(parisToday(new Date(now)), session.date);
  const recommendedHours = proposalResponseHours.find((tier) => days >= tier.minimumDays)?.hours ?? null;
  if (explicitHours === undefined && recommendedHours === null) {
    return { error: 'Staffing urgent aujourd’hui. Indiquez un délai explicite avant le début de la session.' };
  }
  const hours = explicitHours ?? recommendedHours ?? 0;
  if (!Number.isFinite(hours) || hours <= 0) return { error: 'Indiquez un délai de réponse positif.' };
  const requested = now + hours * 3600000;
  if (explicitHours !== undefined && requested >= start) {
    return { error: 'L’expiration doit précéder le début de la session.' };
  }
  return { expiresAt: new Date(Math.min(requested, start - 1000)).toISOString(), recommendedHours };
}

export function isProposalExpired(
  proposal: { expiresAt?: string; expires?: string | null }, now: number,
): boolean {
  if (proposal.expiresAt) return Date.parse(proposal.expiresAt) <= now;
  return Boolean(proposal.expires && proposal.expires < parisToday(new Date(now)));
}

export function proposalReminders(
  proposal: Pick<Proposal, 'sent' | 'status' | 'sentAt' | 'expiresAt'>, now: number,
): { pwa: boolean; whatsApp: boolean } {
  const start = Date.parse(proposal.sentAt ?? '');
  const end = Date.parse(proposal.expiresAt ?? '');
  const active = proposal.status === 'Envoyée' && wasProposalSent(proposal) && end > start && now < end;
  const fraction = (now - start) / (end - start);
  return {
    pwa: active && fraction >= proposalReminderFraction.pwa,
    whatsApp: active && fraction >= proposalReminderFraction.whatsApp,
  };
}
